/* Page logic: builds the form, shows the score, the what-if list and the comparison. Scoring is in crs-engine.js. */
(function () {
  'use strict';
  var CRS = window.CRS, M = window.CRSModel, D = window.CRS_DRAWS, TEXT = window.CRS_TEXT;
  var WI_SHORT = 8;
  var $ = function (id) { return document.getElementById(id); };
  var lang = new URLSearchParams(location.search).get('lang') === 'ru' ? 'ru' : 'en';
  var X = TEXT[lang];
  var state = M.decode(location.hash) || M.defaults();
  var undo = null, showAll = false;

  // ---------- helpers ----------
  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k];
      else if (attrs[k] === true) e.setAttribute(k, '');
      else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function put(node, children) { node.textContent = ''; children.forEach(function (c) { if (c) node.appendChild(c); }); }
  function fmt(s, o) { return s.replace(/\{(\w+)\}/g, function (m, k) { return k in o ? o[k] : m; }); }
  function num(n) { return n.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-CA'); }
  function signed(n) { return n > 0 ? '+' + n : n < 0 ? '\u2212' + -n : '0'; }
  function date(iso) {
    return new Date(iso + 'T00:00:00Z').toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-CA', {year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC'});
  }
  function plural(forms, n) {
    var i = lang === 'ru' ? (n % 10 === 1 && n % 100 !== 11 ? 0 : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 1 : 2) : (n === 1 ? 0 : 1);
    return fmt(forms[i], {n: n});
  }
  function years(n, top) { return n === 0 ? X.yearsNone : plural(n === top ? X.yearsMax : X.years, n); }
  function capital(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // ---------- form ----------
  function options(key) {
    return M.FIELDS[key].map(function (v) {
      var t;
      if (key === 'age') t = v === '17' ? fmt(X.ageMin, {n: v}) : v === '45' ? fmt(X.ageMax, {n: v}) : v;
      else if (key === 'edu' || key === 'spedu') t = X.eduOpt[v];
      else if (key === 'caexp' || key === 'spexp') t = years(+v, 5);
      else if (key === 'frexp') t = years(+v, 3);
      else if (X[key + 'Opt']) t = X[key + 'Opt'][v];
      else t = v === '1' ? X.yes : X.no;
      return [v, t];
    });
  }
  function select(id, opts, value) {
    var s = el('select', {id: id, name: id}, opts.map(function (o) { return el('option', {value: o[0], text: o[1]}); }));
    s.value = String(value);
    return s;
  }
  function field(id, label, sel, hint) {
    var parts = [el('label', {'for': id, text: label})];
    if (hint) { parts.push(el('p', {'class': 'hint', id: id + '-h'}, hint)); sel.setAttribute('aria-describedby', id + '-h'); }
    parts.push(sel);
    return el('div', {'class': 'field', id: id + '-f'}, parts);
  }
  function plain(key, hint) {
    var s = select(key, options(key), state[key]);
    s.addEventListener('change', function () { state[key] = s.value; changed(); });
    return field(key, X[key], s, hint);
  }
  function levelOptions(test) {
    var t = M.LANG[test] === 'fr' ? 'NCLC' : 'CLB', bands = CRS.TESTS[test];
    return function (i) {
      return M.LEVELS.map(function (c, j) {
        if (!bands) return [c, c === 10 ? fmt(X.lvTop, {t: t}) : c === 0 ? fmt(X.lvLow, {t: t}) : t + ' ' + c];
        return [c, bands.rows[j][i + 1] + ' \u2192 ' + (c ? t + ' ' + c : X.bandLow)];
      });
    };
  }
  function langBlock(key, none) {
    var ids = Object.keys(CRS.TESTS).concat(['clb', 'nclc']);
    if (key === 'ls') ids = ids.filter(function (t) { return M.LANG[t] !== M.LANG[state.lf.test]; });
    var opts = (none ? [['', none]] : []).concat(ids.map(function (t) { return [t, CRS.TESTS[t] ? CRS.TESTS[t].name : X[t]]; }));
    var b = state[key], s = select(key, opts, b.test);
    s.addEventListener('change', function () {
      b.test = s.value; M.normalize(state);
      drawLanguages(key); changed(); $(key).focus();
    });
    var out = [field(key, X[key], s)];
    if (b.test) {
      var lv = levelOptions(b.test);
      out.push(el('div', {'class': 'skills', role: 'group', 'aria-label': X[key + 'Group']}, M.SKILLS.map(function (k, i) {
        var q = select(key + '-' + k, lv(i), b[k]);
        q.addEventListener('change', function () { b[k] = +q.value; changed(); });
        return field(key + '-' + k, X.skill[k], q);
      })));
    }
    return el('div', {id: key + '-block'}, out);
  }
  function drawLanguages(key) {
    [key].concat(key === 'lf' ? ['ls'] : []).forEach(function (k) {
      $(k + '-block').replaceWith(langBlock(k, k === 'ls' ? X.lsNone : k === 'lp' ? X.lpNone : ''));
    });
  }
  function link(text, sel) { return el('a', {href: document.querySelector(sel).href, text: text}); }
  function drawForm() {
    function set(id, title, parts) { return el('fieldset', {id: id}, [el('legend', {text: title})].concat(parts)); }
    put($('form'), [
      set('s1', X.s1, [plain('sp', [X.spHint]), plain('age'), plain('edu', [X.eduHint]), plain('caedu')]),
      set('s5', X.s5, [plain('spedu'), plain('spexp'), langBlock('lp', X.lpNone)]),
      set('s2', X.s2, [el('p', {'class': 'hint', text: X.langHint}), langBlock('lf', ''), langBlock('ls', X.lsNone)]),
      set('s3', X.s3, [plain('caexp'), plain('hw', [X.hwHint + ' ', link(X.hwLink, 'a[data-t=hwLink]')]), plain('frexp'), plain('cert')]),
      set('s4', X.s4, [plain('job', [X.jobHint]), plain('pnp'), plain('sib')])
    ]);
  }

  // ---------- result ----------
  function drawResult(r) {
    var sp = state.sp === '1', B = X.b;
    var lmi = r.A.lmi ? (r.A.job > r.A.work + r.A.hw ? X.lmiJob : X.lmiExp) : '';
    var blocks = [
      ['A', r.A.total, sp ? 530 : 570, [[B.age, r.A.age], [B.edu, r.A.edu], [B.lang1, r.A.lang1], [B.lang2, r.A.lang2], [B.lmi, r.A.lmi, lmi]]],
      ['C', r.C.total, 100, [[B.cEdu, r.C.edu], [B.cFor, r.C.foreign], [B.cCert, r.C.cert]], r.C.edu + r.C.foreign + r.C.cert > 100],
      ['D', r.D.total, 600, [[B.pnp, r.D.pnp], [B.french, r.D.french], [B.study, r.D.study], [B.sib, r.D.sib]], r.D.pnp + r.D.study + r.D.sib + r.D.french > 600]
    ];
    if (sp) blocks.splice(1, 0, ['B', r.B.total, 40, [[B.spEdu, r.B.edu], [B.spLang, r.B.lang], [B.spExp, r.B.exp]]]);
    $('total').textContent = $('mini-total').textContent = r.total;
    $('live').textContent = fmt(X.live, {n: r.total});
    put($('breakdown'), blocks.map(function (b) {
      var fill = el('span'); fill.style.width = b[1] / b[2] * 100 + '%';
      return el('section', {'class': 'block'}, [
        el('h3', {}, [el('span', {text: b[0] + '. ' + B[b[0]]}), el('span', {'class': 'val', text: fmt(X.of, {n: b[1], max: b[2]})})]),
        el('div', {'class': 'bar', 'aria-hidden': 'true'}, [fill]),
        el('dl', {}, b[3].map(function (x) {
          return el('div', {'class': x[1] ? '' : 'zero'}, [el('dt', {}, [x[0], x[2] ? el('small', {text: ' (' + x[2] + ')'}) : null]), el('dd', {text: String(x[1])})]);
        })),
        b[4] ? el('p', {'class': 'hint', text: capital(X.capped)}) : null
      ]);
    }));
  }

  // ---------- calculation history ----------
  var H = window.CRSHistory, saved = [], picked = [], historyError = false;
  function updateHistory(action, item) {
    try {
      saved = action(window.localStorage, item);
      historyError = false;
      picked = [];
    } catch (e) { historyError = true; }
    drawHistory();
  }
  function drawDifference() {
    var table = $('history-diff');
    var status = fmt(X.historyCount, {n: saved.length});
    if (picked.length === 1) status += ' · ' + X.historyPick;
    if (picked.length === 2) status += ' · ' + X.historyCurrent + ' #' + (picked[0]+1) + ' → #' + (picked[1]+1);
    $('history-status').textContent = historyError ? X.historyError : status;
    table.hidden = picked.length !== 2;
    if (table.hidden) { put(table, []); return; }
    var first = saved[picked[0]], second = saved[picked[1]], delta = H.difference(first, second);
    var headings = [X.historySection, '#' + (picked[0]+1), '#' + (picked[1]+1), X.historyChange];
    put(table, [
      el('thead', {}, [el('tr', {}, headings.map(function (t) { return el('th', {scope: 'col', text: t}); }))]),
      el('tbody', {}, H.scores.map(function (k) {
        return el('tr', {}, [
          el('th', {scope: 'row', text: k === 'total' ? X.historyTotal : k + '. ' + X.b[k]}),
          el('td', {text: first[k]}), el('td', {text: second[k]}), el('td', {text: signed(delta[k])})
        ]);
      }))
    ]);
  }
  function drawHistory() {
    $('history-clear').hidden = !saved.length && !historyError;
    put($('history-list'), saved.map(function (r, i) {
      var check = el('input', {type: 'checkbox', checked: picked.includes(i), disabled: picked.length === 2 && !picked.includes(i)});
      check.addEventListener('change', function () {
        if (check.checked) picked.push(i);
        else picked.splice(picked.indexOf(i), 1);
        $('history-list').querySelectorAll('input').forEach(function (box) { box.disabled = picked.length === 2 && !box.checked; });
        drawDifference();
      });
      var del = el('button', {type: 'button', text: X.historyRemove, 'aria-label': X.historyRemove + ' #' + (i+1)});
      del.addEventListener('click', function () {
        if (window.confirm(X.historyConfirm)) updateHistory(H.remove, r);
      });
      var stamp = new Date(r.date).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-CA');
      var age = options('age').find(function (opt) { return opt[0] === r.age; })[1];
      var summary = X.b.age + ' ' + age + ' · ' + X.eduOpt[r.edu] + ' · ' + X.historyWork + ' — ' + years(+r.caexp, 5);
      return el('div', {'class': 'history-item'}, [
        el('label', {}, [check, el('span', {}, [
          el('strong', {text: '#' + (i+1) + ' · ' + r.total + ' ' + X.points}),
          el('small', {text: stamp}), el('small', {text: summary}),
          el('small', {text: 'A ' + r.A + ' · B ' + r.B + ' · C ' + r.C + ' · D ' + r.D})
        ])]), del
      ]);
    }));
    drawDifference();
  }
  $('history-go').addEventListener('click', function () { $('history-h').focus(); $('history').scrollIntoView(); });
  $('history-save').addEventListener('click', function () { updateHistory(H.save, state); });
  $('history-clear').addEventListener('click', function () {
    if (window.confirm(X.historyConfirmAll)) updateHistory(H.clear);
  });
  window.addEventListener('storage', function (e) {
    if (!e.key || e.key === 'crs.history.v1') updateHistory(H.load);
  });

  // ---------- what-if ----------
  function label(w) {
    var a = w.args, l = a.lang, ratio = {20: '1.3', 40: '1.5', 70: '2'}, jobRatio = {50: '1.3', 70: '1.5', 100: '2'};
    var x = (w.id === 'job' ? jobRatio : ratio)[a.tier] || '';
    if (lang === 'ru') x = x.replace('.', ',');
    return capital(fmt(X.wi[w.id], {
      lang: X.langName[l], t: l === 'fr' ? 'NCLC' : 'CLB', n: a.level, skill: a.skill ? X.skill[a.skill].toLowerCase() : '',
      years: a.years ? years(a.years, w.id === 'frexp' ? 3 : 5) : '', x: x, edu: a.edu ? X.eduOpt[a.edu] : '', ca: a.credential ? X.caeduOpt[a.credential] : ''
    }));
  }
  function drawWhatIf(total) {
    var list = M.whatIf(state), shown = showAll ? list : list.slice(0, WI_SHORT), max = list.length ? list[0].gain : 1;
    put($('whatif'), shown.map(function (w, i) {
      var t = label(w), b = el('button', {type: 'button', text: X.wiTry, 'aria-label': X.wiTry + ': ' + t});
      b.addEventListener('click', function () {
        undo = {state: M.clone(state), text: t};
        state = w.state; drawForm(); changed(true); $('undo-b').focus();
      });
      return el('li', {}, [el('b', {'class': 'gain', text: signed(w.gain)}),
        el('span', {'class': 'what'}, [t, el('small', {text: fmt(X.wiNew, {n: total + w.gain})})]), b]);
    }));
    if (!list.length) put($('whatif'), [el('li', {'class': 'none', text: X.wiNone})]);
    var more = $('wi-more');
    more.hidden = list.length <= WI_SHORT;
    more.textContent = showAll ? X.wiLess : fmt(X.wiAll, {n: list.length});
    more.setAttribute('aria-expanded', String(showAll));
    var bd = M.birthday(state);
    $('birthday').textContent = bd ? fmt(X.wiAge, {n: signed(bd)}) : '';
  }
  function drawUndo() {
    var box = $('undo');
    if (!undo) { put(box, []); return; }
    var b = el('button', {type: 'button', id: 'undo-b', text: X.undo});
    b.addEventListener('click', function () { state = undo.state; undo = null; drawForm(); changed(); $('wi-h').tabIndex = -1; $('wi-h').focus(); });
    put(box, [el('span', {text: fmt(X.wiApplied, {t: undo.text})}), b]);
  }

  // ---------- comparison with draws ----------
  function drawCompare(total) {
    $('cmp-h').textContent = fmt(X.cmpH, {y: D.year});
    var types = D.types.slice().sort(function (a, b) { return a.last < b.last ? 1 : -1; });
    put($('cmp'), [
      el('thead', {}, [el('tr', {}, [X.cType, X.cDate, X.cLast, fmt(X.cRange, {y: D.year}), X.cYou].map(function (t, i) { return el('th', {scope: 'col', 'class': 'c' + i, text: t}); }))]),
      el('tbody', {}, types.map(function (t) {
        var d = total - t.last;
        return el('tr', {'class': d >= 0 ? 'above' : ''}, [
          el('th', {scope: 'row', 'class': 'c0'}, [t.name, lang === 'ru' ? el('small', {text: t.ru}) : null, el('small', {'class': 'd', text: date(t.date)})]),
          el('td', {'class': 'c1', text: date(t.date)}), el('td', {'class': 'c2', text: String(t.last)}),
          el('td', {'class': 'c3', text: t.min === t.max ? String(t.min) : t.min + '\u2013' + t.max}),
          el('td', {'class': 'c4', text: d ? signed(d) : X.cAt})]);
      }))
    ]);
    var above = 0;
    D.pool.ranges.forEach(function (q) {
      if (q[0] > total) above += q[2];
      else if (q[1] > total) above += Math.round(q[2] * (q[1] - total) / (q[1] - q[0] + 1));
    });
    $('pool').textContent = fmt(X.pool, {n: num(above), t: num(D.pool.total), d: date(D.pool.date)});
    $('snap').textContent = fmt(X.cSnap, {d: date(D.checked)});
  }

  // ---------- static texts ----------
  function drawTexts() {
    document.documentElement.lang = lang;
    document.title = X.title;
    document.querySelector('meta[name=description]').content = X.desc;
    Array.prototype.forEach.call(document.querySelectorAll('[data-t]'), function (e) { e.textContent = X[e.getAttribute('data-t')]; });
    $('langs').setAttribute('aria-label', X.langNav);
    $('share-url').setAttribute('aria-label', X.shareField);
    Array.prototype.forEach.call($('langs').children, function (a) {
      if (a.dataset.lang === lang) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    var R = X.tr;
    put($('max'), [
      el('thead', {}, [el('tr', {}, [X.tFactor, X.tWith, X.tWithout].map(function (t) { return el('th', {scope: 'col', text: t}); }))]),
      el('tbody', {}, [[R.age, 100, 110], [R.edu, 140, 150], [R.lang, 150, 160], [R.lmi, 140, 150], [R.core, 530, 570, 1], [R.sp, 40, '\u2013', 1], [R.skill, 100, 100, 1], [R.add, 600, 600, 1]].map(function (r) {
        return el('tr', {'class': r[3] ? 'sum' : ''}, [el('th', {scope: 'row', text: r[0]}), el('td', {text: String(r[1])}), el('td', {text: String(r[2])})]);
      }))
    ]);
    put($('faq'), X.faq.map(function (q) { return el('details', {}, [el('summary', {text: q[0]}), el('p', {text: q[1]})]); }));
  }

  // ---------- link ----------
  function url(query, hash) { return location.href.split('#')[0].split('?')[0] + query + (hash ? '#' + hash : ''); }
  function query() { return lang === 'ru' ? '?lang=ru' : ''; }
  function replaceUrl(hash) { try { history.replaceState(null, '', url(query(), hash)); } catch (e) { /* some browsers refuse this for file: pages */ } }
  function hideShare() { $('share-url').hidden = true; $('share-msg').textContent = ''; }

  function changed(keepUndo) {
    if (!keepUndo) undo = null;
    $('hw-f').hidden = state.caexp === '0';
    $('s5').hidden = state.sp !== '1';
    var r = M.score(state);
    $('history-save').textContent = fmt(X.historySave, {n: r.total});
    drawResult(r); drawWhatIf(r.total); drawUndo(); drawCompare(r.total); hideShare();
    // Answers are written to the address bar only if the page was opened from a shared link or a link was made here.
    if (location.hash.indexOf('=') > 0) replaceUrl(M.encode(state));
  }
  function drawAll() { X = TEXT[lang]; drawTexts(); drawForm(); changed(); drawHistory(); }

  $('form').addEventListener('submit', function (e) { e.preventDefault(); });
  $('reset').addEventListener('click', function () { state = M.defaults(); showAll = false; drawForm(); changed(); });
  $('wi-more').addEventListener('click', function () { showAll = !showAll; drawWhatIf(M.score(state).total); });
  $('langs').addEventListener('click', function (e) {
    var a = e.target.closest('a'); if (!a) return;
    e.preventDefault(); lang = a.dataset.lang; undo = null; drawAll();
    replaceUrl(location.hash.indexOf('=') > 0 ? M.encode(state) : '');
  });
  $('share').addEventListener('click', function () {
    var u = url(query(), M.encode(state)), f = $('share-url');
    replaceUrl(M.encode(state));
    f.value = u; f.hidden = false;
    function manual() { $('share-msg').textContent = X.shareManual; f.focus(); f.select(); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(function () { $('share-msg').textContent = X.shared; }, manual);
    else manual();
  });
  window.addEventListener('hashchange', function () { var s = M.decode(location.hash); if (s) { state = s; drawForm(); changed(); } });
  // The score bar on small screens hides while the result itself is visible.
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { $('mini').classList.toggle('off', e[0].isIntersecting); }).observe($('result'));

  drawAll();
  updateHistory(H.load);
})();
