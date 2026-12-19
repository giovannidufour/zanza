/* packages/taxonomy/quiz.js — the Quiz of admin → Play (decision 0241).
   Gio answers what he hears on a record, question by question (decade, drums, rhythm, who leads, lyrics…), and the
   style follows from the answers. The cascade is DATA that Gio edits in the admin (Play → Edit the quiz), saved in
   play_answers (game 'quiz_def'); this file holds the example it starts from and the logic that runs any cascade.
   · a cascade: { n, questions: [{ id, q, skip, opts: [{ id, label, hint, only, lean, adds }] }] }
     skip / only = a condition { q: <earlier question id>, in: [<answer ids>] }: a question is skipped when the
     condition holds; an answer is offered only when it holds (or when that question has no answer yet).
     lean = { <style>: 'lean' | 'strong' | 'out' }: what the answer says about a style. adds = sounds / forms it adds.
   · the verdict: a style wins on points (lean 2, strong 4); a style an answer rules out is removed; a second style
     is kept when it has at least 4 points and ends within 2 of the first.
   No dependencies, no DOM. CommonJS (tests), classic script (window.HighmuzikQuiz). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HighmuzikQuiz = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var POINTS = { lean: 2, strong: 4 };
  var LEAN_NEXT = { '': 'lean', lean: 'strong', strong: 'out', out: '' };   // the order a tap goes through
  var LEAN_TEXT = { lean: 'leans', strong: 'strongly', out: 'rules out' };
  var DECADES = ['1960s', '1970s', '1980s', '1990s', '2000s', '2010s'];
  var VAGUE = /^(unsure|unknown|other)$/;   // answers that say nothing: dashed in the card, left out of a signature

  function opt(id, label, hint, extra) {
    var o = { id: id, label: label, hint: hint || '', only: null, lean: {}, adds: [] }, k;
    for (k in extra || {}) o[k] = extra[k];
    return o;
  }
  function merge(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }
  // the example cascade, from Gio's own questions (2026-12-19). His to take apart.
  function defaultQuiz() {
    function dec(list) { return { q: 'decade', in: list }; }
    var oldOut = { 'Lovers Rock': 'out', Roots: 'out', Dancehall: 'out' }, hall = { Dancehall: 'strong', Roots: 'out', 'Lovers Rock': 'out' };
    return { n: 100, questions: [
      { id: 'decade', q: 'Which decade is it from?', skip: null, opts: DECADES.map(function (d) { return opt(d, d); }).concat([opt('unknown', 'Don’t know')]) },
      { id: 'drums', q: 'What kind of drums?', skip: null, opts: [
        opt('live', 'Live kit', 'a drummer on a real kit'), opt('machine', 'Drum machine', 'programmed, digital', { adds: ['Digi'] }),
        opt('both', 'Both', 'a kit with machine or syndrums'), opt('none', 'No drums', 'hand drums, a cappella'), opt('unsure', 'Not sure')] },
      { id: 'rhythm', q: 'How do the drums play?', skip: { q: 'drums', in: ['none'] }, opts: [
        opt('ska', 'Ska', 'fast, guitar on the offbeat', { only: dec(['1960s']), lean: merge({ 'Ska & R&B': 'strong' }, oldOut) }),
        opt('rocksteady', 'Rocksteady', 'slower, the bass leads', { only: dec(['1960s', '1970s']), lean: merge({ Rocksteady: 'strong' }, oldOut) }),
        opt('early', 'Early reggae', 'quick organ shuffle', { only: dec(['1960s', '1970s']), lean: merge({ 'Early Reggae': 'strong' }, oldOut) }),
        opt('onedrop', 'One drop', 'kick and snare land on the three', { only: dec(['1970s', '1980s', '1990s', '2000s', '2010s']), lean: { Roots: 'lean' } }),
        opt('rockers', 'Rockers', 'militant, driving', { only: dec(['1970s', '1980s']), lean: { Roots: 'lean' } }),
        opt('steppers', 'Steppers', 'kick on every beat', { only: dec(['1970s', '1980s', '1990s', '2000s', '2010s']), lean: { Steppers: 'strong', 'Lovers Rock': 'out' } }),
        opt('rubadub', 'Rub-a-dub', 'slow and heavy, room to chat', { only: dec(['1970s', '1980s', '1990s']), lean: { Dancehall: 'lean' } }),
        opt('rolls', 'Dancehall, with rolls', 'snare and tom rolls', { only: dec(['1980s', '1990s', '2000s', '2010s']), lean: hall }),
        opt('juggling', 'Dancehall, juggling', 'one riddim, built for the mix', { only: dec(['1990s', '2000s', '2010s']), lean: hall }),
        opt('dembow', 'Dem bow', 'boom-ch-boom-chick', { only: dec(['1990s', '2000s', '2010s']), lean: hall, adds: ['Dem Bow'] }),
        opt('other', 'Something else'), opt('unsure', 'Not sure')] },
      { id: 'voice', q: 'Who leads?', skip: null, opts: [
        opt('singer', 'Singer'), opt('group', 'Vocal group', 'harmonies'), opt('deejay', 'Deejay', 'toasting, chatting', { lean: { Dancehall: 'lean' } }), opt('singjay', 'Singjay'),
        opt('inst', 'Instrumental', 'horns, organ, melodica', { adds: ['Instrumental'] }), opt('dub', 'Dub version', 'the mix is the lead', { lean: { Dub: 'strong' } })] },
      { id: 'lyrics', q: 'What is it about?', skip: { q: 'voice', in: ['inst', 'dub'] }, opts: [
        opt('love', 'Love', '', { lean: { 'Lovers Rock': 'strong' } }), opt('conscious', 'Conscious', 'Rasta, faith, uplift', { lean: { Roots: 'strong' } }),
        opt('reality', 'Reality', 'sufferation, the street', { lean: { Roots: 'strong' } }), opt('slack', 'Slackness', '', { lean: { Dancehall: 'lean' } }),
        opt('badman', 'Badman', 'gun talk', { lean: { Dancehall: 'lean' } }), opt('party', 'Party and dance', '', { lean: { Dancehall: 'lean' } }),
        opt('other', 'Something else'), opt('unsure', 'Not sure')] }
    ] };
  }
  function valid(def) { return !!def && Array.isArray(def.questions) && def.questions.every(function (q) { return q && q.id && Array.isArray(q.opts); }); }
  function question(def, id) { return def.questions.filter(function (q) { return q.id === id; })[0] || null; }
  function label(def, id, value) {
    var q = question(def, id), o = q && q.opts.filter(function (x) { return x.id === value; })[0];
    return o ? o.label : value;
  }
  function holds(c, a) { return !!(c && c.q && c.in && c.in.length && a[c.q] !== undefined && c.in.indexOf(a[c.q]) !== -1); }
  function blocks(c, a) { return !!(c && c.q && c.in && c.in.length && a[c.q] !== undefined && c.in.indexOf(a[c.q]) === -1); }
  // what is known before asking: the decade, when the record has a year
  function known(def, year) { var a = {}; if (year && question(def, 'decade')) a.decade = Math.floor(year / 10) * 10 + 's'; return a; }
  // the first question with no answer that the answers so far do not skip; null = time for the verdict
  function next(def, a) {
    return def.questions.filter(function (q) { return a[q.id] === undefined && q.opts.length && !holds(q.skip, a) && asked(q, a); })[0] || null;
  }
  // a follow-up question (decision 0244) has `when`: it is asked only after one of those answers to an earlier question
  function asked(q, a) { return !(q.when && q.when.q && q.when.in && q.when.in.length) || holds(q.when, a); }
  // a new follow-up question for an answer, placed after its question and the follow-ups already there.
  // Returns { def: <new cascade>, id }.
  function addFollowUp(def, qid, oid) {
    var next = JSON.parse(JSON.stringify(def)), at = -1;
    next.questions.forEach(function (x, i) { if (x.id === qid) at = i; });
    if (at < 0) return { def: def, id: null };
    next.n = (next.n || 100) + 1;
    var i = at + 1;
    while (i < next.questions.length && next.questions[i].when && next.questions[i].when.q === qid) i++;
    next.questions.splice(i, 0, { id: 'q' + next.n, q: '', skip: null, when: { q: qid, in: [oid] }, opts: [] });
    return { def: next, id: 'q' + next.n };
  }
  // the follow-up questions of an answer
  function followUps(def, qid, oid) { return def.questions.filter(function (x) { return x.when && x.when.q === qid && (x.when.in || []).indexOf(oid) !== -1; }); }
  // the answers offered now; if the conditions hide them all, every answer is offered rather than none
  function options(q, a) { var list = q.opts.filter(function (o) { return !blocks(o.only, a); }); return list.length ? list : q.opts; }
  function derive(def, a) {
    var score = {}, why = {}, out = {}, adds = [];
    def.questions.forEach(function (q) {
      var o = q.opts.filter(function (x) { return x.id === a[q.id]; })[0];
      if (!o) return;
      Object.keys(o.lean || {}).forEach(function (st) {
        if (o.lean[st] === 'out') { out[st] = true; return; }
        if (!POINTS[o.lean[st]]) return;
        score[st] = (score[st] || 0) + POINTS[o.lean[st]]; (why[st] = why[st] || []).push(o.label);
      });
      (o.adds || []).forEach(function (x) { if (adds.indexOf(x) === -1) adds.push(x); });
    });
    var names = Object.keys(score).filter(function (n) { return !out[n]; }).sort(function (x, y) { return score[y] - score[x]; });
    var top = names.length ? score[names[0]] : 0;
    var styles = names.filter(function (n, i) { return i === 0 || (score[n] >= 4 && score[n] >= top - 2); }).slice(0, 2);
    return { styles: styles, why: styles.map(function (n) { return n + ': ' + why[n].join(', '); }), adds: adds };
  }
  // every style a rule of the cascade names, after the given ones
  function styles(def, base) {
    var all = (base || []).slice();
    def.questions.forEach(function (q) { q.opts.forEach(function (o) { Object.keys(o.lean || {}).forEach(function (st) { if (all.indexOf(st) === -1) all.push(st); }); }); });
    return all;
  }
  function signature(def, a) {
    return def.questions.filter(function (q) { return q.id !== 'decade' && a[q.id] !== undefined && !VAGUE.test(a[q.id]); })
      .map(function (q) { return label(def, q.id, a[q.id]); }).join(' · ');
  }
  // what the saved answers say a style is: per style, the commonest combinations heard and how many Gio corrected
  // saved = { <subject>: { a, styles, agreed } }
  function definitions(def, saved) {
    var by = {};
    Object.keys(saved || {}).forEach(function (k) {
      var z = saved[k];
      (z.styles || []).forEach(function (st) {
        var m = by[st] = by[st] || { n: 0, sig: {}, fixed: 0 }, g = signature(def, z.a || {}) || 'No clear answer';
        m.n += 1; if (!z.agreed) m.fixed += 1; m.sig[g] = (m.sig[g] || 0) + 1;
      });
    });
    return Object.keys(by).sort(function (x, y) { return by[y].n - by[x].n; }).map(function (st) {
      var m = by[st], sigs = Object.keys(m.sig).sort(function (x, y) { return m.sig[y] - m.sig[x]; });
      return { style: st, n: m.n, fixed: m.fixed, sigs: sigs.slice(0, 3).map(function (g) { return { text: g, n: m.sig[g] }; }) };
    });
  }
  // one line for an answer's rules: "strongly Dancehall, rules out Roots, adds Dem Bow"
  function ruleText(o) {
    return Object.keys(o.lean || {}).filter(function (st) { return LEAN_TEXT[o.lean[st]]; }).map(function (st) { return LEAN_TEXT[o.lean[st]] + ' ' + st; })
      .concat((o.adds || []).map(function (x) { return 'adds ' + x; })).join(', ');
  }

  // merge one answer into another of the same question: the rules add up (the kept answer wins where both speak of a
  // style), the conditions elsewhere that named the merged answer now name the kept one. Returns a new cascade.
  function mergeOption(def, qid, fromId, intoId) {
    var next = JSON.parse(JSON.stringify(def)), q = question(next, qid);
    var from = q && q.opts.filter(function (o) { return o.id === fromId; })[0], into = q && q.opts.filter(function (o) { return o.id === intoId; })[0];
    if (!from || !into || from === into) return def;
    Object.keys(from.lean || {}).forEach(function (st) { if (!into.lean[st]) into.lean[st] = from.lean[st]; });
    (from.adds || []).forEach(function (x) { if (into.adds.indexOf(x) === -1) into.adds.push(x); });
    q.opts = q.opts.filter(function (o) { return o !== from; });
    function fix(c) {
      if (!c || c.q !== qid || c.in.indexOf(fromId) === -1) return;
      c.in = c.in.filter(function (x) { return x !== fromId; });
      if (c.in.indexOf(intoId) === -1) c.in.push(intoId);
    }
    next.questions.forEach(function (x) { fix(x.skip); fix(x.when); x.opts.forEach(function (o) { fix(o.only); }); });
    return next;
  }
  // a new answer to a question, added while playing (decision 0242): no hint, no condition, no rules yet, placed before
  // the answers that say nothing (Something else, Not sure). A name the question already has gives that answer back.
  // Returns { def: <new cascade, or the same one>, id }.
  function addOption(def, qid, label) {
    var name = String(label || '').trim(), q = question(def, qid);
    if (!q || !name) return { def: def, id: null };
    var same = q.opts.filter(function (o) { return o.label.trim().toLowerCase() === name.toLowerCase(); })[0];
    if (same) return { def: def, id: same.id };
    var next = JSON.parse(JSON.stringify(def)), opts = question(next, qid).opts, at = opts.length;
    next.n = (next.n || 100) + 1;
    while (at > 0 && VAGUE.test(opts[at - 1].id)) at--;
    opts.splice(at, 0, { id: 'o' + next.n, label: name, hint: '', only: null, lean: {}, adds: [] });
    return { def: next, id: 'o' + next.n };
  }
  // the saved quiz answers that gave the merged answer, rewritten to the kept one: { <subject>: <new answer> }
  function remapAnswers(saved, qid, fromId, intoId) {
    var out = {};
    Object.keys(saved || {}).forEach(function (k) {
      var z = saved[k];
      if (!z || !z.a || z.a[qid] !== fromId) return;
      var a = {}, key; for (key in z.a) a[key] = z.a[key];
      a[qid] = intoId;
      var copy = {}; for (key in z) copy[key] = z[key];
      copy.a = a; out[k] = copy;
    });
    return out;
  }

  return { POINTS: POINTS, LEAN_NEXT: LEAN_NEXT, LEAN_TEXT: LEAN_TEXT, VAGUE: VAGUE, defaultQuiz: defaultQuiz, valid: valid, question: question, label: label,
    known: known, next: next, options: options, derive: derive, styles: styles, signature: signature, definitions: definitions, ruleText: ruleText, mergeOption: mergeOption, remapAnswers: remapAnswers, addOption: addOption, addFollowUp: addFollowUp, followUps: followUps };
});
