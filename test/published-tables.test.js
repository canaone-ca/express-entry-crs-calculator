'use strict';
// Compares the point tables of the engine with the tables on the IRCC "CRS criteria" page.
const test = require('node:test'), assert = require('node:assert/strict');
const {crs} = require('../crs-engine.js');
const t = require('./published-tables.json');

const lang = (code, c) => ({lang: code, s: c, l: c, r: c, w: c});
const run = (o) => crs({spouse: false, age: 50, edu: 'A', fol: lang('en', 0), sol: null, sp: null, ...o});
const pair = (points, f) => { assert.equal(f(true), points[0], 'with spouse'); assert.equal(f(false), points[1], 'without spouse'); };

test('age, 17 to 45', () => {
  for (let a = 17; a <= 45; a++) pair(t.age[a >= 20 && a <= 29 ? 20 : a], (spouse) => run({spouse, age: a}).A.age);
});
test('education', () => {
  for (const [edu, p] of Object.entries(t.education)) pair(p, (spouse) => run({spouse, edu}).A.edu);
});
test('first official language', () => {
  for (const [c, p] of Object.entries(t.firstLanguagePerSkill)) pair(p.map((x) => x * 4), (spouse) => run({spouse, fol: lang('en', +c)}).A.lang1);
});
test('second official language, limited to 22 with a spouse and 24 without', () => {
  for (const [c, p] of Object.entries(t.secondLanguagePerSkill)) {
    pair([Math.min(22, p[0] * 4), Math.min(24, p[1] * 4)], (spouse) => run({spouse, sol: lang('fr', +c)}).A.lang2);
  }
});
test('Canadian work experience', () => {
  for (const [y, p] of Object.entries(t.canadianExperienceYears)) pair(p, (spouse) => run({spouse, caExp: +y}).A.lmi);
});
test('spouse factors', () => {
  const sp = (o) => run({spouse: true, sp: {edu: 'A', exp: 0, clb: null, ...o}}).B;
  for (const [edu, p] of Object.entries(t.spouseEducation)) assert.equal(sp({edu}).edu, p);
  for (const [c, p] of Object.entries(t.spouseLanguagePerSkill)) assert.equal(sp({clb: lang('en', +c)}).lang, p * 4);
  for (const [y, p] of Object.entries(t.spouseCanadianExperienceYears)) assert.equal(sp({exp: +y}).exp, p);
});
