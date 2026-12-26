/* Unraveled Road, direction 1. Plain JavaScript, no libraries.
   Without this file the page still works: the quote form sits at the foot of the page as one plain form. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var WA = 'https://wa.me/919509155179?text=';
  var FIRST_DAY = '2027-02-01'; // no departure before February 2027

  var dlg = $('#quote'), form = $('#quote-form'), errs = $('#errs'), done = $('#done');
  var steps = [$('#step-1'), $('#step-2')], count = $('#step-count');
  var opener = null, step = 0;

  if (!dlg.showModal) return; // very old browser: leave the plain form in place
  document.documentElement.classList.add('js');
  dlg.removeAttribute('open');
  form.noValidate = true; // our own messages say what to do; the browser's stay as the no-JS fallback

  /* ---------- open, close, Back button ---------- */
  function openQuote(e) {
    e.preventDefault();
    opener = e.currentTarget;
    if (!done.hidden) { form.reset(); done.hidden = true; form.hidden = false; paxNote(); }
    var trip = opener.getAttribute('data-trip');
    if (trip) form.trip.value = trip;
    clearErrors();
    dlg.showModal();
    show(0);
    history.pushState({ quote: 1 }, '');
  }
  $$('[data-quote]').forEach(function (a) { a.addEventListener('click', openQuote); });
  $('#quote-close').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) { // a tap on the dimmed page closes the sheet
    var r = dlg.getBoundingClientRect();
    if (e.target === dlg && (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)) dlg.close();
  });
  dlg.addEventListener('close', function () {
    if (history.state && history.state.quote) history.back();
    if (opener) opener.focus();
  });
  window.addEventListener('popstate', function () { if (dlg.open) dlg.close(); });
  $$('[data-stub]', dlg).forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); }); });

  /* ---------- steps ---------- */
  function show(n, focusEl) {
    step = n;
    steps.forEach(function (s, i) { s.hidden = i !== n; });
    count.textContent = 'Step ' + (n + 1) + ' of 2';
    dlg.scrollTop = 0;
    (focusEl || $('select, input, textarea', steps[n])).focus();
  }
  $('#to-2').addEventListener('click', function () { if (validate(0, true)) { clearErrors(); show(1); } });
  $('#to-1').addEventListener('click', function () { clearErrors(); show(0); });

  /* ---------- travellers ---------- */
  var pax = $('#q-pax');
  function paxNote() { $('#pax-note').hidden = !(Number(pax.value) > 10); }
  $$('.pm').forEach(function (b) {
    b.addEventListener('click', function () {
      var n = (parseInt(pax.value, 10) || 0) + Number(b.getAttribute('data-step'));
      pax.value = Math.min(20, Math.max(1, n));
      paxNote(); recheck();
    });
  });
  pax.addEventListener('input', paxNote);

  /* ---------- validation ---------- */
  function phoneDigits(v) { // accepts "95091 55179", "+91 95091-55179", "095091 55179"
    var d = v.replace(/\D/g, '');
    if (d.length === 12 && d.indexOf('91') === 0) d = d.slice(2);
    if (d.length === 11 && d.charAt(0) === '0') d = d.slice(1);
    return d;
  }
  function problems(n) { // returns [[field id, message, element to focus], ...]
    var f = form, out = [];
    if (n === 0) {
      var m = f.month.value, a = f.date_from.value, b = f.date_to.value;
      if (!m && !a) out.push(['when', 'Choose a month, or enter your dates.', f.month]);
      else if (a && a < FIRST_DAY) out.push(['when', 'Our departures start in February 2027. Choose a date from 1 February 2027.', f.date_from]);
      else if (a && b && b < a) out.push(['when', 'Your end date is before your start date. Change one of them.', f.date_to]);
      var p = Number(pax.value);
      if (!pax.value || p !== Math.floor(p) || p < 1 || p > 20) out.push(['pax', 'Enter a number from 1 to 20.', pax]);
      if (!f.start.value) out.push(['start', 'Choose where you start from.', f.start[0]]);
    } else {
      if (!f.budget.value) out.push(['budget', 'Choose a budget range.', f.budget[0]]);
      if (!f.stay.value) out.push(['stay', 'Choose a stay, or pick Not sure.', f.stay[0]]);
      if (!f.name.value.trim()) out.push(['name', 'Enter your name.', f.name]);
      if (!/^\d{10}$/.test(phoneDigits(f.phone.value))) out.push(['phone', 'Enter a 10-digit mobile number', f.phone]);
      if (!f.consent.checked) out.push(['consent', 'Tick the box so we can reply to you on WhatsApp.', f.consent]);
    }
    return out;
  }
  function clearErrors() {
    errs.hidden = true;
    $$('.e', form).forEach(function (p) { p.textContent = ''; });
    $$('.bad', form).forEach(function (el) { el.classList.remove('bad'); });
    $$('[aria-invalid]', form).forEach(function (el) { el.removeAttribute('aria-invalid'); });
  }
  function validate(n, loud) {
    var list = problems(n);
    clearErrors();
    list.forEach(function (x) {
      $('#e-' + x[0]).textContent = x[1];
      $('#f-' + x[0]).classList.add('bad');
      if (x[2].type !== 'radio' && x[2].type !== 'checkbox') x[2].setAttribute('aria-invalid', 'true');
    });
    if (list.length) {
      errs.hidden = false;
      errs.innerHTML = '<strong>' + (list.length === 1 ? 'One thing needs fixing below.' : list.length + ' things need fixing below.') +
        '</strong> Nothing you typed is lost. Or skip the form and <a href="' + WA + encodeURIComponent("Hi Unraveled Road, I'd like to plan a trip.") + '">chat on WhatsApp</a>.';
      if (loud) {
        if (list[0][2] === form.date_from || list[0][2] === form.date_to) $('.dates').open = true;
        list[0][2].focus();
      }
    }
    return !list.length;
  }
  function recheck() { if (!errs.hidden) validate(step, false); }
  form.addEventListener('input', recheck);
  form.addEventListener('change', recheck);

  /* ---------- send ---------- */
  function niceDate(v) { return new Date(v + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
  form.addEventListener('submit', function (e) {
    e.preventDefault(); // prototype: there is no server, so nothing is sent
    if (!validate(0, false)) { show(0); validate(0, true); return; }
    if (!validate(1, true)) return;
    var f = form, name = f.name.value.trim();
    var when = f.date_from.value ? niceDate(f.date_from.value) + (f.date_to.value ? ' to ' + niceDate(f.date_to.value) : '') : f.month.value;
    var lines = ["Hi Unraveled Road, I'd like a quote.", 'Trip: ' + f.trip.value, 'When: ' + when, 'Travellers: ' + pax.value,
      'Starting from: ' + f.start.value, 'Budget per person: ' + f.budget.value, 'Stay: ' + f.stay.value, 'Name: ' + name];
    if (f.note.value.trim()) lines.push('Note: ' + f.note.value.trim());
    $('#done-wa').href = WA + encodeURIComponent(lines.join('\n'));
    $('#done-h').textContent = 'Got it, ' + name + '.';
    form.hidden = true; done.hidden = false; count.textContent = '';
    dlg.scrollTop = 0; done.focus();
  });

  /* ---------- after the hero buttons scroll away: dock on phones, yellow header button on desktop ---------- */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) {
      var past = !en[0].isIntersecting && en[0].boundingClientRect.top < 80;
      $('#dock').hidden = !past;
      document.documentElement.classList.toggle('past-hero', past);
    }, { rootMargin: '-76px 0px 0px 0px' }).observe($('#hero-actions')); // 76px: the sticky desktop header
  }
})();
