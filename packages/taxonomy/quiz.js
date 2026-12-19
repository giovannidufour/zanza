/* packages/taxonomy/quiz.js — the Quiz of admin → Play (decisions 0245, 0246, which replace the rules of 0241–0244).
   Gio says what he hears on a record, question by question (decade, drums, rhythm, lyrics…). That is all the Quiz
   wants: the answers are the record's attributes. A working style is a note he may add, never asked for and never
   suggested: the labels come out of the groups (groups.js), not out of a list.
   · the questions: { n, questions: [{ id, q, skip, opts: [{ id, label, hint, parent, only }] }], moved }
     parent = the id of another answer of the same question: this answer is a KIND of it (Two Friends is a kind of
     Dancehall, with rolls). One level only. A kind counts for its parent too.
     skip / only = { q: <earlier question id>, in: [<answer ids>] }, kept from the example and from 0241: a question
     is skipped when the condition holds; an answer steps aside unless it holds ("Show all" brings it back). Nothing
     in the admin edits them any more.
   · a saved answer (play_answers, game 'quiz'): { a: { <question id>: <answer id> | [<answer ids>] }, styles } (styles may be empty;
     records saved under 0245 also carry suggested / agreed: ignored)
   Older data: answers may carry lean / adds (the points of 0241: ignored); a follow-up question (0244, `when`)
   becomes kinds of its answer, see upgrade().
   No dependencies, no DOM. CommonJS (tests), classic script (window.HighmuzikQuiz). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HighmuzikQuiz = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DECADES = ['1960s', '1970s', '1980s', '1990s', '2000s', '2010s'];
  var VAGUE = /^(unsure|unknown|other)$/;   // answers that say nothing: never learned from, left out of a definition

  function opt(id, label, hint, only) { return { id: id, label: label, hint: hint || '', parent: null, only: only || null }; }
  // the example questions, from Gio's own (2026-12-19). His to rename, merge and extend.
  function defaultQuiz() {
    function dec(list) { return { q: 'decade', in: list }; }
    return { n: 100, questions: [
      { id: 'decade', q: 'Which decade is it from?', skip: null, opts: DECADES.map(function (d) { return opt(d, d); }).concat([opt('unknown', 'Don’t know')]) },
      { id: 'drums', q: 'What kind of drums?', skip: null, opts: [
        opt('live', 'Live kit', 'a drummer on a real kit'), opt('machine', 'Drum machine', 'programmed, digital'),
        opt('both', 'Both', 'a kit with machine or syndrums'), opt('none', 'No drums', 'hand drums, a cappella'), opt('unsure', 'Not sure')] },
      { id: 'rhythm', q: 'How do the drums play?', skip: { q: 'drums', in: ['none'] }, opts: [
        opt('ska', 'Ska', 'fast, guitar on the offbeat', dec(['1960s'])),
        opt('rocksteady', 'Rocksteady', 'slower, the bass leads', dec(['1960s', '1970s'])),
        opt('early', 'Early reggae', 'quick organ shuffle', dec(['1960s', '1970s'])),
        opt('onedrop', 'One drop', 'kick and snare land on the three', dec(['1970s', '1980s', '1990s', '2000s', '2010s'])),
        opt('rockers', 'Rockers', 'militant, driving', dec(['1970s', '1980s'])),
        opt('steppers', 'Steppers', 'kick on every beat', dec(['1970s', '1980s', '1990s', '2000s', '2010s'])),
        opt('rubadub', 'Rub-a-dub', 'slow and heavy, room to chat', dec(['1970s', '1980s', '1990s'])),
        opt('rolls', 'Dancehall, with rolls', 'snare and tom rolls', dec(['1980s', '1990s', '2000s', '2010s'])),
        opt('juggling', 'Dancehall, juggling', 'one riddim, built for the mix', dec(['1990s', '2000s', '2010s'])),
        opt('dembow', 'Dem bow', 'boom-ch-boom-chick', dec(['1990s', '2000s', '2010s'])),
        opt('other', 'Something else'), opt('unsure', 'Not sure')] },
      { id: 'voice', q: 'Who leads?', skip: null, opts: [
        opt('singer', 'Singer'), opt('group', 'Vocal group', 'harmonies'), opt('deejay', 'Deejay', 'toasting, chatting'), opt('singjay', 'Singjay'),
        opt('inst', 'Instrumental', 'horns, organ, melodica'), opt('dub', 'Dub version', 'the mix is the lead')] },
      { id: 'lyrics', q: 'What is it about?', skip: { q: 'voice', in: ['inst', 'dub'] }, opts: [
        opt('love', 'Love'), opt('conscious', 'Conscious', 'Rasta, faith, uplift'), opt('reality', 'Reality', 'sufferation, the street'),
        opt('slack', 'Slackness'), opt('badman', 'Badman', 'gun talk'), opt('party', 'Party and dance'),
        opt('other', 'Something else'), opt('unsure', 'Not sure')] }
    ] };
  }
  function valid(def) { return !!def && Array.isArray(def.questions) && def.questions.every(function (q) { return q && q.id && Array.isArray(q.opts); }); }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  function question(def, id) { return def.questions.filter(function (q) { return q.id === id; })[0] || null; }
  function option(q, id) { return q ? q.opts.filter(function (o) { return o.id === id; })[0] || null : null; }
  function label(def, id, value) {
    if (Array.isArray(value)) return value.map(function (v) { return label(def, id, v); }).join(', ');
    var o = option(question(def, id), value); return o ? o.label : value;
  }
  // "Dancehall, with rolls: Two Friends" for a kind, the plain label otherwise
  function fullLabel(def, id, value) {
    var q = question(def, id), o = option(q, value), p = o && o.parent ? option(q, o.parent) : null;
    return o ? (p ? p.label + ': ' : '') + o.label : value;
  }
  // the answers given to a question, as a list: one from the Quiz, any number from the Checklist (decision 0248)
  function given(a, qid) { var v = a ? a[qid] : undefined; return v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]; }
  function among(c, a) { return given(a, c.q).some(function (id) { return c.in.indexOf(id) !== -1; }); }
  function holds(c, a) { return !!(c && c.q && c.in && c.in.length && given(a, c.q).length && among(c, a)); }
  function blocks(c, a) { return !!(c && c.q && c.in && c.in.length && given(a, c.q).length && !among(c, a)); }
  // what is known before asking: the decade, when the record has a year
  function known(def, year) { var a = {}; if (year && question(def, 'decade')) a.decade = Math.floor(year / 10) * 10 + 's'; return a; }
  // the first question with no answer that the answers so far do not skip; null = the record is described
  function next(def, a) {
    return def.questions.filter(function (q) { return a[q.id] === undefined && q.opts.length && !holds(q.skip, a); })[0] || null;
  }
  /* the answers of a question as they are offered: [{ o, kinds: [o…] }] in the question's order, kinds under their
     answer. all = false leaves out the answers whose `only` does not hold (and their kinds); if that leaves none,
     every answer is offered. hidden = how many stepped aside. */
  function offer(q, a, all) {
    var tops = q.opts.filter(function (o) { return !o.parent || !option(q, o.parent); });
    var shown = all ? tops : tops.filter(function (o) { return !blocks(o.only, a); });
    if (!shown.length) shown = tops;
    var list = shown.map(function (o) { return { o: o, kinds: q.opts.filter(function (k) { return k.parent === o.id && k !== o; }) }; });
    return { list: list, hidden: tops.length - shown.length };
  }

  // ── what the saved answers teach ──
  // the answers of a record that speak: [{ key: '<question>/<answer>', q, id }], a kind followed by its parent
  function said(def, a) {
    var out = [];
    def.questions.forEach(function (q) {
      given(a, q.id).forEach(function (id) {
        var o = option(q, id);
        if (VAGUE.test(id) || !o) return;
        out.push({ key: q.id + '/' + id, q: q.id, id: id, kindOf: o.parent && option(q, o.parent) ? o.parent : null });
      });
    });
    return out;
  }
  /* how often each answer was given: { '<question>/<answer>': { n, styles: { <working style>: records } } } over the
     described records; a kind counts for its parent too. The styles are the optional working notes (decision 0246). */
  function heard(def, saved) {
    var stats = {};
    function count(key, styles) {
      var m = stats[key] = stats[key] || { n: 0, styles: {} };
      m.n += 1; styles.forEach(function (st) { m.styles[st] = (m.styles[st] || 0) + 1; });
    }
    Object.keys(saved || {}).forEach(function (k) {
      var z = saved[k];
      if (!z || !z.a) return;
      said(def, moved(def, z.a)).forEach(function (s) { count(s.key, z.styles || []); if (s.kindOf) count(s.q + '/' + s.kindOf, z.styles || []); });
    });
    return stats;
  }
  /* what the answers say a working style is: per style, how many records and the answers heard on at least a
     third of them, commonest first: [{ style, n, answers: [{ text, n }] }] */
  function definitions(def, saved) {
    var by = {};
    Object.keys(saved || {}).forEach(function (k) {
      var z = saved[k];
      if (!z || !z.a) return;
      var heard = said(def, moved(def, z.a)).filter(function (s) { return s.q !== 'decade'; });
      (z.styles || []).forEach(function (st) {
        var m = by[st] = by[st] || { n: 0, heard: {} };
        m.n += 1;
        heard.forEach(function (s) { var t = fullLabel(def, s.q, s.id); m.heard[t] = (m.heard[t] || 0) + 1; });
      });
    });
    return Object.keys(by).sort(function (x, y) { return by[y].n - by[x].n || (x < y ? -1 : 1); }).map(function (st) {
      var m = by[st], texts = Object.keys(m.heard).filter(function (t) { return m.heard[t] * 3 >= m.n; }).sort(function (x, y) { return m.heard[y] - m.heard[x] || (x < y ? -1 : 1); });
      return { style: st, n: m.n, answers: texts.slice(0, 6).map(function (t) { return { text: t, n: m.heard[t] }; }) };
    });
  }
  // every style the saved answers name, after the given ones
  function styles(saved, base) {
    var all = (base || []).slice();
    Object.keys(saved || {}).forEach(function (k) { ((saved[k] || {}).styles || []).forEach(function (st) { if (st && all.indexOf(st) === -1) all.push(st); }); });
    return all;
  }

  // ── changing the questions ──
  /* a new answer to a question, added while playing: placed before the answers that say nothing (Something else,
     Not sure), or after its parent's last kind when it is a kind (parentId). A name the question already has gives
     that answer back. Returns { def: <new questions, or the same>, id }. */
  function addOption(def, qid, name, parentId) {
    var text = String(name || '').trim(), q = question(def, qid);
    if (!q || !text) return { def: def, id: null };
    var same = q.opts.filter(function (o) { return o.label.trim().toLowerCase() === text.toLowerCase(); })[0];
    if (same) return { def: def, id: same.id };
    var out = copy(def), opts = question(out, qid).opts, parent = parentId ? option(question(out, qid), parentId) : null, at = opts.length;
    if (parent && parent.parent) parent = option(question(out, qid), parent.parent);   // one level: a kind of a kind is its sibling
    out.n = (out.n || 100) + 1;
    if (parent) { at = opts.indexOf(parent) + 1; while (at < opts.length && opts[at].parent === parent.id) at++; }
    else while (at > 0 && VAGUE.test(opts[at - 1].id)) at--;
    opts.splice(at, 0, { id: 'o' + out.n, label: text, hint: '', parent: parent ? parent.id : null, only: null });
    return { def: out, id: 'o' + out.n };
  }
  // make an answer a kind of another (parentId), or an answer of its own again (null). Its own kinds come along.
  function setParent(def, qid, oid, parentId) {
    var out = copy(def), q = question(out, qid), o = option(q, oid), p = parentId ? option(q, parentId) : null;
    if (!o || (parentId && (!p || p === o))) return def;
    if (p && p.parent) p = option(q, p.parent);
    if (p === o) return def;
    q.opts.forEach(function (k) { if (k.parent === o.id) k.parent = p ? p.id : null; });
    o.parent = p ? p.id : null;
    return out;
  }
  // remove an answer: its kinds become answers of their own, conditions forget it
  function removeOption(def, qid, oid) {
    var out = copy(def), q = question(out, qid);
    if (!q || !option(q, oid)) return def;
    q.opts = q.opts.filter(function (o) { return o.id !== oid; });
    q.opts.forEach(function (o) { if (o.parent === oid) o.parent = null; });
    function fix(c) { if (c && c.q === qid) c.in = c.in.filter(function (x) { return x !== oid; }); }
    out.questions.forEach(function (x) { fix(x.skip); x.opts.forEach(function (o) { fix(o.only); }); });
    return out;
  }
  // merge one answer into another of the same question: its kinds and the conditions that named it follow.
  function mergeOption(def, qid, fromId, intoId) {
    var out = copy(def), q = question(out, qid), from = option(q, fromId), into = option(q, intoId);
    if (!from || !into || from === into) return def;
    q.opts = q.opts.filter(function (o) { return o !== from; });
    if (into.parent === fromId) into.parent = from.parent || null;
    q.opts.forEach(function (o) { if (o.parent === fromId) o.parent = o === into ? null : (into.parent || into.id); });
    function fix(c) {
      if (!c || c.q !== qid || c.in.indexOf(fromId) === -1) return;
      c.in = c.in.filter(function (x) { return x !== fromId; });
      if (c.in.indexOf(intoId) === -1) c.in.push(intoId);
    }
    out.questions.forEach(function (x) { fix(x.skip); x.opts.forEach(function (o) { fix(o.only); }); });
    return out;
  }
  // the saved quiz answers that gave the merged answer, rewritten to the kept one: { <subject>: <new answer> }
  function remapAnswers(saved, qid, fromId, intoId) {
    var out = {};
    Object.keys(saved || {}).forEach(function (k) {
      var z = saved[k];
      if (!z || !z.a || given(z.a, qid).indexOf(fromId) === -1) return;
      var a = {}, key; for (key in z.a) a[key] = z.a[key];
      if (Array.isArray(z.a[qid])) {
        a[qid] = z.a[qid].map(function (id) { return id === fromId ? intoId : id; }).filter(function (id, i, list) { return list.indexOf(id) === i; });
        if (a[qid].length === 1) a[qid] = a[qid][0];
      } else a[qid] = intoId;
      var same = {}; for (key in z) same[key] = z[key];
      same.a = a; out[k] = same;
    });
    return out;
  }

  // ── older data ──
  /* a follow-up question of 0244 (`when`: asked only after one answer) becomes kinds of that answer, and is
     remembered in def.moved = { <follow-up question id>: <its question id> } so the answers saved under it can be
     read. Returns the same object when there is nothing to change. */
  function upgrade(def) {
    if (!valid(def) || !def.questions.some(function (q) { return q.when && q.when.q && (q.when.in || []).length; })) return def;
    var out = copy(def);
    out.moved = out.moved || {};
    out.questions = out.questions.filter(function (q) {
      var home = q.when && q.when.q && (q.when.in || []).length ? question(out, q.when.q) : null;
      if (!home || home === q) { delete q.when; return true; }
      var parent = option(home, q.when.in[0]), at = parent ? home.opts.indexOf(parent) + 1 : home.opts.length;
      q.opts.forEach(function (o) {
        if (VAGUE.test(o.id) || option(home, o.id)) return;
        home.opts.splice(at++, 0, { id: o.id, label: o.label, hint: o.hint || '', parent: parent ? (parent.parent || parent.id) : null, only: null });
      });
      out.moved[q.id] = home.id;
      return false;
    });
    return out;
  }
  // a record's answers with those given to a removed follow-up question read as its question's (the kind wins)
  function moved(def, a) {
    var map = def.moved, out = a, k;
    if (!map) return a;
    for (k in map) if (a[k] !== undefined && !Array.isArray(a[k]) && option(question(def, map[k]), a[k])) {
      if (out === a) { out = {}; for (var x in a) out[x] = a[x]; }
      out[map[k]] = a[k]; delete out[k];
    }
    return out;
  }

  return { VAGUE: VAGUE, defaultQuiz: defaultQuiz, valid: valid, question: question, option: option, label: label, fullLabel: fullLabel,
    known: known, next: next, given: given, offer: offer, heard: heard, definitions: definitions, styles: styles,
    addOption: addOption, setParent: setParent, removeOption: removeOption, mergeOption: mergeOption, remapAnswers: remapAnswers, upgrade: upgrade, moved: moved };
});
