/* apps/admin/test-import.js — Test import (decision 0265, Gio 2026-12-25). TEMPORARY: delete this file, its route
   (#test-import in admin.js), its line in index.html / build.js and window.HighmuzikAdmin once the test batches are gone.

   Gio drops MP3s he ripped over the years (ID3 tags, file names, a cover in the file) to try the taxonomy in
   admin → Play on many records, without making listings one by one. Nothing here is a feature of the store.
   1. Drop: the tags are read here (ID3v2.2–2.4, nothing is uploaded yet). Files of the same LP are grouped:
      the same Discogs release id in the tags, else the same album (+ album artist, + folder when a folder is dropped).
   2. Review, one record at a time: the Discogs releases proposed from the tags (discogs-lookup { fields }, or the
      release id written in the tags); Gio confirms one, searches again, uses the tags as they are, or skips.
      Two records confirmed on the same release become one (the A and B side of a 7" ripped as two files).
   3. Import: one listing per record, published on the (staging) shop with a made-up price and grading (Gio: "mettimi
      dei prezzi fittizi e anche delle conditions fittizie"). Each file becomes the sample of its track (matched by
      title, then by track number); the cover in the tags becomes the photo. The listing carries
      import_source = { batch, tool: 'test-import', files } (column of 0001, no migration). A Discogs release already
      in the admin is skipped: admin_save_listing would join that copy's release and replace its samples and genres.
   4. Delete a batch: first a CSV of what each record became (genres, tags, shelf in Play), then admin_delete_listings
      (photos and samples go to the media trash as for any deleted listing).
   The pure logic (tags, grouping, tracks) is exported for node: `node apps/admin/test-import.test.js`. */
(function (root) {
  'use strict';

  // ── ID3 tags ────────────────────────────────────────────────────────────────
  function syncsafe(b, i) { return ((b[i] & 0x7f) << 21) | ((b[i + 1] & 0x7f) << 14) | ((b[i + 2] & 0x7f) << 7) | (b[i + 3] & 0x7f); }
  function int32(b, i) { return ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3]; }
  // the total length of the tag (header included) from its first 10 bytes, 0 = no ID3v2 tag
  function tagLength(b) {
    if (b.length < 10 || b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return 0;
    return 10 + syncsafe(b, 6) + (b[5] & 0x10 ? 10 : 0);
  }
  function undoUnsync(b) {
    var out = [], i;
    for (i = 0; i < b.length; i++) { out.push(b[i]); if (b[i] === 0xff && b[i + 1] === 0x00) i++; }
    return new Uint8Array(out);
  }
  function decodeText(enc, b) {
    if (!b.length) return '';
    var s;
    if (enc === 0) { s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); }
    else if (enc === 3) s = new TextDecoder('utf-8').decode(b);
    else {
      var le = enc === 1 ? !(b[0] === 0xfe && b[1] === 0xff) : false, start = enc === 1 && (b[0] === 0xff || b[0] === 0xfe) ? 2 : 0;
      s = new TextDecoder(le ? 'utf-16le' : 'utf-16be').decode(b.subarray(start, start + ((b.length - start) & ~1)));
    }
    return s.replace(/\u0000+$/, '');
  }
  // where a text ends in an encoded string (the terminator's length depends on the encoding)
  function textEnd(enc, b, from) {
    if (enc === 0 || enc === 3) { for (var i = from; i < b.length; i++) if (b[i] === 0) return [i, i + 1]; return [b.length, b.length]; }
    for (var j = from; j + 1 < b.length; j += 2) if (b[j] === 0 && b[j + 1] === 0) return [j, j + 2];
    return [b.length, b.length];
  }
  var V22 = { TT2: 'TIT2', TP1: 'TPE1', TP2: 'TPE2', TAL: 'TALB', TPB: 'TPUB', TRK: 'TRCK', TPA: 'TPOS', TYE: 'TYER', TXX: 'TXXX', PIC: 'APIC', COM: 'COMM' };
  // bytes of the start of an MP3 (at least the whole tag) → { title, artist, albumArtist, album, label, track, disc, year,
  // catno, discogsId, comment, picture: { mime, data } | null }
  function parseId3(bytes) {
    var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    var tags = { picture: null }, txt = {};
    var len = tagLength(b);
    if (!len) return tags;
    var ver = b[3], flags = b[5];
    var body = b.subarray(10, Math.min(len, b.length));
    if (flags & 0x80 && ver < 4) body = undoUnsync(body);
    var p = 0;
    if (flags & 0x40 && ver >= 3) p = ver === 4 ? syncsafe(body, 0) : int32(body, 0) + 4;   // extended header
    var idLen = ver === 2 ? 3 : 4, headLen = ver === 2 ? 6 : 10;
    while (p + headLen <= body.length) {
      var id = String.fromCharCode.apply(null, body.subarray(p, p + idLen));
      if (!/^[A-Z0-9]{3,4}$/.test(id)) break;   // padding
      var size = ver === 2 ? (body[p + 3] << 16) | (body[p + 4] << 8) | body[p + 5] : ver === 4 ? syncsafe(body, p + 4) : int32(body, p + 4);
      var fflags = ver === 2 ? 0 : body[p + 9];
      var data = body.subarray(p + headLen, p + headLen + size);
      p += headLen + size;
      if (ver === 2) id = V22[id] || id;
      if (ver === 4 && fflags & 0x02) data = undoUnsync(data);
      if (ver === 4 && fflags & 0x01) data = data.subarray(4);   // data length indicator
      if (!data.length) continue;
      var enc = data[0];
      if (id === 'TXXX') {
        var e1 = textEnd(enc, data, 1);
        var key = decodeText(enc, data.subarray(1, e1[0])).trim().toUpperCase();
        txt['TXXX:' + key] = decodeText(enc, data.subarray(e1[1])).trim();
      } else if (id === 'COMM') {
        var e2 = textEnd(enc, data, 4);
        if (!txt.COMM) txt.COMM = decodeText(enc, data.subarray(e2[1])).trim();
      } else if (id === 'APIC' && !tags.picture) {
        var mime, q;
        if (ver === 2) { var f = String.fromCharCode(data[1], data[2], data[3]).toLowerCase(); mime = f === 'png' ? 'image/png' : 'image/jpeg'; q = 4; }
        else { var m = textEnd(0, data, 1); mime = decodeText(0, data.subarray(1, m[0])).toLowerCase() || 'image/jpeg'; q = m[1]; }
        var d = textEnd(enc, data, q + 1);   // picture type, then the description
        var img = data.subarray(d[1]);
        if (img.length > 100) tags.picture = { mime: /png/.test(mime) ? 'image/png' : 'image/jpeg', data: img.slice() };
      } else if (id.charAt(0) === 'T') {
        txt[id] = decodeText(enc, data.subarray(1)).split('\u0000')[0].trim();
      }
    }
    tags.title = txt.TIT2 || '';
    tags.artist = txt.TPE1 || '';
    tags.albumArtist = txt.TPE2 || '';
    tags.album = txt.TALB || '';
    tags.label = txt.TPUB || txt['TXXX:LABEL'] || '';
    tags.track = txt.TRCK || '';
    tags.disc = txt.TPOS || '';
    tags.year = ((txt.TDRC || txt.TYER || txt.TORY || '').match(/(19|20)\d\d/) || [''])[0];
    tags.catno = txt['TXXX:CATALOGNUMBER'] || txt['TXXX:CATALOG NUMBER'] || txt['TXXX:CATALOG #'] || txt['TXXX:CATNO'] || '';
    var dg = txt['TXXX:DISCOGS_RELEASE_ID'] || txt['TXXX:DISCOGS RELEASE ID'] || txt['TXXX:DISCOGS_RELEASE'] || '';
    var url = Object.keys(txt).map(function (k) { return txt[k]; }).filter(function (v) { return /discogs\.com\/(.+\/)?release\/\d+/.test(v); })[0];
    tags.discogsId = /^\d+$/.test(dg) ? parseInt(dg, 10) : url ? parseInt(url.match(/release\/(\d+)/)[1], 10) : null;
    tags.comment = txt.COMM || '';
    return tags;
  }

  // ── file names ──────────────────────────────────────────────────────────────
  // "A1. Artist - Title [LABEL 7"].mp3", "01 - Artist - Title.mp3", "Artist - Title.mp3" → { position, track, artist, title, label, format }
  function parseFileName(name) {
    var s = String(name || '').replace(/\.[a-z0-9]{2,4}$/i, '').replace(/_/g, ' ').trim(), out = {};
    var br = s.match(/\s*\[([^\]]+)\]\s*$/);
    if (br) {
      s = s.slice(0, br.index).trim();
      var fm = br[1].match(/\s*(7"|10"|12"|LP)\s*$/i);
      out.label = (fm ? br[1].slice(0, fm.index) : br[1]).trim();
      if (fm) out.format = fm[1].toUpperCase();
    }
    s = s.replace(/\s*\(\d+\)$/, '');   // " (2)": a second copy (Rips names)
    var pos = s.match(/^([A-H]\d{0,2})(?:[.)\-]\s*|\s+-\s+|\s+)(?=\S)/);
    if (pos) { out.position = pos[1].toUpperCase(); s = s.slice(pos[0].length); }
    else {
      var num = s.match(/^(\d{1,2})(?:[.)\-]\s*|\s+-\s+|\s+)(?=\S)/);
      if (num) { out.track = parseInt(num[1], 10); s = s.slice(num[0].length); }
    }
    var dash = s.split(/\s+[-–]\s+/);
    if (dash.length >= 2) { out.artist = dash[0].trim(); out.title = dash.slice(1).join(' - ').trim(); }
    else out.title = s.trim();
    return out;
  }

  // ── one file = tags + name ──────────────────────────────────────────────────
  // the Scanner's own tags (Rips and Shop exports, apps/scanner Archive.swift): album artist "Gio" and album = label + format
  // (`Blue Trac 7"`). Neither says anything about the record: the album is its label, the album artist is nobody.
  var OWN_ALBUM_ARTIST = /^gio$/i, FORMAT_END = /\s*(7"|10"|12"|LP)\s*$/i;
  function describe(name, tags, folder) {
    var fn = parseFileName(name);
    tags = Object.assign({}, tags);
    var own = OWN_ALBUM_ARTIST.test(String(tags.albumArtist || '').trim());
    if (own) tags.albumArtist = '';
    // an album that ends with 7", 10" or 12" is a label + format whoever tagged it ("Juvenile 7"" by Danny Brownie); "… LP" only from the Scanner
    var fmt = String(tags.album || '').match(own ? FORMAT_END : /\s*(7"|10"|12")\s*$/);
    if (fmt) {
      tags.albumArtist = '';
      if (!tags.label) tags.label = tags.album.slice(0, fmt.index).trim();
      if (!fn.format) fn.format = fmt[1].toUpperCase();
      tags.album = '';
    }
    var trackNo = parseInt(String(tags.track || '').split('/')[0], 10);
    return {
      name: name, folder: folder || '',
      title: tags.title || fn.title || name, artist: tags.artist || fn.artist || '', albumArtist: tags.albumArtist || '',
      album: tags.album || '', label: tags.label || fn.label || '', catno: tags.catno || '', year: tags.year || '',
      format: fn.format || '', discogsId: tags.discogsId || null,
      position: fn.position || '', track: trackNo > 0 ? trackNo : fn.track || null, disc: parseInt(String(tags.disc || '').split('/')[0], 10) || 1,
      hasPicture: !!tags.picture,
      side: fmt ? norm(tags.label) + '|' + fn.format : ''   // a 7" side ripped on its own (Scanner tags): its record is found by title
    };
  }

  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/\((.*?)\)|\[(.*?)\]/g, ' ').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
  }

  // ── names as reggae records spell them ──
  // A B-side is the A-side's title + a version word ("Living Colours Version", "Version Turmoil", "Black Man Dub"), or a
  // version word alone on Discogs ("Version"). stem() = the title without them, without a side position ("A4 Get Ready
  // Dub") and without brackets ("Oh Well ! (Version)"; brackets are kept when they are all there is: "Dub Version (Murder She Wrote)").
  var VERSION_WORD = /\b(version|vers|dub|dubwise|mix|remix|riddim|rhythm|instrumental|inst|skank|pt\.? ?\d|part ?\d)\b/gi;
  function isVersion(t) { return /\b(version|dub|dubwise|riddim|rhythm|instrumental|skank)\b/i.test(String(t || '')); }
  function stemText(t) {
    var raw = String(t || '').replace(/[\u200e\u200f]/g, '').replace(/^[A-H]\d{1,2}[.)]?\s+/, '');
    var inner = (raw.match(/\((.*?)\)|\[(.*?)\]/g) || []).join(' ').replace(/[()[\]]/g, ' ');
    function clean(x) { return x.replace(VERSION_WORD, ' ').replace(/[!?.,:;"]+/g, ' ').replace(/\s+-\s+/g, ' ').replace(/\s+/g, ' ').trim(); }
    return clean(raw.replace(/\((.*?)\)|\[(.*?)\]/g, ' ')) || clean(inner);
  }
  function stem(t) { return norm(stemText(t)); }
  // two titles of one record: same stem, or one a version of the other ("Version" alone on Discogs)
  function titleScore(a, b) {
    var x = stem(a), y = stem(b), bonus = isVersion(a) === isVersion(b) ? 0.05 : 0;
    if (!x && !y) return 0.8 + bonus;
    if (!x || !y) return isVersion(a) && isVersion(b) ? 0.7 : 0;
    return Math.min(1, similarity(x, y) + bonus);
  }
  // an artist as Discogs names them: no nickname in quotes, no brackets, no "A.K.A …"
  function cleanArtist(a) {
    return String(a || '').replace(/[\u200e\u200f]/g, '').replace(/\s+a\.?k\.?a\.?\s+.*$/i, '').replace(/["\u201c\u201d][^"\u201c\u201d]*["\u201c\u201d]/g, ' ')
      .replace(/(^|\s)'[^']+'(?=\s)/g, ' ').replace(/\((.*?)\)/g, ' ').replace(/\s+/g, ' ').trim();
  }
  // a label without the words every label has ("Platinum Recordings" = "Platinum Recording")
  function labelKey(l) { return norm(l).replace(/\b(the|records?|recordings?|productions?|music|musik|ltd|inc|label|ent|entertainment)\b/g, ' ').replace(/ /g, ''); }
  function sameLabel(a, b) { var x = labelKey(a), y = labelKey(b); return !!x && !!y && (x === y || x.indexOf(y) >= 0 || y.indexOf(x) >= 0 || similarity(a, b) >= 0.5); }

  // files → records. A record = the files of one release: the same Discogs id in the tags, else the same album
  // (+ album artist when tagged, + folder when the files came in folders). A file without album is a record of its own.
  function groupKey(f) {
    if (f.discogsId) return 'discogs:' + f.discogsId;
    if (f.album) return 'album:' + norm(f.album) + '|' + norm(f.albumArtist) + '|' + f.folder;
    return null;
  }
  function trackOrder(a, b) {
    return (a.disc - b.disc) || (a.position && b.position ? a.position.localeCompare(b.position, 'en', { numeric: true }) : 0) ||
      ((a.track || 999) - (b.track || 999)) || a.name.localeCompare(b.name, 'en', { numeric: true });
  }
  // a 7" ripped one side per file (Scanner tags, no album): its sides share the label and the title stem
  // ("Sign Your Name" + "Sign Your Name Version"); a 7" has two sides, a 10" / 12" up to four
  function sideOf(groups, files, f) {
    if (!f.side || f.discogsId) return null;
    return groups.filter(function (g) {
      var first = files[g.files[0]];
      return first.side === f.side && !first.album && g.files.length < (f.format === '7"' ? 2 : 4) &&
        g.files.some(function (j) { return titleScore(files[j].title, f.title) >= 0.6; });
    })[0] || null;
  }
  function groupFiles(files) {
    var by = {}, out = [];
    files.forEach(function (f, i) {
      var k = groupKey(f);
      if (k && by[k]) { by[k].files.push(i); return; }
      var side = !k && sideOf(out, files, f);
      if (side) { side.files.push(i); return; }
      var g = { key: k || 'file:' + i, files: [i] };
      if (k) by[k] = g;
      out.push(g);
    });
    out.forEach(function (g) { g.files.sort(function (a, b) { return trackOrder(files[a], files[b]); }); });
    return out;
  }

  // what to ask Discogs for a record: the album when it has one (an LP), else the A-side (the file that is not a version)
  function albumText(a, bare) {
    var t = String(a || '').replace(/\((.*?)\)|\[(.*?)\]/g, ' ');
    if (bare) t = t.replace(/\bLP\b|#\s*\d+/gi, ' ');   // "Musicism LP #1" → "Musicism", tried as another search
    return t.replace(/\s+/g, ' ').trim();
  }
  function queryOf(files) {
    var f = files[0];
    var lead = files.filter(function (x) { return !isVersion(x.title); })[0] || f;
    var artists = files.map(function (x) { return cleanArtist(x.albumArtist || x.artist); }).filter(Boolean);
    var same = artists.every(function (a) { return norm(a) === norm(artists[0]); });
    var artist = f.album ? (same ? artists[0] || '' : cleanArtist(f.albumArtist) || 'Various') : cleanArtist(lead.artist) || artists[0] || '';
    return { artist: artist, title: f.album ? albumText(f.album) : stemText(lead.title) || lead.title, label: f.label, catno: f.catno };
  }

  // ── files → tracks of the release ──────────────────────────────────────────
  function similarity(a, b) {
    var x = norm(a), y = norm(b);
    if (!x || !y) return 0;
    if (x === y) return 1;
    if (x.replace(/ /g, '') === y.replace(/ /g, '')) return 0.95;   // "Massa Gana" = "Massagana"
    if (x.indexOf(y) >= 0 || y.indexOf(x) >= 0) return 0.9;
    var wa = x.split(' '), wb = y.split(' '), common = wa.filter(function (w) { return wb.indexOf(w) >= 0; }).length;
    return common / Math.max(wa.length, wb.length);
  }
  // files: described files in track order; lines: [{ title, position }] of the release. → for each file the index of
  // its line (0-based) or null (an additional sample). Title first (≥ 0.6), then the side position of the name
  // (A1, B…), then the track number, then the tracks left in order when the counts match.
  function matchTracks(files, lines) {
    var used = {}, out = files.map(function () { return null; });
    function take(i, j) { out[i] = j; used[j] = true; }
    var pairs = [];
    files.forEach(function (f, i) { lines.forEach(function (l, j) { var s = titleScore(f.title, l.title); if (s >= 0.6) pairs.push([s, i, j]); }); });
    pairs.sort(function (a, b) { return b[0] - a[0]; });
    pairs.forEach(function (p) { if (out[p[1]] === null && !used[p[2]]) take(p[1], p[2]); });
    files.forEach(function (f, i) {
      if (out[i] !== null || !f.position) return;
      lines.forEach(function (l, j) { if (out[i] === null && !used[j] && String(l.position || '').toUpperCase() === f.position) take(i, j); });
    });
    files.forEach(function (f, i) {
      if (out[i] === null && f.track && f.track <= lines.length && !used[f.track - 1] && f.disc === 1) take(i, f.track - 1);
    });
    // as many files as tracks: the files left take the tracks left, in order
    if (files.length === lines.length) {
      var free = lines.map(function (l, j) { return j; }).filter(function (j) { return !used[j]; });
      files.forEach(function (f, i) { if (out[i] === null && free.length) take(i, free.shift()); });
    }
    return out;
  }

  // how sure a Discogs release is for these files. d = the discogs-lookup { releaseId } answer.
  // Sure = every file's title is a track of the release, the artist matches, the label in the tags (if any) matches,
  // and the release has at least as many tracks as there are files. score (0–1) ranks the candidates.
  function compact(s) { return norm(s).replace(/ /g, ''); }
  function verifyRelease(files, d) {
    var tracks = (d.tracks || []).filter(function (t) { return t.title; });
    var matched = files.filter(function (f) { return tracks.some(function (t) { return titleScore(f.title, t.title) >= 0.6; }); }).length;
    var coverage = files.length ? matched / files.length : 0;
    // a version is often credited to its producer, not to the record's artist: one artist of the files is enough
    var artists = files.map(function (f) { return cleanArtist(f.albumArtist || f.artist); }).filter(Boolean);
    var theirs = [d.artist].concat(tracks.map(function (t) { return t.artist; })).filter(Boolean);
    var artistOk = !artists.length || /^various/i.test(d.artist || '') || artists.some(function (a) {
      return theirs.some(function (r) { return similarity(a, r) >= 0.6 || compact(r).indexOf(compact(a)) >= 0 || compact(a).indexOf(compact(r)) >= 0; });
    });
    var label = files.map(function (f) { return f.label; }).filter(Boolean)[0], catno = files.map(function (f) { return f.catno; }).filter(Boolean)[0];
    var catnoOk = !!(catno && d.catNo && compact(catno) === compact(d.catNo));
    var labelOk = label ? catnoOk || sameLabel(label, d.label) : null;
    var sizeOk = tracks.length >= files.length;
    var reasons = [];
    if (coverage < 1) reasons.push((files.length - matched) + ' of ' + files.length + ' titles are not tracks of this release');
    if (!artistOk) reasons.push('the artist is different (' + (d.artist || '?') + ')');
    if (labelOk === false) reasons.push('the label is different (' + (d.label || '?') + ' instead of ' + label + ')');
    if (!sizeOk) reasons.push('the release has fewer tracks (' + tracks.length + ') than files (' + files.length + ')');
    return { score: coverage * 0.5 + (artistOk ? 0.3 : 0) + (labelOk === null ? 0.1 : labelOk ? 0.15 : 0) + (catnoOk ? 0.1 : 0) + (sizeOk ? 0.05 : 0),
             // the label in the tags and every title can stand for the artist (a version credited to its producer, alone)
             sure: coverage === 1 && (artistOk || labelOk === true) && labelOk !== false && sizeOk, precise: catnoOk, reasons: reasons };
  }
  // a search result ("Artist – Title") against what the tags say, to choose which results to read in full
  function preScore(r, q, files) {
    var t = String(r.title || ''), best = 0;
    var rt = t.split(/\s+[\u2013-]\s+/).slice(1).join(' ') || t;   // the title part of "Artist – Title"
    [q.title].concat(files.map(function (f) { return f.title; })).forEach(function (x) { best = Math.max(best, titleScore(rt, x), similarity(t, q.artist + ' ' + x)); });
    var lab = String(r.meta || '').split(' · ')[0];
    return best + (q.artist && norm(t).indexOf(norm(q.artist)) >= 0 ? 0.5 : 0) + (q.label && sameLabel(q.label, lab) ? 0.5 : 0) +
      (q.catno && compact(r.meta).indexOf(compact(q.catno)) >= 0 ? 1 : 0);
  }

  // ── made-up price and grading (Gio 2026-12-25: test records, never sold) ──
  function pick(list, r) { return list[Math.floor(r * list.length) % list.length]; }
  function fakeCopy(format, random) {
    var r = random || Math.random, big = format === 'LP' || format === '12"';
    var grade = pick(['NM', 'EX', 'VG+', 'VG+', 'VG'], r());
    return {
      price: String(big ? pick([15, 18, 20, 25, 30, 35], r()) : pick([6, 8, 10, 12, 15, 20], r())),
      condition: grade, conditionB: format === 'LP' ? '' : grade,
      sleeveType: big ? 'original' : 'generic', sleeveCondition: big ? pick(['EX', 'VG+', 'VG'], r()) : ''
    };
  }
  // the format when Discogs gives none we know: what the file name says, else the number of tracks
  function guessFormat(files, lines) {
    var named = files.map(function (f) { return f.format; }).filter(Boolean)[0];
    if (named) return named;
    return (lines || files).length > 4 ? 'LP' : '7"';
  }

  var logic = { parseId3: parseId3, tagLength: tagLength, parseFileName: parseFileName, describe: describe, groupFiles: groupFiles,
    queryOf: queryOf, albumText: albumText, matchTracks: matchTracks, verifyRelease: verifyRelease, preScore: preScore, stem: stem, stemText: stemText, titleScore: titleScore, cleanArtist: cleanArtist, sameLabel: sameLabel, similarity: similarity, fakeCopy: fakeCopy, guessFormat: guessFormat, norm: norm };
  if (typeof module === 'object' && module.exports) { module.exports = logic; return; }

  // ── the page ────────────────────────────────────────────────────────────────
  // admin.js hands over its helpers in window.HighmuzikAdmin (read at render time: this file loads before admin.js)
  var React = root.React, h = React.createElement, useState = React.useState, useEffect = React.useEffect, useRef = React.useRef;
  var Z = root.Highmuzik, LD = root.HighmuzikListingDraft, SH = root.HighmuzikShelves;
  var seq = 0;
  function today() { return new Date().toISOString().slice(0, 10); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  async function readFile(file) {
    var head = new Uint8Array(await file.slice(0, 10).arrayBuffer()), len = tagLength(head);
    var tags = len ? parseId3(new Uint8Array(await file.slice(0, len).arrayBuffer())) : { picture: null };
    var folder = (file.webkitRelativePath || '').split('/').slice(0, -1).join('/');
    return { id: 'f' + (++seq), file: file, tags: tags, info: describe(file.name, tags, folder) };
  }
  // files dropped as folders: walk them (DataTransferItem.webkitGetAsEntry)
  function filesOfDrop(dt) {
    var items = Array.prototype.slice.call(dt.items || []).map(function (i) { return i.webkitGetAsEntry && i.webkitGetAsEntry(); }).filter(Boolean);
    if (!items.length) return Promise.resolve(Array.prototype.slice.call(dt.files || []));
    var out = [];
    function walk(entry, path) {
      if (entry.isFile) return new Promise(function (res) {
        entry.file(function (f) {
          try { Object.defineProperty(f, 'webkitRelativePath', { value: path + f.name }); } catch (e) { /* keep the name only */ }
          out.push(f); res();
        }, function () { res(); });
      });
      var reader = entry.createReader();
      return new Promise(function (res) {
        var all = [];
        (function more() {
          reader.readEntries(function (batch) {
            if (!batch.length) { Promise.all(all.map(function (e) { return walk(e, path + entry.name + '/'); })).then(res); return; }
            all = all.concat(Array.prototype.slice.call(batch)); more();
          }, function () { res(); });
        })();
      });
    }
    return Promise.all(items.map(function (e) { return walk(e, ''); })).then(function () { return out; });
  }

  function recordName(g, files) {
    var infos = g.files.map(function (id) { return files[id] && files[id].info; }).filter(Boolean);
    if (!infos.length) return 'record';
    var q = queryOf(infos);
    return [q.artist, q.title].filter(Boolean).join(' – ') || infos[0].name;
  }

  function Page() {
    var A = root.HighmuzikAdmin, sb = A.sb, invoke = A.invoke;
    var bs = useState('TEST-' + today()), batch = bs[0], setBatch = bs[1];
    var fs = useState({}), files = fs[0], setFiles = fs[1];          // id → { file, tags, info }
    var gs = useState([]), groups = gs[0], setGroups = gs[1];         // records: { id, files: [ids], query, results, state, choice, confirmed, text }
    var rs = useState(false), reading = rs[0], setReading = rs[1];
    var ks = useState(null), batches = ks[0], setBatches = ks[1];    // [{ batch, rows }]
    var ds = useState(null), del = ds[0], setDel = ds[1];            // the batch whose Delete is being confirmed
    var es = useState(null), error = es[0], setError = es[1];
    var groupsRef = useRef(groups); groupsRef.current = groups;
    var filesRef = useRef(files); filesRef.current = files;
    var batchRef = useRef(batch); batchRef.current = batch;
    var importing = useRef(false), started = useRef({});   // started: record id → true, never imported twice in a session
    // the record on review: the first one the analysis is not sure about (groups.length = none to review now)
    var cur = groups.findIndex(function (x) { return !x.confirmed && x.state === 'doubt'; });
    if (cur < 0) cur = groups.length;
    var pending = groups.filter(function (x) { return x.state === 'waiting' || x.state === 'searching'; }).length;
    var doubts = groups.filter(function (x) { return !x.confirmed && x.state === 'doubt'; }).length;
    var autos = groups.filter(function (x) { return x.state === 'auto'; }).length;
    var search = A.useDiscogsSearch('ti-discogs', { resolveLinks: true });
    var searching = useRef(false);

    function loadBatches() {
      sb.from('listings').select('id,sku,import_source,release_id,release:releases(discogs_release_id,genres,tag_rows:release_tags(tag:tags(name)),lines:release_lines(position,artist,title))')
        .not('import_source', 'is', null).then(function (res) {
          if (res.error) { setError(res.error.message); return; }
          var by = {}, list = [];
          res.data.forEach(function (row) {
            var b = row.import_source && row.import_source.tool === 'test-import' ? row.import_source.batch : null;
            if (!b) return;
            if (!by[b]) { by[b] = { batch: b, rows: [] }; list.push(by[b]); }
            by[b].rows.push(row);
          });
          setBatches(list);
        });
    }
    useEffect(loadBatches, []);

    // groupsRef follows every change at once: searchAll reads it between renders
    function setList(fn) { setGroups(function (list) { var next = fn(list); groupsRef.current = next; return next; }); }
    function patchGroup(id, patch) {
      setList(function (list) { return list.map(function (g) { return g.id === id ? Object.assign({}, g, typeof patch === 'function' ? patch(g) : patch) : g; }); });
    }

    async function onFiles(list) {
      var mp3 = list.filter(function (f) { return /\.mp3$/i.test(f.name) || f.type === 'audio/mpeg'; });
      if (!mp3.length) { A.toast('No MP3 in what you dropped.'); return; }
      setReading(true);
      var read = [];
      for (var i = 0; i < mp3.length; i++) { try { read.push(await readFile(mp3[i])); } catch (e) { console.warn(mp3[i].name, e); } }
      var all = Object.assign({}, filesRef.current);
      read.forEach(function (r) { all[r.id] = r; });
      // regroup everything not confirmed yet together with the new files
      var kept = groupsRef.current.filter(function (g) { return g.confirmed; });
      var loose = Object.keys(all).filter(function (id) { return !kept.some(function (g) { return g.files.indexOf(id) >= 0; }); });
      var made = groupFiles(loose.map(function (id) { return all[id].info; })).map(function (g) {
        var ids = g.files.map(function (i) { return loose[i]; });
        return { id: 'g' + (++seq), files: ids, query: queryOf(ids.map(function (id) { return all[id].info; })), results: null, state: 'waiting', choice: null, confirmed: false, text: '' };
      });
      filesRef.current = all; groupsRef.current = kept.concat(made);   // searchAll reads them before the next render
      setFiles(all);
      setGroups(groupsRef.current);
      setReading(false);
      searchAll();
    }

    // ── automatic analysis: every record gets its release without Gio when it is sure (verifyRelease) ──
    // One record at a time: Discogs allows ~60 requests a minute; a busy answer waits and tries the same record again.
    var releases = useRef({});   // Discogs id → the discogs-lookup answer, read once (the import reuses it)
    async function lookup(id) {
      if (!releases.current[id]) { releases.current[id] = await invoke('discogs-lookup', { releaseId: Number(id) }); await sleep(1100); }
      return releases.current[id];
    }
    function resultOf(d) {
      return { id: d.releaseId, title: (d.artist || '') + ' – ' + (d.title || ''), uri: 'https://www.discogs.com/release/' + d.releaseId,
        meta: [d.label, d.catNo, d.year, d.country, ((d.format || {}).descriptions || []).slice(0, 2).join(', ')].filter(Boolean).join(' · ') };
    }
    async function searchAll() {
      if (searching.current) return;
      searching.current = true;
      try {
        for (;;) {
          var g = groupsRef.current.filter(function (x) { return x.state === 'waiting'; })[0];
          if (!g) break;
          try { await analyse(g); }
          catch (e) {
            if (/busy|429|too many/i.test(e.message)) { patchGroup(g.id, { state: 'waiting' }); await sleep(30000); continue; }
            patchGroup(g.id, { state: 'doubt', results: [], choice: 'tags', reasons: ['Discogs did not answer: ' + e.message] });
          }
        }
      } finally { searching.current = false; }
    }
    async function analyse(g) {
      patchGroup(g.id, { state: 'searching' });
      var infos = g.files.map(function (id) { return filesRef.current[id].info; }), q = g.query;
      var tagged = infos.map(function (x) { return x.discogsId; }).filter(Boolean)[0];
      if (tagged) {   // the release id written in the tags: nothing to guess
        var t = await lookup(tagged);
        return accept(g, String(tagged), [resultOf(t)], 'Discogs id in the tags');
      }
      // searches from the most precise to the loosest; after each one the most likely new releases are read in full
      // and checked against the files, until one is sure (at most 6 read per record)
      var stemmed = q.title, searches = [{ fields: q }];
      [[q.label, stemmed], [q.artist, stemmed], [stemmed], [q.artist, albumText(infos[0].album, true)]].forEach(function (w) {
        var t = w.filter(Boolean).join(' ').trim();
        if (t.length >= 3 && !searches.some(function (x) { return x.query === t; })) searches.push({ query: t });
      });
      var seen = {}, all = [], best = null, read = 0;
      for (var n = 0; n < searches.length && read < 6; n++) {
        var found = (await invoke('discogs-lookup', searches[n])).results || [];
        await sleep(1100);
        found.forEach(function (r) { if (!seen[r.id]) { seen[r.id] = true; all.push(r); } });
        var fresh = found.filter(function (r) { return !r.read; }).sort(function (a, b) { return preScore(b, q, infos) - preScore(a, q, infos); });
        for (var i = 0; i < Math.min(2, fresh.length) && read < 6; i++) {
          fresh[i].read = true; read++;
          var v = verifyRelease(infos, await lookup(fresh[i].id));
          if (!best || v.score > best.v.score) best = { r: fresh[i], v: v };
        }
        if (best && best.v.sure) break;
      }
      var ranked = all.sort(function (a, b) { return (best && b.id === best.r.id) - (best && a.id === best.r.id) || preScore(b, q, infos) - preScore(a, q, infos); });
      if (!ranked.length) return patchGroup(g.id, { state: 'doubt', results: [], choice: 'tags', reasons: ['nothing found on Discogs from the tags'] });
      if (best && best.v.sure) return accept(g, String(best.r.id), ranked, 'every title is a track of it');
      patchGroup(g.id, { state: 'doubt', results: ranked, choice: String((best || { r: ranked[0] }).r.id), reasons: best ? best.v.reasons : ['no release could be read'] });
    }
    // a record matched without Gio: confirmed, merged with a record already on the same release (7" sides)
    function accept(g, choice, results, why) {
      patchGroup(g.id, { state: 'auto', results: results, choice: choice, why: why });
      confirm(Object.assign({}, g, { choice: choice }));
    }
    // a release picked in the search while typing: on top of the list, chosen
    function pickRelease(g, r) {
      patchGroup(g.id, function (cur) {
        return { results: [r].concat((cur.results || []).filter(function (x) { return String(x.id) !== String(r.id); })), choice: String(r.id) };
      });
    }

    function confirm(g) {
      var choice = g.choice;
      setList(function (list) {
        // the same release confirmed twice (A and B side as two records): one record
        var twin = /^\d+$/.test(choice) && list.filter(function (x) { return x.id !== g.id && x.confirmed && !x.imp && x.choice === choice; })[0];
        if (twin) return list.filter(function (x) { return x.id !== g.id; }).map(function (x) {
          return x.id === twin.id ? Object.assign({}, x, { files: x.files.concat(g.files).sort(function (a, b) { return trackOrderOf(a, b); }) }) : x;
        });
        return list.map(function (x) { return x.id === g.id ? Object.assign({}, x, { confirmed: true, choice: choice }) : x; });
      });
    }
    function trackOrderOf(a, b) { var all = filesRef.current; return all[a] && all[b] ? trackOrder(all[a].info, all[b].info) : 0; }
    function skip(g) { patchGroup(g.id, { confirmed: true, choice: 'skip' }); }
    // Change: a confirmed record (by Gio or by the analysis) is on review again
    function change(g) { if (!g.imp || g.imp === 'failed') delete started.current[g.id]; if (!g.imp || g.imp === 'failed') patchGroup(g.id, { confirmed: false, imp: null, note: '', state: 'doubt', reasons: g.reasons || [] }); }
    // a file that is not of this record: a record of its own, searched again
    function split(g, fileId) {
      var files = filesRef.current, info = files[fileId].info;
      setList(function (list) {
        var i = list.findIndex(function (x) { return x.id === g.id; });
        var rest = g.files.filter(function (x) { return x !== fileId; });
        var mine = Object.assign({}, g, { files: rest, query: queryOf(rest.map(function (id) { return files[id].info; })), state: 'waiting', results: null, choice: null, confirmed: false });
        var alone = { id: 'g' + (++seq), files: [fileId], query: queryOf([info]), results: null, state: 'waiting', choice: null, confirmed: false, text: '' };
        return list.slice(0, i).concat([mine, alone], list.slice(i + 1));
      });
      setTimeout(searchAll, 0);
    }

    // ── import ──
    // Every record starts importing as soon as it is matched (Gio 2026-12-25), one at a time, while the review goes on.
    // A record whose files or release are already in the admin is not imported twice (a reload, a second drop).
    useEffect(function () { runImports(); });
    async function runImports() {
      if (importing.current) return;
      importing.current = true;
      try {
        for (;;) {
          var g = groupsRef.current.filter(function (x) { return x.confirmed && x.choice !== 'skip' && !x.imp && !started.current[x.id]; })[0];
          if (!g) break;
          started.current[g.id] = true;
          patchGroup(g.id, { imp: 'working', note: 'importing…' });
          try {
            var names = g.files.map(function (id) { return filesRef.current[id].info.name; });
            var seen = await sb.from('listings').select('sku,import_source').not('import_source', 'is', null);
            var old = (seen.data || []).filter(function (r) { return r.import_source && (r.import_source.files || []).some(function (n) { return names.indexOf(n) >= 0; }); })[0];
            if (old) { patchGroup(g.id, { imp: 'skipped', note: 'already imported as SKU ' + old.sku }); continue; }
            if (/^\d+$/.test(g.choice)) {
              var ex = await sb.from('releases').select('id').eq('discogs_release_id', Number(g.choice)).limit(1);
              if ((ex.data || []).length) { patchGroup(g.id, { imp: 'skipped', note: 'this release is already in the admin' }); continue; }
            }
            var done = await importOne(g, function (t) { patchGroup(g.id, { note: t }); });
            patchGroup(g.id, { imp: 'done', note: done });
          } catch (e) { patchGroup(g.id, { imp: 'failed', note: e.message || String(e) }); }
          loadBatches();
        }
      } finally { importing.current = false; }
    }
    function retryFailed() { setList(function (list) { return list.map(function (x) { if (x.imp !== 'failed') return x; delete started.current[x.id]; return Object.assign({}, x, { imp: null, note: '' }); }); }); }
    async function importOne(g, say) {
      var files = filesRef.current, batch = batchRef.current;
      var fl = g.files.map(function (id) { return files[id]; }), infos = fl.map(function (f) { return f.info; });
      var f = LD.emptyForm(), discogs = /^\d+$/.test(g.choice);
      if (discogs) {
        say('reading the release on Discogs…');
        var d = await lookup(g.choice);
        Object.assign(f, LD.patchFromDiscogs(f, d, null).patch);
      } else {
        // not on Discogs: the tags as they are, one line per file
        var q = queryOf(infos);
        f.lines = infos.map(function (x, i) {
          var artist = x.artist || (i === 0 ? q.artist : '');
          return LD.newLine({ artists: artist && (i === 0 || artist !== infos[0].artist) ? [{ id: null, name: artist }] : [], title: x.title });
        });
        f.label = q.label ? [{ id: null, name: q.label }] : [];
        f.catNo = q.catno || '';
        f.year = infos[0].year || '';
        if (infos.length > 1 && infos[0].album) f.customTitle = [q.artist, infos[0].album].filter(Boolean).join(' - ');
      }
      if (!f.format) f.format = guessFormat(infos, f.lines);
      Object.assign(f, fakeCopy(f.format));
      f.section = 'sale';
      // samples: each file on its track
      var lines = f.lines.map(function (l, i) { return { title: l.title, position: (d && LD.positionsOf(d)[i]) || '' }; });
      var at = discogs ? matchTracks(infos, lines) : infos.map(function (x, i) { return i; });
      var samples = [];
      for (var i = 0; i < fl.length; i++) {
        say('sample ' + (i + 1) + ' of ' + fl.length + '…');
        var key;
        // as it is, not converted to 128 kbps nor levelled (Gio 2026-12-25: test records, the original MP3 is fine)
        try { key = await A.upload('sample', fl[i].file.type === 'audio/mpeg' ? fl[i].file : new Blob([fl[i].file], { type: 'audio/mpeg' })); }
        catch (e) { throw new Error('sample ' + fl[i].file.name + ' (' + (fl[i].file.size / 1048576).toFixed(1) + ' MB): ' + e.message); }
        samples.push({ id: 's' + (++seq), key: key, line: at[i] === null ? null : at[i] + 1, title: at[i] === null ? infos[i].title : '' });
      }
      // in track order: the shop's player follows it
      f.samples = samples.slice().sort(function (a, b) { return (a.line || 999) - (b.line || 999); });
      var pic = fl.map(function (x) { return x.tags.picture; }).filter(Boolean)[0];
      if (pic) {
        say('photo…');
        var photo = new File([pic.data], 'cover.' + (pic.mime === 'image/png' ? 'png' : 'jpg'), { type: pic.mime });
        try { f.images = [{ id: 'i1', key: await A.uploadPhoto(photo) }]; }
        catch (e) { throw new Error('cover photo: ' + e.message); }
      }
      say('saving…');
      var payload = LD.payloadOf(f, 'available');
      var res = await sb.rpc('admin_save_listing', { payload: payload }), asDraft = false;
      if (res.error && /incomplete draft/.test(res.error.message)) {
        asDraft = res.error.message;
        res = await sb.rpc('admin_save_listing', { payload: LD.payloadOf(f, 'draft') });
      }
      if (res.error) throw new Error(res.error.message);
      await LD.saveCredits(function (n, a) { return sb.rpc(n, a); }, res.data, payload);
      var mark = await sb.from('listings').update({ import_source: { tool: 'test-import', batch: batch.trim(), files: infos.map(function (x) { return x.name; }), imported_at: new Date().toISOString() } })
        .eq('id', res.data.listing_id);
      if (mark.error) throw new Error('saved as SKU ' + res.data.sku + ' but not marked with the batch: ' + mark.error.message + '. Delete it by hand.');
      var loose = at.filter(function (x) { return x === null; }).length;
      var tracks = infos.map(function (x, i) { return (at[i] === null ? 'extra' : lines[at[i]].position || 'line ' + (at[i] + 1)) + ' ← ' + x.name; }).join('; ');
      return 'SKU ' + res.data.sku + (asDraft ? ', saved as a draft (' + asDraft.replace(/^.*add the /, 'missing ').replace(/ before publishing$/, '') + ')' : ', live') +
        (loose ? ', ' + plural(loose, 'file') + ' not matched to a track (additional samples)' : '') + (pic ? '' : ', no cover in the tags') + '. ' + tracks;
    }

    // ── delete a batch ──
    async function exportBatch(b) {
      var rel = b.rows.map(function (r) { return r.release_id; });
      var res = await sb.from('play_answers').select('game,subject,answer');
      if (res.error) throw new Error(res.error.message);
      var answers = {}, shelves = { list: [] };
      res.data.forEach(function (a) {
        if (a.game === 'quiz_def' && a.subject === 'shelves') shelves = (SH ? SH.clean(a.answer) : a.answer) || shelves;
        if (rel.indexOf(a.subject) >= 0) (answers[a.subject] = answers[a.subject] || {})[a.game] = a.answer;
      });
      function shelfPath(place) {
        if (!place) return '';
        var names = [], id = place.sub || place.shelf, guard = 0;
        while (id && guard++ < 50) {
          var s = shelves.list.filter(function (x) { return x.id === id; })[0];
          if (!s) break;
          names.unshift(s.name); id = s.parent;
        }
        return names.join(' / ');
      }
      var cell = function (v) { var s = String(v === null || v === undefined ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
      var lines = [['sku', 'record', 'discogs', 'genres', 'tags', 'shelf', 'other answers', 'files'].join(',')];
      b.rows.forEach(function (r) {
        var rl = r.release || {}, ls = (rl.lines || []).slice().sort(function (x, y) { return x.position - y.position; });
        var a = answers[r.release_id] || {}, other = Object.assign({}, a); delete other.shelf;
        lines.push([r.sku, ls[0] ? [ls[0].artist, ls[0].title].filter(Boolean).join(' - ') : '',
          rl.discogs_release_id ? 'https://www.discogs.com/release/' + rl.discogs_release_id : '', (rl.genres || []).join('; '),
          (rl.tag_rows || []).map(function (t) { return t.tag && t.tag.name; }).filter(Boolean).join('; '), shelfPath(a.shelf),
          Object.keys(other).length ? JSON.stringify(other) : '', ((r.import_source || {}).files || []).join('; ')].map(cell).join(','));
      });
      var url = URL.createObjectURL(new Blob([lines.join('\n') + '\n'], { type: 'text/csv' }));
      var link = document.createElement('a');
      link.href = url; link.download = b.batch + '-categories.csv';
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
    }
    async function deleteBatch(b) {
      try {
        await exportBatch(b);
        var ids = b.rows.map(function (r) { return r.id; }), gone = 0, kept = 0;
        for (var i = 0; i < ids.length; i += 50) {
          var res = await sb.rpc('admin_delete_listings', { p_ids: ids.slice(i, i + 50) });
          if (res.error) throw new Error(res.error.message);
          gone += res.data.deleted.length; kept += res.data.skipped.length;
        }
        A.toast(plural(gone, 'test record') + ' deleted' + (kept ? ', ' + kept + ' kept (ordered or in checkout)' : '') + '. The CSV is in your downloads.');
      } catch (e) { setError('Delete failed: ' + e.message); }
      setDel(null);
      loadBatches();
    }

    // ── render ──
    var head = h('div', { className: 'admin-dashboard__head' }, h('h1', { className: 'label-extra-large' }, 'Test import'));
    var intro = h('p', { className: 'body-medium' },
      'Temporary tool (decision 0265): MP3s become test listings on the staging shop, with a made-up price and grading. Records are matched to Discogs automatically; you check only the doubtful ones. ',
      'marked with the batch below so they can be deleted together. Not for real records.');
    var confirmedCount = groups.filter(function (x) { return x.confirmed && x.choice !== 'skip'; }).length;
    var g = groups[cur];
    var review = null;
    var status = groups.length ? h('p', { className: 'body-medium', role: 'status' },
      plural(groups.length, 'record') + ' from ' + plural(Object.keys(files).length, 'file') + ': ' +
      [autos ? autos + ' matched automatically' : '', doubts ? doubts + ' to check' : '', pending ? pending + ' still being analysed…' : ''].filter(Boolean).join(', ').replace(/^$/, 'all matched') + '.') : null;
    if (g) {
      var options = (g.results || []).map(function (r) {
        return h(Z.Radio, { key: r.id, value: String(r.id), label: h('span', null, r.title, ' · ', h('span', { className: 'body-small' }, r.meta || ''), ' · ',
          h('a', { href: r.uri, target: '_blank', rel: 'noopener' }, 'Discogs ↗')) });
      });
      options.push(h(Z.Radio, { key: 'tags', value: 'tags', label: 'Not on Discogs: use the tags as they are' }));
      var pick = function (r) { pickRelease(g, r); };
      review = h('section', { className: 'admin-dashboard__section', 'aria-labelledby': 'ti-review' },
        h('h2', { id: 'ti-review', className: 'label-large' }, 'To check (' + doubts + ' left): ' + recordName(g, files)),
        (g.reasons || []).length ? h('p', { className: 'body-medium' }, 'Not sure because ' + g.reasons.join('; ') + '.') : null,
        h('ul', { className: 'body-medium' }, g.files.map(function (id) {
          var x = files[id].info;
          return h('li', { key: id }, [x.position || x.track, [x.artist, x.title].filter(Boolean).join(' – ')].filter(Boolean).join('. '),
            h('span', { className: 'body-small' }, ' · ' + [x.album, x.label, x.catno, x.year].filter(Boolean).join(' · ') + ' · ' + x.name + (x.hasPicture ? ' · cover' : '')),
            ' ', g.files.length > 1 ? h(Z.Button, { hierarchy: 'secondary', size: 'extra-small', onClick: function () { split(g, id); } }, 'Not this record') : null);
        })),
        h(Z.RadioGroup, { legend: (g.results || []).length ? 'Which release is it?' : 'Nothing found. Search below or use the tags.',
          value: g.choice || '', onValueChange: function (v) { patchGroup(g.id, { choice: v }); } }, options),
        // search while typing, as in Create listing (decision 0156)
        h('div', { className: 'admin-picker admin-content__form' },
          h(Z.Input, Object.assign({ id: 'ti-discogs', label: 'Search Discogs', variant: 'search', placeholder: 'Artist – title, or release link', value: g.text || '',
            clearLabel: 'Clear search', onClear: function () { patchGroup(g.id, { text: '' }); search.close(); } },
            search.inputProps(pick),
            { onChange: function (e) { patchGroup(g.id, { text: e.target.value }); search.search(e.target.value); } })),
          search.list(pick)),
        h('div', { className: 'admin-bulk__actions' },
          h(Z.Button, { hierarchy: 'secondary', onClick: function () { skip(g); } }, 'Skip record'),
          h(Z.Button, { hierarchy: 'primary', disabled: !g.choice, onClick: function () { confirm(g); } }, 'Confirm')));
    }
    var confirmed = groups.filter(function (x) { return x.confirmed; });
    var failed = confirmed.filter(function (x) { return x.imp === 'failed'; }).length;
    var left = confirmed.filter(function (x) { return x.choice !== 'skip' && (!x.imp || x.imp === 'working'); }).length;
    var summary = confirmed.length ? h('section', { className: 'admin-dashboard__section' },
      h('h2', { className: 'label-large' }, left ? 'Matched · importing into ' + batch + ', ' + left + ' to go' : 'Matched · imported into ' + batch),
      h('ul', { className: 'body-medium' }, confirmed.map(function (x) {
        var r = (x.results || []).filter(function (y) { return String(y.id) === x.choice; })[0];
        return h('li', { key: x.id }, recordName(x, files) + ' (' + plural(x.files.length, 'file') + ') → ',
          x.choice === 'skip' ? 'skipped' : x.choice === 'tags' ? 'the tags, not on Discogs' : r ? h('a', { href: r.uri, target: '_blank', rel: 'noopener' }, r.title + (r.meta ? ' · ' + r.meta : '')) : 'Discogs ' + x.choice,
          h('span', { className: 'body-small' }, x.state === 'auto' ? ' · automatic' : ' · by you'),
          x.choice !== 'skip' ? h('span', { className: x.imp === 'failed' ? 'body-small admin-status--error' : 'body-small' }, ' · ' + (x.imp ? x.note : 'waiting to import')) : null, ' ',
          !x.imp || x.imp === 'failed' ? h(Z.Button, { hierarchy: 'secondary', size: 'extra-small', onClick: function () { change(x); } }, 'Change') : null);
      })),
      failed ? h('div', null, h(Z.Button, { hierarchy: 'primary', onClick: retryFailed }, 'Retry ' + plural(failed, 'failed record'))) : null) : null;
    var batchField = h('div', { className: 'admin-content__form' },
      h(Z.Input, { label: 'Batch', value: batch, disabled: confirmed.some(function (x) { return x.imp; }), onChange: function (e) { setBatch(e.target.value); } }));
    var batchBox = h('section', { className: 'admin-dashboard__section' },
      h('h2', { className: 'label-large' }, 'Batches'),
      batches === null ? h('p', { className: 'body-medium' }, 'Loading…')
        : !batches.length ? h('p', { className: 'body-medium' }, 'No test batch in the admin.')
        : h('ul', { className: 'body-medium' }, batches.map(function (b) {
            return h('li', { key: b.batch }, b.batch + ' · ' + plural(b.rows.length, 'record') + ' ',
              h(Z.Button, { hierarchy: 'secondary', size: 'extra-small', onClick: function () { exportBatch(b).catch(function (e) { setError(e.message); }); } }, 'Download categories'), ' ',
              h(Z.Button, { hierarchy: 'secondary', size: 'extra-small', onClick: function () { setDel(b); } }, 'Delete batch'));
          })));
    var dialog = h(Z.Dialog, { open: !!del, title: del ? 'Delete ' + plural(del.rows.length, 'test record') + '?' : '', confirmLabel: del ? 'Delete ' + plural(del.rows.length, 'record') : '',
        onCancel: function () { setDel(null); }, onConfirm: function () { deleteBatch(del); } },
      h('p', null, del ? 'Batch ' + del.batch + ': listings, photos and samples. A CSV with their genres, tags and shelf downloads first.' : ''));

    return h('div', { className: 'admin-dashboard' }, head, intro,
      error ? h('p', { className: 'body-medium admin-status--error', role: 'alert' }, error) : null,
      !doubts ? h(Z.DropZone, { label: reading ? 'Reading the tags…' : 'Choose MP3s', accept: '.mp3,audio/mpeg', multiple: true, disabled: reading,
        onFiles: onFiles,
        onDrop: function (e) { e.preventDefault(); if (!reading) filesOfDrop(e.dataTransfer).then(onFiles); } }) : null,
      batchField, status, review, summary, batchBox, dialog);
  }

  // a crash shows its message instead of a white admin (Gio 2026-12-25)
  function Guard(props) { React.Component.call(this, props); this.state = { error: null }; }
  Guard.prototype = Object.create(React.Component.prototype);
  Guard.getDerivedStateFromError = function (error) { return { error: error }; };
  Guard.prototype.componentDidCatch = function (error, info) { console.error('test-import', error, info && info.componentStack); };
  Guard.prototype.render = function () {
    var self = this, e = this.state.error;
    if (!e) return h(Page, this.props);
    return h('div', { className: 'admin-dashboard' },
      h('p', { className: 'body-medium admin-status--error', role: 'alert' }, 'Test import stopped: ' + (e.message || String(e)) + '. Records already imported are kept; drop the folder again to go on.'),
      h('div', null, h(root.Highmuzik.Button, { hierarchy: 'primary', onClick: function () { self.setState({ error: null }); } }, 'Start again')));
  };

  root.HighmuzikTestImport = { Page: Guard, logic: logic };
})(typeof window !== 'undefined' ? window : globalThis);
