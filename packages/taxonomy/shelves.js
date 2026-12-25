/* packages/taxonomy/shelves.js — the shelves of admin → Play → Which shelf (decision 0256).
   Gio files records the way he does at home: shelves he names himself, laid out on up to three rows, and records
   he puts on them. Nothing here is a list to pick from and nothing changes the shop.
   · the shelves (play_answers, game 'quiz_def', subject 'shelves'): { n, list: [{ id, name, row, parent? }] }
     row = 0, 1 or 2; the order inside a row is the order in the list.
     A sub-shelf (decision 0258) is a shelf with `parent` = the id of the shelf it is in: the same thing one level
     down, with its own three rows. A sub-shelf has no sub-shelves.
   · a record on a shelf (play_answers, game 'shelf', subject = release id): { shelf: <shelf id>, sub?: <sub-shelf id> }
     One shelf per record, as with the real thing, and inside it at most one sub-shelf. A row that names no shelf
     of the list counts as not placed; a `sub` that is not a sub-shelf of that shelf counts as none.
   No DOM. CommonJS (tests), classic script (window.HighmuzikShelves). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HighmuzikShelves = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var ROWS = 3;      // rows of shelves on the board
  var TRAY = 7;      // records drawn from the crate at a time

  function empty() { return { n: 1, list: [] }; }
  function valid(store) { return !!store && Array.isArray(store.list); }
  function row(x) { var r = Math.round(Number(x)); return r >= 0 && r < ROWS ? r : 0; }
  function clean(store) {
    if (!valid(store)) return empty();
    var seen = {}, list = [];
    store.list.forEach(function (s) {
      if (!s || !s.id || seen[s.id]) return;
      seen[s.id] = true;
      var item = { id: String(s.id), name: String(s.name || '').trim() || 'Shelf', row: row(s.row) };
      if (s.parent) item.parent = String(s.parent);
      list.push(item);
    });
    // a sub-shelf whose shelf is gone, or that hangs from another sub-shelf, goes
    list = list.filter(function (s) { return !s.parent || list.some(function (p) { return p.id === s.parent && !p.parent; }); });
    return { n: Math.max(Number(store.n) || 1, 1), list: list };
  }
  function find(store, id) { return store.list.filter(function (s) { return s.id === id; })[0] || null; }
  function same(s, parent) { return (s.parent || null) === (parent || null); }
  function item(s, r) { var x = { id: s.id, name: s.name, row: row(r) }; if (s.parent) x.parent = s.parent; return x; }
  // the board: one list of shelves per row, in order. parent = a shelf id for its sub-shelves, nothing for the shelves
  function rows(store, parent) {
    var out = []; for (var i = 0; i < ROWS; i++) out.push([]);
    store.list.forEach(function (s) { if (same(s, parent)) out[row(s.row)].push(s); });
    return out;
  }
  function flat(board) { return board.reduce(function (all, r) { return all.concat(r); }, []); }
  // the list with the board of one parent put back in board order (the others keep their place before it)
  function withBoard(store, parent, board) { return store.list.filter(function (s) { return !same(s, parent); }).concat(flat(board)); }
  function children(store, id) { return store.list.filter(function (s) { return s.parent === id; }); }
  function add(store, name, r, parent) {
    var up = parent ? find(store, parent) : null;
    if (parent && (!up || up.parent)) return { store: store, id: null };   // one level only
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
  // a shelf goes with its sub-shelves
  function remove(store, id) { return { n: store.n, list: store.list.filter(function (s) { return s.id !== id && s.parent !== id; }) }; }
  // put a shelf on a row at a place among the others of that row (index counted without the shelf itself)
  function move(store, id, r, index) {
    var s = find(store, id);
    if (!s) return store;
    var board = rows(store, s.parent).map(function (list) { return list.filter(function (x) { return x.id !== id; }); }), to = board[row(r)];
    var at = index === undefined || index === null ? to.length : Math.max(0, Math.min(to.length, index));
    to.splice(at, 0, item(s, r));
    return { n: store.n, list: withBoard(store, s.parent, board) };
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
  // the sub-shelf a record is in, inside its shelf (null: on the shelf, in no sub-shelf)
  function subOf(store, placed, recordId) {
    var shelf = shelfOf(store, placed, recordId), a = placed && placed[recordId], s = shelf && a.sub ? find(store, a.sub) : null;
    return s && s.parent === shelf ? s.id : null;
  }
  // the records in a sub-shelf, and those of a shelf that are in none
  function inSub(store, placed, subId, ids) { return ids.filter(function (id) { return subOf(store, placed, id) === subId; }); }
  function looseIn(store, placed, shelfId, ids) { return ids.filter(function (id) { return shelfOf(store, placed, id) === shelfId && !subOf(store, placed, id); }); }
  // the records on a shelf, in the order of `ids`
  function on(store, placed, shelfId, ids) { return ids.filter(function (id) { return shelfOf(store, placed, id) === shelfId; }); }
  // the records on no shelf
  function loose(store, placed, ids) { return ids.filter(function (id) { return !shelfOf(store, placed, id); }); }
  // the records of a shelf (all of them) or of a sub-shelf
  function held(store, placed, id, ids) { var s = find(store, id); return !s ? [] : s.parent ? inSub(store, placed, id, ids) : on(store, placed, id, ids); }
  // where a whole shelf can go (decision 0259): `nest` = the shelves it can become a sub-shelf of,
  // `pour` = the shelves and sub-shelves its records can be poured into ({ id, name } with "Shelf › Sub-shelf" names)
  function targets(store, id) {
    var s = find(store, id), out = { nest: [], pour: [] };
    if (!s) return out;
    store.list.forEach(function (t) {
      if (t.parent) return;
      if (t.id !== id) {
        if (s.parent !== t.id) out.nest.push({ id: t.id, name: t.name });
        out.pour.push({ id: t.id, name: t.name });
      }
      children(store, t.id).forEach(function (c) { if (c.id !== id && t.id !== id) out.pour.push({ id: c.id, name: t.name + ' › ' + c.name }); });
    });
    return out;
  }
  function allowed(store, id, to, kind) { return targets(store, id)[kind].some(function (t) { return t.id === to; }); }
  // the shelf (or sub-shelf) becomes a sub-shelf of `to` and takes its records with it. One level only: its own
  // sub-shelves dissolve into it. → { store, changed: { <record id>: answer } } or null
  function nest(store, placed, id, to, ids) {
    if (!allowed(store, id, to, 'nest')) return null;
    var s = find(store, id), changed = {};
    held(store, placed, id, ids).forEach(function (r) { changed[r] = { shelf: to, sub: id }; });
    var list = store.list.filter(function (x) { return x.id !== id && x.parent !== id; });
    list.push({ id: id, name: s.name, row: 0, parent: to });
    return { store: { n: store.n, list: list }, changed: changed };
  }
  // all the records of the shelf (or sub-shelf) go into `to`, a shelf or a sub-shelf, and the emptied one is removed
  function pour(store, placed, id, to, ids) {
    if (!allowed(store, id, to, 'pour')) return null;
    var t = find(store, to), changed = {};
    held(store, placed, id, ids).forEach(function (r) { changed[r] = t.parent ? { shelf: t.parent, sub: t.id } : { shelf: t.id }; });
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
    return { n: Math.max(Number(v && v.n) || 2, 2), current: current, list: list };
  }
  function viewRow(id) { return id === FIRST ? 'shelves' : 'shelves:' + id; }
  function viewOf(v, id) { return v.list.filter(function (x) { return x.id === id; })[0] || null; }
  function addView(v, name) {
    var id = 'v' + v.n, text = String(name || '').trim() || 'View ' + (v.list.length + 1);
    return { views: { n: v.n + 1, current: id, list: v.list.concat([{ id: id, name: text }]) }, id: id };
  }
  function renameView(v, id, name) {
    var text = String(name || '').trim();
    if (!text) return v;
    return { n: v.n, current: v.current, list: v.list.map(function (x) { return x.id === id ? { id: x.id, name: text } : x; }) };
  }
  function showView(v, id) { return viewOf(v, id) ? { n: v.n, current: id, list: v.list } : v; }
  // the first view stays; removing the current one goes back to it
  function removeView(v, id) {
    if (id === FIRST || !viewOf(v, id)) return v;
    return { n: v.n, current: v.current === id ? FIRST : v.current, list: v.list.filter(function (x) { return x.id !== id; }) };
  }
  // the placements of a view worth keeping in a copy: records on a shelf that exists
  function copyPlaced(store, placed, ids) {
    var out = {};
    ids.forEach(function (id) {
      var shelf = shelfOf(store, placed, id), sub = shelf && subOf(store, placed, id);
      if (shelf) out[id] = sub ? { shelf: shelf, sub: sub } : { shelf: shelf };
    });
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

  return { ROWS: ROWS, TRAY: TRAY, empty: empty, valid: valid, clean: clean, find: find, rows: rows, add: add, rename: rename, remove: remove,
    move: move, place: place, step: step, children: children, shelfOf: shelfOf, subOf: subOf, on: on, inSub: inSub, loose: loose, looseIn: looseIn, draw: draw,
    held: held, targets: targets, nest: nest, pour: pour,
    FIRST: FIRST, views: views, viewRow: viewRow, viewOf: viewOf, addView: addView, renameView: renameView, showView: showView, removeView: removeView, copyPlaced: copyPlaced };
});
