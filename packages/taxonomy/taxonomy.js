/* packages/taxonomy/taxonomy.js — the working vocabulary of admin → Play (decision 0240).
   The shop's genres and tags grew by hand and from Discogs; before they are cleaned up, Gio answers a few questions
   per record in the admin (Play). This file holds what those questions need:
   · WORDS: what each genre / tag of today is taken for: a style (the future genre), a sound, a form, a pick of Gio's,
     just the decade (the year already says it) or nothing. Several words can stand for one name ("90s Dancehall",
     "Ragga" → Dancehall). A PROPOSAL to start from, not the shop's taxonomy: the shop still reads genres and tags.
   · LOOKALIKES: pairs of words that may be the same thing (the game "Same or different").
   · DECADES: the answers of "Which decade".
   No dependencies, no DOM. CommonJS (tests), classic script (window.HighmuzikTaxonomy).
   A word that is not listed is left out (a new genre created later counts as no style until it is added here). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HighmuzikTaxonomy = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // [kind, word, facet, name]: kind 'genre' | 'tag'; facet 'style' | 'sound' | 'form' | 'pick' | 'era' | 'drop'
  var WORDS = [
    ['genre', 'Dancehall', 'style', 'Dancehall'], ['genre', '80s Dancehall', 'style', 'Dancehall'], ['genre', '90s Dancehall', 'style', 'Dancehall'],
    ['genre', '00s Dancehall', 'style', 'Dancehall'], ['genre', 'Dancehall Digi', 'style', 'Dancehall'], ['genre', 'Ragga', 'style', 'Dancehall'],
    ['genre', 'Rub-a-dub', 'style', 'Dancehall'],
    ['genre', 'Roots', 'style', 'Roots'], ['genre', 'Roots Reggae', 'style', 'Roots'], ['genre', 'Rockers', 'style', 'Roots'],
    ['genre', 'Lovers Rock', 'style', 'Lovers Rock'], ['genre', 'Lovers', 'style', 'Lovers Rock'],
    ['genre', 'Steppers', 'style', 'Steppers'], ['genre', 'UK Steppers', 'style', 'Steppers'], ['genre', 'Jamaican Steppers', 'style', 'Steppers'],
    ['genre', 'Dub', 'style', 'Dub'],
    ['genre', 'Ska', 'style', 'Ska & R&B'], ['genre', 'Rhythm & Blues', 'style', 'Ska & R&B'],
    ['genre', 'Rocksteady', 'style', 'Rocksteady'], ['genre', 'Early Reggae', 'style', 'Early Reggae'],
    ['genre', 'Soul', 'style', 'Soul & Boogie'], ['genre', 'Disco', 'style', 'Soul & Boogie'], ['genre', 'Boogie/Rap', 'style', 'Soul & Boogie'],
    ['genre', '70s Reggae', 'era', ''], ['genre', '80s Reggae', 'era', ''], ['genre', '90s Reggae', 'era', ''],
    ['genre', 'Reggae', 'drop', ''], ['genre', 'Instrumental', 'drop', ''],
    ['tag', 'Digi', 'sound', 'Digi'], ['tag', 'Dem Bow', 'sound', 'Dem Bow'],
    ['tag', 'Instrumental', 'form', 'Instrumental'], ['tag', 'Cover', 'form', 'Cover'],
    ['tag', 'Riddim Pick', 'pick', 'Riddim Pick'], ['tag', 'Oddities', 'pick', 'Oddities'], ['tag', 'Real rare', 'pick', 'Real rare'],
    ['tag', 'Boss', 'pick', 'Boss'], ['tag', 'Revival', 'pick', 'Revival'],
    ['tag', 'Not on Discogs', 'drop', '']
  ];
  // [kind, word] pairs; the first is the reference the others are compared with
  var LOOKALIKES = [
    [['genre', 'Lovers'], ['genre', 'Lovers Rock']],
    [['genre', 'Roots'], ['genre', 'Roots Reggae']],
    [['genre', 'Steppers'], ['genre', 'UK Steppers'], ['genre', 'Jamaican Steppers']],
    [['genre', 'Dancehall'], ['genre', 'Dancehall Digi'], ['genre', '80s Dancehall'], ['genre', '90s Dancehall'], ['genre', '00s Dancehall'], ['genre', 'Ragga']],
    [['genre', 'Instrumental'], ['tag', 'Instrumental']],
    [['genre', 'Dancehall Digi'], ['tag', 'Digi']]
  ];
  var DECADES = ['1960s', '1970s', '1980s', '1990s', '2000s', '2010s'];
  var NONE = 'none', UNKNOWN = 'unknown';   // the answers "None of these" (shelf) and "Don't know" (decade)

  function same(a, b) { return String(a).toLowerCase() === String(b).toLowerCase(); }
  function wordOf(kind, word) {
    for (var i = 0; i < WORDS.length; i++) if (WORDS[i][0] === kind && same(WORDS[i][1], word)) return { kind: kind, word: WORDS[i][1], facet: WORDS[i][2], name: WORDS[i][3] };
    return null;
  }
  function uniq(list) { return list.filter(function (x, i) { return list.indexOf(x) === i; }); }
  // names of one facet, in the order of WORDS
  function names(facet) { return uniq(WORDS.filter(function (w) { return w[2] === facet; }).map(function (w) { return w[3]; })); }
  // what a record's own genres and tags say for one facet: facetOf('style', ['90s Dancehall', 'Ragga'], []) → ['Dancehall']
  function facetOf(facet, genres, tags) {
    var out = [];
    function add(kind) { return function (word) { var w = wordOf(kind, word); if (w && w.facet === facet) out.push(w.name); }; }
    (genres || []).forEach(add('genre')); (tags || []).forEach(add('tag'));
    return uniq(out);
  }
  // the pairs of "Same or different": { id, a: { kind, word }, b: { kind, word } }; the id is stable (it is the saved subject)
  function pairs() {
    var out = [];
    LOOKALIKES.forEach(function (group) {
      group.slice(1).forEach(function (b) {
        var a = group[0];
        out.push({ id: a[0] + ':' + a[1] + '|' + b[0] + ':' + b[1], a: { kind: a[0], word: a[1] }, b: { kind: b[0], word: b[1] } });
      });
    });
    return out;
  }

  return { WORDS: WORDS, LOOKALIKES: LOOKALIKES, DECADES: DECADES, NONE: NONE, UNKNOWN: UNKNOWN, wordOf: wordOf, names: names, facetOf: facetOf, pairs: pairs };
});
