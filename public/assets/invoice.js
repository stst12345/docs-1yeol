/* Free Invoice Generator — browser-local, no sign-up. */
(function () {
  'use strict';
  var T = function (k) { return PLAIN.t('inv.' + k); };
  var form = document.getElementById('docForm');
  if (!form) return;

  var CUR = { USD: 'en-US', EUR: 'en-IE', GBP: 'en-GB', KRW: 'ko-KR', CAD: 'en-CA', AUD: 'en-AU', JPY: 'ja-JP' };

  function items() {
    return Array.prototype.map.call(document.querySelectorAll('[data-item]'), function (row) {
      return {
        desc: row.querySelector('[data-item-f="desc"]').value,
        qty: PLAIN.num(row.querySelector('[data-item-f="qty"]').value, 0),
        price: PLAIN.num(row.querySelector('[data-item-f="price"]').value, 0)
      };
    });
  }
  function lineAmount(it) { return Math.round(it.qty * it.price * 100) / 100; }
  function totals(st) {
    var sub = items().reduce(function (s, it) { return s + lineAmount(it); }, 0);
    var disc = 0;
    if (st.discountType === 'percent') disc = sub * PLAIN.num(st.discountValue, 0) / 100;
    else if (st.discountType === 'amount') disc = PLAIN.num(st.discountValue, 0);
    disc = Math.min(Math.max(disc, 0), sub);
    var taxable = sub - disc;
    var tax = taxable * PLAIN.num(st.taxRate, 0) / 100;
    var total = taxable + tax;
    return { sub: sub, disc: disc, tax: tax, total: total };
  }
  function money(v, cur) {
    var zero = /^(KRW|JPY)$/.test(cur);
    var n = zero ? Math.round(v) : Math.round(v * 100) / 100;
    return PLAIN.money(n, cur, CUR[cur] || 'en-US');
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function build(st) {
    var cur = st.currency || 'USD';
    var t = totals(st);
    var rows = items().filter(function (it) { return PLAIN.val(it.desc) !== '' || it.qty || it.price; })
      .map(function (it) {
        return [PLAIN.val(it.desc, '—'), String(it.qty || 0), money(it.price, cur), money(lineAmount(it), cur)];
      });
    if (!rows.length) rows = [['—', '0', money(0, cur), money(0, cur)]];

    var m = [];
    m.push({ t: 'h1', text: T('title') });
    if (PLAIN.val(st.bizName)) m.push({ t: 'p', bold: true, text: PLAIN.val(st.bizName) });
    if (PLAIN.val(st.bizDetail)) m.push({ t: 'p', small: true, text: PLAIN.val(st.bizDetail) });
    m.push({ t: 'gap', h: 10 });
    m.push({ t: 'two', left: T('number'), right: PLAIN.val(st.invNumber, '—') });
    m.push({ t: 'two', left: T('date'), right: PLAIN.dateLong(st.invDate, T('locale')) });
    if (PLAIN.val(st.dueDate)) m.push({ t: 'two', left: T('due'), right: PLAIN.dateLong(st.dueDate, T('locale')) });
    if (PLAIN.val(st.terms)) m.push({ t: 'two', left: T('terms'), right: PLAIN.val(st.terms) });
    m.push({ t: 'hr' });

    m.push({ t: 'h2', text: T('billTo') });
    m.push({ t: 'p', bold: true, text: PLAIN.val(st.clientName, '—') });
    if (PLAIN.val(st.clientDetail)) m.push({ t: 'p', small: true, text: PLAIN.val(st.clientDetail) });

    m.push({ t: 'gap', h: 6 });
    m.push({
      t: 'table',
      cols: [{ w: 46 }, { w: 10, align: 'right' }, { w: 21, align: 'right' }, { w: 23, align: 'right' }],
      head: [T('desc'), T('qty'), T('price'), T('amount')],
      rows: rows
    });
    m.push({ t: 'gap', h: 4 });
    m.push({ t: 'two', left: T('subtotal'), right: money(t.sub, cur) });
    if (t.disc > 0) m.push({ t: 'two', left: T('discount') + (st.discountType === 'percent' ? ' (' + PLAIN.num(st.discountValue, 0) + '%)' : ''), right: '-' + money(t.disc, cur) });
    if (PLAIN.num(st.taxRate, 0) > 0) m.push({ t: 'two', left: (PLAIN.val(st.taxLabel, T('tax')) ) + ' (' + PLAIN.num(st.taxRate, 0) + '%)', right: money(t.tax, cur) });
    m.push({ t: 'hr' });
    m.push({ t: 'two', left: T('amountDue'), right: money(t.total, cur), bold: true });

    if (PLAIN.val(st.notes)) {
      m.push({ t: 'gap', h: 8 });
      m.push({ t: 'h2', text: T('payment') });
      m.push({ t: 'p', small: true, text: PLAIN.val(st.notes) });
    }
    if (PLAIN.val(st.thanks)) {
      m.push({ t: 'gap', h: 6 });
      m.push({ t: 'p', small: true, text: PLAIN.val(st.thanks) });
    }
    return m;
  }

  function refreshAmounts() {
    var st = PLAIN.readForm(form);
    var cur = st.currency || 'USD';
    Array.prototype.forEach.call(document.querySelectorAll('[data-item]'), function (row) {
      var qty = PLAIN.num(row.querySelector('[data-item-f="qty"]').value, 0);
      var price = PLAIN.num(row.querySelector('[data-item-f="price"]').value, 0);
      row.querySelector('.amt').textContent = money(qty * price, cur);
    });
    var t = totals(st);
    var mini = document.querySelector('[data-mini-total]');
    if (mini) mini.textContent = money(t.total, cur);
    var curSym = document.querySelectorAll('[data-cur]');
    Array.prototype.forEach.call(curSym, function (el) { el.textContent = cur; });
  }

  function rowHTML() {
    var d = document.createElement('div');
    d.innerHTML = '<div class="item-row" data-item>' +
      '<input type="text" data-item-f="desc" aria-label="' + PLAIN.esc(T('desc')) + '" placeholder="' + PLAIN.esc(T('descPh')) + '">' +
      '<input type="number" data-item-f="qty" aria-label="' + PLAIN.esc(T('qty')) + '" min="0" step="any" value="1" placeholder="1">' +
      '<input type="number" data-item-f="price" aria-label="' + PLAIN.esc(T('price')) + '" min="0" step="any" value="0" placeholder="0.00">' +
      '<span class="amt">0.00</span>' +
      '<button class="icon-btn" type="button" data-remove aria-label="' + PLAIN.esc(T('remove')) + '">&times;</button>' +
      '</div>';
    return d.firstElementChild;
  }
  function addRow() {
    var box = document.getElementById('items');
    box.appendChild(rowHTML());
    var rows = box.querySelectorAll('[data-item]');
    rows[rows.length - 1].querySelector('input').focus();
  }

  function setItems(list) {
    var box = document.getElementById('items');
    box.innerHTML = '';
    list.forEach(function (it) {
      var row = rowHTML();
      row.querySelector('[data-item-f="desc"]').value = it[0];
      row.querySelector('[data-item-f="qty"]').value = it[1];
      row.querySelector('[data-item-f="price"]').value = it[2];
      box.appendChild(row);
    });
    if (!list.length) addRow();
  }

  function set(name, value) {
    var el = form.querySelector('[data-f="' + name + '"]');
    if (el) el.value = value;
  }

  PLAIN.init({
    build: build,
    filename: function (f) {
      var st = PLAIN.readForm(f);
      return 'invoice-' + PLAIN.slug(st.invNumber || 'draft') + '-' + (st.invDate || PLAIN.today()) + '.pdf';
    },
    init: function (f, schedule) {
      setItems([['', 1, 0], ['', 1, 0]]);
      set('invDate', PLAIN.today());
      set('dueDate', PLAIN.addDays(PLAIN.today(), 14));
      var termsEl = f.querySelector('[data-f="terms"]');
      if (termsEl && termsEl.dataset.auto !== '0') {
        termsEl.addEventListener('change', function () {
          var m = /(\d+)/.exec(termsEl.value);
          var base = PLAIN.val(f.querySelector('[data-f="invDate"]').value, PLAIN.today());
          set('dueDate', m ? PLAIN.addDays(base, parseInt(m[1], 10)) : base);
          schedule();
        });
      }
      document.getElementById('items').addEventListener('click', function (e) {
        if (e.target.closest('[data-remove]')) {
          var rows = document.querySelectorAll('[data-item]');
          if (rows.length > 1) e.target.closest('[data-item]').remove();
          schedule();
        }
      });
    },
    afterRender: function () { refreshAmounts(); },
    sample: function (f) {
      var s = window.DOC_SAMPLE || {};
      setItems(s.items || []);
      Object.keys(s.fields || {}).forEach(function (k) {
        var el = f.querySelector('[data-f="' + k + '"]');
        if (el) el.value = s.fields[k];
      });
      refreshAmounts();
    },
    reset: function () {
      setItems([['', 1, 0], ['', 1, 0]]);
      set('invDate', PLAIN.today());
      set('dueDate', PLAIN.addDays(PLAIN.today(), 14));
    },
    action: function (act) {
      if (act === 'addItem') { addRow(); }
    }
  });
})();
