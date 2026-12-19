/* packages/taxonomy/groups.js — the Groups of admin → Play (decision 0246).
   The Genre labels are not a list to pick from: they are what comes OUT of the records Gio described in the Quiz.
   Here the described records are grouped by one question (usually the rhythm), a group that is too big is split
   by a second one, and a group gets a working name: a CANDIDATE label. A candidate is nothing but its definition,
   so the same thing later tells which records carry the label.
   · a described record: { id, a: { <question id>: <answer id> | [<answer ids>] }, styles: [working styles, optional] }
     (several answers to one question: the record sits in each of their groups)
   · where = { <question id>: [<answer ids>] }: every question must match (AND), any of its answers does (OR).
     An answer matches itself and its kinds (quiz.js: a kind has `parent`).
   · the candidates (play_answers, game 'quiz_def', subject 'groups'): { n, list: [{ id, name, where }] }
   · a key = a where as text, for routes: "decade=1980s,rhythm=rockers+steppers"
   No DOM. Needs quiz.js. CommonJS (tests), classic script (window.HighmuzikGroups). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./quiz.js'));
  else root.HighmuzikGroups = factory(root.HighmuzikQuiz);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (QZ) {
  'use strict';

  var THIN = 5;          // a candidate on fewer records than this is thin
  var FAT = 1 / 3;       // …on more than this share of the described records it is fat
  var FAT_FROM = 15;     // …once this many records are described (before, every group is "a third")

  function empty() { return { n: 100, list: [] }; }
  function valid(store) { return !!store && Array.isArray(store.list); }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }

  // the records Gio described, from the saved Quiz answers
  function records(def, saved) {
    return Object.keys(saved || {}).filter(function (k) { return saved[k] && saved[k].a; }).map(function (k) {
      return { id: k, a: QZ.moved(def, saved[k].a), styles: saved[k].styles || [] };
    });
  }
  // the answer itself, or the answer it is a kind of
  function top(def, qid, oid) { var q = QZ.question(def, qid), o = QZ.option(q, oid); return o && o.parent && QZ.option(q, o.parent) ? o.parent : oid; }
  // a record's answer to a question is one id (Quiz) or several (Checklist, decision 0248): any of them may match
  function is(def, qid, given, wanted) { return QZ.given({ x: given }, 'x').some(function (id) { return id === wanted || top(def, qid, id) === wanted; }); }
  function gave(a, qid, id) { return QZ.given(a, qid).indexOf(id) !== -1; }
  function matches(def, where, a) {
    return Object.keys(where).every(function (q) { return where[q].some(function (id) { return is(def, q, a[q], id); }); });
  }
  function pick(def, recs, where) { return recs.filter(function (r) { return matches(def, where, r.a); }); }

  // ── where ⇄ text ──
  function key(where) {
    return Object.keys(where).sort().map(function (q) { return q + '=' + where[q].slice().sort().join('+'); }).join(',');
  }
  // null when the text is not a where of these questions (an answer that was removed, a mistyped link)
  function parse(def, text) {
    var where = {}, ok = !!text;
    String(text || '').split(',').forEach(function (part) {
      var at = part.indexOf('='), q = QZ.question(def, part.slice(0, at)), ids = part.slice(at + 1).split('+').filter(Boolean);
      if (at < 1 || !q || !ids.length || !ids.every(function (id) { return QZ.option(q, id); })) { ok = false; return; }
      where[q.id] = ids;
    });
    return ok ? where : null;
  }
  function withAnswer(where, qid, ids) { var out = copy(where || {}); out[qid] = ids.slice(); return out; }
  // "Steppers + Rockers · 1980s", the questions in their order
  function title(def, where) {
    return def.questions.filter(function (q) { return where[q.id]; }).map(function (q) {
      return where[q.id].map(function (id) { return QZ.fullLabel(def, q.id, id); }).join(' + ');
    }).join(' · ');
  }
  // [{ q: 'How do the drums play?', answers: ['Steppers', 'Rockers'] }]: the definition, readable
  function describe(def, where) {
    return def.questions.filter(function (q) { return where[q.id]; }).map(function (q) {
      return { q: q.q, answers: where[q.id].map(function (id) { return QZ.fullLabel(def, q.id, id); }) };
    });
  }

  // ── grouping ──
  /* the records (inside `base`, when given) grouped by the answers of one question, biggest first:
     { rows: [{ id, label, where, n, ids, kinds: [{ id, label, n }] }], rest, total }
     kinds count under their answer; rest = the records with no answer to it (or one that says nothing). */
  function groupBy(def, recs, qid, base) {
    var q = QZ.question(def, qid), pool = base ? pick(def, recs, base) : recs, rows = [], seen = {};
    if (!q) return { rows: [], rest: pool.length, total: pool.length };
    q.opts.forEach(function (o) {
      if (QZ.VAGUE.test(o.id) || (o.parent && QZ.option(q, o.parent))) return;
      var mine = pool.filter(function (r) { return is(def, qid, r.a[qid], o.id); });
      if (!mine.length) return;
      mine.forEach(function (r) { seen[r.id] = true; });
      rows.push({ id: o.id, label: o.label, where: withAnswer(base, qid, [o.id]), n: mine.length, ids: mine.map(function (r) { return r.id; }),
        kinds: q.opts.filter(function (k) { return k.parent === o.id; }).map(function (k) {
          return { id: k.id, label: k.label, n: mine.filter(function (r) { return gave(r.a, qid, k.id); }).length };
        }).filter(function (k) { return k.n; }) });
    });
    rows.sort(function (x, y) { return y.n - x.n; });
    return { rows: rows, rest: pool.length - Object.keys(seen).length, total: pool.length };
  }
  // the same, by the kinds of one answer (base names that answer): rest = the records given the plain answer
  function byKinds(def, recs, qid, oid, base) {
    var q = QZ.question(def, qid), pool = pick(def, recs, base || withAnswer(null, qid, [oid])), rows = [], seen = {};
    (q ? q.opts : []).forEach(function (k) {
      if (k.parent !== oid) return;
      var mine = pool.filter(function (r) { return gave(r.a, qid, k.id); });
      if (!mine.length) return;
      mine.forEach(function (r) { seen[r.id] = true; });
      rows.push({ id: k.id, label: k.label, where: withAnswer(base, qid, [k.id]), n: mine.length, ids: mine.map(function (r) { return r.id; }), kinds: [] });
    });
    rows.sort(function (x, y) { return y.n - x.n; });
    return { rows: rows, rest: pool.length - Object.keys(seen).length, total: pool.length };
  }
  function measure(n, total) { return { n: n, share: total ? n / total : 0, thin: n < THIN, fat: total >= FAT_FROM && n > total * FAT }; }
  // "thin: under 5 records" / "big: over a third of your records", or ''
  function verdict(m) { return m.thin ? 'thin: under ' + THIN + ' records' : m.fat ? 'big: over a third of the described records' : ''; }

  // ── candidates ──
  function find(store, where) { var k = key(where); return store.list.filter(function (c) { return key(c.where) === k; })[0] || null; }
  // give a group its working name (a new candidate, or a new name for it); an empty name takes the candidate away
  function name(store, where, text) {
    var out = copy(valid(store) ? store : empty()), k = key(where), value = String(text || '').trim();
    var cur = out.list.filter(function (c) { return key(c.where) === k; })[0];
    if (!value) { out.list = out.list.filter(function (c) { return c !== cur; }); return out; }
    if (cur) cur.name = value;
    else { out.n = (out.n || 100) + 1; out.list.push({ id: 'g' + out.n, name: value, where: copy(where) }); }
    return out;
  }
  /* two groups of the same question under one name: the candidate's answers become both sets. The candidates that
     were exactly one of the two go (their name is kept when no other is given). Returns { store, where }. */
  function merge(store, qid, idsA, idsB, text) {
    var out = copy(valid(store) ? store : empty()), ids = idsA.slice();
    idsB.forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); });
    var where = withAnswer(null, qid, ids), a = find(out, withAnswer(null, qid, idsA)), b = find(out, withAnswer(null, qid, idsB));
    var value = String(text || '').trim() || (a && a.name) || (b && b.name) || '';
    out.list = out.list.filter(function (c) { return c !== a && c !== b; });
    return { store: value ? name(out, where, value) : out, where: where };
  }
  /* the list of one question as Gio sees it: the answers with records, where a candidate that joins several
     answers of this question stands for them as one row:
     { rows: [{ where, label, name, n, ids, kinds, inside: [{ name, n }] }], rest, total }
     name = the candidate with exactly this definition; inside = the other candidates living in the row. */
  function plan(def, store, recs, qid) {
    var g = groupBy(def, recs, qid), list = valid(store) ? store.list : [], taken = {}, rows = [];
    list.forEach(function (c) {
      var qs = Object.keys(c.where), ids = c.where[qid] || [];
      if (qs.length !== 1 || qs[0] !== qid || ids.length < 2 || ids.some(function (id) { return top(def, qid, id) !== id || taken[id]; })) return;
      var parts = g.rows.filter(function (r) { return ids.indexOf(r.id) >= 0; });
      if (!parts.length) return;
      ids.forEach(function (id) { taken[id] = true; });
      var ids2 = parts.reduce(function (s, r) { return s.concat(r.ids); }, []).filter(function (id, i, all) { return all.indexOf(id) === i; });
      rows.push({ where: copy(c.where), label: title(def, c.where), n: ids2.length, ids: ids2, kinds: parts.reduce(function (s, r) { return s.concat(r.kinds); }, []) });
    });
    g.rows.forEach(function (r) { if (!taken[r.id]) rows.push({ where: r.where, label: r.label, n: r.n, ids: r.ids, kinds: r.kinds }); });
    rows.forEach(function (row) {
      var k = key(row.where), own = find({ list: list }, row.where);
      row.name = own ? own.name : '';
      row.inside = list.filter(function (c) {
        return key(c.where) !== k && c.where[qid] && c.where[qid].every(function (id) { return row.where[qid].indexOf(top(def, qid, id)) >= 0 || row.where[qid].indexOf(id) >= 0; });
      }).map(function (c) { return { name: c.name, n: pick(def, recs, c.where).length }; });
    });
    rows.sort(function (x, y) { return y.n - x.n; });
    return { rows: rows, rest: g.rest, total: g.total };
  }
  /* every candidate, measured, biggest first:
     [{ id, name, where, key, text, n, share, thin, fat, also: [{ name, n, inside, holds }] }]
     also = the candidates it shares records with: inside = all of its records are in that one, holds = the reverse. */
  function candidates(def, store, recs) {
    var list = (valid(store) ? store.list : []).map(function (c) {
      var ids = pick(def, recs, c.where).map(function (r) { return r.id; });
      var m = measure(ids.length, recs.length);
      return { id: c.id, name: c.name, where: c.where, key: key(c.where), text: title(def, c.where), ids: ids, n: m.n, share: m.share, thin: m.thin, fat: m.fat };
    });
    list.forEach(function (c) {
      c.also = list.filter(function (o) { return o !== c; }).map(function (o) {
        var both = c.ids.filter(function (id) { return o.ids.indexOf(id) >= 0; }).length;
        return { name: o.name, n: both, inside: both > 0 && both === c.n, holds: both > 0 && both === o.n };
      }).filter(function (x) { return x.n; });
    });
    return list.sort(function (x, y) { return y.n - x.n || (x.name < y.name ? -1 : 1); });
  }
  // how many described records carry at least one candidate
  function covered(def, store, recs) {
    var list = valid(store) ? store.list : [];
    return recs.filter(function (r) { return list.some(function (c) { return matches(def, c.where, r.a); }); }).length;
  }
  // the working styles noted on these records: [{ style, n }], commonest first
  function noted(recs) {
    var by = {};
    recs.forEach(function (r) { (r.styles || []).forEach(function (s) { by[s] = (by[s] || 0) + 1; }); });
    return Object.keys(by).sort(function (x, y) { return by[y] - by[x] || (x < y ? -1 : 1); }).map(function (s) { return { style: s, n: by[s] }; });
  }
  // the candidates whose definition names an answer that no longer exists are dropped (after a merge or a removal)
  function clean(def, store) {
    if (!valid(store)) return empty();
    var list = store.list.filter(function (c) { return c && c.name && c.where && parse(def, key(c.where)); });
    return list.length === store.list.length ? store : { n: store.n, list: list };
  }
  // the question to group by first: the rhythm when there is one, else the first that is not the decade
  function first(def) {
    var q = QZ.question(def, 'rhythm') || def.questions.filter(function (x) { return x.id !== 'decade'; })[0] || def.questions[0];
    return q ? q.id : null;
  }

  return { THIN: THIN, empty: empty, valid: valid, records: records, matches: matches, pick: pick, key: key, parse: parse, withAnswer: withAnswer,
    title: title, describe: describe, groupBy: groupBy, byKinds: byKinds, measure: measure, verdict: verdict, find: find, name: name, merge: merge,
    plan: plan, candidates: candidates, covered: covered, noted: noted, clean: clean, first: first, top: top };
});
