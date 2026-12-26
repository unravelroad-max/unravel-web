/* Unraveled Road — direction 3 prototype. Plain JavaScript, no libraries.
   1. The road is "built" as far as the visitor has read (the one signature motion).
   2. The action bar shows only while no "Get my quote" button is on screen.
   3. The quote form: a dialog, two steps, validation, thank-you. Nothing is sent. */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var $ = function (id) { return d.getElementById(id); };
  var all = function (sel, el) { return Array.prototype.slice.call((el || d).querySelectorAll(sel)); };
  var WA = 'https://wa.me/919509155179?text=';

  /* ---------- pure helpers (checked by tools/check.mjs) ---------- */
  // "+91 95091 55179", "095091-55179" -> "9509155179". Anything else comes back as typed, minus spaces and dashes.
  function tidyPhone(v) {
    var s = String(v).replace(/[\s\-().]/g, '');
    if (/^\+91\d{10}$/.test(s)) s = s.slice(3);
    else if (/^91\d{10}$/.test(s)) s = s.slice(2);
    else if (/^0\d{10}$/.test(s)) s = s.slice(1);
    return s;
  }
  function phoneOk(v) { return /^[6-9]\d{9}$/.test(v); }
  function travellersOk(v) { return /^\d+$/.test(String(v).trim()) && +v >= 1 && +v <= 20; }
  function niceDate(iso) {
    return new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  window.URQuote = { tidyPhone: tidyPhone, phoneOk: phoneOk, travellersOk: travellersOk };

  /* ---------- 1. the road ---------- */
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var legs = all('.leg'), stops = all('.stop'), built = legs.map(function () { return 0; }), queued = false;

  function buildRoad() {
    queued = false;
    var line = window.innerHeight * 0.66;
    var atEnd = window.innerHeight + window.scrollY >= root.scrollHeight - 2;
    // read first, then write
    var tops = legs.map(function (l) { var r = l.getBoundingClientRect(); return [r.top, r.height]; });
    var stopTops = stops.map(function (s) { return s.classList.contains('is-reached') ? null : s.getBoundingClientRect().top; });
    legs.forEach(function (l, i) {
      var now = atEnd ? tops[i][1] : Math.max(0, Math.min(tops[i][1], line - tops[i][0]));
      if (now > built[i]) { built[i] = now; l.style.setProperty('--built', now + 'px'); } // a built road stays built
    });
    stops.forEach(function (s, i) {
      if (stopTops[i] !== null && (atEnd || stopTops[i] + 20 < line)) s.classList.add('is-reached');
    });
  }
  function queueRoad() { if (!queued) { queued = true; requestAnimationFrame(buildRoad); } }

  if (!still.matches) {
    root.classList.add('js-road');
    buildRoad();
    window.addEventListener('scroll', queueRoad, { passive: true });
    window.addEventListener('resize', queueRoad);
    window.addEventListener('load', queueRoad);
  }

  /* ---------- 2. the action bar ---------- */
  var bar = $('bar');
  if (bar && 'IntersectionObserver' in window) {
    var seen = new Set();
    bar.hidden = false;
    bar.inert = true; // off screen: not reachable by keyboard either
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
      var on = seen.size === 0;
      bar.classList.toggle('is-on', on);
      bar.inert = !on;
    });
    all('[data-cta]').forEach(function (el) { io.observe(el); });
  }

  /* ---------- phone menu closes after a choice ---------- */
  all('.menu a').forEach(function (a) {
    a.addEventListener('click', function () { a.closest('details').open = false; });
  });

  /* ---------- 3. the quote form ---------- */
  var quote = d.querySelector('.quote'), form = $('quote-form'), home = $('quote');
  if (!quote || !form || !window.HTMLDialogElement) return; // without <dialog> the plain form in the page still works

  var dlg = d.createElement('dialog');
  dlg.className = 'sheet';
  dlg.setAttribute('aria-labelledby', 'quote-h');
  dlg.appendChild(quote);
  d.body.appendChild(dlg);
  home.hidden = true;
  form.noValidate = true;

  var opener = null;

  function setStep(n) {
    quote.setAttribute('data-step', n);
    if (n === 1 || n === 2) $('quote-at').textContent = 'Step ' + n + ' of 2';
    dlg.scrollTop = 0;
  }

  function openQuote(from) {
    if (dlg.open) return;
    opener = from || d.activeElement;
    var trip = (from && from.getAttribute('data-trip')) || '';
    $('trip').value = trip;
    $('about-trip-name').textContent = trip;
    $('about-trip').hidden = !trip;
    if (quote.getAttribute('data-step') === 'done') { // a new request after a finished one
      form.reset(); $('done').hidden = true; setStep(1); bumpNote();
    }
    dlg.showModal();
    history.pushState({ quote: true }, '');
  }
  // Every way of closing goes through history, so the Back button closes the form first.
  function closeQuote() {
    if (history.state && history.state.quote) history.back(); else dlg.close();
  }
  window.addEventListener('popstate', function (e) {
    if (e.state && e.state.quote) { if (!dlg.open) dlg.showModal(); }
    else if (dlg.open) dlg.close();
  });
  dlg.addEventListener('cancel', function (e) { e.preventDefault(); closeQuote(); }); // Esc
  dlg.addEventListener('click', function (e) { if (e.target === dlg) closeQuote(); }); // the dimmed area
  dlg.addEventListener('close', function () { if (opener && opener.focus) opener.focus(); });
  all('[data-close]').forEach(function (b) { b.addEventListener('click', closeQuote); });
  all('[data-quote]').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); openQuote(a); });
  });

  /* travellers: stepper and the over-10 note */
  var trav = $('travellers');
  function bumpNote() { $('group-note').hidden = !(travellersOk(trav.value) && +trav.value > 10); }
  all('[data-bump]').forEach(function (b) {
    b.addEventListener('click', function () {
      var n = (parseInt(trav.value, 10) || 0) + +b.getAttribute('data-bump');
      trav.value = Math.max(1, Math.min(20, n));
      bumpNote(); clearErr('travellers');
    });
  });
  trav.addEventListener('input', bumpNote);

  /* errors: say what to do, keep what was typed */
  function showErr(key, msg, control) {
    var e = $(key + '-err');
    e.textContent = msg; e.hidden = false;
    if (control) control.setAttribute('aria-invalid', 'true');
    return control;
  }
  function clearErr(key) {
    var e = $(key + '-err');
    if (!e || e.hidden) return;
    e.hidden = true; e.textContent = '';
    all('[aria-invalid]', e.closest('.field')).forEach(function (c) { c.removeAttribute('aria-invalid'); });
  }
  function picked(name) { var r = form.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : ''; }
  function firstOf(name) { return form.querySelector('input[name="' + name + '"]'); }

  function alertFor(step, count) {
    var a = $('step' + step + '-alert');
    if (!count) { a.hidden = true; a.textContent = ''; return; }
    a.textContent = (count === 1 ? 'One answer needs fixing below. ' : count + ' answers need fixing below. ') + 'Or skip the form: ';
    var l = d.createElement('a');
    l.href = WA + encodeURIComponent("Hi Unraveled Road, I'd like to plan a trip.");
    l.textContent = 'chat on WhatsApp';
    a.appendChild(l); a.appendChild(d.createTextNode('.'));
    a.hidden = false;
  }

  function checkStep1() {
    var bad = [];
    ['when', 'travellers', 'from'].forEach(clearErr);
    if (picked('when_mode') === 'dates') {
      var f = $('date-from'), t = $('date-to');
      if (!f.value) bad.push(showErr('when', 'Choose the date you want to start.', f));
      else if (f.value < '2027-02-01') bad.push(showErr('when', 'Our first departures are in February 2027. Choose 1 Feb 2027 or later.', f));
      else if (t.value && t.value < f.value) bad.push(showErr('when', 'Choose an end date after your start date.', t));
    } else if (!$('month').value) bad.push(showErr('when', 'Choose a month.', $('month')));
    if (!travellersOk(trav.value)) bad.push(showErr('travellers', 'Enter a number from 1 to 20.', trav));
    if (!picked('from')) bad.push(showErr('from', 'Choose where you start from.', firstOf('from')));
    alertFor(1, bad.length);
    return bad;
  }
  function checkStep2() {
    var bad = [], phone = $('phone'), name = $('name');
    ['budget', 'stay', 'name', 'phone', 'consent'].forEach(clearErr);
    phone.value = tidyPhone(phone.value);
    if (!picked('budget')) bad.push(showErr('budget', 'Choose a budget range.', firstOf('budget')));
    if (!picked('stay')) bad.push(showErr('stay', 'Choose a stay. "Not sure" is fine.', firstOf('stay')));
    if (!name.value.trim()) bad.push(showErr('name', 'Enter your name.', name));
    if (!phoneOk(phone.value)) bad.push(showErr('phone', 'Enter a 10-digit mobile number.', phone));
    if (!$('consent').checked) bad.push(showErr('consent', 'Tick the box so we can reply on WhatsApp.', $('consent')));
    alertFor(2, bad.length);
    return bad;
  }
  // an error goes away as soon as its field is answered again
  form.addEventListener('input', function (e) {
    var f = e.target.closest('.field'), err = f && f.querySelector('.err');
    if (err) clearErr(err.id.replace('-err', ''));
  });

  function goStep(n) { setStep(n); $('step' + n).focus(); }

  function summary() {
    var when = picked('when_mode') === 'dates'
      ? niceDate($('date-from').value) + ($('date-to').value ? ' to ' + niceDate($('date-to').value) : '')
      : $('month').value;
    var lines = [
      'Hi Unraveled Road, I just sent a quote request.',
      'Request: UR-2701-0042',
      $('trip').value ? 'Trip: ' + $('trip').value : '',
      'When: ' + when,
      'Travellers: ' + trav.value,
      'Starting from: ' + picked('from'),
      'Budget per person: ' + picked('budget'),
      'Stay: ' + picked('stay'),
      'Name: ' + $('name').value.trim(),
      $('note').value.trim() ? 'Note: ' + $('note').value.trim() : ''
    ];
    return lines.filter(Boolean).join('\n');
  }

  $('next').addEventListener('click', function () {
    var bad = checkStep1();
    if (bad.length) bad[0].focus(); else goStep(2);
  });
  $('back').addEventListener('click', function () { goStep(1); });

  form.addEventListener('submit', function (e) {
    e.preventDefault(); // prototype: there is no server to send to
    if (quote.getAttribute('data-step') === '1') { $('next').click(); return; } // Enter on step 1
    var bad1 = checkStep1();
    if (bad1.length) { goStep(1); bad1[0].focus(); return; }
    var bad = checkStep2();
    if (bad.length) { bad[0].focus(); return; }
    $('done-name').textContent = $('name').value.trim();
    $('done-wa').href = WA + encodeURIComponent(summary());
    $('done').hidden = false;
    setStep('done');
    $('done').focus();
  });
})();
