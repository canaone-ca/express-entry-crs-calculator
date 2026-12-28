'use strict';
// Form model, share links, what-if list, texts and page.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const M = require('../form-model.js'), T = require('../i18n.js'), D = require('../draws.js');
const official = require('./official-results.json');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

function answers({partner, input: p}) {
  const st = M.defaults(), b = (x) => (x ? {test: x.test, s: x.s, l: x.l, r: x.r, w: x.w} : {test: '', s: 0, l: 0, r: 0, w: 0});
  Object.assign(st, {sp: partner === 'none' ? '0' : p.spouse ? '1' : '2', age: String(p.age), edu: p.edu, caedu: String(p.caEdu), lf: b(p.fol), ls: b(p.sol),
    caexp: String(p.caExp), hw: String(p.hw), frexp: String(p.frExp), cert: p.cert ? '1' : '0', job: String(p.job), pnp: p.pnp ? '1' : '0', sib: p.sib ? '1' : '0'});
  if (p.sp) Object.assign(st, {spedu: p.sp.edu, spexp: String(p.sp.exp), lp: b(p.sp.clb)});
  return st;
}

test('form answers give the official totals, also after a round trip through the share link', () => {
  for (const p of official.profiles) {
    const st = answers(p);
    assert.equal(M.score(st).total, p.expected.total, p.name);
    const back = M.decode('#' + M.encode(st));
    assert.equal(M.encode(back), M.encode(st));
    assert.equal(M.score(back).total, p.expected.total, p.name);
  }
});
test('share link: invalid values are ignored', () => {
  assert.equal(M.decode(''), null);
  assert.equal(M.decode('#result'), null);
  assert.equal(M.decode('#__proto__=1&constructor=2&foo=<b>'), null);
  const st = M.decode('#age=99&edu=G&lf=constructor.9.9.9.9&ls=ielts.9.9.9.9&hw=1');
  assert.equal(st.edu, 'G'); assert.equal(st.age, '29'); assert.equal(st.lf.test, 'ielts');
  assert.equal(st.ls.test, '', 'the second language cannot repeat the first');
});
test('what-if gains equal a full recalculation, sorted, positive and without duplicates', () => {
  for (const p of official.profiles) {
    const st = answers(p), list = M.whatIf(st);
    for (const w of list) { assert.ok(w.gain > 0); assert.equal(M.score(w.state).total - p.expected.total, w.gain); }
    assert.deepEqual(list.map((w) => w.gain), list.map((w) => w.gain).sort((a, b) => b - a));
    assert.equal(new Set(list.map((w) => M.encode(w.state))).size, list.length);
  }
});
test('English and Russian texts have the same keys', () => {
  const keys = (o, pre = '') => Object.keys(o).flatMap((k) => (o[k] && typeof o[k] === 'object' ? keys(o[k], pre + k + '.') : [pre + k])).sort();
  assert.deepEqual(keys(T.en), keys(T.ru));
  assert.doesNotMatch(JSON.stringify(T.en), /[\u0400-\u04FF]/);
});
test('index.html carries the same English texts as i18n.js', () => {
  const unescape = (s) => s.replace(/&amp;/g, '&');
  for (const m of read('index.html').matchAll(/data-t="(\w+)"[^>]*>([^<]*)</g)) assert.equal(unescape(m[2]), T.en[m[1]], m[1]);
});
test('the page loads only its own files and never calls the network', () => {
  for (const m of read('index.html').matchAll(/<(?:script|img|link rel="(?:icon|stylesheet)")[^>]*?(?:src|href)="([^"]+)"/g)) assert.match(m[1], /^[\w-]+\.(js|css|svg)$/);
  for (const f of ['app.js', 'history.js', 'form-model.js', 'crs-engine.js', 'draws.js', 'i18n.js']) {
    // The only permitted storage access passes the browser store to history actions.
    const source = f === 'app.js' ? read(f).replace('action(window.localStorage, item)', '') : read(f);
    assert.doesNotMatch(source, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|document\.cookie/);
  }
  assert.doesNotMatch(read('style.css'), /url\(|@import/);
});
test('pool ranges add up to the published total', () => {
  assert.equal(D.pool.ranges.reduce((s, r) => s + r[2], 0), D.pool.total);
});
