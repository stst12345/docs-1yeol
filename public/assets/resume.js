/* Free Simple ATS Resume Builder — single column, standard headings, browser-local. */
(function () {
  'use strict';
  var T = function (k) { return PLAIN.t('cv.' + k); };

  function lines(v) {
    return String(v || '').split('\n').map(function (s) { return s.replace(/^[\s•\-–—*]+/, '').trim(); }).filter(Boolean);
  }
  function expEntries() {
    return Array.prototype.map.call(document.querySelectorAll('[data-exp]'), function (el) {
      var g = function (n) { var x = el.querySelector('[data-x="' + n + '"]'); return x ? x.value : ''; };
      return { title: g('title'), company: g('company'), location: g('location'), start: g('start'), end: g('end'), bullets: g('bullets') };
    }).filter(function (e) { return PLAIN.val(e.title) || PLAIN.val(e.company) || PLAIN.val(e.bullets); });
  }
  function eduEntries() {
    return Array.prototype.map.call(document.querySelectorAll('[data-edu]'), function (el) {
      var g = function (n) { var x = el.querySelector('[data-x="' + n + '"]'); return x ? x.value : ''; };
      return { degree: g('degree'), school: g('school'), location: g('location'), year: g('year') };
    }).filter(function (e) { return PLAIN.val(e.degree) || PLAIN.val(e.school); });
  }
  function dates(e) {
    var s = PLAIN.val(e.start), en = PLAIN.val(e.end);
    if (s && en) return s + ' – ' + en;
    return s || en || '';
  }

  function build(st) {
    var m = [];
    var name = PLAIN.val(st.fullName, T('phName'));
    var contact = [PLAIN.val(st.email), PLAIN.val(st.phone), PLAIN.val(st.location), PLAIN.val(st.links)]
      .filter(function (x) { return x; });
    m.push({ t: 'h1', text: name });
    if (PLAIN.val(st.targetTitle)) m.push({ t: 'p', text: PLAIN.val(st.targetTitle) });
    if (contact.length) m.push({ t: 'p', small: true, text: contact.join('  ·  ') });
    m.push({ t: 'hr' });

    if (PLAIN.val(st.summary)) {
      m.push({ t: 'h2', text: T('summary') });
      m.push({ t: 'p', text: PLAIN.val(st.summary) });
    }

    var exps = expEntries();
    if (exps.length) {
      m.push({ t: 'h2', text: T('experience') });
      exps.forEach(function (e, i) {
        if (i) m.push({ t: 'gap', h: 6 });
        m.push({ t: 'two', left: PLAIN.val(e.title, T('roleFallback')), right: dates(e), bold: true });
        var sub = [PLAIN.val(e.company), PLAIN.val(e.location)].filter(function (x) { return x; }).join(' · ');
        if (sub) m.push({ t: 'p', small: true, text: sub });
        var bl = lines(e.bullets);
        if (bl.length) m.push({ t: 'bullets', items: bl });
      });
    }

    var edus = eduEntries();
    if (edus.length) {
      m.push({ t: 'h2', text: T('education') });
      edus.forEach(function (e, i) {
        if (i) m.push({ t: 'gap', h: 4 });
        m.push({ t: 'two', left: PLAIN.val(e.degree, T('degreeFallback')), right: PLAIN.val(e.year), bold: true });
        var sub = [PLAIN.val(e.school), PLAIN.val(e.location)].filter(function (x) { return x; }).join(' · ');
        if (sub) m.push({ t: 'p', small: true, text: sub });
      });
    }

    var skills = lines(PLAIN.val(st.skills).replace(/[,;]/g, '\n'));
    if (skills.length) {
      m.push({ t: 'h2', text: T('skills') });
      m.push({ t: 'p', text: skills.join(T('skillsJoin') || '  ·  ') });
    }

    var certs = lines(st.certs);
    if (certs.length) {
      m.push({ t: 'h2', text: T('certs') });
      m.push({ t: 'bullets', items: certs });
    }
    var langs = lines(st.languages);
    if (langs.length) {
      m.push({ t: 'h2', text: T('languages') });
      m.push({ t: 'p', text: langs.join(T('skillsJoin') || '  ·  ') });
    }
    if (!exps.length && !edus.length && !PLAIN.val(st.summary)) {
      m.push({ t: 'gap', h: 4 });
      m.push({ t: 'p', small: true, text: T('emptyHint') });
    }
    return m;
  }

  function tmpl(kind, idx) {
    var wrap = document.createElement('div');
    var k = PLAIN.esc(T(kind));
    if (kind === 'experience') {
      wrap.innerHTML = '<fieldset class="entry" data-exp>' +
        '<div class="entry-head"><strong>' + k + ' ' + idx + '</strong>' +
        '<button class="icon-btn" type="button" data-drop aria-label="' + PLAIN.esc(T('remove')) + '">&times;</button></div>' +
        '<div class="form-grid">' +
        '<div class="field full"><label>' + PLAIN.esc(T('jobTitle')) + '</label><input type="text" data-x="title" placeholder="' + PLAIN.esc(T('jobTitlePh')) + '"></div>' +
        '<div class="field"><label>' + PLAIN.esc(T('company')) + '</label><input type="text" data-x="company" placeholder="Acme Inc."></div>' +
        '<div class="field"><label>' + PLAIN.esc(T('city')) + '</label><input type="text" data-x="location" placeholder="Austin, TX"></div>' +
        '<div class="field"><label>' + PLAIN.esc(T('start')) + '</label><input type="text" data-x="start" placeholder="2022-03"></div>' +
        '<div class="field"><label>' + PLAIN.esc(T('end')) + '</label><input type="text" data-x="end" placeholder="Present"></div>' +
        '<div class="field full"><label>' + PLAIN.esc(T('bullets')) + '</label><textarea data-x="bullets" rows="4" placeholder="' + PLAIN.esc(T('bulletsPh')) + '"></textarea><span class="hint">' + PLAIN.esc(T('bulletsHint')) + '</span></div>' +
        '</div></fieldset>';
    } else {
      wrap.innerHTML = '<fieldset class="entry" data-edu>' +
        '<div class="entry-head"><strong>' + k + ' ' + idx + '</strong>' +
        '<button class="icon-btn" type="button" data-drop aria-label="' + PLAIN.esc(T('remove')) + '">&times;</button></div>' +
        '<div class="form-grid">' +
        '<div class="field full"><label>' + PLAIN.esc(T('degree')) + '</label><input type="text" data-x="degree" placeholder="' + PLAIN.esc(T('degreePh')) + '"></div>' +
        '<div class="field"><label>' + PLAIN.esc(T('school')) + '</label><input type="text" data-x="school" placeholder="State University"></div>' +
        '<div class="field"><label>' + PLAIN.esc(T('city')) + '</label><input type="text" data-x="location" placeholder="Austin, TX"></div>' +
        '<div class="field"><label>' + PLAIN.esc(T('year')) + '</label><input type="text" data-x="year" placeholder="2019"></div>' +
        '</div></fieldset>';
    }
    return wrap.firstElementChild;
  }
  function add(kind) {
    var box = document.getElementById(kind === 'experience' ? 'expList' : 'eduList');
    var n = box.querySelectorAll('[data-' + (kind === 'experience' ? 'exp' : 'edu') + ']').length + 1;
    box.appendChild(tmpl(kind, n));
  }
  function renumber() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-exp]'), function (el, i) {
      var s = el.querySelector('.entry-head strong');
      if (s) s.textContent = T('experience') + ' ' + (i + 1);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-edu]'), function (el, i) {
      var s = el.querySelector('.entry-head strong');
      if (s) s.textContent = T('education') + ' ' + (i + 1);
    });
  }

  function fit(model) {
    var badge = document.querySelector('[data-fit]');
    if (!badge) return;
    var box = document.createElement('div');
    box.className = 'doc measure';
    box.innerHTML = PLAIN.toHTML(model);
    document.body.appendChild(box);
    var h = box.offsetHeight;
    box.remove();
    var one = 1005;
    badge.dataset.fit = h <= one ? '1' : '2';
    badge.textContent = h <= one ? T('fitsOne') : T('fitsTwo');
  }

  PLAIN.init({
    build: build,
    filename: function (f) {
      var st = PLAIN.readForm(f);
      return 'resume-' + PLAIN.slug(st.fullName || 'draft') + '.pdf';
    },
    init: function (f, schedule) {
      add('experience'); add('experience'); add('education');
      document.addEventListener('click', function (e) {
        var addBtn = e.target.closest('[data-add]');
        if (addBtn) { add(addBtn.dataset.add); renumber(); schedule(); return; }
        if (e.target.closest('[data-drop]')) {
          var ent = e.target.closest('[data-exp],[data-edu]');
          var kind = ent.hasAttribute('data-exp') ? 'exp' : 'edu';
          ent.remove(); renumber();
          if (!document.querySelector('[data-' + kind + ']')) add(kind === 'exp' ? 'experience' : 'education');
          schedule();
        }
      });
    },
    afterRender: function (sheet, model) { fit(model); },
    sample: function (f) {
      var s = window.DOC_SAMPLE || {};
      Object.keys(s.fields || {}).forEach(function (k) {
        var el = f.querySelector('[data-f="' + k + '"]');
        if (el) el.value = s.fields[k];
      });
      ['expList', 'eduList'].forEach(function (id) { document.getElementById(id).innerHTML = ''; });
      (s.experience || []).forEach(function (e) {
        add('experience');
        var el = document.querySelectorAll('[data-exp]');
        var last = el[el.length - 1];
        Object.keys(e).forEach(function (k) { var x = last.querySelector('[data-x="' + k + '"]'); if (x) x.value = e[k]; });
      });
      (s.education || []).forEach(function (e) {
        add('education');
        var el = document.querySelectorAll('[data-edu]');
        var last = el[el.length - 1];
        Object.keys(e).forEach(function (k) { var x = last.querySelector('[data-x="' + k + '"]'); if (x) x.value = e[k]; });
      });
      renumber();
    },
    reset: function () {
      ['expList', 'eduList'].forEach(function (id) { document.getElementById(id).innerHTML = ''; });
      add('experience'); add('education');
    }
  });
})();
