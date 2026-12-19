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
// the year answers the decade; with no year it is the first question
assert.deepStrictEqual(Q.known(def, 1983), { decade: '1980s' });
assert.strictEqual(Q.next(def, {}).id, 'decade');
assert.strictEqual(Q.next(def, Q.known(def, 1983)).id, 'drums');
// no drums: the rhythm is skipped; an instrumental has no lyrics
assert.strictEqual(Q.next(def, { decade: '1980s', drums: 'none' }).id, 'voice');
assert.strictEqual(Q.next(def, { decade: '1980s', drums: 'live', rhythm: 'onedrop', voice: 'inst' }), null);
// answers offered by decade; all of them while the decade is not known
const rhythm = Q.question(def, 'rhythm');
assert.deepStrictEqual(Q.options(rhythm, { decade: '1960s' }).map((o) => o.id), ['ska', 'rocksteady', 'early', 'other', 'unsure']);
assert.strictEqual(Q.options(rhythm, {}).length, rhythm.opts.length);
assert.ok(Q.options(rhythm, { decade: 'unknown' }).some((o) => o.id === 'other'));
// the verdict
assert.deepStrictEqual(Q.derive(def, { decade: '1970s', drums: 'live', rhythm: 'onedrop', voice: 'singer', lyrics: 'conscious' }).styles, ['Roots']);
assert.deepStrictEqual(Q.derive(def, { decade: '1980s', drums: 'live', rhythm: 'onedrop', voice: 'singer', lyrics: 'love' }).styles, ['Lovers Rock']);
assert.deepStrictEqual(Q.derive(def, { decade: '1990s', drums: 'machine', rhythm: 'steppers', voice: 'singer', lyrics: 'conscious' }).styles.sort(), ['Roots', 'Steppers']);
const hall = Q.derive(def, { decade: '1990s', drums: 'machine', rhythm: 'dembow', voice: 'deejay', lyrics: 'conscious' });
assert.deepStrictEqual(hall.styles, ['Dancehall']);   // dem bow rules Roots out
assert.deepStrictEqual(hall.adds, ['Digi', 'Dem Bow']);
assert.deepStrictEqual(Q.derive(def, { decade: '1960s', drums: 'live', rhythm: 'ska', voice: 'singer', lyrics: 'love' }).styles, ['Ska & R&B']);
assert.deepStrictEqual(Q.derive(def, { drums: 'unsure', voice: 'singjay', lyrics: 'other' }).styles, []);
assert.strictEqual(Q.signature(def, { decade: '1970s', drums: 'live', rhythm: 'unsure', voice: 'singer', lyrics: 'love' }), 'Live kit · Singer · Love');
assert.ok(Q.styles(def, ['Roots']).indexOf('Ska & R&B') > 0);
assert.strictEqual(Q.ruleText(rhythm.opts.filter((o) => o.id === 'dembow')[0]), 'strongly Dancehall, rules out Roots, rules out Lovers Rock, adds Dem Bow');
// definitions: per style, the commonest combination and the corrections
const saved = { r1: { a: { drums: 'live', rhythm: 'onedrop', voice: 'singer', lyrics: 'conscious' }, styles: ['Roots'], agreed: true },
  r2: { a: { drums: 'live', rhythm: 'rockers', voice: 'singer', lyrics: 'conscious' }, styles: ['Roots'], agreed: false } };
const defs = Q.definitions(def, saved);
assert.strictEqual(defs[0].style, 'Roots'); assert.strictEqual(defs[0].n, 2); assert.strictEqual(defs[0].fixed, 1);
// merge Rockers into One drop: one answer less, conditions and saved answers follow, the original is untouched
const def2 = JSON.parse(JSON.stringify(def));
def2.questions[3].skip = { q: 'rhythm', in: ['rockers'] };
const merged = Q.mergeOption(def2, 'rhythm', 'rockers', 'onedrop');
assert.strictEqual(Q.question(merged, 'rhythm').opts.length, rhythm.opts.length - 1);
assert.deepStrictEqual(merged.questions[3].skip.in, ['onedrop']);
assert.strictEqual(Q.question(def2, 'rhythm').opts.length, rhythm.opts.length);
assert.deepStrictEqual(Object.keys(Q.remapAnswers(saved, 'rhythm', 'rockers', 'onedrop')), ['r2']);
assert.strictEqual(Q.remapAnswers(saved, 'rhythm', 'rockers', 'onedrop').r2.a.rhythm, 'onedrop');
assert.strictEqual(saved.r2.a.rhythm, 'rockers');
// a new answer while playing: before the vague ones, the original untouched; a known name gives the existing answer
const added = Q.addOption(def, 'rhythm', ' Steady digi ');
const addedOpts = Q.question(added.def, 'rhythm').opts, addedAt = addedOpts.findIndex((o) => o.id === added.id);
assert.strictEqual(addedOpts[addedAt].label, 'Steady digi');
assert.ok(addedOpts.slice(addedAt + 1).every((o) => Q.VAGUE.test(o.id)) && !Q.VAGUE.test(addedOpts[addedAt - 1].id));
assert.strictEqual(Q.question(def, 'rhythm').opts.length, rhythm.opts.length);
assert.ok(Q.options(Q.question(added.def, 'rhythm'), { decade: '1980s', drums: 'machine' }).some((o) => o.id === added.id));
assert.deepStrictEqual(Q.addOption(def, 'rhythm', 'one DROP'), { def: def, id: 'onedrop' });
assert.strictEqual(Q.addOption(def, 'rhythm', '  ').id, null);
assert.ok(Q.valid(added.def));
// a follow-up question: asked only after its answer, placed right after the question, follows a merge
const fu = Q.addFollowUp(def, 'rhythm', 'rolls');
const fuAt = fu.def.questions.findIndex((q) => q.id === fu.id);
assert.strictEqual(fu.def.questions[fuAt - 1].id, 'rhythm');
assert.deepStrictEqual(fu.def.questions[fuAt].when, { q: 'rhythm', in: ['rolls'] });
assert.strictEqual(def.questions.length, fu.def.questions.length - 1);
const fuDef = Q.addOption(fu.def, fu.id, 'Two Friends').def;
Q.question(fuDef, fu.id).q = 'Which kind of rolls?';
assert.strictEqual(Q.next(fuDef, { decade: '1990s', drums: 'machine', rhythm: 'rolls' }).id, fu.id);
assert.strictEqual(Q.next(fuDef, { decade: '1990s', drums: 'machine', rhythm: 'dembow' }).id, 'voice');
assert.strictEqual(Q.next(fuDef, { decade: '1990s', drums: 'machine' }).id, 'rhythm');
assert.strictEqual(Q.followUps(fuDef, 'rhythm', 'rolls').length, 1);
assert.strictEqual(Q.addFollowUp(fuDef, 'rhythm', 'juggling').def.questions[fuAt + 1].when.in[0], 'juggling');
assert.deepStrictEqual(Q.question(Q.mergeOption(fuDef, 'rhythm', 'rolls', 'juggling'), fu.id).when.in, ['juggling']);
assert.ok(/Two Friends/.test(Q.signature(fuDef, { drums: 'machine', rhythm: 'rolls', [fu.id]: Q.question(fuDef, fu.id).opts[0].id })));
console.log('taxonomy: ok');
