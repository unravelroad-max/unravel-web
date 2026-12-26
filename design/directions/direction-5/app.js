/* Unraveled Road — direction 5 prototype. No libraries. Everything here enhances a page that works without it. */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }

  // No <dialog>: stay on the inline form with the browser's own validation.
  if (!window.HTMLDialogElement) { root.className = 'no-js'; return; }

  var WA = 'https://wa.me/919509155179?text=';

  /* 1. Needles settle on their bearing when a trip scrolls into view (CSS does the swing). */
  var trips = $$('.trip');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.35 });
    trips.forEach(function (t) { io.observe(t); });
  } else { trips.forEach(function (t) { t.classList.add('in'); }); }

  /* 2. Who's travelling: Couples and Small groups filter. Women-first is a plain <details>, never a filter. */
  var chips = $$('[data-who]'), status = $('.who-status');
  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      var on = c.getAttribute('aria-pressed') !== 'true', type = on ? c.dataset.who : '', n = 0;
      chips.forEach(function (x) { x.setAttribute('aria-pressed', String(x === c && on)); });
      $$('.trip[data-type]').forEach(function (t) {
        var show = !type || t.dataset.type === type;
        t.hidden = !show; if (show) { n++; t.classList.add('in'); }
      });
      status.textContent = type ? 'Showing ' + n + (type === 'couple' ? ' couple trip' : ' small-group trip') + (n === 1 ? '' : 's') + '. Meghalaya is not open yet.' : '';
    });
  });

  /* 3. Phone action bar steps aside while the hero or closing buttons are on screen (one yellow per screen). */
  var bar = $('#bar'), seen = {};
  if (bar && 'IntersectionObserver' in window) {
    var bo = new IntersectionObserver(function (es) {
      es.forEach(function (e) { seen[e.target.id] = e.isIntersecting; });
      bar.classList.toggle('is-off', !!(seen['hero-actions'] || seen.quote));
    });
    bo.observe($('#hero-actions')); bo.observe($('#quote'));
  }

  /* 4. Quote form: two steps in a dialog. */
  var dlg = $('#dlg'), form = $('#quote-form'), thanks = $('#sent'), f = form.elements;
  var steps = $$('.step', form), count = $('#q-count'), errBox = $('#q-error'), opener = null, step = 1;
  $('#dlg-body').appendChild(form); $('#dlg-body').appendChild(thanks);
  thanks.hidden = true; form.noValidate = true;

  function show(n) {
    step = n;
    steps.forEach(function (s, i) { s.hidden = i !== n - 1; });
    count.textContent = 'Step ' + n + ' of 2';
    errBox.hidden = true;
  }
  function go(n) { show(n); dlg.scrollTop = 0; $('legend', steps[n - 1]).focus(); }

  function openQuote(e) {
    e.preventDefault();
    opener = e.currentTarget;
    if (opener.dataset.trip) f.trip.value = opener.dataset.trip;
    if (!thanks.hidden) { thanks.hidden = true; form.hidden = false; show(1); }
    dlg.showModal();
    history.pushState({ quote: 1 }, '');           // so Back closes the form first
    $('#q-title').focus();
  }
  $$('[data-quote]').forEach(function (a) { a.addEventListener('click', openQuote); });
  $('#dlg-x').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('close', function () {
    if (history.state && history.state.quote) history.back();
    if (opener) opener.focus();
  });
  window.addEventListener('popstate', function () { if (dlg.open) dlg.close(); });

  // set or clear one message; returns the element to focus if it is wrong
  function mark(id, el, msg) {
    var p = $('#' + id), group = !el.tagName;        // RadioNodeList has no tagName
    p.textContent = msg; p.hidden = !msg;
    if (group) el[0].closest('.f').classList.toggle('bad', !!msg);
    else el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return msg ? (group ? el[0] : el) : null;
  }
  function phoneDigits() {
    var p = f.phone.value.replace(/\D/g, '');
    if (p.length === 12 && p.indexOf('91') === 0) p = p.slice(2);
    if (p.length === 11 && p[0] === '0') p = p.slice(1);
    return p;
  }
  function check(n, quiet) {
    var bad = [], v;
    function t(id, el, msg) { var b = mark(id, el, msg); if (b) bad.push(b); }
    if (n === 1) {
      var month = f.when_type.value === 'month'; v = f.date_from.value;
      t('e-month', f.month, month && !f.month.value ? 'Choose a month' : '');
      t('e-from', f.date_from, month ? '' : !v ? 'Choose a start date' : v < '2027-02-01' ? 'Choose a start date on or after 1 February 2027' : '');
      t('e-to', f.date_to, !month && f.date_to.value && f.date_to.value < v ? 'Choose an end date after the start date' : '');
      v = Number(f.travellers.value);
      t('e-n', f.travellers, Number.isInteger(v) && v >= 1 && v <= 20 ? '' : 'Enter a number from 1 to 20');
      t('e-start', f.from, f.from.value ? '' : 'Choose where you start from');
    } else {
      t('e-budget', f.budget, f.budget.value ? '' : 'Choose a budget band');
      t('e-stay', f.stay, f.stay.value ? '' : 'Choose a stay, or “Not sure”');
      t('e-name', f.name, f.name.value.trim() ? '' : 'Enter your name');
      t('e-phone', f.phone, /^\d{10}$/.test(phoneDigits()) ? '' : 'Enter a 10-digit mobile number');
      t('e-ok', f.consent, f.consent.checked ? '' : 'Tick the box so we can reply on WhatsApp');
    }
    errBox.hidden = !bad.length;
    if (bad.length) {
      $('#q-error-t').textContent = bad.length === 1 ? 'One answer needs a look.' : bad.length + ' answers need a look.';
      if (!quiet) {                                  // show the summary, unless that would push the first fix off screen
        var fld = bad[0].closest('.f');
        bad[0].focus({ preventScroll: true }); errBox.scrollIntoView();
        if (fld.getBoundingClientRect().bottom > window.innerHeight) fld.scrollIntoView({ block: 'center' });
      }
    }
    return !bad.length;
  }
  // once errors are showing, they clear as each answer is fixed; what was typed always stays
  form.addEventListener('change', function () { if (!errBox.hidden) check(step, true); });

  var nIn = f.travellers, note = $('#n-note');
  function nNote() { note.hidden = !(Number(nIn.value) > 10); }
  nIn.addEventListener('input', nNote); nNote();
  $$('[data-step-n]').forEach(function (b) {
    b.addEventListener('click', function () {
      nIn.value = Math.min(20, Math.max(1, (parseInt(nIn.value, 10) || 0) + Number(b.dataset.stepN)));
      nNote();
    });
  });

  $('#q-next').addEventListener('click', function () { if (check(1)) go(2); });
  $('#q-back').addEventListener('click', function () { go(1); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (step === 1) { if (check(1)) go(2); return; }  // Enter on step 1 means "next"
    if (!check(2)) return;
    var name = f.name.value.trim(), note = f.note.value.trim();
    var when = f.when_type.value === 'month' ? f.month.value : f.date_from.value + (f.date_to.value ? ' to ' + f.date_to.value : '');
    var lines = ['Hi Unraveled Road, I’d like a quote.', 'Request: UR-2701-0042', 'Trip: ' + f.trip.value, 'When: ' + when,
      'Travellers: ' + f.travellers.value, 'Starting from: ' + f.from.value, 'Budget per person: ' + f.budget.value,
      'Stay: ' + f.stay.value, 'Name: ' + name];
    if (note) lines.push('Note: ' + note);
    // No server in the prototype: nothing is sent. The thank-you panel says so.
    $('#t-wa').href = WA + encodeURIComponent(lines.join('\n'));
    $('#t-name').textContent = ', ' + name;
    form.hidden = true; thanks.hidden = false; dlg.scrollTop = 0;
    $('#t-title').focus();
  });

  show(1);
})();
