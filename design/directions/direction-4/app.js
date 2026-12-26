/* Unraveled Road, direction 4. Plain JavaScript, no dependencies.
   Without this file the page still works: the form sits in the page and posts to the server. */
(function () {
  'use strict';
  var d = document;
  var WA = 'https://wa.me/919509155179?text=';
  var REF = 'UR-2701-0042'; // prototype: example number from the brief, the server will issue the real one

  /* ---- Jaipur time: where "now" sits inside the 9 AM to 9 PM reply window ---- */
  var now = d.querySelector('[data-now]'), status = d.querySelector('[data-status]');
  function jaipur() {
    var t = new Date(Date.now() + 5.5 * 3600e3); // IST is UTC+5:30, no daylight saving
    var h = t.getUTCHours(), m = t.getUTCMinutes();
    var open = h >= 9 && h < 21;
    var clock = (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? '\u00A0AM' : '\u00A0PM');
    now.style.setProperty('--now', ((h * 60 + m) / 14.4).toFixed(1) + '%');
    now.classList.toggle('live', open);
    status.textContent = open
      ? clock + ' in Jaipur now. Inside reply hours, usually within the hour.'
      : clock + ' in Jaipur now. We reply 9\u00A0AM–\u20609\u00A0PM, usually within the hour.';
  }
  if (now && status) { jaipur(); setInterval(jaipur, 30000); }

  /* ---- quote form ---- */
  var dlg = d.getElementById('quote'), form = d.getElementById('quote-form');
  if (!dlg || !dlg.showModal || !form) return;

  var sets = form.querySelectorAll('.q-set');
  var errBox = form.querySelector('[data-errors]');
  var btnBack = form.querySelector('[data-back]'), btnNext = form.querySelector('[data-next]'), btnSend = form.querySelector('[data-send]');
  var done = dlg.querySelector('[data-done]');
  var stepLabel = dlg.querySelector('[data-step-label]');
  var nInput = form.elements.travellers, nNote = form.querySelector('[data-n-note]');
  var opener = null, step = 1;

  form.noValidate = true; // our messages say what to do; the browser's own do not
  dlg.removeAttribute('open');

  function show(n) {
    step = n;
    sets[0].hidden = n !== 1;
    sets[1].hidden = n !== 2;
    btnBack.hidden = n !== 2;
    btnNext.hidden = n !== 1;
    btnSend.hidden = n !== 2;
    stepLabel.textContent = 'Step ' + n + ' of 2';
    dlg.scrollTop = 0;
  }

  function whenMode() {
    var dates = form.elements.when_mode.value === 'dates';
    form.querySelector('[data-when=month]').hidden = dates;
    form.querySelector('[data-when=dates]').hidden = !dates;
  }

  function travellers() { nNote.classList.toggle('on', +nInput.value > 10); }

  function openForm(e) {
    e.preventDefault();
    opener = e.currentTarget;
    var trip = opener.getAttribute('data-trip') || '';
    form.elements.trip.value = trip;
    form.querySelector('[data-trip-line]').hidden = !trip;
    form.querySelector('[data-trip-label]').textContent = trip;
    if (!done.hidden) { done.hidden = true; form.hidden = false; show(1); }
    dlg.showModal();
    history.pushState({ quote: 1 }, ''); // so the Back button closes the form first
  }

  dlg.addEventListener('close', function () {
    if (history.state && history.state.quote) history.back();
    if (opener) opener.focus();
  });
  window.addEventListener('popstate', function () { if (dlg.open) dlg.close(); });
  dlg.addEventListener('click', function (e) { // a click on the backdrop, not on empty space inside the sheet
    var r = dlg.getBoundingClientRect();
    if (e.target === dlg && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dlg.close();
  });
  dlg.querySelector('[data-close]').addEventListener('click', function () { dlg.close(); });
  [].forEach.call(d.querySelectorAll('[data-quote]'), function (a) { a.addEventListener('click', openForm); });

  /* ---- validation: say what to do, keep what was typed, always offer WhatsApp ---- */
  function field(name) { return form.querySelector('[data-f="' + name + '"]'); }

  function check(n) {
    var f = form.elements, out = [];
    function bad(name, msg) { out.push([name, msg]); }
    if (n === 1) {
      if (f.when_mode.value === 'dates') {
        var a = f.date_from.value, b = f.date_to.value;
        if (!a || !b) bad('when', 'Choose both dates, or switch to a month');
        else if (a < '2027-02-01') bad('when', 'Choose dates from 1 February 2027 onwards');
        else if (b < a) bad('when', 'Choose a return date after your start date');
      } else if (!f.month.value) bad('when', 'Choose a month, or switch to exact dates');
      var t = +f.travellers.value;
      if (!(t >= 1 && t <= 20 && t === Math.floor(t))) bad('travellers', 'Enter a number of travellers from 1 to 20');
      if (!f.from.value) bad('from', 'Choose where you start from');
    } else {
      if (!f.budget.value) bad('budget', 'Choose a budget band');
      if (!f.stay.value) bad('stay', 'Choose a stay, or pick Not sure');
      if (!f.name.value.trim()) bad('name', 'Enter your name');
      if (!/^\d{10}$/.test(f.phone.value)) bad('phone', 'Enter a 10-digit mobile number');
      if (!f.consent.checked) bad('consent', 'Tick the box so we can reply to you on WhatsApp');
    }
    return out;
  }

  function controls(el) { // the controls a person can act on in this field, in order
    return [].filter.call(el.querySelectorAll('input,select'), function (i) { return i.name !== 'when_mode' && !i.closest('[hidden]'); });
  }

  function paint(n, errs) {
    [].forEach.call(sets[n - 1].querySelectorAll('.field'), function (el) {
      var p = el.querySelector('.err');
      if (!p) return;
      el.classList.remove('bad');
      p.hidden = true;
      [].forEach.call(el.querySelectorAll('[aria-invalid]'), function (i) { i.removeAttribute('aria-invalid'); });
    });
    errs.forEach(function (e) {
      var el = field(e[0]), p = el.querySelector('.err');
      el.classList.add('bad');
      p.textContent = e[1];
      p.id = 'err-' + e[0];
      p.hidden = false;
      controls(el).forEach(function (i) {
        i.setAttribute('aria-invalid', 'true');
        if (!i.getAttribute('aria-describedby')) i.setAttribute('aria-describedby', p.id);
      });
    });
    errBox.hidden = !errs.length;
    if (!errs.length) return true;
    errBox.innerHTML = '<p><strong>' + errs.length + (errs.length > 1 ? ' things' : ' thing') + ' to fix below.</strong> What you typed is kept.</p>' +
      '<a class="wa-link" href="' + WA + encodeURIComponent('Hi adi, I’d like a quote. The form gave me trouble.') + '"><span class="disc"><svg aria-hidden="true"><use href="#wa"/></svg></span><span>Or skip the form: chat on WhatsApp</span></a>';
    controls(field(errs[0][0]))[0].focus({ preventScroll: true });
    field(errs[0][0]).scrollIntoView({ block: 'center' }); // near the top this also keeps the summary in view
    return false;
  }

  function message() {
    var f = form.elements;
    var when = f.when_mode.value === 'dates' ? f.date_from.value + ' to ' + f.date_to.value : f.month.value;
    var lines = [
      'Hi adi, I sent a quote request. ' + REF,
      f.trip.value ? 'Trip: ' + f.trip.value : '',
      'When: ' + when,
      'Travellers: ' + f.travellers.value,
      'Starting from: ' + f.from.value,
      'Budget per person: ' + f.budget.value,
      'Stay: ' + f.stay.value,
      'Name: ' + f.name.value.trim(),
      f.note.value.trim() ? 'Note: ' + f.note.value.trim() : ''
    ];
    return WA + encodeURIComponent(lines.filter(Boolean).join('\n'));
  }

  btnNext.addEventListener('click', function () {
    if (paint(1, check(1))) { show(2); sets[1].querySelector('input').focus(); }
  });
  btnBack.addEventListener('click', function () { errBox.hidden = true; show(1); controls(field('when'))[0].focus(); });

  form.addEventListener('submit', function (e) {
    e.preventDefault(); // prototype: there is no server, so nothing is sent
    if (step === 1) { btnNext.click(); return; }
    if (!paint(2, check(2))) return;
    done.querySelector('[data-name]').textContent = form.elements.name.value.trim();
    done.querySelector('[data-wa]').href = message();
    form.hidden = true;
    stepLabel.textContent = 'Request received';
    done.hidden = false;
    dlg.scrollTop = 0;
    done.focus();
  });

  [].forEach.call(form.querySelectorAll('[name=when_mode]'), function (r) { r.addEventListener('change', whenMode); });
  nInput.addEventListener('input', travellers);
  form.querySelector('[data-dec]').addEventListener('click', function () { nInput.value = Math.max(1, (+nInput.value || 1) - 1); travellers(); });
  form.querySelector('[data-inc]').addEventListener('click', function () { nInput.value = Math.min(20, (+nInput.value || 0) + 1); travellers(); });
  form.elements.phone.addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 10); });

  whenMode(); travellers(); show(1);
})();
