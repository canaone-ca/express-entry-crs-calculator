/*
 * Form model: answers <-> engine profile, share link, "what would raise my score".
 * Pure functions, no DOM. Browser: window.CRSModel. Node.js: require('./form-model.js').
 */
(function (root) {
  'use strict';
  var CRS = typeof module !== 'undefined' && module.exports ? require('./crs-engine.js') : root.CRS;
  var LEVELS = [10, 9, 8, 7, 6, 5, 4, 0];
  var SKILLS = CRS.AB;                         // speaking, listening, reading, writing
  var LANG = {clb: 'en', nclc: 'fr'};          // "I know my level" options
  Object.keys(CRS.TESTS).forEach(function (t) { LANG[t] = CRS.TESTS[t].lang; });

  function range(a, b) { var o = []; for (; a <= b; a++) o.push(String(a)); return o; }
  // Every plain field and the values it accepts. The same list validates share links.
  var FIELDS = {
    sp: ['0', '1', '2'],                       // no partner | partner comes along | partner stays, or is a citizen / PR
    age: range(17, 45),
    edu: 'ABCDEFGH'.split(''),
    caedu: ['0', '1', '2'],
    caexp: range(0, 5),
    hw: ['0', '20', '40', '70'],
    frexp: range(0, 3),
    cert: ['0', '1'],
    job: ['0', 'n', '50', '70', '100'],        // n = offer outside high-wage occupations, gives no points
    pnp: ['0', '1'],
    sib: ['0', '1'],
    spedu: 'ABCDEFGH'.split(''),
    spexp: range(0, 5)
  };
  // Language blocks: lf = first official language, ls = second, lp = partner's.
  var LANG_BLOCKS = ['lf', 'ls', 'lp'];

  function levels(test, s, l, r, w) { return {test: test, s: s, l: l, r: r, w: w}; }
  function defaults() {
    return {sp: '0', age: '29', edu: 'E', caedu: '0', lf: levels('ielts', 9, 9, 9, 9), ls: levels('', 0, 0, 0, 0),
      caexp: '0', hw: '0', frexp: '0', cert: '0', job: '0', pnp: '0', sib: '0', spedu: 'A', spexp: '0', lp: levels('', 0, 0, 0, 0)};
  }
  function clone(st) { return JSON.parse(JSON.stringify(st)); }

  // The second language must be the other official language.
  function normalize(st) {
    if (st.ls.test && LANG[st.ls.test] === LANG[st.lf.test]) st.ls = levels('', 0, 0, 0, 0);
    return st;
  }

  function toProfile(st) {
    function lang(b) { return b.test ? {lang: LANG[b.test], s: b.s, l: b.l, r: b.r, w: b.w} : null; }
    var sp = st.sp === '1';
    return {
      spouse: sp, age: +st.age, edu: st.edu, caEdu: +st.caedu, fol: lang(st.lf), sol: lang(st.ls),
      caExp: +st.caexp, hw: +st.hw, frExp: +st.frexp, cert: st.cert === '1', job: st.job === 'n' ? 0 : +st.job,
      pnp: st.pnp === '1', sib: st.sib === '1',
      sp: sp ? {edu: st.spedu, exp: +st.spexp, clb: lang(st.lp)} : null
    };
  }
  function score(st) { return CRS.crs(toProfile(st)); }

  /* Share link: answers live in the URL fragment (#...), which browsers do not send to the server.
     Example: #sp=0&age=29&edu=E&caedu=0&lf=ielts.9.9.9.9&caexp=1 ... */
  function encode(st) {
    var o = [];
    Object.keys(FIELDS).forEach(function (k) {
      if (st.sp !== '1' && (k === 'spedu' || k === 'spexp')) return;
      if (k === 'hw' && st.caexp === '0') return;
      o.push(k + '=' + st[k]);
    });
    LANG_BLOCKS.forEach(function (b) {
      if (!st[b].test || (b === 'lp' && st.sp !== '1')) return;
      o.push(b + '=' + [st[b].test].concat(SKILLS.map(function (k) { return st[b][k]; })).join('.'));
    });
    return o.join('&');
  }
  // Returns null when the fragment holds no known field; unknown or invalid values are ignored.
  function decode(hash) {
    var st = defaults(), seen = false;
    String(hash || '').replace(/^#/, '').split('&').forEach(function (part) {
      var i = part.indexOf('='), k = part.slice(0, i), v = part.slice(i + 1);
      if (i < 1) return;
      if (Object.prototype.hasOwnProperty.call(FIELDS, k)) {
        if (FIELDS[k].indexOf(v) >= 0) { st[k] = v; seen = true; }
      } else if (LANG_BLOCKS.indexOf(k) >= 0) {
        var a = v.split('.'), n = a.slice(1).map(Number);
        if (a.length === 5 && Object.prototype.hasOwnProperty.call(LANG, a[0]) && n.every(function (x) { return LEVELS.indexOf(x) >= 0; })) {
          st[k] = levels(a[0], n[0], n[1], n[2], n[3]); seen = true;
        }
      }
    });
    return seen ? normalize(st) : null;
  }

  function nextLevel(c) { return c >= 10 ? 10 : c < 4 ? 4 : c + 1; }
  function raiseTo(b, min) { SKILLS.forEach(function (k) { b[k] = Math.max(b[k], min); }); }
  function stepUp(b) { SKILLS.forEach(function (k) { b[k] = nextLevel(b[k]); }); }

  /* Every change below is applied to a copy of the answers and scored by the engine.
     Returns [{id, args, gain, state}], only changes that add points, highest gain first. */
  function whatIf(st) {
    var base = score(st).total, out = [], seen = {};
    function add(id, args, change) {
      var n = clone(st); change(n);
      var key = encode(n), gain = score(n).total - base;
      if (gain > 0 && !seen[key]) { seen[key] = 1; out.push({id: id, args: args, gain: gain, state: n}); }
    }
    var first = LANG[st.lf.test], second = first === 'fr' ? 'en' : 'fr';

    add('pnp', {}, function (n) { n.pnp = '1'; });

    add('firstStep', {lang: first}, function (n) { stepUp(n.lf); });
    [7, 9, 10].forEach(function (c) { add('firstAll', {lang: first, level: c}, function (n) { raiseTo(n.lf, c); }); });
    // One skill, one level: keep only the most useful skill.
    var best = null;
    SKILLS.forEach(function (k) {
      var n = clone(st); n.lf[k] = nextLevel(n.lf[k]);
      var g = score(n).total - base;
      if (g > 0 && (!best || g > best.g)) best = {k: k, g: g, from: st.lf[k], to: n.lf[k]};
    });
    if (best) add('firstOne', {lang: first, skill: best.k, from: best.from, level: best.to}, function (n) { n.lf[best.k] = best.to; });

    [5, 7, 9].forEach(function (c) {
      add('secondAll', {lang: second, level: c}, function (n) {
        if (!n.ls.test) n.ls = levels(second === 'fr' ? 'nclc' : 'clb', 0, 0, 0, 0);
        raiseTo(n.ls, c);
      });
    });

    if (+st.caexp < 5) add('caexp', {years: +st.caexp + 1}, function (n) { n.caexp = String(+st.caexp + 1); if (st.caexp === '0') n.hw = '0'; });
    if (+st.frexp < 3) add('frexp', {years: +st.frexp + 1}, function (n) { n.frexp = String(+st.frexp + 1); });
    if (+st.frexp < 2) add('frexp', {years: 3}, function (n) { n.frexp = '3'; });
    if (+st.caexp >= 1) [20, 40, 70].forEach(function (v) { if (v > +st.hw) add('hw', {tier: v}, function (n) { n.hw = String(v); }); });
    [50, 70, 100].forEach(function (v) { if (!(+st.job >= v)) add('job', {tier: v}, function (n) { n.job = String(v); }); });

    ({A: 'B', B: 'CDE', C: 'DE', D: 'E', E: 'FG', F: 'G', G: 'H', H: ''})[st.edu].split('').forEach(function (e) {
      add('edu', {edu: e}, function (n) { n.edu = e; });
    });
    [1, 2].forEach(function (v) { if (v > +st.caedu) add('caedu', {credential: v}, function (n) { n.caedu = String(v); }); });
    if (st.cert === '0') add('cert', {}, function (n) { n.cert = '1'; });

    if (st.sp === '1') {
      [5, 7, 9].forEach(function (c) {
        add('spLang', {level: c}, function (n) { if (!n.lp.test) n.lp = levels('clb', 0, 0, 0, 0); raiseTo(n.lp, c); });
      });
      if (+st.spexp < 5) add('spexp', {years: +st.spexp + 1}, function (n) { n.spexp = String(+st.spexp + 1); });
    }
    // A bigger step of the same kind is listed only if it gives more than the smaller one.
    out = out.filter(function (x, i) {
      return !out.some(function (y, j) { return j < i && y.id === x.id && y.id !== 'firstAll' && y.gain >= x.gain; });
    });
    return out.map(function (x, i) { x.i = i; return x; })
      .sort(function (a, b) { return b.gain - a.gain || a.i - b.i; })
      .map(function (x) { delete x.i; return x; });
  }

  // Change of the score on the next birthday, everything else equal.
  function birthday(st) {
    if (+st.age >= 45) return 0;
    var n = clone(st); n.age = String(+st.age + 1);
    return score(n).total - score(st).total;
  }

  var api = {FIELDS: FIELDS, LEVELS: LEVELS, SKILLS: SKILLS, LANG: LANG, defaults: defaults, clone: clone, normalize: normalize,
    toProfile: toProfile, score: score, encode: encode, decode: decode, whatIf: whatIf, birthday: birthday};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CRSModel = api;
})(this);
