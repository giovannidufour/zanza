/* packages/taxonomy/quiz.js — the Quiz of admin → Play (decision 0245, which replaces the rules of 0241–0244).
   Gio says what he hears on a record, question by question (decade, drums, rhythm, who leads, lyrics…), and picks
   the style. He configures nothing: the suggestion for the next record is LEARNED from the records he already
   answered ("Steady digi: Roots on 8 of 10").
   · the questions: { n, questions: [{ id, q, skip, opts: [{ id, label, hint, parent, only }] }], moved }
     parent = the id of another answer of the same question: this answer is a KIND of it (Two Friends is a kind of
     Dancehall, with rolls). One level only. A kind counts for its parent too.
     skip / only = { q: <earlier question id>, in: [<answer ids>] }, kept from the example and from 0241: a question
     is skipped when the condition holds; an answer steps aside unless it holds ("Show all" brings it back). Nothing
     in the admin edits them any more.
   · a saved answer (play_answers, game 'quiz'): { a: { <question id>: <answer id> }, styles, suggested, agreed }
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
  var MIN = 2;      // an answer speaks once it was heard on this many records
  var FULL = 5;     // …and with its whole weight from this many
  var SECOND = 0.75;   // a second style is suggested when it ends this close to the first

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
  function label(def, id, value) { var o = option(question(def, id), value); return o ? o.label : value; }
  // "Dancehall, with rolls: Two Friends" for a kind, the plain label otherwise
  function fullLabel(def, id, value) {
    var q = question(def, id), o = option(q, value), p = o && o.parent ? option(q, o.parent) : null;
    return o ? (p ? p.label + ': ' : '') + o.label : value;
  }
  function holds(c, a) { return !!(c && c.q && c.in && c.in.length && a[c.q] !== undefined && c.in.indexOf(a[c.q]) !== -1); }
  function blocks(c, a) { return !!(c && c.q && c.in && c.in.length && a[c.q] !== undefined && c.in.indexOf(a[c.q]) === -1); }
  // what is known before asking: the decade, when the record has a year
  function known(def, year) { var a = {}; if (year && question(def, 'decade')) a.decade = Math.floor(year / 10) * 10 + 's'; return a; }
  // the first question with no answer that the answers so far do not skip; null = time for the style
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
      var id = a[q.id], o = option(q, id);
      if (id === undefined || VAGUE.test(id) || !o) return;
      out.push({ key: q.id + '/' + id, q: q.id, id: id, kindOf: o.parent && option(q, o.parent) ? o.parent : null });
    });
    return out;
  }
  // stats = { '<question>/<answer>': { n, styles: { <style>: records } }, '*': the same over every record } over the
  // records with a style; a kind counts for its parent too. skip = a subject to leave out (the record in hand).
  function learn(def, saved, skip) {
    var stats = {};
    function count(key, styles) {
      var m = stats[key] = stats[key] || { n: 0, styles: {} };
      m.n += 1; styles.forEach(function (st) { m.styles[st] = (m.styles[st] || 0) + 1; });
    }
    Object.keys(saved || {}).forEach(function (k) {
      var z = saved[k];
      if (k === skip || !z || !z.a || !(z.styles || []).length) return;
      count('*', z.styles);
      said(def, moved(def, z.a)).forEach(function (s) { count(s.key, z.styles); if (s.kindOf) count(s.q + '/' + s.kindOf, z.styles); });
    });
    return stats;
  }
  /* the style(s) the earlier records suggest for these answers. Every answer heard on at least MIN records speaks
     for a style by how much MORE often its records got that style than records in general (so "1980s" or "Drum
     machine", heard everywhere, say little), weighted up to FULL records; a kind too new to speak lets its parent
     speak; each style starts from how common it is overall. { styles: [one or two], why: ['Steady digi: Roots on 8 of 10', …], seen } —
     styles is empty until something was learned. */
  function suggest(def, stats, a) {
    var score = {}, why = {}, seen = 0, all = stats['*'] || { n: 0, styles: {} };
    said(def, moved(def, a)).forEach(function (s) {
      var m = stats[s.key], id = s.id;
      if ((!m || m.n < MIN) && s.kindOf) { m = stats[s.q + '/' + s.kindOf]; id = s.kindOf; }
      if (!m || m.n < MIN) return;
      seen += 1;
      var weight = Math.min(m.n, FULL) / FULL;
      Object.keys(all.styles).forEach(function (st) {
        var share = (m.styles[st] || 0) / m.n, more = share - all.styles[st] / all.n;
        score[st] = (score[st] || 0) + more * weight;
        if (more > 0) (why[st] = why[st] || []).push({ more: more * weight, text: label(def, s.q, id) + ': ' + st + ' on ' + m.styles[st] + ' of ' + m.n });
      });
    });
    // each style starts from how common it is among all the records, so the first records can suggest too
    if (seen) Object.keys(all.styles).forEach(function (st) { score[st] = (score[st] || 0) + all.styles[st] / all.n; });
    var names = Object.keys(score).filter(function (n) { return seen && score[n] > 0.0001; }).sort(function (x, y) { return score[y] - score[x] || (x < y ? -1 : 1); });
    var styles = names.filter(function (n, i) { return i === 0 || score[n] >= score[names[0]] * SECOND; }).slice(0, 2);
    var lines = [];
    styles.forEach(function (st) {
      if (!(why[st] || []).length) { lines.push('Your records so far: ' + st + ' on ' + all.styles[st] + ' of ' + all.n); return; }
      why[st].sort(function (x, y) { return y.more - x.more; }).slice(0, 3).forEach(function (w) { lines.push(w.text); });
    });
    return { styles: styles, why: lines, seen: seen };
  }
  /* what the answers say a style is: per style, how many records, how many Gio corrected, and the answers heard
     on at least a third of them, commonest first: [{ style, n, fixed, answers: [{ text, n }] }] */
  function definitions(def, saved) {
    var by = {};
    Object.keys(saved || {}).forEach(function (k) {
      var z = saved[k];
      if (!z || !z.a) return;
      var heard = said(def, moved(def, z.a)).filter(function (s) { return s.q !== 'decade'; });
      (z.styles || []).forEach(function (st) {
        var m = by[st] = by[st] || { n: 0, fixed: 0, heard: {} };
        m.n += 1; if (!z.agreed && (z.suggested || []).length) m.fixed += 1;   // corrected = there was a suggestion and Gio changed it
        heard.forEach(function (s) { var t = fullLabel(def, s.q, s.id); m.heard[t] = (m.heard[t] || 0) + 1; });
      });
    });
    return Object.keys(by).sort(function (x, y) { return by[y].n - by[x].n || (x < y ? -1 : 1); }).map(function (st) {
      var m = by[st], texts = Object.keys(m.heard).filter(function (t) { return m.heard[t] * 3 >= m.n; }).sort(function (x, y) { return m.heard[y] - m.heard[x] || (x < y ? -1 : 1); });
      return { style: st, n: m.n, fixed: m.fixed, answers: texts.slice(0, 6).map(function (t) { return { text: t, n: m.heard[t] }; }) };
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
      if (!z || !z.a || z.a[qid] !== fromId) return;
      var a = {}, key; for (key in z.a) a[key] = z.a[key];
      a[qid] = intoId;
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
    for (k in map) if (a[k] !== undefined && option(question(def, map[k]), a[k])) {
      if (out === a) { out = {}; for (var x in a) out[x] = a[x]; }
      out[map[k]] = a[k]; delete out[k];
    }
    return out;
  }

  return { VAGUE: VAGUE, MIN: MIN, defaultQuiz: defaultQuiz, valid: valid, question: question, option: option, label: label, fullLabel: fullLabel,
    known: known, next: next, offer: offer, learn: learn, suggest: suggest, definitions: definitions, styles: styles,
    addOption: addOption, setParent: setParent, removeOption: removeOption, mergeOption: mergeOption, remapAnswers: remapAnswers, upgrade: upgrade, moved: moved };
});
