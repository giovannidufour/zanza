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
    var fmt = own && String(tags.album || '').match(FORMAT_END);
    if (fmt) {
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
      hasPicture: !!tags.picture
    };
  }

  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/\((.*?)\)|\[(.*?)\]/g, ' ').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
  }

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
  function groupFiles(files) {
    var by = {}, out = [];
    files.forEach(function (f, i) {
      var k = groupKey(f);
      if (k && by[k]) { by[k].files.push(i); return; }
      var g = { key: k || 'file:' + i, files: [i] };
      if (k) by[k] = g;
      out.push(g);
    });
    out.forEach(function (g) { g.files.sort(function (a, b) { return trackOrder(files[a], files[b]); }); });
    return out;
  }

  // what to ask Discogs for a record: the album when it has one (an LP), else the title of its first file
  function queryOf(files) {
    var f = files[0], many = files.length > 1;
    var artists = files.map(function (x) { return x.albumArtist || x.artist; }).filter(Boolean);
    var same = artists.every(function (a) { return norm(a) === norm(artists[0]); });
    return { artist: same ? artists[0] || '' : 'Various', title: f.album || (many ? '' : f.title) || f.title, label: f.label, catno: f.catno };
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
    files.forEach(function (f, i) { lines.forEach(function (l, j) { var s = similarity(f.title, l.title); if (s >= 0.6) pairs.push([s, i, j]); }); });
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
    var matched = files.filter(function (f) { return tracks.some(function (t) { return similarity(f.title, t.title) >= 0.6; }); }).length;
    var coverage = files.length ? matched / files.length : 0;
    var artists = files.map(function (f) { return f.albumArtist || f.artist; }).filter(Boolean);
    var theirs = [d.artist].concat(tracks.map(function (t) { return t.artist; })).filter(Boolean);
    var artistOk = !artists.length || /^various/i.test(d.artist || '') || artists.some(function (a) {
      return theirs.some(function (r) { return similarity(a, r) >= 0.6 || compact(r).indexOf(compact(a)) >= 0 || compact(a).indexOf(compact(r)) >= 0; });
    });
    var label = files.map(function (f) { return f.label; }).filter(Boolean)[0], catno = files.map(function (f) { return f.catno; }).filter(Boolean)[0];
    var catnoOk = !!(catno && d.catNo && compact(catno) === compact(d.catNo));
    var labelOk = label ? catnoOk || similarity(label, d.label) >= 0.5 || compact(d.label || '').indexOf(compact(label)) >= 0 : null;
    var sizeOk = tracks.length >= files.length;
    var reasons = [];
    if (coverage < 1) reasons.push((files.length - matched) + ' of ' + files.length + ' titles are not tracks of this release');
    if (!artistOk) reasons.push('the artist is different (' + (d.artist || '?') + ')');
    if (labelOk === false) reasons.push('the label is different (' + (d.label || '?') + ' instead of ' + label + ')');
    if (!sizeOk) reasons.push('the release has fewer tracks (' + tracks.length + ') than files (' + files.length + ')');
    return { score: coverage * 0.5 + (artistOk ? 0.3 : 0) + (labelOk === null ? 0.1 : labelOk ? 0.15 : 0) + (catnoOk ? 0.1 : 0) + (sizeOk ? 0.05 : 0),
             sure: coverage === 1 && artistOk && labelOk !== false && sizeOk, precise: catnoOk, reasons: reasons };
  }
  // a search result ("Artist – Title") against what the tags say, to choose which results to read in full
  function preScore(r, q, files) {
    var t = String(r.title || ''), best = 0;
    [q.title].concat(files.map(function (f) { return f.title; })).forEach(function (x) { best = Math.max(best, similarity(t, x), similarity(t, q.artist + ' ' + x)); });
    return best + (q.artist && norm(t).indexOf(norm(q.artist)) >= 0 ? 0.5 : 0) + (q.catno && compact(r.meta).indexOf(compact(q.catno)) >= 0 ? 1 : 0);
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
    queryOf: queryOf, matchTracks: matchTracks, verifyRelease: verifyRelease, preScore: preScore, similarity: similarity, fakeCopy: fakeCopy, guessFormat: guessFormat, norm: norm };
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
    var q = queryOf(g.files.map(function (id) { return files[id].info; }));
    return [q.artist, q.title].filter(Boolean).join(' – ') || files[g.files[0]].info.name;
  }

  function Page() {
    var A = root.HighmuzikAdmin, sb = A.sb, invoke = A.invoke;
    var bs = useState('TEST-' + today()), batch = bs[0], setBatch = bs[1];
    var fs = useState({}), files = fs[0], setFiles = fs[1];          // id → { file, tags, info }
    var gs = useState([]), groups = gs[0], setGroups = gs[1];         // records: { id, files: [ids], query, results, state, choice, confirmed, text }
    var rs = useState(false), reading = rs[0], setReading = rs[1];
    var ls = useState(null), log = ls[0], setLog = ls[1];            // import: [{ name, state, note }]
    var ks = useState(null), batches = ks[0], setBatches = ks[1];    // [{ batch, rows }]
    var ds = useState(null), del = ds[0], setDel = ds[1];            // the batch whose Delete is being confirmed
    var es = useState(null), error = es[0], setError = es[1];
    var groupsRef = useRef(groups); groupsRef.current = groups;
    var filesRef = useRef(files); filesRef.current = files;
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
      var all = Object.assign({}, files);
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
      // proposals: the tags' fields, then plain words when they find nothing
      var results = (await invoke('discogs-lookup', { fields: q })).results || [];
      await sleep(1100);
      var words = [[q.artist, infos[0].title], [q.artist, q.title], [infos[0].title]].map(function (w) { return w.filter(Boolean).join(' '); });
      for (var w = 0; !results.length && w < words.length; w++) {
        if (words[w].length < 3) continue;
        results = (await invoke('discogs-lookup', { query: words[w] })).results || [];
        await sleep(1100);
      }
      if (!results.length) return patchGroup(g.id, { state: 'doubt', results: [], choice: 'tags', reasons: ['Nothing found on Discogs from the tags'] });
      // read the most likely three in full and check them against the files
      var ranked = results.slice().sort(function (a, b) { return preScore(b, q, infos) - preScore(a, q, infos); });
      var best = null;
      for (var i = 0; i < Math.min(3, ranked.length); i++) {
        var v = verifyRelease(infos, await lookup(ranked[i].id));
        if (!best || v.score > best.v.score) best = { r: ranked[i], v: v };
        if (v.sure && v.precise) break;   // catalogue number and every title: no need to read more
      }
      if (best.v.sure) return accept(g, String(best.r.id), ranked, 'every title is a track of it');
      patchGroup(g.id, { state: 'doubt', results: ranked, choice: String(best.r.id), reasons: best.v.reasons });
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
        var twin = /^\d+$/.test(choice) && list.filter(function (x) { return x.id !== g.id && x.confirmed && x.choice === choice; })[0];
        if (twin) return list.filter(function (x) { return x.id !== g.id; }).map(function (x) {
          return x.id === twin.id ? Object.assign({}, x, { files: x.files.concat(g.files).sort(function (a, b) { return trackOrderOf(a, b); }) }) : x;
        });
        return list.map(function (x) { return x.id === g.id ? Object.assign({}, x, { confirmed: true, choice: choice }) : x; });
      });
    }
    function trackOrderOf(a, b) { return trackOrder(files[a].info, files[b].info); }
    function skip(g) { patchGroup(g.id, { confirmed: true, choice: 'skip' }); }
    // Change: a confirmed record (by Gio or by the analysis) is on review again
    function change(g) { patchGroup(g.id, { confirmed: false, state: 'doubt', reasons: g.reasons || [] }); }
    // a file that is not of this record: a record of its own, searched again
    function split(g, fileId) {
      var info = files[fileId].info;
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
    // only: the ids of the records to import again (Retry the failed ones); the matches stay as they are
    async function importAll(only) {
      var todo = groups.filter(function (g) { return g.confirmed && g.choice !== 'skip' && (!only || only.indexOf(g.id) >= 0); });
      var rows = todo.map(function (g) { return { id: g.id, name: recordName(g, files), state: 'waiting', note: '' }; });
      setLog(rows);
      function note(i, state, text) { rows = rows.map(function (r, j) { return j === i ? Object.assign({}, r, { state: state, note: text || '' }) : r; }); setLog(rows); }
      var ids = todo.map(function (g) { return g.choice; }).filter(function (c) { return /^\d+$/.test(c); }).map(Number);
      var known = {};
      if (ids.length) {
        var ex = await sb.from('releases').select('discogs_release_id').in('discogs_release_id', ids);
        (ex.data || []).forEach(function (r) { known[r.discogs_release_id] = true; });
      }
      for (var i = 0; i < todo.length; i++) {
        var g = todo[i];
        if (known[g.choice]) { note(i, 'skipped', 'already in the admin: this release is a real copy'); continue; }
        try { note(i, 'working', 'importing…'); note(i, 'done', await importOne(g, function (t) { note(i, 'working', t); })); }
        catch (e) { note(i, 'failed', e.message || String(e)); }
      }
      loadBatches();
    }
    async function importOne(g, say) {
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
    var status = groups.length && !log ? h('p', { className: 'body-medium', role: 'status' },
      plural(groups.length, 'record') + ' from ' + plural(Object.keys(files).length, 'file') + ': ' +
      [autos ? autos + ' matched automatically' : '', doubts ? doubts + ' to check' : '', pending ? pending + ' still being analysed…' : ''].filter(Boolean).join(', ') + '.') : null;
    if (g && !log) {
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
    var ready = groups.length > 0 && !log && !doubts;
    var confirmed = groups.filter(function (x) { return x.confirmed; });
    var summary = confirmed.length && !log ? h('section', { className: 'admin-dashboard__section' },
      h('h2', { className: 'label-large' }, 'Matched'),
      h('ul', { className: 'body-medium' }, confirmed.map(function (x) {
        var r = (x.results || []).filter(function (y) { return String(y.id) === x.choice; })[0];
        return h('li', { key: x.id }, recordName(x, files) + ' (' + plural(x.files.length, 'file') + ') → ',
          x.choice === 'skip' ? 'skipped' : x.choice === 'tags' ? 'the tags, not on Discogs' : r ? h('a', { href: r.uri, target: '_blank', rel: 'noopener' }, r.title + (r.meta ? ' · ' + r.meta : '')) : 'Discogs ' + x.choice,
          h('span', { className: 'body-small' }, x.state === 'auto' ? ' · automatic' + (x.why ? ': ' + x.why : '') : ' · by you'), ' ',
          h(Z.Button, { hierarchy: 'secondary', size: 'extra-small', onClick: function () { change(x); } }, 'Change'));
      }))) : null;
    var importBox = ready ? h('section', { className: 'admin-dashboard__section' },
      h('h2', { className: 'label-large' }, pending ? 'Analysing… ' + plural(confirmedCount, 'record') + ' ready so far' : 'Ready: ' + plural(confirmedCount, 'record')),
      h('div', { className: 'admin-content__form' },
        h(Z.Input, { label: 'Batch', value: batch, onChange: function (e) { setBatch(e.target.value); } })),
      h('div', null, h(Z.Button, { hierarchy: 'primary', disabled: !!pending || !confirmedCount || !batch.trim(), onClick: function () { importAll(); } }, 'Import ' + plural(confirmedCount, 'record')))) : null;
    var logBox = log ? h('section', { className: 'admin-dashboard__section' },
      h('h2', { className: 'label-large' }, 'Import into ' + batch),
      h('ol', { className: 'body-medium' }, log.map(function (r) {
        return h('li', { key: r.id }, r.name + ': ', h('span', { className: r.state === 'failed' ? 'admin-status--error' : undefined }, r.state === 'waiting' ? 'waiting' : r.note));
      })),
      log.every(function (r) { return r.state !== 'waiting' && r.state !== 'working'; })
        ? h('div', { className: 'admin-bulk__actions' },
            log.some(function (r) { return r.state === 'failed'; })
              ? h(Z.Button, { hierarchy: 'primary', onClick: function () { importAll(log.filter(function (r) { return r.state === 'failed'; }).map(function (r) { return r.id; })); } },
                  'Retry ' + plural(log.filter(function (r) { return r.state === 'failed'; }).length, 'failed record')) : null,
            h(Z.Button, { hierarchy: 'secondary', onClick: function () { setLog(null); setGroups([]); setFiles({}); } }, 'Import more')) : null) : null;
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
      !log && !doubts ? h(Z.DropZone, { label: reading ? 'Reading the tags…' : 'Choose MP3s', accept: '.mp3,audio/mpeg', multiple: true, disabled: reading,
        onFiles: onFiles,
        onDrop: function (e) { e.preventDefault(); if (!reading) filesOfDrop(e.dataTransfer).then(onFiles); } }) : null,
      status, review, importBox, summary, logBox, batchBox, dialog);
  }

  root.HighmuzikTestImport = { Page: Page, logic: logic };
})(typeof window !== 'undefined' ? window : globalThis);
