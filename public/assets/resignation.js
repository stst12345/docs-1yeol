/* Free Resignation Letter Generator — 3 tones, browser-local. */
(function () {
  'use strict';
  var T = function (k) { return PLAIN.t('res.' + k); };

  function fill(str, map) {
    return String(str || '').replace(/\{(\w+)\}/g, function (_, k) { return map[k] != null ? map[k] : ''; });
  }
  function build(st) {
    var tone = st.tone || 'formal';
    var name = PLAIN.val(st.employeeName, T('phName'));
    var job = PLAIN.val(st.jobTitle, T('phJob'));
    var company = PLAIN.val(st.company, T('phCompany'));
    var manager = PLAIN.val(st.managerName);
    var lastDay = st.lastDay ? PLAIN.dateLong(st.lastDay, T('locale')) : T('phLastDay');
    var map = { name: name, job: job, company: company, manager: manager, lastDay: lastDay };
    var toneData = (window.DOC_TONES || {})[tone] || {};
    var m = [];

    m.push({ t: 'p', right: true, text: PLAIN.dateLong(st.letterDate, T('locale')) || PLAIN.dateLong(PLAIN.today(), T('locale')) });
    m.push({ t: 'gap', h: 10 });
    if (manager) m.push({ t: 'p', text: manager });
    if (PLAIN.val(st.company)) m.push({ t: 'p', text: PLAIN.val(st.company) });
    if (PLAIN.val(st.companyAddress)) m.push({ t: 'p', small: true, text: PLAIN.val(st.companyAddress) });
    m.push({ t: 'gap', h: 8 });
    m.push({ t: 'p', text: fill(toneData.salutation || T('salutation'), map) });
    m.push({ t: 'gap', h: 6 });

    (toneData.paras || []).forEach(function (p) {
      m.push({ t: 'p', text: fill(p, map) });
      m.push({ t: 'gap', h: 8 });
    });

    if (PLAIN.val(st.reasonText) || st.reason) {
      var reason = PLAIN.val(st.reasonText) || ((window.DOC_REASONS || {})[st.reason] || '');
      if (reason) {
        m.push({ t: 'p', text: fill(toneData.reasonLead || T('reasonLead'), map) });
        m.push({ t: 'p', text: reason });
        m.push({ t: 'gap', h: 8 });
      }
    }

    m.push({ t: 'gap', h: 6 });
    m.push({ t: 'p', text: toneData.closing || T('closing') });
    m.push({ t: 'gap', h: 18 });
    m.push({ t: 'p', text: T('sincerely') });
    m.push({ t: 'gap', h: 26 });
    m.push({ t: 'p', bold: true, text: name });
    if (PLAIN.val(st.jobTitle)) m.push({ t: 'p', small: true, text: PLAIN.val(st.jobTitle) });
    if (PLAIN.val(st.contact)) m.push({ t: 'p', small: true, text: PLAIN.val(st.contact) });
    m.push({ t: 'note', text: T('disclaimer') });
    return m;
  }

  function set(name, value) {
    var el = document.getElementById('docForm').querySelector('[data-f="' + name + '"]');
    if (el) el.value = value;
  }

  PLAIN.init({
    build: build,
    filename: function (f) {
      var st = PLAIN.readForm(f);
      return 'resignation-letter-' + PLAIN.slug(st.employeeName || 'draft') + '.pdf';
    },
    init: function () {
      set('letterDate', PLAIN.today());
      set('lastDay', PLAIN.addDays(PLAIN.today(), 14));
      var tone = document.getElementById('toneChips');
      if (tone) {
        tone.addEventListener('click', function (e) {
          var b = e.target.closest('[data-tone]');
          if (!b) return;
          Array.prototype.forEach.call(tone.querySelectorAll('[data-tone]'), function (x) { x.setAttribute('aria-pressed', 'false'); });
          b.setAttribute('aria-pressed', 'true');
          document.getElementById('toneValue').value = b.dataset.tone;
          document.getElementById('docForm').dispatchEvent(new Event('change', { bubbles: true }));
        });
      }
    },
    sample: function (f) {
      var s = window.DOC_SAMPLE || {};
      Object.keys(s.fields || {}).forEach(function (k) {
        var el = f.querySelector('[data-f="' + k + '"]');
        if (el) el.value = s.fields[k];
      });
      if (s.tone) {
        document.getElementById('toneValue').value = s.tone;
        var chip = document.querySelector('[data-tone="' + s.tone + '"]');
        if (chip) {
          Array.prototype.forEach.call(document.querySelectorAll('[data-tone]'), function (x) { x.setAttribute('aria-pressed', 'false'); });
          chip.setAttribute('aria-pressed', 'true');
        }
      }
    },
    reset: function () {
      set('letterDate', PLAIN.today());
      set('lastDay', PLAIN.addDays(PLAIN.today(), 14));
      document.getElementById('toneValue').value = 'formal';
      var chip = document.querySelector('[data-tone="formal"]');
      if (chip) {
        Array.prototype.forEach.call(document.querySelectorAll('[data-tone]'), function (x) { x.setAttribute('aria-pressed', 'false'); });
        chip.setAttribute('aria-pressed', 'true');
      }
    }
  });
})();
