/*
 * Express Entry CRS engine: Comprehensive Ranking System score, Canada.
 * Rules: IRCC "CRS criteria" in force since November 3, 2026.
 * Test-score bands: the conversion tables of the official IRCC CRS tool.
 * No dependencies. Browser: window.CRS. Node.js: require('./crs-engine.js').
 *
 * crs(p), where p is
 *   spouse  boolean  partner is coming to Canada and is not a citizen or permanent resident
 *   age     number   full years
 *   edu     'A'..'H' education level, see EDU below
 *   caEdu   0 | 1 | 2  Canadian credential: none | one or two years | three years or longer
 *   fol     { lang: 'en' | 'fr', s, l, r, w }          first official language, CLB/NCLC levels
 *   sol     { lang: 'en' | 'fr', s, l, r, w } | null   second official language, must be the other one
 *   caExp   0..5     years of skilled work in Canada
 *   hw      0 | 20 | 40 | 70    points tier for 12+ months of Canadian work in a high-wage occupation
 *   frExp   0..3     years of skilled work outside Canada
 *   cert    boolean  Canadian certificate of qualification in a trade
 *   job     0 | 50 | 70 | 100   points tier of a high-wage job offer
 *   pnp     boolean  provincial or territorial nomination
 *   sib     boolean  sibling in Canada, 18+, citizen or permanent resident
 *   sp      { edu, exp, clb: { s, l, r, w } | null } | null   partner, used only when spouse is true
 * Levels are numbers: 0 (below 4), 4, 5, 6, 7, 8, 9, 10 (10 or higher).
 * s, l, r, w = speaking, listening, reading, writing.
 */
(function (root) {
  'use strict';
  // Test bands per level. Each row: [level, speaking, listening, reading, writing].
  var T = {
    celpip: {name: 'CELPIP-G', lang: 'en', rows: [
      [10, '10–12', '10–12', '10–12', '10–12'], [9, '9', '9', '9', '9'], [8, '8', '8', '8', '8'], [7, '7', '7', '7', '7'],
      [6, '6', '6', '6', '6'], [5, '5', '5', '5', '5'], [4, '4', '4', '4', '4'], [0, 'M, 0–3', 'M, 0–3', 'M, 0–3', 'M, 0–3']]},
    ielts: {name: 'IELTS General Training', lang: 'en', rows: [
      [10, '7.5–9.0', '8.5–9.0', '8.0–9.0', '7.5–9.0'], [9, '7.0', '8.0', '7.0–7.5', '7.0'], [8, '6.5', '7.5', '6.5', '6.5'],
      [7, '6.0', '6.0–7.0', '6.0', '6.0'], [6, '5.5', '5.5', '5.0–5.5', '5.5'], [5, '5.0', '5.0', '4.0–4.5', '5.0'],
      [4, '4.0–4.5', '4.5', '3.5', '4.0–4.5'], [0, '0–3.5', '0–4.0', '0–3.0', '0–3.5']]},
    pte: {name: 'PTE Core', lang: 'en', rows: [
      [10, '89–90', '89–90', '88–90', '90'], [9, '84–88', '82–88', '78–87', '88–89'], [8, '76–83', '71–81', '69–77', '79–87'],
      [7, '68–75', '60–70', '60–68', '69–78'], [6, '59–67', '50–59', '51–59', '60–68'], [5, '51–58', '39–49', '42–50', '51–59'],
      [4, '42–50', '28–38', '33–41', '41–50'], [0, '0–41', '0–27', '0–32', '0–40']]},
    tef: {name: 'TEF Canada', lang: 'fr', rows: [
      [10, '393–450', '316–360', '263–300', '393–450'], [9, '371–392', '298–315', '248–262', '371–392'],
      [8, '349–370', '280–297', '233–247', '349–370'], [7, '310–348', '249–279', '207–232', '310–348'],
      [6, '271–309', '217–248', '181–206', '271–309'], [5, '226–270', '181–216', '151–180', '226–270'],
      [4, '181–225', '145–180', '121–150', '181–225'], [0, '0–180', '0–144', '0–120', '0–180']]},
    tcf: {name: 'TCF Canada', lang: 'fr', rows: [
      [10, '16–20', '549–699', '549–699', '16–20'], [9, '14–15', '523–548', '524–548', '14–15'], [8, '12–13', '503–522', '499–523', '12–13'],
      [7, '10–11', '458–502', '453–498', '10–11'], [6, '7–9', '398–457', '406–452', '7–9'], [5, '6', '369–397', '375–405', '6'],
      [4, '4–5', '331–368', '342–374', '4–5'], [0, '0–3', '0–330', '0–341', '0–3']]}
  };
  var AB = ['s', 'l', 'r', 'w'];
  // Age: [with spouse, without spouse]. 20 to 29 is handled in age().
  var AGE = {17: [0, 0], 18: [90, 99], 19: [95, 105], 30: [95, 105], 31: [90, 99], 32: [85, 94], 33: [80, 88], 34: [75, 83], 35: [70, 77],
    36: [65, 72], 37: [60, 66], 38: [55, 61], 39: [50, 55], 40: [45, 50], 41: [35, 39], 42: [25, 28], 43: [15, 17], 44: [5, 6]};
  // Education: A less than secondary, B secondary, C one-year program, D two-year program,
  // E bachelor's or 3+ years, F two or more credentials (one of 3+ years), G master's or professional degree, H PhD.
  // [with spouse, without spouse]
  var EDU = {A: [0, 0], B: [28, 30], C: [84, 90], D: [91, 98], E: [112, 120], F: [119, 128], G: [126, 135], H: [140, 150]};
  var SP_EDU = {A: 0, B: 2, C: 6, D: 7, E: 8, F: 9, G: 10, H: 10};
  var CA_EXP = [[0, 0], [35, 40], [46, 53], [56, 64], [63, 72], [70, 80]];
  var SP_EXP = [0, 5, 7, 8, 9, 10];

  function age(a, sp) {
    a = Math.floor(+a);
    if (!(a >= 0)) return 0;
    if (a >= 45) return 0;
    if (a <= 17) return 0;
    if (a >= 20 && a <= 29) return sp ? 100 : 110;
    return AGE[a][sp ? 0 : 1];
  }
  function lang1(c, sp) {  // first official language, per skill
    if (c >= 10) return sp ? 32 : 34;
    if (c === 9) return sp ? 29 : 31;
    if (c === 8) return sp ? 22 : 23;
    if (c === 7) return sp ? 16 : 17;
    if (c === 6) return sp ? 8 : 9;
    if (c >= 4) return 6;
    return 0;
  }
  function lang2(c) { return c >= 9 ? 6 : c >= 7 ? 3 : c >= 5 ? 1 : 0; }
  function spLang(c) { return c >= 9 ? 5 : c >= 7 ? 3 : c >= 5 ? 1 : 0; }
  function all(o, f) { return !!o && AB.every(function (k) { return f(+o[k] || 0); }); }
  function clamp(n, lo, hi) { n = Math.floor(+n || 0); return n < lo ? lo : n > hi ? hi : n; }

  function crs(p) {
    var sp = !!p.spouse, fol = p.fol || {s: 0, l: 0, r: 0, w: 0}, sol = p.sol || null;
    var caExp = clamp(p.caExp, 0, 5), frExp = clamp(p.frExp, 0, 3), edu = EDU[p.edu] ? p.edu : 'A';
    // A. Core / human capital factors
    var A = {age: age(p.age, sp), edu: EDU[edu][sp ? 0 : 1], lang1: 0, lang2: 0, lmi: 0, work: 0, hw: 0, job: 0};
    AB.forEach(function (k) { A.lang1 += lang1(+fol[k] || 0, sp); });
    if (sol) { AB.forEach(function (k) { A.lang2 += lang2(+sol[k] || 0); }); if (A.lang2 > (sp ? 22 : 24)) A.lang2 = sp ? 22 : 24; }
    A.work = CA_EXP[caExp][sp ? 0 : 1];
    A.hw = caExp >= 1 ? ({70: 70, 40: 40, 20: 20}[+p.hw] || 0) : 0;
    A.job = {100: 100, 70: 70, 50: 50}[+p.job] || 0;
    A.lmi = Math.max(A.work + A.hw, A.job);  // Canadian work experience OR a high-wage job offer, never both
    A.total = A.age + A.edu + A.lang1 + A.lang2 + A.lmi;
    // B. Spouse or common-law partner
    var B = {edu: 0, lang: 0, exp: 0, total: 0};
    if (sp && p.sp) {
      B.edu = SP_EDU[p.sp.edu] || 0;
      B.exp = SP_EXP[clamp(p.sp.exp, 0, 5)];
      if (p.sp.clb) AB.forEach(function (k) { B.lang += spLang(+p.sp.clb[k] || 0); });
      B.total = B.edu + B.lang + B.exp;
    }
    // C. Skill transferability (first official language only)
    var clb7 = all(fol, function (c) { return c >= 7; }), clb9 = all(fol, function (c) { return c >= 9; });
    var post1 = 'CDE'.indexOf(edu) >= 0, post2 = 'FGH'.indexOf(edu) >= 0;
    var eA = 0, eB = 0, fA = 0, fB = 0, cert = 0;
    if (post1 || post2) {
      if (clb7) eA = post2 ? (clb9 ? 50 : 25) : (clb9 ? 25 : 13);
      if (caExp >= 1) eB = post2 ? (caExp >= 2 ? 50 : 25) : (caExp >= 2 ? 25 : 13);
    }
    if (frExp >= 1) {
      var big = frExp >= 3;
      if (clb7) fA = big ? (clb9 ? 50 : 25) : (clb9 ? 25 : 13);
      if (caExp >= 1) fB = big ? (caExp >= 2 ? 50 : 25) : (caExp >= 2 ? 25 : 13);
    }
    if (p.cert && all(fol, function (c) { return c >= 5; })) cert = all(fol, function (c) { return c >= 7; }) ? 50 : 25;
    var C = {edu: Math.min(50, eA + eB), eduLang: eA, eduWork: eB, foreign: Math.min(50, fA + fB), forLang: fA, forWork: fB, cert: cert};
    C.total = Math.min(100, C.edu + C.foreign + C.cert);
    // D. Additional points
    var fr = fol.lang === 'fr' ? fol : (sol && sol.lang === 'fr' ? sol : null);
    var en = fol.lang === 'en' ? fol : (sol && sol.lang === 'en' ? sol : null);
    var D = {pnp: p.pnp ? 600 : 0, study: {1: 15, 2: 30}[+p.caEdu] || 0, sib: p.sib ? 15 : 0, french: 0};
    if (all(fr, function (c) { return c >= 7; })) D.french = all(en, function (c) { return c >= 5; }) ? 50 : 25;
    D.total = Math.min(600, D.pnp + D.study + D.sib + D.french);
    return {A: A, B: B, C: C, D: D, total: A.total + B.total + C.total + D.total};
  }

  var api = {crs: crs, TESTS: T, AB: AB, RULES_DATE: '2026-11-03'};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CRS = api;
})(this);
