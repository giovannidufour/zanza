/* node packages/taxonomy/test.js */
'use strict';
const assert = require('assert');
const T = require('./taxonomy.js');

assert.deepStrictEqual(T.names('style'), ['Dancehall', 'Roots', 'Lovers Rock', 'Steppers', 'Dub', 'Ska & R&B', 'Rocksteady', 'Early Reggae', 'Soul & Boogie']);
assert.deepStrictEqual(T.names('pick'), ['Riddim Pick', 'Oddities', 'Real rare', 'Boss', 'Revival']);
// several words, one name; the decade words and the unknown ones give no style
assert.deepStrictEqual(T.facetOf('style', ['90s Dancehall', 'Ragga'], []), ['Dancehall']);
assert.deepStrictEqual(T.facetOf('style', ['70s Reggae'], ['Revival']), []);
assert.deepStrictEqual(T.facetOf('style', ['roots', 'Something new'], []), ['Roots']);
assert.deepStrictEqual(T.facetOf('pick', ['Dancehall'], ['Riddim Pick', 'Digi']), ['Riddim Pick']);
// "Instrumental" is a form as a tag and nothing as a genre
assert.deepStrictEqual(T.facetOf('form', ['Instrumental'], []), []);
assert.deepStrictEqual(T.facetOf('form', [], ['Instrumental']), ['Instrumental']);
const pairs = T.pairs();
assert.strictEqual(pairs.length, 11);
assert.strictEqual(new Set(pairs.map((p) => p.id)).size, 11);
assert.strictEqual(pairs[0].id, 'genre:Lovers|genre:Lovers Rock');

// ── quiz (decision 0241) ──
const Q = require('./quiz.js');
const def = Q.defaultQuiz();
assert.ok(Q.valid(def));
assert.deepStrictEqual(def.questions.map((q) => q.id), ['decade', 'drums', 'rhythm', 'voice', 'lyrics']);
// the order of the questions, what a year answers, what is skipped
assert.deepStrictEqual(Q.known(def, 1983), { decade: '1980s' });
assert.strictEqual(Q.next(def, {}).id, 'decade');
assert.strictEqual(Q.next(def, Q.known(def, 1983)).id, 'drums');
assert.strictEqual(Q.next(def, { decade: '1980s', drums: 'none' }).id, 'voice');
assert.strictEqual(Q.next(def, { decade: '1980s', drums: 'live', rhythm: 'onedrop', voice: 'inst' }), null);
// the answers offered: the decade lets some step aside, "all" brings them back, none hidden = all offered
const rhythm = Q.question(def, 'rhythm');
const sixties = Q.offer(rhythm, { decade: '1960s' });
assert.deepStrictEqual(sixties.list.map((x) => x.o.id), ['ska', 'rocksteady', 'early', 'other', 'unsure']);
assert.strictEqual(sixties.hidden, rhythm.opts.length - 5);
assert.strictEqual(Q.offer(rhythm, { decade: '1960s' }, true).list.length, rhythm.opts.length);
assert.strictEqual(Q.offer(rhythm, {}).hidden, 0);
// a new answer while playing: before the vague ones, the original untouched; a known name gives the existing answer
const added = Q.addOption(def, 'rhythm', ' Steady digi ');
const addedOpts = Q.question(added.def, 'rhythm').opts, addedAt = addedOpts.findIndex((o) => o.id === added.id);
assert.strictEqual(addedOpts[addedAt].label, 'Steady digi');
assert.ok(addedOpts.slice(addedAt + 1).every((o) => Q.VAGUE.test(o.id)) && !Q.VAGUE.test(addedOpts[addedAt - 1].id));
assert.strictEqual(rhythm.opts.length, addedOpts.length - 1);
assert.deepStrictEqual(Q.addOption(def, 'rhythm', 'one DROP'), { def: def, id: 'onedrop' });
assert.strictEqual(Q.addOption(def, 'rhythm', '  ').id, null);
// a kind: under its answer, offered with it, hidden with it; a kind of a kind is its sibling
const kind = Q.addOption(added.def, 'rhythm', 'Two Friends', 'rolls');
const kq = Q.question(kind.def, 'rhythm');
assert.strictEqual(Q.option(kq, kind.id).parent, 'rolls');
assert.strictEqual(kq.opts[kq.opts.findIndex((o) => o.id === 'rolls') + 1].id, kind.id);
assert.deepStrictEqual(Q.offer(kq, { decade: '1990s' }).list.filter((x) => x.o.id === 'rolls')[0].kinds.map((o) => o.id), [kind.id]);
assert.ok(!Q.offer(kq, { decade: '1960s' }).list.some((x) => x.o.id === kind.id || x.kinds.length));
assert.strictEqual(Q.fullLabel(kind.def, 'rhythm', kind.id), 'Dancehall, with rolls: Two Friends');
const kind2 = Q.addOption(kind.def, 'rhythm', 'Stalag', kind.id);
assert.strictEqual(Q.option(Q.question(kind2.def, 'rhythm'), kind2.id).parent, 'rolls');
const D = kind.def;
// heard: every described record counts, with or without a working style; a kind counts for its parent
const rec = (rhythmId, lyrics, styles, decade) => ({ a: { decade: decade || '1980s', drums: 'machine', rhythm: rhythmId, voice: 'singer', lyrics: lyrics }, styles: styles });
const saved = { r1: rec(added.id, 'conscious', ['Roots']), r2: rec(added.id, 'conscious', ['Roots']), r3: rec(added.id, 'love', ['Lovers Rock']),
  r4: rec('rolls', 'slack', ['Dancehall'], '1990s'), r5: rec('rolls', 'party', ['Dancehall'], '1990s'), r6: rec(kind.id, 'reality', ['Dancehall']), r7: rec('rolls', 'unsure', []) };
const stats = Q.heard(D, saved);
assert.deepStrictEqual(stats['rhythm/' + added.id], { n: 3, styles: { Roots: 2, 'Lovers Rock': 1 } });
assert.deepStrictEqual(stats['rhythm/rolls'], { n: 4, styles: { Dancehall: 3 } });
assert.strictEqual(stats['lyrics/unsure'], undefined);
assert.deepStrictEqual(Q.heard(D, {}), {});
// definitions: per working style, the answers heard on a third of its records
const defs = Q.definitions(D, saved);
assert.strictEqual(defs[0].style, 'Dancehall'); assert.strictEqual(defs[0].n, 3);
assert.deepStrictEqual(defs[0].answers.slice(0, 2).map((x) => x.text), ['Drum machine', 'Singer']);
assert.ok(defs[0].answers.some((x) => x.text === 'Dancehall, with rolls: Two Friends' && x.n === 1));
assert.deepStrictEqual(Q.styles(saved, ['Roots']), ['Roots', 'Lovers Rock', 'Dancehall']);
// kinds move: made a kind, set free, removed with their answer staying, merged
const asKind = Q.setParent(D, 'rhythm', added.id, 'onedrop');
assert.strictEqual(Q.option(Q.question(asKind, 'rhythm'), added.id).parent, 'onedrop');
assert.strictEqual(Q.option(Q.question(Q.setParent(asKind, 'rhythm', added.id, null), 'rhythm'), added.id).parent, null);
assert.strictEqual(Q.setParent(D, 'rhythm', 'rolls', 'rolls'), D);
assert.strictEqual(Q.option(Q.question(Q.setParent(D, 'rhythm', 'rolls', 'juggling'), 'rhythm'), kind.id).parent, 'juggling');
const gone = Q.removeOption(D, 'rhythm', 'rolls');
assert.strictEqual(Q.option(Q.question(gone, 'rhythm'), kind.id).parent, null);
const def2 = JSON.parse(JSON.stringify(D));
def2.questions[3].skip = { q: 'rhythm', in: ['rolls'] };
const merged = Q.mergeOption(def2, 'rhythm', 'rolls', 'juggling');
assert.strictEqual(Q.question(merged, 'rhythm').opts.length, kq.opts.length - 1);
assert.deepStrictEqual(merged.questions[3].skip.in, ['juggling']);
assert.strictEqual(Q.option(Q.question(merged, 'rhythm'), kind.id).parent, 'juggling');
assert.strictEqual(Q.option(Q.question(Q.mergeOption(D, 'rhythm', 'rolls', kind.id), 'rhythm'), kind.id).parent, null);
assert.deepStrictEqual(Object.keys(Q.remapAnswers(saved, 'rhythm', 'rolls', 'juggling')), ['r4', 'r5', 'r7']);
assert.strictEqual(saved.r4.a.rhythm, 'rolls');
// older data: a follow-up question of 0244 becomes kinds, and the answers saved under it are still read
const old = JSON.parse(JSON.stringify(def));
old.questions.splice(3, 0, { id: 'q101', q: 'Which kind of rolls?', skip: null, when: { q: 'rhythm', in: ['rolls'] }, opts: [{ id: 'o102', label: 'Two Friends', hint: 'rimshot on the three', lean: { Roots: 'lean' }, adds: [], only: null }] });
const up = Q.upgrade(old);
assert.deepStrictEqual(up.questions.map((q) => q.id), ['decade', 'drums', 'rhythm', 'voice', 'lyrics']);
assert.strictEqual(Q.option(Q.question(up, 'rhythm'), 'o102').parent, 'rolls');
assert.deepStrictEqual(up.moved, { q101: 'rhythm' });
assert.deepStrictEqual(Q.moved(up, { rhythm: 'rolls', q101: 'o102', voice: 'singer' }), { rhythm: 'o102', voice: 'singer' });
assert.strictEqual(Q.upgrade(def), def);
assert.strictEqual(Q.upgrade(up), up);
// ── groups (decision 0246) ──
const G = require('./groups.js');
const grecs = G.records(D, Object.assign({ junk: { styles: ['x'] } }, saved));
assert.strictEqual(grecs.length, 7);
// by rhythm: kinds under their answer, biggest first
const byR = G.groupBy(D, grecs, 'rhythm');
assert.deepStrictEqual(byR.rows.map((r) => [r.id, r.n]), [['rolls', 4], [added.id, 3]]);
assert.deepStrictEqual(byR.rows[0].kinds, [{ id: kind.id, label: 'Two Friends', n: 1 }]);
assert.strictEqual(byR.rest, 0);
// split a group by a second question, or by its kinds
const gsplit = G.groupBy(D, grecs, 'decade', byR.rows[0].where);
assert.deepStrictEqual(gsplit.rows.map((r) => [r.id, r.n]), [['1980s', 2], ['1990s', 2]]);
assert.strictEqual(G.key(gsplit.rows[0].where), 'decade=1980s,rhythm=rolls');
assert.deepStrictEqual(G.parse(D, 'decade=1980s,rhythm=rolls'), { decade: ['1980s'], rhythm: ['rolls'] });
assert.strictEqual(G.parse(D, 'rhythm=nope'), null); assert.strictEqual(G.parse(D, ''), null);
const gkinds = G.byKinds(D, grecs, 'rhythm', 'rolls');
assert.deepStrictEqual([gkinds.rows.map((r) => [r.id, r.n]), gkinds.rest], [[[kind.id, 1]], 3]);
assert.strictEqual(G.groupBy(D, grecs, 'lyrics').rest, 1);   // "Not sure" says nothing
assert.strictEqual(G.title(D, { rhythm: ['rolls', added.id], decade: ['1980s'] }), '1980s · Dancehall, with rolls + Steady digi');
// naming: a candidate is its definition; an empty name takes it away
let store = G.name(G.empty(), { rhythm: [added.id] }, ' Digi roots ');
assert.deepStrictEqual(store.list, [{ id: 'g101', name: 'Digi roots', where: { rhythm: [added.id] } }]);
store = G.name(store, { rhythm: [added.id] }, 'Steady');
assert.deepStrictEqual(store.list.map((c) => c.name), ['Steady']);
store = G.name(store, { rhythm: [kind.id] }, 'Two Friends style');
const gplan = G.plan(D, store, grecs, 'rhythm');
assert.deepStrictEqual(gplan.rows.map((r) => [r.label, r.name, r.n]), [['Dancehall, with rolls', '', 4], ['Steady digi', 'Steady', 3]]);
assert.deepStrictEqual(gplan.rows[0].inside, [{ name: 'Two Friends style', n: 1 }]);
// measured: thin under 5, fat over a third once 15 are described; overlap between candidates
let cands = G.candidates(D, store, grecs);
assert.deepStrictEqual(cands.map((c) => [c.name, c.n, c.thin, c.fat]), [['Steady', 3, true, false], ['Two Friends style', 1, true, false]]);
assert.deepStrictEqual(cands[0].also, []);
assert.strictEqual(G.covered(D, store, grecs), 4);
assert.deepStrictEqual(G.measure(6, 15), { n: 6, share: 0.4, thin: false, fat: true });
assert.strictEqual(G.measure(6, 14).fat, false);
assert.strictEqual(G.verdict(G.measure(2, 30)), 'thin: under 5 records');
// merge: two answers under one name stand as one row; the single candidates they were go
const gm = G.merge(store, 'rhythm', [added.id], ['rolls'], '');
assert.deepStrictEqual(gm.store.list.map((c) => [c.name, G.key(c.where)]), [['Two Friends style', 'rhythm=' + kind.id], ['Steady', 'rhythm=' + [added.id, 'rolls'].sort().join('+')]]);
const plan2 = G.plan(D, gm.store, grecs, 'rhythm');
assert.deepStrictEqual(plan2.rows.map((r) => [r.name, r.n]), [['Steady', 7]]);
cands = G.candidates(D, gm.store, grecs);
assert.deepStrictEqual(cands[1].also, [{ name: 'Steady', n: 1, inside: true, holds: false }]);
assert.deepStrictEqual(G.noted(G.pick(D, grecs, { rhythm: ['rolls'] })), [{ style: 'Dancehall', n: 3 }]);
// a candidate whose answer was removed is dropped
assert.deepStrictEqual(G.clean(Q.removeOption(D, 'rhythm', kind.id), gm.store).list.map((c) => c.name), ['Steady']);
assert.strictEqual(G.first(D), 'rhythm');

// ── several answers to one question (the Checklist, decision 0248) ──
const multi = Object.assign({}, saved, { r8: { a: { decade: '1980s', rhythm: [added.id, kind.id], lyrics: ['love', 'party'] }, styles: [] } });
assert.strictEqual(Q.heard(D, multi)['rhythm/' + added.id].n, 4);
assert.strictEqual(Q.heard(D, multi)['rhythm/rolls'].n, 5);
assert.strictEqual(Q.label(D, 'lyrics', ['love', 'party']), 'Love, Party and dance');
const mrecs = G.records(D, multi), mg = G.groupBy(D, mrecs, 'rhythm');
assert.deepStrictEqual(mg.rows.map((r) => [r.id, r.n]), [['rolls', 5], [added.id, 4]]);   // r8 sits in both
assert.strictEqual(mg.rest, 0); assert.strictEqual(mg.total, 8);
assert.strictEqual(G.plan(D, G.merge(G.empty(), 'rhythm', [added.id], ['rolls'], 'Both').store, mrecs, 'rhythm').rows[0].n, 8);   // counted once
assert.strictEqual(G.byKinds(D, mrecs, 'rhythm', 'rolls').rows[0].n, 2);
assert.deepStrictEqual(Q.remapAnswers({ r8: multi.r8 }, 'rhythm', kind.id, added.id).r8.a.rhythm, added.id);
assert.deepStrictEqual(Q.remapAnswers({ r8: multi.r8 }, 'lyrics', 'love', 'slack').r8.a.lyrics, ['slack', 'party']);
assert.strictEqual(Q.next(D, { decade: '1980s', drums: ['none', 'machine'] }).id, 'voice');   // skip holds when any answer is in

// ── the shelves of Which shelf (decision 0256) ──
const S = require('./shelves.js');
let sh = S.empty();
assert.deepStrictEqual(S.rows(sh), [[], [], []]);
const sa = S.add(sh, 'Roots', 0); sh = sa.store;
const sb2 = S.add(sh, ' Digi ', 0); sh = sb2.store;
const sc = S.add(sh, '', 2); sh = sc.store;
assert.deepStrictEqual(S.rows(sh).map((r) => r.map((x) => x.name)), [['Roots', 'Digi'], [], ['Shelf 3'], []]);   // one empty row after the last one in use (0263)
assert.notStrictEqual(sa.id, sb2.id);
sh = S.rename(sh, sc.id, 'Oddities'); assert.strictEqual(S.find(sh, sc.id).name, 'Oddities');
assert.strictEqual(S.rename(sh, sc.id, '  '), sh);   // an empty name changes nothing
sh = S.move(sh, sc.id, 0, 1);
assert.deepStrictEqual(S.rows(sh)[0].map((x) => x.name), ['Roots', 'Oddities', 'Digi']);
assert.deepStrictEqual(S.place(sh, sc.id), { row: 0, index: 1, count: 3 });
sh = S.step(sh, sc.id, -1); assert.deepStrictEqual(S.rows(sh)[0].map((x) => x.name), ['Oddities', 'Roots', 'Digi']);
assert.strictEqual(S.step(sh, sc.id, -1), sh);   // already first
sh = S.move(sh, sb2.id, 1); assert.deepStrictEqual(S.rows(sh).map((r) => r.length), [2, 1, 0]);
assert.strictEqual(S.find(S.move(sh, sb2.id, 9, 5), sb2.id).row, 9);   // any row (0263)
sh = S.move(sh, sb2.id, -4, 5); assert.strictEqual(S.find(sh, sb2.id).row, 0);   // a row that cannot be is the first
const placed = { r1: { shelf: sa.id }, r2: { shelf: sa.id }, r3: { shelf: 'gone' }, r4: { style: 'Roots' } };
const rids = ['r1', 'r2', 'r3', 'r4', 'r5'];
assert.deepStrictEqual(S.on(sh, placed, sa.id, rids), ['r1', 'r2']);
assert.deepStrictEqual(S.loose(sh, placed, rids), ['r3', 'r4', 'r5']);   // a shelf that is gone, or an old style answer: not placed
assert.strictEqual(S.shelfOf(S.remove(sh, sa.id), placed, 'r1'), null);
const drawn = S.draw(rids, 3, ['r1'], () => 0);
assert.deepStrictEqual(drawn, ['r2', 'r3', 'r4']);
assert.strictEqual(S.draw(rids, 9, []).length, 5);
assert.deepStrictEqual(S.clean({ n: 4, list: [{ id: 'a', name: '', row: 7 }, { id: 'a', name: 'twice' }, null] }), { n: 4, list: [{ id: 'a', name: 'Shelf', row: 7 }] });
assert.deepStrictEqual(S.clean(null), S.empty());
// sub-shelves (decision 0258)
let ss = S.empty(); const pA = S.add(ss, 'Digi', 0); ss = pA.store; const pB = S.add(ss, 'Roots', 1); ss = pB.store;
const u1 = S.add(ss, 'Slow', 0, pA.id); ss = u1.store; const u2 = S.add(ss, '', 0, pA.id); ss = u2.store; const u3 = S.add(ss, 'Heavy', 2, pB.id); ss = u3.store;
assert.strictEqual(S.find(ss, u2.id).name, 'Sub-shelf 2');
assert.deepStrictEqual(S.rows(ss).map((r) => r.map((x) => x.name)), [['Digi'], ['Roots'], []]);   // the board shows shelves only
assert.deepStrictEqual(S.rows(ss, pA.id).map((r) => r.map((x) => x.name)), [['Slow', 'Sub-shelf 2'], [], []]);
assert.ok(S.add(ss, 'deeper', 0, u1.id).id); assert.strictEqual(S.add(ss, 'nowhere', 0, 'gone').id, null);   // any depth (0262), but under a shelf that exists
ss = S.step(ss, u2.id, -1); assert.deepStrictEqual(S.rows(ss, pA.id)[0].map((x) => x.name), ['Sub-shelf 2', 'Slow']);
assert.strictEqual(S.find(ss, u2.id).parent, pA.id);
ss = S.move(ss, pB.id, 0, 0); assert.deepStrictEqual(S.rows(ss)[0].map((x) => x.name), ['Roots', 'Digi']);
assert.strictEqual(S.rows(ss, pB.id)[2][0].name, 'Heavy');   // moving a shelf leaves the sub-shelves alone
const sp = { r1: { shelf: pA.id, sub: u1.id }, r2: { shelf: pA.id }, r3: { shelf: pA.id, sub: u3.id }, r4: { shelf: u1.id } };
assert.strictEqual(S.subOf(ss, sp, 'r1'), u1.id);
assert.strictEqual(S.subOf(ss, sp, 'r3'), null);   // a sub-shelf of another shelf
assert.strictEqual(S.shelfOf(ss, sp, 'r4'), null);   // a sub-shelf is not a shelf
assert.deepStrictEqual(S.on(ss, sp, pA.id, ['r1', 'r2', 'r3', 'r4']), ['r1', 'r2', 'r3']);
assert.deepStrictEqual(S.inSub(ss, sp, u1.id, ['r1', 'r2', 'r3']), ['r1']);
assert.deepStrictEqual(S.looseIn(ss, sp, pA.id, ['r1', 'r2', 'r3', 'r4']), ['r2', 'r3']);
assert.deepStrictEqual(S.children(ss, pA.id).map((x) => x.id).sort(), [u1.id, u2.id].sort());
assert.deepStrictEqual(S.remove(ss, pA.id).list.map((x) => x.name).sort(), ['Heavy', 'Roots']);   // a shelf goes with its sub-shelves
assert.deepStrictEqual(S.clean({ n: 9, list: [{ id: 'a', name: 'A', row: 0 }, { id: 'b', name: 'B', row: 0, parent: 'a' }, { id: 'c', name: 'C', row: 0, parent: 'b' }, { id: 'd', name: 'D', row: 0, parent: 'gone' }, { id: 'x', name: 'X', row: 0, parent: 'y' }, { id: 'y', name: 'Y', row: 0, parent: 'x' }] }).list.map((x) => x.id), ['a', 'b', 'c']);   // any depth; orphans and loops go

// moving a whole shelf (decisions 0259, 0262)
{
  const st = { n: 9, list: [{ id: 'a', name: 'A', row: 0 }, { id: 'b', name: 'B', row: 1 }, { id: 'a1', name: 'A1', row: 0, parent: 'a' }, { id: 'b1', name: 'B1', row: 0, parent: 'b' }] };
  const pl = { r1: { shelf: 'a' }, r2: { shelf: 'a', sub: 'a1' }, r3: { shelf: 'b', sub: 'b1' }, r4: { shelf: 'b' } }, all = ['r1', 'r2', 'r3', 'r4', 'r5'];
  const tg = S.targets(st, 'a');
  assert.deepStrictEqual(tg.nest.map((x) => x.id), ['b', 'b1']);
  assert.deepStrictEqual(tg.pour.map((x) => x.name), ['B', 'B › B1']);
  assert.deepStrictEqual(S.targets(st, 'a1').nest.map((x) => x.id), ['', 'b', 'b1']);   // the board, and not its own shelf again
  assert.deepStrictEqual(S.targets(st, 'a1').pour.map((x) => x.id), ['a', 'b', 'b1']);
  const n = S.nest(st, pl, 'a', 'b', all);                                            // A becomes a sub-shelf of B and keeps A1
  assert.deepStrictEqual(n.store.list.map((x) => x.id + '/' + (x.parent || '')), ['b/', 'a1/a', 'b1/b', 'a/b']);
  assert.deepStrictEqual(n.changed, { r1: { shelf: 'b', sub: 'a' }, r2: { shelf: 'b', sub: 'a1' } });
  const after = Object.assign({}, pl, n.changed);
  assert.deepStrictEqual(S.on(n.store, after, 'a', all), ['r1', 'r2']);
  assert.deepStrictEqual(S.looseIn(n.store, after, 'a', all), ['r1']);
  assert.strictEqual(S.on(n.store, after, 'b', all).length, 4);
  assert.strictEqual(S.within(n.store, after, 'b', 'r2'), 'a'); assert.strictEqual(S.within(n.store, after, 'a', 'r2'), 'a1'); assert.strictEqual(S.within(n.store, after, 'a', 'r1'), null);
  assert.strictEqual(S.label(n.store, 'a1'), 'B › A › A1');
  const deep = S.nest(st, pl, 'a', 'b1', all);                                        // any depth
  assert.deepStrictEqual(deep.changed, { r1: { shelf: 'b', sub: 'a' }, r2: { shelf: 'b', sub: 'a1' } });
  assert.strictEqual(S.path(deep.store, 'a1').length, 4);
  const up = S.nest(st, pl, 'a1', '', all);                                           // a sub-shelf becomes a shelf on the board
  assert.strictEqual(S.find(up.store, 'a1').parent, undefined); assert.deepStrictEqual(up.changed, { r2: { shelf: 'a1' } });
  const p1 = S.pour(st, pl, 'a', 'b1', all);                                          // every record of A into B › B1
  assert.deepStrictEqual(p1.store.list.map((x) => x.id), ['b', 'b1']);
  assert.deepStrictEqual(p1.changed, { r1: { shelf: 'b', sub: 'b1' }, r2: { shelf: 'b', sub: 'b1' } });
  assert.deepStrictEqual(S.pour(st, pl, 'a', 'b', all).changed, { r1: { shelf: 'b' }, r2: { shelf: 'b' } });
  assert.deepStrictEqual(S.pour(st, pl, 'a1', 'a', all).changed, { r2: { shelf: 'a' } });   // a sub-shelf back into its shelf
  assert.deepStrictEqual(S.nest(st, pl, 'b1', 'a', all).changed, { r3: { shelf: 'a', sub: 'b1' } });
  assert.strictEqual(S.nest(st, pl, 'a', 'a', all), null);
  assert.strictEqual(S.nest(st, pl, 'a', 'a1', all), null);                            // not under itself
  assert.strictEqual(S.nest(st, pl, 'a', '', all), null);                              // already on the board
  assert.strictEqual(S.pour(st, pl, 'a', 'a1', all), null);                            // not into its own sub-shelf
  // three levels: add, remove with everything under it
  const l2 = S.add(st, 'A1x', 0, 'a1'); assert.ok(l2.id); assert.strictEqual(S.find(l2.store, l2.id).parent, 'a1');
  assert.deepStrictEqual(S.remove(l2.store, 'a').list.map((x) => x.id), ['b', 'b1']);
  assert.deepStrictEqual(S.at(l2.store, l2.id), { shelf: 'a', sub: l2.id });
}

// rows without a limit, and whole rows moved (decision 0263)
{
  let st = { n: 9, list: [{ id: 'a', name: 'A', row: 0 }, { id: 'b', name: 'B', row: 0 }, { id: 'c', name: 'C', row: 2 }, { id: 'a1', name: 'A1', row: 5, parent: 'a' }] };
  assert.strictEqual(S.rows(st).length, 4);                 // rows 0..2 in use, one empty after
  assert.strictEqual(S.rows(st, 'a').length, 7);
  assert.strictEqual(S.rows(S.empty()).length, 3);
  st = S.move(st, 'b', 3); assert.strictEqual(S.rows(st).length, 5); assert.strictEqual(S.find(st, 'b').row, 3);
  const dn = S.moveRow(st, null, 0, 1);                     // row 1 (A) changes places with the empty row 2
  assert.deepStrictEqual(dn.list.filter((x) => !x.parent).map((x) => x.id + x.row).sort(), ['a1', 'b3', 'c2']);
  const sw = S.moveRow(st, null, 2, 1);                     // C and B change rows
  assert.strictEqual(S.find(sw, 'c').row, 3); assert.strictEqual(S.find(sw, 'b').row, 2);
  assert.strictEqual(S.find(sw, 'a1').row, 5);              // the rows of another shelf are left alone
  assert.strictEqual(S.moveRow(st, null, 0, -1), st);
  assert.strictEqual(S.find(S.moveRow(st, 'a', 5, -1), 'a1').row, 4);
}

// views of the shelves (decision 0260)
{
  let v = S.views(null);
  assert.deepStrictEqual(v, { n: 2, current: 'v1', list: [{ id: 'v1', name: 'View 1' }] });
  assert.strictEqual(S.viewRow('v1'), 'shelves'); assert.strictEqual(S.viewRow('v2'), 'shelves:v2');
  const made = S.addView(v, ''); v = made.views;
  assert.strictEqual(made.id, 'v2'); assert.strictEqual(v.current, 'v2'); assert.strictEqual(v.list[1].name, 'View 2');
  v = S.renameView(v, 'v2', ' By rhythm '); assert.strictEqual(S.viewOf(v, 'v2').name, 'By rhythm');
  assert.strictEqual(S.showView(v, 'v1').current, 'v1'); assert.strictEqual(S.showView(v, 'nope').current, 'v2');
  assert.strictEqual(S.removeView(v, 'v1'), v);                       // the first view stays
  const gone = S.removeView(v, 'v2'); assert.strictEqual(gone.current, 'v1'); assert.strictEqual(gone.list.length, 1);
  assert.strictEqual(S.addView(gone, '').id, 'v3');                    // ids are not used twice
  assert.strictEqual(S.views({ n: 5, current: 'gone', list: [{ id: 'v4', name: 'X' }] }).current, 'v1');
  const st = { n: 3, list: [{ id: 'a', name: 'A', row: 0 }, { id: 'a1', name: 'A1', row: 0, parent: 'a' }] };
  assert.deepStrictEqual(S.copyPlaced(st, { r1: { shelf: 'a', sub: 'a1' }, r2: { shelf: 'a', sub: 'zz' }, r3: { shelf: 'gone' } }, ['r1', 'r2', 'r3', 'r4']),
    { r1: { shelf: 'a', sub: 'a1' }, r2: { shelf: 'a' } });
}

// what a shelf is: container, genre (default, not stored) or tag (decision 0274)
{
  let st = { n: 4, list: [{ id: 'a', name: 'A', row: 0 }, { id: 'a1', name: 'A1', row: 0, parent: 'a' }, { id: 'b', name: 'B', row: 1 }] };
  assert.strictEqual(S.kindOf(S.find(st, 'a')), 'genre');
  st = S.setKind(st, 'a', 'container'); st = S.setKind(st, 'a1', 'tag');
  assert.strictEqual(S.kindOf(S.find(st, 'a')), 'container'); assert.strictEqual(S.kindOf(S.find(st, 'a1')), 'tag');
  assert.strictEqual(S.setKind(st, 'a', 'nope'), st);
  assert.strictEqual('kind' in S.find(S.setKind(st, 'a', 'genre'), 'a'), false);           // the default is not stored
  assert.strictEqual(S.kindOf(S.find(S.clean(st), 'a1')), 'tag');                          // kept by clean,
  assert.strictEqual(S.kindOf(S.find(S.move(st, 'a', 2), 'a')), 'container');              // by a move,
  assert.strictEqual(S.kindOf(S.find(S.moveRow(st, null, 0, 1), 'a')), 'container');       // by a row move,
  assert.strictEqual(S.kindOf(S.find(S.rename(st, 'a1', 'X'), 'a1')), 'tag');              // by a rename
  assert.strictEqual(S.kindOf(S.find(S.nest(st, {}, 'a', 'b', []).store, 'a')), 'container');   // and when nested
  assert.strictEqual(S.clean({ n: 2, list: [{ id: 'a', name: 'A', row: 0, kind: 'weird' }] }).list[0].kind, undefined);
}

// the shop genres and tags a shelf is linked to (decision 0282): a pointer, kept like the kind
{
  let st = { n: 4, list: [{ id: 'a', name: 'A', row: 0 }, { id: 'b', name: 'B', row: 1 }] };
  assert.deepStrictEqual(S.linksOf(S.find(st, 'a')), []);
  st = S.setLinks(st, 'a', [{ kind: 'genre', id: 'g1' }, { kind: 'tag', id: 't1' }, { kind: 'genre', id: 'g1' }, { kind: 'x', id: 'q' }, null]);
  assert.deepStrictEqual(S.linksOf(S.find(st, 'a')), [{ kind: 'genre', id: 'g1' }, { kind: 'tag', id: 't1' }]);
  assert.strictEqual(S.linksOf(S.find(S.clean(st), 'a')).length, 2);                       // kept by clean,
  assert.strictEqual(S.linksOf(S.find(S.move(st, 'a', 2), 'a')).length, 2);                // by a move,
  assert.strictEqual(S.linksOf(S.find(S.rename(st, 'a', 'X'), 'a')).length, 2);            // by a rename
  assert.strictEqual(S.linksOf(S.find(S.nest(st, {}, 'a', 'b', []).store, 'a')).length, 2);   // and when nested
  assert.strictEqual('links' in S.find(S.setLinks(st, 'a', []), 'a'), false);              // none = not stored
}

// Apply to listings (decision 0284): the links on a record's line of shelves, deepest first; genres replace, tags add
{
  let st = { n: 5, list: [{ id: 'a', name: 'A', row: 0 }, { id: 'a1', name: 'A1', row: 0, parent: 'a' }, { id: 'a2', name: 'A2', row: 0, parent: 'a1' }, { id: 'b', name: 'B', row: 1 }] };
  st = S.setLinks(st, 'a', [{ kind: 'genre', id: 'gA' }, { kind: 'tag', id: 'tA' }]);
  st = S.setLinks(st, 'a2', [{ kind: 'genre', id: 'gA2' }, { kind: 'tag', id: 'tA' }, { kind: 'tag', id: 't2' }]);
  const placed = { r1: { shelf: 'a', sub: 'a2' }, r2: { shelf: 'a' }, r3: { shelf: 'b' }, r4: { shelf: 'a', sub: 'a1' } };
  const plan = S.linkPlan(st, placed, ['r1', 'r2', 'r3', 'r4', 'r5']);
  assert.deepStrictEqual(plan, { r1: { genres: ['gA2', 'gA'], tags: ['tA', 't2'] }, r2: { genres: ['gA'], tags: ['tA'] }, r4: { genres: ['gA'], tags: ['tA'] } });
  const ch = S.linkChanges(plan, { r1: ['gA2', 'gA'], r2: ['old', 'gA'], r4: [] }, { r1: ['t2', 'other'], r2: ['tA'] });
  assert.deepStrictEqual(ch, { genres: { r2: ['gA'], r4: ['gA'] }, tags: { r1: ['tA'], r4: ['tA'] } });
  // shelves with no link stand for the genre / tag of their name; a container for nothing; a name not in the shop is missing
  let ns = { n: 5, list: [{ id: 'a', name: 'Digital', row: 0, kind: 'container' }, { id: 'a1', name: 'Late Dancehall', row: 0, parent: 'a' },
    { id: 'a2', name: 'Riddim Pick', row: 0, parent: 'a1', kind: 'tag' }, { id: 'b', name: 'Brand New', row: 1 }, { id: 'c', name: 'Linked', row: 1, links: [{ kind: 'genre', id: 'gX' }] }] };
  const nl = S.nameLinks(ns, (kind, name) => ({ 'genre:late dancehall': 'g3', 'tag:riddim pick': 't1' })[kind + ':' + name.toLowerCase()]);
  assert.deepStrictEqual(nl.store.list.map((s) => S.linksOf(s).map((l) => l.id).join()), ['', 'g3', 't1', 'new:genre:brand new', 'gX']);
  assert.deepStrictEqual(nl.missing, [{ kind: 'genre', name: 'Brand New', id: 'new:genre:brand new' }]);
  assert.deepStrictEqual(S.linkPlan(nl.store, { r1: { shelf: 'a', sub: 'a2' } }, ['r1']), { r1: { genres: ['g3'], tags: ['t1'] } });
  // the genre families of the tree: nearest genre shelf above, containers and tags stepped over
  const fam = { n: 9, list: [{ id: 'a', name: 'Dancehall', row: 0, links: [{ kind: 'genre', id: 'gD' }] }, { id: 'b', name: 'Box', row: 0, parent: 'a', kind: 'container' },
    { id: 'c', name: 'Late', row: 0, parent: 'b', links: [{ kind: 'genre', id: 'gL' }] }, { id: 'd', name: 'Pick', row: 0, parent: 'c', kind: 'tag', links: [{ kind: 'tag', id: 't1' }] },
    { id: 'e', name: '00s', row: 0, parent: 'd', links: [{ kind: 'genre', id: 'g0' }] }, { id: 'f', name: 'Loose', row: 1 }, { id: 'g', name: 'Late again', row: 1, links: [{ kind: 'genre', id: 'gL' }] }] };
  assert.deepStrictEqual(S.genreParents(fam), { gD: null, gL: 'gD', g0: 'gL' });
  // a line with tags only leaves the genres alone
  const only = S.linkChanges({ r9: { genres: [], tags: ['t'] } }, { r9: ['keep'] }, {});
  assert.deepStrictEqual(only, { genres: {}, tags: { r9: ['t'] } });
}

// the main view (decision 0295): kept by every change to the views, gone with its view
{
  let v = S.views(null);
  v = S.addView(v, 'B').views;
  assert.strictEqual('main' in v, false);
  v = S.setMain(v, 'v2'); assert.strictEqual(v.main, 'v2');
  assert.strictEqual(S.views(JSON.parse(JSON.stringify(v))).main, 'v2');
  assert.strictEqual(S.renameView(v, 'v2', 'C').main, 'v2'); assert.strictEqual(S.showView(v, 'v1').main, 'v2');
  assert.strictEqual(S.addView(v, '').views.main, 'v2');
  assert.strictEqual('main' in S.removeView(v, 'v2'), false);
  assert.strictEqual('main' in S.setMain(v, null), false); assert.strictEqual('main' in S.setMain(v, 'nope'), false);
}

console.log('taxonomy: ok');
