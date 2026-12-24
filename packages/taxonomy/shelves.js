/* packages/taxonomy/shelves.js — the shelves of admin → Play → Which shelf (decision 0256).
   Gio files records the way he does at home: shelves he names himself, laid out on up to three rows, and records
   he puts on them. Nothing here is a list to pick from and nothing changes the shop.
   · the shelves (play_answers, game 'quiz_def', subject 'shelves'): { n, list: [{ id, name, row }] }
     row = 0, 1 or 2; the order inside a row is the order in the list.
   · a record on a shelf (play_answers, game 'shelf', subject = release id): { shelf: <shelf id> }
     One shelf per record, as with the real thing. A row that names no shelf of the list counts as not placed.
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
      seen[s.id] = true; list.push({ id: String(s.id), name: String(s.name || '').trim() || 'Shelf', row: row(s.row) });
    });
    return { n: Math.max(Number(store.n) || 1, 1), list: list };
  }
  function find(store, id) { return store.list.filter(function (s) { return s.id === id; })[0] || null; }
  // the board: one list of shelves per row, in order
  function rows(store) {
    var out = []; for (var i = 0; i < ROWS; i++) out.push([]);
    store.list.forEach(function (s) { out[row(s.row)].push(s); });
    return out;
  }
  function flat(board) { return board.reduce(function (all, r) { return all.concat(r); }, []); }
  function add(store, name, r) {
    var id = 's' + store.n, text = String(name || '').trim() || 'Shelf ' + (store.list.length + 1);
    var board = rows(store); board[row(r)].push({ id: id, name: text, row: row(r) });
    return { store: { n: store.n + 1, list: flat(board) }, id: id };
  }
  function rename(store, id, name) {
    var text = String(name || '').trim();
    if (!text) return store;
    return { n: store.n, list: store.list.map(function (s) { return s.id === id ? { id: s.id, name: text, row: s.row } : s; }) };
  }
  function remove(store, id) { return { n: store.n, list: store.list.filter(function (s) { return s.id !== id; }) }; }
  // put a shelf on a row at a place among the others of that row (index counted without the shelf itself)
  function move(store, id, r, index) {
    var s = find(store, id);
    if (!s) return store;
    var board = rows(remove(store, id)), to = board[row(r)];
    var at = index === undefined || index === null ? to.length : Math.max(0, Math.min(to.length, index));
    to.splice(at, 0, { id: s.id, name: s.name, row: row(r) });
    return { n: store.n, list: flat(board) };
  }
  // where a shelf is: { row, index, count } (count = shelves on its row)
  function place(store, id) {
    var board = rows(store);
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
    return a && a.shelf && find(store, a.shelf) ? a.shelf : null;
  }
  // the records on a shelf, in the order of `ids`
  function on(store, placed, shelfId, ids) { return ids.filter(function (id) { return shelfOf(store, placed, id) === shelfId; }); }
  // the records on no shelf
  function loose(store, placed, ids) { return ids.filter(function (id) { return !shelfOf(store, placed, id); }); }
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
    move: move, place: place, step: step, shelfOf: shelfOf, on: on, loose: loose, draw: draw };
});
