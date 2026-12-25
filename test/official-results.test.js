'use strict';
// Compares the engine with results of the official IRCC CRS tool, factor by factor.
const test = require('node:test'), assert = require('node:assert/strict');
const {crs} = require('../crs-engine.js');
const official = require('./official-results.json');

test('the data set holds 60 different profiles', () => {
  assert.equal(official.profiles.length, 60);
  assert.equal(new Set(official.profiles.map((p) => p.partner + JSON.stringify(p.input))).size, 60);
});

for (const p of official.profiles) {
  test('IRCC tool: ' + p.name, () => {
    const got = crs(p.input);
    for (const block of ['A', 'B', 'C', 'D']) {
      for (const [factor, points] of Object.entries(p.expected[block])) assert.equal(got[block][factor], points, block + '.' + factor);
    }
    assert.equal(got.total, p.expected.total, 'total');
  });
}
