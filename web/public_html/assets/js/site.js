/* Unraveled Road: shared behaviour. Plain JavaScript, loaded with defer after the content.
   Without this file every page still works: the menu is a row of links and the quote form
   is an ordinary form at the foot of the page that posts to /api/lead.php.

   Page scripts (road.js, compass.js, person.js) use window.UR. See web/README-BUILD.md.
   anime.js here is 5.1.0 (the trimmed build in anime.v1.min.js, global `anime`). */
(function () {
  'use strict';
  var w = window, d = document, root = d.documentElement;

  // A browser with no <dialog> gets the no-JavaScript page: everything is in it already.
  if (!('HTMLDialogElement' in w) || !('IntersectionObserver' in w) || !w.fetch) { root.className = ''; return; }

  var A = w.anime;
  var WA = 'https://wa.me/919509155179?text=';
  function q(sel, el) { return (el || d).querySelector(sel); }
  function qa(sel, el) { return [].slice.call((el || d).querySelectorAll(sel)); }
  function make(tag, cls, text) { var n = d.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }

  /* ------------------------------------------------------------------ UR: the API for page scripts */
  var conn = navigator.connection;
  var UR = w.UR = {
    /* true when anime.js loaded, the visitor has not asked for reduced motion and data saver is off */
    motionOn: !!(A && A.animate && A.createTimeline && !matchMedia('(prefers-reduced-motion: reduce)').matches && !(conn && conn.saveData)),
    /* true when the page was already on screen before the scripts ran: do not hide and re-show what is in view */
    painted: !!(w.performance && performance.getEntriesByType && performance.getEntriesByType('paint').length),
    wa: function (text) { return WA + encodeURIComponent(text); },
    /* the time in Jaipur (IST, UTC+5:30, no daylight saving) and whether it is inside reply hours */
    jaipur: function () {
      var t = new Date(Date.now() + 19800000), h = t.getUTCHours();
      return { h: h, m: t.getUTCMinutes(), open: h >= 9 && h < 21 };
    },
    /* Run fn(anime) only while motion is on. If it throws, motion is switched off and everything shows. */
    motion: function (fn) {
      if (!UR.motionOn) return;
      try { return fn(A); } catch (err) { UR.motionOff(); if (w.console) console.warn('Motion switched off:', err); }
    },
    motionOff: function () {
      UR.motionOn = false;
      root.classList.remove('motion');
      qa('[data-reveal],[data-rise],.ur-word').forEach(function (el) { el.style.opacity = el.style.transform = ''; });
    },
    /* Run a page script after the shared parts are ready. A throw never takes the page down. */
    onReady: function (fn) {
      try { fn(UR, A); } catch (err) { UR.motionOff(); if (w.console) console.warn('Page script failed:', err); }
    },
    /* Call enter(el) when el comes on screen and leave(el) when it goes off (pause work there).
       opts: once (default true: stop watching after the first enter), margin (rootMargin). */
    inView: function (el, enter, opts) {
      opts = opts || {};
      var io = new IntersectionObserver(function (list) {
        list.forEach(function (it) {
          if (it.isIntersecting) { if (opts.once !== false) io.disconnect(); enter(el); }
          else if (opts.leave) opts.leave(el);
        });
      }, { rootMargin: opts.margin || '0px 0px -8% 0px' });
      io.observe(el);
      return io;
    },
    /* Reveal elements now, staggered: the same move data-reveal gets. For content a page script adds. */
    reveal: function (els) { reveal(els.nodeType ? [els] : [].slice.call(els)); },
    openQuote: function (opts) { if (sheet) sheet.open(null, opts || {}); },
    closeQuote: function () { if (sheet) sheet.close(); }
  };
  var sheet = null;

  /* ------------------------------------------------------------------ shared motion */
  function clean(anim) { A.utils.cleanInlineStyles(anim); }

  function reveal(els) {
    els = els.filter(function (el) { return !el.hasAttribute('data-revealed'); });
    if (!els.length) return;
    function shown() { els.forEach(function (el) { el.setAttribute('data-revealed', ''); }); }
    if (!UR.motionOn) return shown();
    UR.motion(function () {
      var fade = function (el) { return el.getAttribute('data-reveal') === 'fade' ? 0 : 20; };
      A.animate(els, {
        opacity: { from: 0, to: 1 },
        translateY: { from: fade, to: 0 },
        duration: 700, delay: A.stagger(90), ease: 'outCubic',
        onComplete: function (anim) { shown(); clean(anim); }
      });
    });
    if (!UR.motionOn) shown();
  }

  /* Headline words rise in. The original HTML is put back when the move ends. */
  function rise(el) {
    UR.motion(function () {
      var split = A.splitText(el, { words: { class: 'ur-word' } });
      split.words.forEach(function (word) { word.style.opacity = 0; });
      el.setAttribute('data-revealed', '');
      A.animate(split.words, {
        opacity: { from: 0, to: 1 },
        translateY: { from: '0.6em', to: '0em' },
        duration: 800, delay: A.stagger(70), ease: 'outExpo',
        onComplete: function () { split.revert(); }
      });
    });
    el.setAttribute('data-revealed', '');
  }

  function startMotion() {
    var vh = w.innerHeight;
    var todo = qa('[data-reveal],[data-rise]').filter(function (el) {
      // Already seen by the visitor: leave it alone rather than blink it off and on.
      if (UR.painted && el.getBoundingClientRect().top < vh) { el.setAttribute('data-revealed', ''); return false; }
      return true;
    });
    root.classList.add('motion');
    var io = new IntersectionObserver(function (list) {
      var batch = [];
      list.forEach(function (it) {
        if (!it.isIntersecting) return;
        io.unobserve(it.target);
        if (it.target.hasAttribute('data-rise')) return rise(it.target);
        if (it.target.hasAttribute('data-reveal')) batch.push(it.target);
        if (it.target.hasAttribute('data-reveal-group')) batch = batch.concat(qa('[data-reveal]', it.target));
      });
      reveal(batch);
    }, { rootMargin: '0px 0px -8% 0px' });
    todo.forEach(function (el) {
      // Members of a group come in together, staggered, when the group arrives.
      if (el.hasAttribute('data-reveal') && el.parentElement.closest('[data-reveal-group]')) return;
      io.observe(el);
    });
    qa('[data-reveal-group]').forEach(function (g) { io.observe(g); });

    // Chips spring when chosen.
    d.addEventListener('change', function (e) {
      var chip = e.target.closest && e.target.closest('.ur-chip');
      if (!chip || !e.target.checked) return;
      UR.motion(function () {
        A.animate(q('span', chip), { scale: { from: 0.9, to: 1 }, ease: A.createSpring({ stiffness: 380, damping: 13 }), onComplete: clean });
      });
    });
  }

  /* ------------------------------------------------------------------ menu (phones) */
  function setupMenu() {
    var btn = q('[data-menu-toggle]'), nav = q('#ur-nav');
    if (!btn || !nav) return;
    function set(open) {
      nav.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) UR.motion(function () {
        A.animate(qa('a', nav), { opacity: { from: 0, to: 1 }, translateY: { from: -8, to: 0 }, duration: 320, delay: A.stagger(45), ease: 'outCubic', onComplete: clean });
      });
    }
    btn.addEventListener('click', function () { set(btn.getAttribute('aria-expanded') !== 'true'); });
    d.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { set(false); btn.focus(); }
    });
    d.addEventListener('click', function (e) {
      if (btn.getAttribute('aria-expanded') === 'true' && !nav.contains(e.target) && !btn.contains(e.target)) set(false);
    });
  }

  /* ------------------------------------------------------------------ phone bottom bar */
  function setupBar() {
    var bar = q('[data-bar]');
    if (!bar) return;
    bar.hidden = false;
    function set(on) { bar.classList.toggle('is-on', on); bar.inert = !on; }
    var after = q('[data-bar-after]');
    if (!after) return set(true);
    set(false);
    new IntersectionObserver(function (list) {
      var it = list[list.length - 1];
      set(!it.isIntersecting && it.boundingClientRect.bottom < 0); // only once the hero buttons are above the screen
    }).observe(after);
  }

  /* ------------------------------------------------------------------ enquiry form */
  var LABELS = {
    hub: { jaipur: 'from Jaipur', delhi: 'from Delhi', self: 'reaching on my own' },
    budget_band: { lt15: 'under ₹15k', '15_25': '₹15–25k', '25_40': '₹25–40k', '40_60': '₹40–60k', '60p': '₹60k+' }
  };

  function setupForm(form) {
    var done = q('[data-form-done="' + form.id + '"]');
    var alertBox = q('[data-form-alert]', form);
    var steps = qa('.ur-step', form), stepOne = steps.length > 1 ? steps[0] : null, stepTwo = steps[steps.length - 1];
    var back = q('[data-form-back]', form), next = q('[data-form-next]', form), send = q('[data-form-send]', form);
    var trip = q('select[name=package_slug]', form), month = q('[name=travel_month]', form);
    var pax = q('[name=pax]', form), paxNote = q('[data-pax-note]', form), phone = q('[name=whatsapp]', form);
    var whenBtn = q('[data-when-toggle]', form);
    var state = { type: form.getAttribute('data-type'), step: 1, dates: false, busy: false };
    var status = q('[data-form-status]', form), paxText = paxNote ? paxNote.textContent : '';
    // custom: the visitor came through a "plan my custom trip" control. A form in a page that starts as custom is one; the sheet says so each time it opens.
    var api = { form: form, done: done, custom: state.type === 'custom' && !form.closest('[data-sheet]') };

    form.noValidate = true; // our messages say what to do; the browser's own stay as the no-JavaScript fallback

    function val(name) { // the value the server would get; '' when the control is off or empty
      var out = '';
      new FormData(form).forEach(function (v, k) { if (k === name) out = String(v); });
      return out.trim();
    }
    function field(name) { return q('[data-field~="' + name + '"]', form); }
    function controls(el) {
      return qa('input,select,textarea', el).filter(function (c) { return !c.disabled && c.type !== 'hidden' && !c.closest('[hidden]'); });
    }

    function step() { return state.type === 'waitlist' || !stepOne ? 2 : state.step; } // a waitlist has one step
    function show(n, dir) {
      state.step = n;
      n = step();
      if (stepOne) stepOne.hidden = n !== 1;
      stepTwo.hidden = n !== 2;
      back.hidden = n !== 2 || state.type === 'waitlist' || !stepOne;
      next.hidden = n !== 1;
      send.hidden = n !== 2;
      if (dir) UR.motion(function () {
        A.animate(n === 1 ? stepOne : stepTwo, { opacity: { from: 0, to: 1 }, translateX: { from: 28 * dir, to: 0 }, duration: 360, ease: 'outCubic', onComplete: clean });
      });
    }

    api.setType = function (type) {
      state.type = type;
      form.setAttribute('data-type', type);
      form.elements.type.value = type;
      qa('[data-for]', form).forEach(function (el) {
        var on = el.getAttribute('data-for').split(' ').indexOf(type) > -1;
        el.hidden = !on;
        if (el.tagName === 'FIELDSET') el.disabled = !on;
      });
      var count = q('[data-step-count]', form);
      if (count) count.hidden = type === 'waitlist';
      sendLabel();
      show(state.step);
    };
    /* "Send — get my quote in 24 hours", unless this is a custom trip the visitor asked for: they came through
       a custom-trip control, or wrote a place with no trip chosen. */
    function sendLabel() {
      var kind = state.type;
      if (kind === 'custom' && !api.custom && !val('destination_idea')) kind = 'quote';
      if (!state.busy) send.textContent = send.getAttribute('data-label-' + kind);
    }
    form.addEventListener('input', function (e) { if (e.target.name === 'destination_idea') sendLabel(); });
    api.reset = function () { // back to the form after a sent request; answers stay
      if (done) done.hidden = true;
      form.hidden = false;
      clear();
      show(1);
    };

    function whenMode() {
      qa('[data-when]', form).forEach(function (box) {
        var on = (box.getAttribute('data-when') === 'dates') === state.dates;
        box.hidden = !on;
        qa('input,select', box).forEach(function (c) { c.disabled = !on; });
      });
      whenBtn.textContent = state.dates ? 'Choose a month instead' : 'Use exact dates instead';
    }
    function paxChanged() { var t = +pax.value > 10 ? paxText : ''; if (paxNote.textContent !== t) paxNote.textContent = t; } // empty until it applies: it is read out with the field

    /* ---- checks: say what to do, keep what was typed ---- */
    function check(n) {
      var out = [], wait = state.type === 'waitlist';
      function bad(name, msg) { out.push([name, msg]); }
      if (n === 1) {
        if (state.dates) {
          var a = val('date_from'), b = val('date_to'), min = q('[name=date_from]', form).min;
          if (!a || !b) bad('date_from', 'Choose both dates, or choose a month instead');
          else if (a < min) bad('date_from', 'Choose a start date on or after 1 February 2027');
          else if (b < a) bad('date_to', 'Choose an end date after your start date');
        } else if (!val('travel_month')) bad('travel_month', 'Choose a month, or use exact dates');
        var p = +pax.value;
        if (!(p >= 1 && p <= 20 && p === Math.floor(p))) bad('pax', 'Enter a number of travellers from 1 to 20');
        if (!val('hub')) bad('hub', 'Choose where you start from');
      } else {
        if (wait) {
          if (!val('preferred_month')) bad('preferred_month', 'Choose a month, or pick Later');
          if (!val('party')) bad('party', 'Choose a couple or a group');
        } else if (!val('budget_band')) bad('budget_band', 'Choose a budget band');
        var name = val('name');
        if (name.length < 2 || name.length > 60) bad('name', 'Enter your name');
        if (!/^[6-9]\d{9}$/.test(val('whatsapp'))) bad('whatsapp', 'Enter a 10-digit mobile number');
        if (!val('consent')) bad('consent', 'Tick the box so we can reply to you on WhatsApp');
      }
      return out;
    }

    function clearField(el) {
      el.classList.remove('is-bad');
      var p = q('.ur-error', el);
      p.textContent = ''; p.hidden = true;
      qa('[aria-invalid]', el).forEach(function (c) { c.removeAttribute('aria-invalid'); });
    }
    function clear() {
      qa('.ur-field.is-bad', form).forEach(clearField);
      alertBox.hidden = true;
      alertBox.textContent = '';
    }
    function edited(e) { // an answer changed: its old message no longer applies
      var el = e.target.closest('.ur-field.is-bad');
      if (el) clearField(el);
    }
    form.addEventListener('input', edited);
    form.addEventListener('change', edited);

    function waLink(label, href) {
      var a = make('a', 'ur-wa-link');
      a.href = href || fallbackUrl();
      var disc = make('span', 'ur-wa-link__disc');
      disc.innerHTML = '<svg class="ur-icon" aria-hidden="true" focusable="false"><use href="#ur-i-wa"/></svg>';
      a.appendChild(disc);
      a.appendChild(make('span', '', label));
      return a;
    }

    /* Paint errors. Returns true when there are none. `errs`: [[field, message], ...] */
    function paint(errs) {
      clear();
      if (!errs.length) return true;
      var loose = [], fields = [];
      errs.forEach(function (e) {
        var el = field(e[0]);
        if (!el || el.closest('[hidden]')) { loose.push(e[1]); return; }
        var p = q('.ur-error', el);
        el.classList.add('is-bad');
        p.textContent = e[1]; p.hidden = false;
        controls(el).forEach(function (c) { c.setAttribute('aria-invalid', 'true'); });
        if (el.tagName === 'FIELDSET') el.setAttribute('aria-describedby', p.id);
        fields.push(el);
      });
      var n = fields.length;
      alertBox.appendChild(make('p', '', n ? (n === 1 ? '1 thing' : n + ' things') + ' to fix below. What you typed is kept.' : 'We could not send this yet.'));
      loose.forEach(function (msg) { alertBox.appendChild(make('p', '', msg)); });
      alertBox.appendChild(waLink('Or skip the form: chat on WhatsApp'));
      alertBox.hidden = false;
      if (fields.length) {
        var first = controls(fields[0])[0];
        if (first) first.focus({ preventScroll: true });
        fields[0].scrollIntoView({ block: 'center' });
        UR.motion(function () { // one short shake, then still
          A.animate(fields, { translateX: [{ to: -7 }, { to: 6 }, { to: -4 }, { to: 3 }, { to: 0 }], duration: 380, ease: 'inOutSine', onComplete: clean });
        });
      } else alertBox.focus();
      return false;
    }

    /* A WhatsApp message built from the answers, for when the form cannot be sent. */
    function fallbackUrl() {
      var name = val('name'), slug = state.type === 'waitlist' ? val('package_slug') : (trip ? trip.value : '');
      var opt = slug && trip && q('option[value="' + slug + '"]', trip);
      var tripName = opt ? opt.textContent : (slug ? slug.charAt(0).toUpperCase() + slug.slice(1) : val('destination_idea'));
      var when = state.dates ? [val('date_from'), val('date_to')].filter(Boolean).join(' to ') : (month && month.value ? month.options[month.selectedIndex].text : '');
      var parts = state.type === 'waitlist'
        ? ['Please add me to the ' + (tripName || 'Meghalaya') + ' waitlist']
        : ['I’d like a quote', tripName, when, val('pax') ? val('pax') + ' travellers' : '', LABELS.hub[val('hub')] || '', LABELS.budget_band[val('budget_band')] || ''];
      return UR.wa('Hi Unraveled Road' + (name ? ', I’m ' + name : '') + '. ' + parts.filter(Boolean).join(' · ') + '.');
    }

    function goNext() {
      if (!paint(check(1))) return;
      show(2, 1);
      q('legend', stepTwo).focus();
    }

    /* The form could not be sent. Never pretend it was.
       `said`: the server's answer when it gave a reason (429, 403, 503), else null. `code`: the HTTP status, 0 for no answer. */
    function failed(said, code) {
      clear();
      alertBox.appendChild(make('p', '', said && typeof said.error === 'string' && said.error
        ? said.error
        : 'Couldn’t send. Your details are safe in this form — try again, or message us on WhatsApp.'));
      var row = make('div', 'ur-actions');
      // too many tries (429) or the wrong site (403): trying again will not help
      if (code !== 429 && code !== 403) { var again = make('button', 'ur-btn ur-btn--secondary ur-btn--sm', 'Try again'); again.type = 'submit'; row.appendChild(again); }
      // The WhatsApp link carries the typed answers. Only a 503 (the server could not save) sends its own link.
      var url = code === 503 && said && /^https:\/\/wa\.me\//.test(said.wa_url || '') ? said.wa_url : null;
      row.appendChild(waLink('Message us on WhatsApp', url));
      var num = make('p', 'ur-hint', 'WhatsApp not opening? Our number is +91 95091 55179.');
      alertBox.appendChild(row);
      alertBox.appendChild(num);
      alertBox.hidden = false;
      alertBox.scrollIntoView({ block: 'center' });
      alertBox.focus({ preventScroll: true });
    }

    /* The server has saved the request: from here the visitor must be told so, whatever else goes wrong. */
    function sent(body) {
      try { thanks(body); } catch (err) {
        if (w.console) console.warn('Thank-you state failed:', err);
        if (done) done.hidden = true;
        form.hidden = false;
        clear();
        alertBox.appendChild(make('p', '', 'Your request was received: ' + body.lead_ref + '. This page could not show the confirmation.'));
        alertBox.appendChild(waLink('Continue on WhatsApp', UR.wa('Hi Unraveled Road, I sent a request: ' + body.lead_ref + '.')));
        alertBox.hidden = false;
        alertBox.focus();
      }
      form.dispatchEvent(new CustomEvent('ur:lead-sent', { bubbles: true, detail: { ref: body.lead_ref, type: state.type } }));
    }
    function thanks(body) {
      var wait = state.type === 'waitlist', hours = UR.jaipur();
      q('[data-done-name]', done).textContent = val('name');
      q('[data-done-ref]', done).textContent = body.lead_ref;
      q('[data-done-what]', done).textContent = wait ? 'You’re on the waitlist' : 'Your request';
      q('[data-done-quote]', done).hidden = wait;
      q('[data-done-late]', done).hidden = hours.open;
      q('[data-done-wa]', done).href = /^https:\/\/wa\.me\//.test(body.wa_url || '') ? body.wa_url : UR.wa('Hi Unraveled Road, I sent a request: ' + body.lead_ref + '.');
      form.hidden = true;
      done.hidden = false;
      done.focus({ preventScroll: true });
      done.scrollIntoView({ block: 'nearest' });
      UR.motion(function () { // the tick draws itself
        A.animate(A.createDrawable(qa('.ur-done__tick > *', done)), { draw: { from: '0 0', to: '0 1' }, duration: 600, delay: A.stagger(350), ease: 'inOutQuad' });
      });
    }

    function post() {
      var data = {}, label = send.textContent;
      new FormData(form).forEach(function (v, k) { data[k] = String(v); });
      state.busy = true;
      send.disabled = true;
      send.setAttribute('aria-busy', 'true');
      send.textContent = 'Sending…';
      if (status) status.textContent = 'Sending…';
      fetch(form.getAttribute('action'), {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(data)
      }).then(function (res) {
        return res.json().then(function (body) { return [res.status, body || {}]; }, function () { return [res.status, {}]; });
      }).then(function (r) {
        var code = r[0], body = r[1];
        if (code === 200 && body.ok === true && typeof body.lead_ref === 'string' && body.lead_ref) return sent(body);
        if (code === 422 && body.errors && typeof body.errors === 'object') {
          // The page sat open too long: the server sends a fresh stamp so the next send goes through.
          if (body.form_ts && body.form_sig) { form.elements.form_ts.value = body.form_ts; form.elements.form_sig.value = body.form_sig; }
          var errs = Object.keys(body.errors).map(function (k) { return [k, String(body.errors[k])]; });
          // An error on a step-one answer: go back to it so the message is beside its field.
          if (stepOne && state.type !== 'waitlist' && errs.some(function (e) { var f = field(e[0]); return f && stepOne.contains(f); })) show(1, -1);
          return paint(errs);
        }
        failed(body, code);
      }, function () { failed(null, 0); })
        .then(null, function (err) { if (w.console) console.warn('Form answer failed:', err); failed(null, 0); }) // a throw while showing the answer: say it did not go
        .then(idle, idle);
      function idle() {
        state.busy = false;
        send.disabled = false;
        send.removeAttribute('aria-busy');
        send.textContent = label;
        if (status) status.textContent = '';
      }
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (state.busy) return;
      if (step() === 1) return goNext();
      if (stepOne && state.type !== 'waitlist') {
        var one = check(1);
        if (one.length) { show(1, -1); paint(one); return; }
      }
      if (paint(check(2))) post();
    });
    next.addEventListener('click', goNext);
    back.addEventListener('click', function () { clear(); show(1, -1); q('legend', stepOne).focus(); });

    if (trip) trip.addEventListener('change', function () { api.setType(trip.value ? 'quote' : 'custom'); });
    if (whenBtn) whenBtn.addEventListener('click', function () { state.dates = !state.dates; whenMode(); });
    if (stepOne) {
      pax.addEventListener('input', paxChanged);
      qa('[data-pax]', form).forEach(function (b) {
        b.addEventListener('click', function () { pax.value = Math.min(20, Math.max(1, (+pax.value || 0) + +b.getAttribute('data-pax'))); paxChanged(); });
      });
      paxChanged();
      whenMode();
    }
    phone.addEventListener('input', function () { // digits only; drop a pasted +91 or leading 0
      var v = phone.value.replace(/\D/g, '');
      if (v.length > 10) v = v.replace(/^(91|0)/, '');
      phone.value = v.slice(0, 10);
    });

    api.setType(state.type);
    return api;
  }

  /* ------------------------------------------------------------------ quote sheet */
  function setupSheet(forms) {
    var dlg = q('[data-sheet]');
    if (!dlg) return null;
    var api = forms[q('form', dlg).id], form = api.form;
    var title = q('[data-sheet-title]', dlg), sub = q('[data-sheet-sub]', dlg);
    var trip = q('select[name=package_slug]', form), waitSlug = q('[data-waitlist-slug]', form);
    var trips = JSON.parse(dlg.getAttribute('data-trips') || '{}');
    var page = { type: form.getAttribute('data-type'), pkg: form.getAttribute('data-type') === 'waitlist' ? waitSlug.value : trip.value };
    var opener = null, closing = false, custom = false; // custom: opened by a "plan my custom trip" button

    dlg.removeAttribute('open'); // it was printed open for visitors without JavaScript
    if (history.state && history.state.urQuote) history.replaceState(null, ''); // a reload while the sheet was open

    function label() {
      var type = form.getAttribute('data-type');
      var slug = type === 'waitlist' ? waitSlug.value : trip.value;
      title.textContent = dlg.getAttribute('data-title-' + (type === 'waitlist' ? type : custom && !slug ? 'custom' : 'quote'));
      sub.textContent = trips[slug] ? trips[slug].title : '';
    }
    function set(type, pkg) {
      var t = trips[pkg];
      if (t && t.waitlist) type = 'waitlist';
      if (type === 'waitlist') { waitSlug.value = t ? pkg : 'meghalaya'; api.setType('waitlist'); }
      else { trip.value = t && type !== 'custom' ? pkg : ''; api.setType(trip.value ? 'quote' : 'custom'); }
      label();
    }
    trip.addEventListener('change', label);
    form.addEventListener('ur:lead-sent', function () { title.textContent = 'Request received'; sub.textContent = ''; });

    function open(from, opts) {
      if (dlg.open) return;
      opener = from || d.activeElement;
      if (!api.done.hidden) api.reset();
      api.custom = custom = opts.type === 'custom';
      set(opts.type || (opts.package ? 'quote' : page.type), opts.package || (opts.type ? '' : page.pkg));
      dlg.showModal();
      history.pushState({ urQuote: 1 }, ''); // so the Back button closes the sheet before it leaves the page
      dlg.scrollTop = 0;
      title.focus({ preventScroll: true });
      UR.motion(function () { // one timeline: the sheet comes in, then its contents settle
        var side = matchMedia('(min-width:640px)').matches;
        var move = side ? { translateX: { from: '100%', to: '0%' } } : { translateY: { from: '100%', to: '0%' } };
        move.duration = 520; move.ease = 'outExpo';
        A.createTimeline({ onComplete: clean })
          .add(dlg, move)
          .add(qa('.ur-sheet__head > div, .ur-sheet__body', dlg), { opacity: { from: 0, to: 1 }, translateY: { from: 14, to: 0 }, duration: 420, delay: A.stagger(70), ease: 'outCubic' }, 140);
      });
    }

    function close() {
      if (!dlg.open || closing) return;
      if (!UR.motionOn) return dlg.close();
      closing = true;
      dlg.classList.add('is-closing');
      UR.motion(function () {
        var side = matchMedia('(min-width:640px)').matches;
        var move = side ? { translateX: '100%' } : { translateY: '100%' };
        move.duration = 260; move.ease = 'inCubic';
        move.onComplete = function (anim) { dlg.close(); clean(anim); };
        A.animate(dlg, move);
      });
      if (!UR.motionOn) dlg.close(); // the move threw: close plainly
    }

    dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); }); // Esc
    dlg.addEventListener('close', function () {
      closing = false;
      dlg.classList.remove('is-closing');
      dlg.style.transform = '';
      if (history.state && history.state.urQuote) history.back();
      if (opener && opener.focus) opener.focus();
    });
    w.addEventListener('popstate', function () {
      if (dlg.open) close();
      else if (history.state && history.state.urQuote) history.back(); // Forward after closing: there is no open sheet to go forward to
    });
    dlg.addEventListener('click', function (e) { // a tap on the dimmed page behind the sheet
      var r = dlg.getBoundingClientRect();
      if (e.target === dlg && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) close();
    });
    q('[data-sheet-close]', dlg).addEventListener('click', close);
    // A field that takes focus must be clear of the sticky head and of the pinned action row. scroll-padding
    // (base.css) covers the cases where the browser scrolls; it does not scroll for a field it counts as in view.
    var head = q('.ur-sheet__head', dlg), row = q('.ur-form__actions', form);
    dlg.addEventListener('focusin', function (e) {
      var el = e.target.closest('.ur-chip,.ur-check') || e.target;
      if (el === dlg || head.contains(el) || row.contains(el)) return;
      requestAnimationFrame(function () {
        var r = el.getBoundingClientRect(), box = dlg.getBoundingClientRect(), bar = row.getBoundingClientRect();
        var top = getComputedStyle(head).position === 'sticky' ? head.getBoundingClientRect().bottom : box.top;
        var pinned = getComputedStyle(row).position === 'sticky' && bar.bottom > box.bottom - 2 && (row.compareDocumentPosition(el) & 2); // 2: el comes before the row
        var bottom = pinned ? bar.top : box.bottom;
        if (r.top < top + 8) dlg.scrollTop -= top + 8 - r.top;
        else if (r.bottom > bottom - 8) dlg.scrollTop += Math.min(r.bottom - bottom + 8, r.top - top - 8);
      });
    });
    d.addEventListener('click', function (e) {
      var from = e.target.closest && e.target.closest('[data-quote-open]');
      if (!from || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      open(from, { type: from.getAttribute('data-type'), package: from.getAttribute('data-package') });
    });

    return { open: open, close: close };
  }

  /* ------------------------------------------------------------------ where the visitor first came from */
  function firstTouch(forms) {
    try {
      var saved = sessionStorage.getItem('ur_first');
      if (!saved) {
        var p = new URLSearchParams(location.search);
        saved = JSON.stringify({
          utm_source: p.get('utm_source') || '', utm_medium: p.get('utm_medium') || '', utm_campaign: p.get('utm_campaign') || '',
          referrer: d.referrer, landing_path: location.pathname
        });
        sessionStorage.setItem('ur_first', saved);
      }
      saved = JSON.parse(saved);
      Object.keys(forms).forEach(function (id) {
        Object.keys(saved).forEach(function (k) {
          if (forms[id].form.elements[k]) forms[id].form.elements[k].value = String(saved[k]).slice(0, 120);
        });
      });
    } catch (err) { /* storage is blocked: the server-filled values stay */ }
  }

  /* ------------------------------------------------------------------ start */
  var forms = {};
  qa('form[data-ur-form]').forEach(function (f) { forms[f.id] = setupForm(f); });
  sheet = setupSheet(forms);
  firstTouch(forms);
  setupMenu();
  setupBar();
  if (UR.motionOn) {
    try { startMotion(); } catch (err) { UR.motionOff(); }
  }
  w.UR_JS = 1; // the last line: the inline script in <head> takes the "js" class off again if this never ran
})();
