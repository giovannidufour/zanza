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
// nothing learned: no suggestion
assert.deepStrictEqual(Q.suggest(D, Q.learn(D, {}), { drums: 'machine', rhythm: added.id }).styles, []);
// learning: an answer speaks from two records; shares decide; a kind too new lets its parent speak
const rec = (rhythmId, lyrics, styles, agreed) => ({ a: { decade: '1980s', drums: 'machine', rhythm: rhythmId, voice: 'singer', lyrics: lyrics }, styles: styles, suggested: agreed === false ? ['Roots'] : [], agreed: agreed !== false });
const saved = { r1: rec(added.id, 'conscious', ['Roots']), r2: rec(added.id, 'conscious', ['Roots']), r3: rec(added.id, 'love', ['Lovers Rock'], false),
  r4: rec('rolls', 'slack', ['Dancehall']), r5: rec('rolls', 'party', ['Dancehall']), r6: rec(kind.id, 'reality', ['Dancehall']), r7: rec('rolls', 'unsure', []) };
const stats = Q.learn(D, saved);
assert.deepStrictEqual(stats['rhythm/' + added.id], { n: 3, styles: { Roots: 2, 'Lovers Rock': 1 } });
assert.strictEqual(stats['rhythm/rolls'].n, 3);   // the kind counts for its parent, the record with no style does not count
assert.strictEqual(stats['lyrics/unsure'], undefined);
const s1 = Q.suggest(D, stats, { decade: '1980s', drums: 'machine', rhythm: added.id, voice: 'singer', lyrics: 'conscious' });
assert.deepStrictEqual(s1.styles, ['Roots']);
assert.ok(s1.why.indexOf('Conscious: Roots on 2 of 2') >= 0 && s1.why.indexOf('Steady digi: Roots on 2 of 3') >= 0);
const s2 = Q.suggest(D, stats, { rhythm: kind.id });
assert.deepStrictEqual(s2.styles, ['Dancehall']);
assert.deepStrictEqual(s2.why, ['Dancehall, with rolls: Dancehall on 3 of 3']);
// the first records: one style so far is the suggestion, once an answer was heard twice
const first = { r1: rec(added.id, 'conscious', ['Roots']), r2: rec(added.id, 'conscious', ['Roots']) };
assert.deepStrictEqual(Q.suggest(D, Q.learn(D, first), { rhythm: added.id }), { styles: ['Roots'], why: ['Your records so far: Roots on 2 of 2'], seen: 1 });
assert.deepStrictEqual(Q.suggest(D, Q.learn(D, first), { rhythm: 'rolls' }).styles, []);
assert.strictEqual(Q.learn(D, saved, 'r3')['rhythm/' + added.id].n, 2);   // the record in hand is left out
// definitions: per style, the answers heard on a third of its records, and the corrections
const defs = Q.definitions(D, saved);
assert.strictEqual(defs[0].style, 'Dancehall'); assert.strictEqual(defs[0].n, 3);
assert.deepStrictEqual(defs[0].answers.slice(0, 2).map((x) => x.text), ['Drum machine', 'Singer']);
assert.ok(defs[0].answers.some((x) => x.text === 'Dancehall, with rolls: Two Friends' && x.n === 1));
assert.strictEqual(defs.filter((d) => d.style === 'Lovers Rock')[0].fixed, 1);
assert.strictEqual(Q.definitions(D, { r1: { a: { rhythm: 'rolls' }, styles: ['Dancehall'], suggested: [], agreed: false } })[0].fixed, 0);   // no suggestion = nothing to correct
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
console.log('taxonomy: ok');
