/* Saved calculations. Only the summary fields below are persisted. */
(function (root) {
  'use strict';
  var M = typeof module !== 'undefined' && module.exports ? require('./form-model.js') : root.CRSModel;
  var key = 'crs.history.v1', limit = 20;
  var fields = ['age', 'edu', 'caexp'];
  var scores = ['A', 'B', 'C', 'D', 'total'];

  function snapshot(state) {
    var r = M.score(state);
    var item = {date: new Date().toISOString(), total: r.total,
      A: r.A.total, B: r.B.total, C: r.C.total, D: r.D.total};
    fields.forEach(function (k) { item[k] = state[k]; });
    return item;
  }
  function valid(item) {
    return item && typeof item.date === 'string' && Number.isFinite(Date.parse(item.date)) &&
      scores.every(function (k) { return Number.isSafeInteger(item[k]) && item[k] >= 0; }) &&
      fields.every(function (k) { return M.FIELDS[k].includes(item[k]); }) &&
      item.total === item.A + item.B + item.C + item.D;
  }
  function load(storage) {
    var raw = storage.getItem(key);
    if (raw === null) return [];
    var list = JSON.parse(raw);
    if (!Array.isArray(list)) throw new Error('Invalid history');
    return list.filter(valid).slice(0, limit);
  }
  function save(storage, state) {
    var next = [snapshot(state)].concat(load(storage)).slice(0, limit);
    storage.setItem(key, JSON.stringify(next));
    return next;
  }
  function remove(storage, item) {
    var next = load(storage);
    var index = next.findIndex(function (r) { return JSON.stringify(r) === JSON.stringify(item); });
    if (index >= 0) next.splice(index, 1);
    if (next.length) storage.setItem(key, JSON.stringify(next));
    else storage.removeItem(key);
    return next;
  }
  function clear(storage) { storage.removeItem(key); return []; }
  function difference(first, second) {
    var result = {};
    scores.forEach(function (k) { result[k] = second[k] - first[k]; });
    return result;
  }
  var api = {load: load, save: save, remove: remove, clear: clear, difference: difference, scores: scores};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CRSHistory = api;
})(this);
