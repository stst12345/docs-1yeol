/* Free Rental Lease Addendum & Rent Receipt — browser-local. */
(function () {
  'use strict';
  var T = function (k) { return PLAIN.t('lease.' + k); };

  function money(v, cur) {
    var zero = /^(KRW|JPY)$/.test(cur);
    var n = zero ? Math.round(v) : Math.round(v * 100) / 100;
    return PLAIN.money(n, cur || 'USD', T('locale'));
  }

  function build(st) {
    var type = st.docType || 'receipt';
    var m = [];
    if (type === 'receipt') {
      var cur = st.currency || 'USD';
      m.push({ t: 'h1', text: T('rTitle') });
      m.push({ t: 'p', small: true, text: T('rSub') });
      m.push({ t: 'two', left: T('rDate'), right: PLAIN.dateLong(st.rPaidOn, T('locale')) });
      m.push({ t: 'hr' });
      m.push({ t: 'h2', text: T('rFrom') });
      m.push({ t: 'p', bold: true, text: PLAIN.val(st.rTenant, '—') });
      m.push({ t: 'h2', text: T('rProperty') });
      m.push({ t: 'p', text: PLAIN.val(st.rAddress, '—') });
      m.push({ t: 'h2', text: T('rPayment') });
      m.push({ t: 'two', left: T('rPeriod'), right: PLAIN.val(st.rPeriod, '—') });
      m.push({ t: 'two', left: T('rAmount'), right: money(PLAIN.num(st.rAmount, 0), cur), bold: true });
      m.push({ t: 'two', left: T('rMethod'), right: PLAIN.val(st.rMethod, '—') });
      if (PLAIN.val(st.rThrough)) m.push({ t: 'two', left: T('rThrough'), right: PLAIN.val(st.rThrough) });
      if (PLAIN.val(st.rNote)) {
        m.push({ t: 'h2', text: T('rNotes') });
        m.push({ t: 'p', small: true, text: PLAIN.val(st.rNote) });
      }
      m.push({ t: 'gap', h: 8 });
      m.push({ t: 'sigs', items: [T('rSigned') + ' ' + PLAIN.val(st.rLandlord, T('phLandlord'))] });
      m.push({ t: 'note', text: T('disclaimer') });
      return m;
    }

    var kind = st.aType || 'pet';
    var titles = { pet: T('aPet'), repair: T('aRepair'), extension: T('aExtension'), other: T('aOther') };
    var intros = {
      pet: T('aPetIntro'), repair: T('aRepairIntro'), extension: T('aExtIntro'), other: T('aOtherIntro')
    };
    m.push({ t: 'h1', text: titles[kind] || T('aTitle') });
    m.push({ t: 'p', small: true, text: T('aSub') });
    m.push({ t: 'h2', text: T('aParties') });
    m.push({ t: 'p', text: T('aLandlord') + ': ' + PLAIN.val(st.aLandlord, '—'), bold: true });
    m.push({ t: 'p', text: T('aTenant') + ': ' + PLAIN.val(st.aTenant, '—'), bold: true });
    m.push({ t: 'h2', text: T('aProperty') });
    m.push({ t: 'p', text: PLAIN.val(st.aAddress, '—') });
    m.push({ t: 'h2', text: T('aOriginal') });
    m.push({ t: 'p', text: T('aDated') + ' ' + (PLAIN.dateLong(st.aOriginalDate, T('locale')) || '—') });
    if (PLAIN.val(st.aDate)) m.push({ t: 'p', text: T('aMadeOn') + ' ' + PLAIN.dateLong(st.aDate, T('locale')) });
    m.push({ t: 'h2', text: T('a1') });
    m.push({ t: 'p', text: intros[kind] || '' });
    m.push({ t: 'h2', text: T('a2') });
    m.push({ t: 'p', text: PLAIN.val(st.aSpecifics, T('aPhSpecifics')) });
    if (kind === 'extension' && PLAIN.val(st.aNewEnd)) {
      m.push({ t: 'two', left: T('aNewEnd'), right: PLAIN.dateLong(st.aNewEnd, T('locale')) });
    }
    if (PLAIN.val(st.aNewRent)) {
      m.push({ t: 'two', left: T('aNewRent'), right: money(PLAIN.num(st.aNewRent, 0), st.currency || 'USD') });
    }
    m.push({ t: 'h2', text: T('a3') });
    m.push({ t: 'p', text: T('a3Text') });
    m.push({ t: 'h2', text: T('a4') });
    m.push({ t: 'sigs', items: [T('aLandlordSig') + ': ' + PLAIN.val(st.aLandlord, ''), T('aTenantSig') + ': ' + PLAIN.val(st.aTenant, '')] });
    m.push({ t: 'note', text: T('disclaimer') });
    return m;
  }

  function set(name, value) {
    var el = document.getElementById('docForm').querySelector('[data-f="' + name + '"]');
    if (el) el.value = value;
  }
  function syncGroups() {
    var type = document.getElementById('docForm').querySelector('[data-f="docType"]').value;
    Array.prototype.forEach.call(document.querySelectorAll('[data-group]'), function (el) {
      var on = el.dataset.group.split(' ').indexOf(type) !== -1;
      if (on) el.removeAttribute('hidden'); else el.setAttribute('hidden', '');
    });
  }

  PLAIN.init({
    build: build,
    filename: function (f) {
      var st = PLAIN.readForm(f);
      var who = st.docType === 'receipt' ? st.rTenant : st.aTenant;
      return (st.docType === 'receipt' ? 'rent-receipt-' : 'lease-addendum-') + PLAIN.slug(who || 'draft') + '.pdf';
    },
    init: function (f, schedule) {
      set('rPaidOn', PLAIN.today());
      set('aDate', PLAIN.today());
      syncGroups();
      f.querySelector('[data-f="docType"]').addEventListener('change', function () { syncGroups(); schedule(); });
      var chips = document.getElementById('typeChips');
      if (chips) {
        chips.addEventListener('click', function (e) {
          var b = e.target.closest('[data-type]');
          if (!b) return;
          Array.prototype.forEach.call(chips.querySelectorAll('[data-type]'), function (x) { x.setAttribute('aria-pressed', 'false'); });
          b.setAttribute('aria-pressed', 'true');
          document.getElementById('typeValue').value = b.dataset.type;
          f.dispatchEvent(new Event('change', { bubbles: true }));
        });
      }
    },
    sample: function (f) {
      var s = window.DOC_SAMPLE || {};
      if (s.docType) set('docType', s.docType);
      syncGroups();
      Object.keys(s.fields || {}).forEach(function (k) {
        var el = f.querySelector('[data-f="' + k + '"]');
        if (el) el.value = s.fields[k];
      });
      if (s.addendumType) {
        document.getElementById('typeValue').value = s.addendumType;
        var chip = document.querySelector('[data-type="' + s.addendumType + '"]');
        if (chip) {
          Array.prototype.forEach.call(document.querySelectorAll('[data-type]'), function (x) { x.setAttribute('aria-pressed', 'false'); });
          chip.setAttribute('aria-pressed', 'true');
        }
      }
    },
    reset: function () {
      set('rPaidOn', PLAIN.today());
      set('aDate', PLAIN.today());
      document.getElementById('typeValue').value = 'pet';
      var chip = document.querySelector('[data-type="pet"]');
      if (chip) {
        Array.prototype.forEach.call(document.querySelectorAll('[data-type]'), function (x) { x.setAttribute('aria-pressed', 'false'); });
        chip.setAttribute('aria-pressed', 'true');
      }
      syncGroups();
    }
  });
})();
