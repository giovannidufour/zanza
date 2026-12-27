/* packages/taxonomy/shelves.js — the shelves of admin → Play → Which shelf (decision 0256).
   Gio files records the way he does at home: shelves he names himself, laid out on up to three rows, and records
   he puts on them. Nothing here is a list to pick from and nothing changes the shop.
   · the shelves (play_answers, game 'quiz_def', subject 'shelves'): { n, list: [{ id, name, row, parent? }] }
     row = 0, 1 or 2; the order inside a row is the order in the list.
     A sub-shelf (decision 0258) is a shelf with `parent` = the id of the shelf it is in: the same thing one level
     down, with its own three rows. A sub-shelf can hold sub-shelves in turn, with no limit (decision 0262).
   · a record on a shelf (play_answers, game 'shelf', subject = release id): { shelf: <shelf id>, sub?: <sub-shelf id> }
     `shelf` is the shelf on the board, `sub` the sub-shelf the record is in, at any depth under that shelf (the
     deepest one: the record then counts for every shelf above it). One place per record, as with the real thing.
     A row that names no shelf of the list counts as not placed; a `sub` that is not under that shelf counts as none.
   No DOM. CommonJS (tests), classic script (window.HighmuzikShelves). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HighmuzikShelves = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var ROWS = 3;      // rows of shelves always on the board; there are as many more as he fills (decision 0263)
  var TRAY = 7;      // records drawn from the crate at a time

  // what a shelf is for the shop's taxonomy (decision 0274): a container only groups, a genre and a tag are labels a
  // record gets. Stored on the shelf as `kind` only when it is not the default (genre).
  var KINDS = ['container', 'genre', 'tag'];
  var KIND_DEFAULT = 'genre';
  function kindOf(s) { return s && KINDS.indexOf(s.kind) >= 0 ? s.kind : KIND_DEFAULT; }
  function withKind(x, s) {
    if (kindOf(s) !== KIND_DEFAULT) x.kind = s.kind;
    var links = linksOf(s);
    if (links.length) x.links = links;
    return x;
  }
  // the genres and tags of the shop a shelf is linked to (decision 0282): `links` = [{ kind: 'genre' | 'tag', id }],
  // ids of the genres / tags tables. A link is only a pointer: it changes no record. Stored only when there is one.
  function linksOf(s) {
    var seen = {};
    return (s && Array.isArray(s.links) ? s.links : []).filter(function (l) {
      if (!l || (l.kind !== 'genre' && l.kind !== 'tag') || !l.id || seen[l.kind + ':' + l.id]) return false;
      seen[l.kind + ':' + l.id] = true;
      return true;
    }).map(function (l) { return { kind: l.kind, id: String(l.id) }; });
  }
  function setLinks(store, id, links) {
    return { n: store.n, list: store.list.map(function (s) {
      if (s.id !== id) return s;
      var x = Object.assign({}, s), clean = linksOf({ links: links });
      delete x.links;
      if (clean.length) x.links = clean;
      return x;
    }) };
  }
  function setKind(store, id, kind) {
    if (KINDS.indexOf(kind) < 0) return store;
    return { n: store.n, list: store.list.map(function (s) {
      if (s.id !== id) return s;
      var x = Object.assign({}, s); delete x.kind;
      if (kind !== KIND_DEFAULT) x.kind = kind;
      return x;
    }) };
  }
  function empty() { return { n: 1, list: [] }; }
  function valid(store) { return !!store && Array.isArray(store.list); }
  function row(x) { var r = Math.round(Number(x)); return r >= 0 && r < 1000 ? r : 0; }
  function clean(store) {
    if (!valid(store)) return empty();
    var seen = {}, list = [];
    store.list.forEach(function (s) {
      if (!s || !s.id || seen[s.id]) return;
      seen[s.id] = true;
      var item = { id: String(s.id), name: String(s.name || '').trim() || 'Shelf', row: row(s.row) };
      if (s.parent) item.parent = String(s.parent);
      withKind(item, s);
      list.push(item);
    });
    // a sub-shelf whose line of shelves does not reach the board (a shelf gone, or a loop) goes
    var all = { n: 1, list: list };
    list = list.filter(function (s) { return !!path(all, s.id); });
    return { n: Math.max(Number(store.n) || 1, 1), list: list };
  }
  function find(store, id) { return store.list.filter(function (s) { return s.id === id; })[0] || null; }
  // the line of shelves from the board down to this one (itself last); null when it does not reach the board
  function path(store, id) {
    var out = [], seen = {}, s = find(store, id);
    while (s) {
      if (seen[s.id]) return null;
      seen[s.id] = true; out.unshift(s);
      if (!s.parent) return out;
      s = find(store, s.parent);
    }
    return null;
  }
  function label(store, id) { var p = path(store, id); return p ? p.map(function (s) { return s.name; }).join(' › ') : ''; }
  // every shelf under this one, at any depth
  function below(store, id) {
    var out = [];
    (function walk(x) { store.list.forEach(function (s) { if (s.parent === x) { out.push(s); walk(s.id); } }); })(id);
    return out;
  }
  // what a record's row says when the record is in this shelf
  function at(store, id) { var p = path(store, id); return !p ? null : p.length === 1 ? { shelf: id } : { shelf: p[0].id, sub: id }; }
  function same(s, parent) { return (s.parent || null) === (parent || null); }
  function item(s, r) { var x = { id: s.id, name: s.name, row: row(r) }; if (s.parent) x.parent = s.parent; return withKind(x, s); }
  // the board: one list of shelves per row, in order. parent = a shelf id for its sub-shelves, nothing for the shelves
  function rows(store, parent) {
    // at least ROWS, and always one empty row after the last one in use, so there is room for one more
    var last = -1, out = [];
    store.list.forEach(function (s) { if (same(s, parent)) last = Math.max(last, row(s.row)); });
    for (var i = 0; i < Math.max(ROWS, last + 2); i++) out.push([]);
    store.list.forEach(function (s) { if (same(s, parent)) out[row(s.row)].push(s); });
    return out;
  }
  function flat(board) { return board.reduce(function (all, r) { return all.concat(r); }, []); }
  // the list with the board of one parent put back in board order (the others keep their place before it)
  function withBoard(store, parent, board) { return store.list.filter(function (s) { return !same(s, parent); }).concat(flat(board)); }
  function children(store, id) { return store.list.filter(function (s) { return s.parent === id; }); }
  function add(store, name, r, parent) {
    if (parent && !find(store, parent)) return { store: store, id: null };
    var id = 's' + store.n, board = rows(store, parent);
    var text = String(name || '').trim() || (parent ? 'Sub-shelf ' : 'Shelf ') + (flat(board).length + 1);
    var made = { id: id, name: text, row: row(r) }; if (parent) made.parent = parent;
    board[row(r)].push(made);
    return { store: { n: store.n + 1, list: withBoard(store, parent, board) }, id: id };
  }
  function rename(store, id, name) {
    var text = String(name || '').trim();
    if (!text) return store;
    return { n: store.n, list: store.list.map(function (s) { return s.id === id ? Object.assign({}, s, { name: text }) : s; }) };
  }
  // a shelf goes with everything under it
  function remove(store, id) {
    var gone = {}; gone[id] = true; below(store, id).forEach(function (s) { gone[s.id] = true; });
    return { n: store.n, list: store.list.filter(function (s) { return !gone[s.id]; }) };
  }
  // put a shelf on a row at a place among the others of that row (index counted without the shelf itself)
  function move(store, id, r, index) {
    var s = find(store, id);
    if (!s) return store;
    var board = rows(store, s.parent).map(function (list) { return list.filter(function (x) { return x.id !== id; }); });
    while (board.length <= row(r)) board.push([]);   // any row, also one further down than those on the board
    var to = board[row(r)];
    var at = index === undefined || index === null ? to.length : Math.max(0, Math.min(to.length, index));
    to.splice(at, 0, item(s, r));
    return { n: store.n, list: withBoard(store, s.parent, board) };
  }
  // a whole row one place up (-1) or down (+1): it changes places with the row there
  function moveRow(store, parent, r, by) {
    var to = r + by;
    if (to < 0 || to >= rows(store, parent).length) return store;
    return { n: store.n, list: store.list.map(function (s) {
      if (!same(s, parent)) return s;
      return row(s.row) === r ? item(s, to) : row(s.row) === to ? item(s, r) : s;
    }) };
  }
  // where a shelf is among its own: { row, index, count } (count = shelves on its row)
  function place(store, id) {
    var s = find(store, id);
    if (!s) return null;
    var board = rows(store, s.parent);
    for (var r = 0; r < board.length; r++) for (var i = 0; i < board[r].length; i++) if (board[r][i].id === id) return { row: r, index: i, count: board[r].length };
    return null;
  }
  // one step left (-1) or right (+1) on its row
  function step(store, id, by) {
    var p = place(store, id);
    if (!p) return store;
    var to = p.index + by;
    return to < 0 || to >= p.count ? store : move(store, id, p.row, to);
  }

  // the shelf a record is on (null: still in the crate)
  function shelfOf(store, placed, recordId) {
    var a = placed && placed[recordId];
    var s = a && a.shelf ? find(store, a.shelf) : null;
    return s && !s.parent ? s.id : null;
  }
  // the sub-shelf a record is in, at any depth under its shelf (null: on the shelf itself, or in the crate)
  function subOf(store, placed, recordId) {
    var shelf = shelfOf(store, placed, recordId), a = placed && placed[recordId], p = shelf && a.sub ? path(store, a.sub) : null;
    return p && p.length > 1 && p[0].id === shelf ? a.sub : null;
  }
  // the one shelf a record is in: its sub-shelf, else its shelf, else null
  function nodeOf(store, placed, recordId) { return subOf(store, placed, recordId) || shelfOf(store, placed, recordId); }
  // seen from a shelf's page: which of its sub-shelves holds the record, itself or further down (null: none of them)
  function within(store, placed, scopeId, recordId) {
    var node = nodeOf(store, placed, recordId), p = node ? path(store, node) : null;
    if (!p) return null;
    for (var i = 0; i < p.length - 1; i++) if (p[i].id === scopeId) return p[i + 1].id;
    return null;
  }
  // the records on a shelf or a sub-shelf, with everything under it, in the order of `ids`
  function on(store, placed, shelfId, ids) {
    var inside = {}; inside[shelfId] = true; below(store, shelfId).forEach(function (s) { inside[s.id] = true; });
    return ids.filter(function (id) { return inside[nodeOf(store, placed, id)]; });
  }
  function inSub(store, placed, subId, ids) { return on(store, placed, subId, ids); }
  // the records that are in this shelf itself, in none of its sub-shelves
  function looseIn(store, placed, shelfId, ids) { return ids.filter(function (id) { return nodeOf(store, placed, id) === shelfId; }); }
  // the records on no shelf
  function loose(store, placed, ids) { return ids.filter(function (id) { return !shelfOf(store, placed, id); }); }
  function held(store, placed, id, ids) { return find(store, id) ? on(store, placed, id, ids) : []; }
  // where a whole shelf can go (decisions 0259, 0262): `nest` = the shelves it can become a sub-shelf of, at any depth
  // (never itself, one under it, or the one it is already in; '' = the board, for a sub-shelf), `pour` = the shelves
  // its records can be poured into. Each { id, name }, the name being the whole line "Shelf › Sub-shelf".
  function targets(store, id) {
    var s = find(store, id), out = { nest: [], pour: [] }, no = {};
    if (!s) return out;
    no[id] = true; below(store, id).forEach(function (x) { no[x.id] = true; });
    if (s.parent) out.nest.push({ id: '', name: 'The board (a shelf of its own)' });
    (function walk(parent) {
      store.list.forEach(function (t) {
        if (!same(t, parent) || no[t.id]) return;
        var name = label(store, t.id);
        if (s.parent !== t.id) out.nest.push({ id: t.id, name: name });
        out.pour.push({ id: t.id, name: name });
        walk(t.id);
      });
    })(null);
    return out;
  }
  function allowed(store, id, to, kind) { return targets(store, id)[kind].some(function (t) { return t.id === (to || ''); }); }
  // the shelf becomes a sub-shelf of `to` (nothing = a shelf on the board) and takes its records and its own
  // sub-shelves with it. → { store, changed: { <record id>: answer } } or null
  function nest(store, placed, id, to, ids) {
    if (!allowed(store, id, to, 'nest')) return null;
    var s = find(store, id), moved = withKind({ id: id, name: s.name, row: 0 }, s), changed = {};
    if (to) moved.parent = to;
    var next = { n: store.n, list: store.list.filter(function (x) { return x.id !== id; }).concat([moved]) };
    held(store, placed, id, ids).forEach(function (r) { changed[r] = at(next, nodeOf(store, placed, r)); });
    return { store: next, changed: changed };
  }
  // all the records of the shelf, and of everything under it, go into `to`; the emptied shelf is removed
  function pour(store, placed, id, to, ids) {
    if (!to || !allowed(store, id, to, 'pour')) return null;
    var changed = {};
    held(store, placed, id, ids).forEach(function (r) { changed[r] = at(store, to); });
    return { store: remove(store, id), changed: changed };
  }
  // ── views (decision 0260): several arrangements of the same records, each with its own shelves and placements ──
  // play_answers quiz_def / 'shelf_views': { n, current, list: [{ id, name }] }. The first view, FIRST, is the one
  // that was there before views: its shelves are the row 'shelves' and its records the rows of game 'shelf'.
  // Any other view is one row, quiz_def / 'shelves:<view id>': { n, list, placed: { <record id>: { shelf, sub? } } }.
  var FIRST = 'v1';
  function views(v) {
    var seen = {}, list = [];
    ((v && Array.isArray(v.list)) ? v.list : []).forEach(function (x) {
      if (!x || !x.id || seen[x.id]) return;
      seen[x.id] = true; list.push({ id: String(x.id), name: String(x.name || '').trim() || 'View' });
    });
    if (!seen[FIRST]) list.unshift({ id: FIRST, name: 'View 1' });
    var current = v && seen[v.current] ? String(v.current) : FIRST;
    return keepMain({ n: Math.max(Number(v && v.n) || 2, 2), current: current, list: list }, v);
  }
  // the main view (decision 0295): the one whose shelves write the shop's genres and records by themselves. `main` =
  // its id, stored only when there is one; it goes when its view goes.
  function keepMain(next, from) { if (from && from.main && viewOf(next, String(from.main))) next.main = String(from.main); return next; }
  function setMain(v, id) { var next = { n: v.n, current: v.current, list: v.list }; if (id && viewOf(v, id)) next.main = id; return next; }
  function viewRow(id) { return id === FIRST ? 'shelves' : 'shelves:' + id; }
  function viewOf(v, id) { return v.list.filter(function (x) { return x.id === id; })[0] || null; }
  function addView(v, name) {
    var id = 'v' + v.n, text = String(name || '').trim() || 'View ' + (v.list.length + 1);
    return { views: keepMain({ n: v.n + 1, current: id, list: v.list.concat([{ id: id, name: text }]) }, v), id: id };
  }
  function renameView(v, id, name) {
    var text = String(name || '').trim();
    if (!text) return v;
    return keepMain({ n: v.n, current: v.current, list: v.list.map(function (x) { return x.id === id ? { id: x.id, name: text } : x; }) }, v);
  }
  function showView(v, id) { return viewOf(v, id) ? keepMain({ n: v.n, current: id, list: v.list }, v) : v; }
  // the first view stays; removing the current one goes back to it
  function removeView(v, id) {
    if (id === FIRST || !viewOf(v, id)) return v;
    return keepMain({ n: v.n, current: v.current === id ? FIRST : v.current, list: v.list.filter(function (x) { return x.id !== id; }) }, v);
  }
  // the placements of a view worth keeping in a copy: records on a shelf that exists
  function copyPlaced(store, placed, ids) {
    var out = {};
    ids.forEach(function (id) { var node = nodeOf(store, placed, id); if (node) out[id] = at(store, node); });
    return out;
  }
  // n records at random from `pool`, none of `not`; rnd() is Math.random unless given
  function draw(pool, n, not, rnd) {
    var skip = {}, rest;
    (not || []).forEach(function (id) { skip[id] = true; });
    rest = pool.filter(function (id) { return !skip[id]; });
    var out = [], r = rnd || Math.random;
    while (out.length < n && rest.length) out.push(rest.splice(Math.floor(r() * rest.length), 1)[0]);
    return out;
  }

  // Apply to listings (decision 0284): what each placed record gets from the links of the shelves on its line, from
  // the shelf it sits on up to the board. genres = ids, the deepest shelf first (the record's first genre); tags = ids.
  // A record on no shelf, or on a line with no link, is not in the plan.
  function linkPlan(store, placed, ids) {
    var plan = {};
    (ids || []).forEach(function (r) {
      var node = nodeOf(store, placed, r), line = node ? path(store, node) : null;
      if (!line) return;
      var genres = [], tags = [];
      line.slice().reverse().forEach(function (s) {
        linksOf(s).forEach(function (l) {
          var list = l.kind === 'genre' ? genres : tags;
          if (list.indexOf(l.id) === -1) list.push(l.id);
        });
      });
      if (genres.length || tags.length) plan[r] = { genres: genres, tags: tags };
    });
    return plan;
  }
  // a shelf with no link stands for the shop genre or tag of its own name, by its kind (0274: genre or tag; a container
  // stands for nothing). find(kind, name) → the id in the shop, or nothing: then the name is `missing` and the shelf
  // gets a stand-in id ('new:<kind>:<name>') until it is created. Shelves with links keep them as they are.
  function nameLinks(store, findId) {
    var missing = [], seen = {};
    var list = store.list.map(function (s) {
      var kind = kindOf(s);
      if (linksOf(s).length || kind === 'container') return s;
      var id = findId(kind, s.name);
      if (!id) {
        id = 'new:' + kind + ':' + s.name.toLowerCase();
        if (!seen[id]) { seen[id] = true; missing.push({ kind: kind, name: s.name, id: id }); }
      }
      return Object.assign({}, s, { links: [{ kind: kind, id: id }] });
    });
    return { store: { n: store.n, list: list }, missing: missing };
  }
  // Bound parents (decision 0294): the genre families the tree stands for. A shelf tied to exactly one genre is that
  // genre; its parent is the genre of the nearest shelf above it that is tied to exactly one genre (containers, tags
  // and shelves with several ties are stepped over), or none at the top. { genreId: parentId | null }. A genre on two
  // shelves keeps the first one met; a genre under itself is left out.
  function genreParents(store) {
    var out = {};
    function genreOf(s) { var l = linksOf(s); return l.length === 1 && l[0].kind === 'genre' ? l[0].id : null; }
    store.list.forEach(function (s) {
      var id = genreOf(s), line = id ? path(store, s.id) : null;
      if (!line || id in out) return;
      var parent = null;
      for (var i = line.length - 2; i >= 0 && !parent; i--) parent = genreOf(line[i]);
      if (parent !== id) out[id] = parent;
    });
    return out;
  }
  // the plan against what the records have now ({ releaseId: [ids in order] }): genres are replaced when the plan has
  // some and they differ (same ids in the same order = nothing to do), tags are only added.
  function linkChanges(plan, haveGenres, haveTags) {
    var genres = {}, tags = {};
    Object.keys(plan).forEach(function (r) {
      var want = plan[r], g = (haveGenres || {})[r] || [], t = (haveTags || {})[r] || [];
      if (want.genres.length && want.genres.join('|') !== g.join('|')) genres[r] = want.genres;
      var add = want.tags.filter(function (id) { return t.indexOf(id) === -1; });
      if (add.length) tags[r] = add;
    });
    return { genres: genres, tags: tags };
  }

  return { KINDS: KINDS, kindOf: kindOf, setKind: setKind, linksOf: linksOf, setLinks: setLinks, linkPlan: linkPlan, linkChanges: linkChanges, nameLinks: nameLinks, genreParents: genreParents, setMain: setMain, ROWS: ROWS, TRAY: TRAY, empty: empty, valid: valid, clean: clean, find: find, rows: rows, add: add, rename: rename, remove: remove,
    move: move, moveRow: moveRow, place: place, step: step, children: children, shelfOf: shelfOf, subOf: subOf, on: on, inSub: inSub, loose: loose, looseIn: looseIn, draw: draw,
    held: held, targets: targets, nest: nest, pour: pour, path: path, label: label, below: below, at: at, nodeOf: nodeOf, within: within,
    FIRST: FIRST, views: views, viewRow: viewRow, viewOf: viewOf, addView: addView, renameView: renameView, showView: showView, removeView: removeView, copyPlaced: copyPlaced };
});
