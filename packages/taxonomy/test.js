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
console.log('taxonomy: ok');
