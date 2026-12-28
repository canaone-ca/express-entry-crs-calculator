'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../form-model.js');
const H = require('../history.js');

function store() {
  const values = new Map();
  return {
    getItem: k => values.get(k) ?? null,
    setItem: (k, v) => values.set(k, v),
    removeItem: k => values.delete(k)
  };
}

test('saving is explicit and captures only a dated score and three answers', () => {
  const db = store(), state = M.defaults();
  assert.deepEqual(H.load(db), []);
  assert.equal(db.getItem('crs.history.v1'), null);
  const [item] = H.save(db, state);
  state.age = '30';
  assert.equal(new Date(item.date).toISOString(), item.date);
  assert.deepEqual(H.load(db), [{date: item.date, total: 379, A: 354, B: 0, C: 25, D: 0,
    age: '29', edu: 'E', caexp: '0'}]);
});

test('comparison follows selection order for all four sections and total', () => {
  const db = store(), state = M.defaults();
  H.save(db, state);
  const [b, a] = H.save(db, {...state, age: '30', sp: '1', spedu: 'E', caexp: '1', sib: '1'});
  for (const k of ['A', 'B', 'C', 'D', 'total']) {
    assert.notEqual(a[k], b[k]);
    assert.equal(H.difference(a, b)[k], b[k] - a[k]);
    assert.equal(H.difference(b, a)[k], a[k] - b[k]);
  }
});

test('20 newest entries survive reload, delete and clear preserve unrelated storage', () => {
  const db = store();
  db.setItem('other', 'keep');
  for (let age = 18; age <= 38; age++) H.save(db, {...M.defaults(), age: String(age)});
  const list = H.load(db);
  assert.equal(list.length, 20);
  assert.equal(list[0].age, '38');
  assert.equal(list[19].age, '19');
  H.remove(db, list[9]);
  assert.deepEqual(H.load(db), list.filter((_, i) => i !== 9));
  H.clear(db);
  assert.deepEqual(H.load(db), []);
  assert.equal(db.getItem('other'), 'keep');
});

test('malformed entries are skipped and storage failures are reported to the caller', () => {
  const db = store(), [item] = H.save(db, M.defaults());
  db.setItem('crs.history.v1', JSON.stringify([null, {}, {...item, edu: 'bad'}, {...item, A: -1}, item]));
  assert.deepEqual(H.load(db), [item]);
  db.setItem('crs.history.v1', '{');
  assert.throws(() => H.load(db));
  H.clear(db);
  db.setItem = () => { throw new Error('quota'); };
  assert.throws(() => H.save(db, M.defaults()), /quota/);
  assert.deepEqual(H.load(db), []);
});
