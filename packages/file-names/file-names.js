/* packages/file-names/file-names.js — the file names of a listing's scans and clips (decision 0136).
   ONE rule for every place that names files: the admin (Edit listing → File names) and the Edge Function
   scan-targets that the macOS Scanner reads (decision 0138). The Scanner never builds a name itself.
   No dependencies, no DOM. CommonJS (build, tests), classic script (window.HighmuzikFileNames), Deno via globalThis.

   name  = <sku>_<role>_<slug> (+ the extension the file already has)
   role  = 1 label A, 2 label B, 3 other photos (then 4, 5… in gallery order); a1, b1… = the Discogs position of a
           line (a / b by line order when the listing has no release positions)
   slug  = what is in the file, for Gio in Finder only, never read by a parser: artist + title of the line (labels:
           the main line of that side; other photos: line 1). ASCII, lowercase, hyphens, & → and, ≤ 60 chars cut at
           a hyphen. A line without its own artist takes line 1's.
   lines = [{ artist, title }] in line order; artist = the credit as printed (release_lines.artist in the DB).
   positions = the Discogs positions by line ("A1", "B"…), [] = none, null = not read yet (clip rows left out). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HighmuzikFileNames = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function fileSlug(text) {
    var s = String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (s.length > 60) { s = s.slice(0, 60); var cut = s.lastIndexOf('-'); if (cut > 30) s = s.slice(0, cut); s = s.replace(/-+$/, ''); }
    return s;
  }

  function text(v) { return String(v || '').trim(); }

  function lineSlug(lines, i) {
    var l = lines[i]; if (!l) return '';
    var artist = text(l.artist) || (i > 0 && lines[0] ? text(lines[0].artist) : '');
    return fileSlug([artist, text(l.title)].filter(Boolean).join(' '));
  }

  // [{ key, role, name }]: Label A, Label B, Other photos, then one row per line with a clip role
  function fileNames(sku, lines, positions) {
    lines = lines || [];
    function name(role, slug) { return [sku, role, slug].filter(Boolean).join('_'); }
    // "A1", "a-1", "A.1" → a1; numbers only ("1", "2", releases with no sides) give no side
    var pos = (positions || []).map(function (p) {
      var q = String(p || '').replace(/[^a-z0-9]/gi, '');
      return /^[a-z]{1,2}\d{0,2}$/i.test(q) ? q.toLowerCase() : '';
    });
    // no position names a side (e.g. Discogs tracklist 1, 2): line order, as when there is no release (Gio 2026-11-23)
    if (pos.length && pos.every(function (p) { return !p; })) pos = [];
    function sideLine(side, fallback) {
      var i = pos.findIndex(function (p) { return p.charAt(0) === side; });
      return i >= 0 ? i : lines[fallback] ? fallback : 0;
    }
    var rows = [
      { key: 'label-a', role: 'Label A', name: name('1', lineSlug(lines, sideLine('a', 0))) },
      { key: 'label-b', role: 'Label B', name: name('2', lineSlug(lines, sideLine('b', 1))) },
      { key: 'photos', role: 'Other photos (then _4, _5…)', name: name('3', lineSlug(lines, 0)) }
    ];
    if (positions === null) return rows;
    lines.forEach(function (l, i) {
      var role = pos[i] || (pos.length ? '' : i === 0 ? 'a' : i === 1 ? 'b' : '');
      if (role) rows.push({ key: 'line-' + i, role: role.toUpperCase(), name: name(role, lineSlug(lines, i)) });
    });
    return rows;
  }

  // the image name for any photo role (1, 2, 3, 4…), as the Scanner's slots need it
  function imageName(sku, lines, positions, role) {
    var rows = fileNames(sku, lines, positions || []);
    if (role === 1) return rows[0].name;
    if (role === 2) return rows[1].name;
    return [sku, String(role), lineSlug(lines || [], 0)].filter(Boolean).join('_');
  }

  // ── Rips (Scanner Archive, decision 0218): Gio's own records, never the shop ─────────────────────────────
  // name = "Artist - Title [LABEL FORMAT]" of a line (Gio 2026-12-08); labels A / B = the line of that side, other
  // photos = side A's name + " (3)", " (4)"…; a name already used in the record gets " (2)"; copy > 1 adds " (copy)"
  // to every name (a second copy of a record). Only / and : are taken out (macOS); the " of 7" stays.
  var RIP_LABEL_UPPERCASE = true;   // false = the label as Discogs writes it
  function ripText(v) { return String(v || '').replace(/[\/:]/g, '-').replace(/[\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim(); }

  // record = { artist, title, label, format }; returns { images: [{ role, name }], clips: [{ line, role, name }] }
  function ripNames(record, lines, positions, roles, copy) {
    record = record || {}; lines = lines || [];
    var label = ripText(record.label); if (RIP_LABEL_UPPERCASE) label = label.toUpperCase();
    var tag = [label, ripText(record.format)].filter(Boolean).join(' ');
    var firstArtist = text(lines[0] && lines[0].artist) || text(record.artist);
    var tail = copy > 1 ? ' (' + copy + ')' : '';
    function lineName(i) {
      var l = lines[i] || {};
      var s = ripText([text(l.artist) || firstArtist, text(l.title) || text(record.title)].filter(Boolean).join(' - ')) || 'Untitled';
      if (s.length > 180) s = s.slice(0, 180).trim();
      return tag ? s + ' [' + tag + ']' : s;
    }
    function unique(name, used) {
      var n = name, k = 2;
      while (used[n]) { n = name + ' (' + k + ')'; k++; }
      used[n] = true; return n;
    }
    // the side of each line, as fileNames reads positions
    var pos = (positions || []).map(function (p) {
      var q = String(p || '').replace(/[^a-z0-9]/gi, '');
      return /^[a-z]{1,2}\d{0,2}$/i.test(q) ? q.toLowerCase() : '';
    });
    if (pos.length && pos.every(function (p) { return !p; })) pos = [];
    function sideLine(side, fallback) {
      var i = pos.findIndex(function (p) { return p.charAt(0) === side; });
      return i >= 0 ? i : lines[fallback] ? fallback : 0;
    }
    var usedImages = {}, images = [];
    var a = lineName(sideLine('a', 0));
    for (var r = 1; r <= Math.max(3, roles || 3); r++) {
      var base = r === 1 ? a : r === 2 ? lineName(sideLine('b', 1)) : a + ' (' + r + ')';
      images.push({ role: r, name: unique(base, usedImages) + tail });
    }
    var usedClips = {}, clips = [];
    fileNames('', lines, positions || []).forEach(function (row) {
      if (row.key.indexOf('line-') !== 0) return;
      var i = Number(row.key.slice(5));
      clips.push({ line: i, role: row.role, name: unique(lineName(i), usedClips) + tail });
    });
    return { images: images, clips: clips };
  }

  return { fileSlug: fileSlug, lineSlug: lineSlug, fileNames: fileNames, imageName: imageName, ripNames: ripNames };
});
