/* Unraveled Road: the compass pages (/trips/ and one open trip).
   The server has already drawn everything for the chosen starting city, needle included, so without this
   file the pages are complete and the choices work through the GET form. This file makes them instant:
   the starting city, the "Who's travelling" filter, the needle that follows the pointer, keyboard focus
   or the ledger row being read (phones: the row under the strip), and the motion (anime.js 5.1.0, only
   inside UR.motion). */
(function () {
  'use strict';
  var w = window, d = document, root = d.documentElement;
  var box = d.querySelector('[data-cp]'), cfg;
  if (!box) return;
  try { cfg = JSON.parse(box.getAttribute('data-cp')); } catch (err) { return; }

  var UR = w.UR, A = w.anime, places = cfg.places;
  var hub = cfg.hub, explicit = cfg.explicit, active = cfg.active;
  function q(sel, el) { return (el || d).querySelector(sel); }
  function qa(sel, el) { return [].slice.call((el || d).querySelectorAll(sel)); }
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ','); }
  function on() { return !!(UR && UR.motionOn); }            // read when needed: motion can be switched off
  function near(from, to) { return from + ((to - from) % 360 + 540) % 360 - 180; }   // the short way round
  function seen(el) { var r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < w.innerHeight; }
  function clean(anim) { A.utils.cleanInlineStyles(anim); }

  /* Motion sets starting states (anime.js applies a `from` value at once). If it fails part-way, show everything again. */
  function motion(fn) {
    if (!on()) return;
    UR.motion(function (anime) {
      try { fn(anime); } catch (err) {
        qa('.cp-tick,.cp-d-ticks,.cp-d-nums text,.cp-d-rose,.cp-mark__in,.cp-ground,.cp-row', box).forEach(function (el) { el.style.opacity = el.style.transform = ''; });
        qa('.cp-wait', box).forEach(function (el) { el.classList.remove('cp-wait'); });
        throw err;                                           // UR.motion switches motion off
      }
    });
  }

  root.classList.add('cp-js');                               // from here the "Update" buttons are not needed

  /* ------------------------------------------------------------------ the needle */
  var needles = qa('[data-cp-needle]'), angle = { a: bearing(active) }, swinging = null;
  function bearing(slug) { return places[slug] ? places[slug][hub][0] : 0; }
  function paint() { needles.forEach(function (n) { n.style.transform = 'rotate(' + angle.a.toFixed(2) + 'deg)'; }); }
  function swing(to, delay) {
    var target = near(angle.a, to);
    if (swinging) swinging.pause();
    motion(function (anime) {                                // a spring: it passes the mark a little, then settles
      swinging = anime.animate(angle, {
        a: target, delay: delay || 0,
        ease: anime.createSpring({ stiffness: 90, damping: 12, mass: 1 }),
        onUpdate: paint, onComplete: paint
      });
    });
    if (!on()) { angle.a = target; paint(); }
  }
  function pulse(slug, delay) {                              // the mark answers when the needle arrives
    var halo = q('[data-cp-mark="' + slug + '"] .cp-mark__halo');
    if (halo) motion(function (anime) {
      anime.animate(halo, { scale: { from: 0.35, to: 1 }, delay: delay || 160, ease: anime.createSpring({ stiffness: 240, damping: 13 }), onComplete: clean });
    });
  }

  /* ------------------------------------------------------------------ figures */
  /* A figure's true value comes from the model, never from the text on screen (which may be mid-count).
     key: a slug as written in the page, or "@" for the place the needle points at. */
  function val(el) {
    var deg = el.getAttribute('data-cp-deg'), key = deg || el.getAttribute('data-cp-km'), p = places[key === '@' ? active : key];
    return p ? p[hub][deg ? 0 : 1] : 0;
  }
  /* roll: 1 counts on from the figure shown before, 2 counts up as the figure arrives. Either way the count
     starts within a tenth of the true value, and the true value is what a screen reader gets throughout:
     the moving copy is aria-hidden. */
  function put(el, roll) {
    var n = val(el), from = roll === 2 || el.cpN == null ? n * 0.9 : el.cpN;
    if (el.cpRoll) { el.cpRoll.pause(); el.cpRoll = null; }
    el.cpN = n;
    from = Math.round(Math.min(Math.max(from, n * 0.9), n * 1.1));
    if (roll && from !== n && seen(el)) {
      motion(function (anime) {
        var o = { v: from }, show = d.createElement('span'), real = d.createElement('span');
        real.className = 'ur-vh'; real.textContent = fmt(n);
        show.setAttribute('aria-hidden', 'true'); show.textContent = fmt(from);
        el.textContent = ''; el.appendChild(real); el.appendChild(show);
        el.cpRoll = anime.animate(o, {
          v: n, duration: 700, ease: 'outExpo',
          onUpdate: function () { show.textContent = fmt(o.v); },
          onComplete: function () { el.cpRoll = null; el.textContent = fmt(n); }
        });
      });
      if (el.cpRoll && on()) return;
    }
    el.textContent = fmt(n);
  }
  var figs = qa('[data-cp-deg],[data-cp-km]');
  figs.forEach(function (el) { el.cpN = val(el); });
  function fill(key, slug, roll) {
    var p = places[slug];
    if (!p) return;
    figs.forEach(function (el) { if ((el.getAttribute('data-cp-deg') || el.getAttribute('data-cp-km')) === key) put(el, roll); });
    qa('[data-cp-dir="' + key + '"]').forEach(function (el) { el.textContent = p[hub][2]; });
    qa('[data-cp-name="' + key + '"]').forEach(function (el) { el.textContent = p.name; });
  }

  /* ------------------------------------------------------------------ aim at a place */
  var rows = qa('[data-cp-row]'), marks = qa('[data-cp-mark]'), strip = q('[data-cp-strip]');
  function aim(slug) {
    if (!places[slug] || slug === active) return;
    active = slug;
    marks.forEach(function (m) { m.classList.toggle('is-on', m.getAttribute('data-cp-mark') === slug); });
    rows.forEach(function (r) { r.classList.toggle('is-aim', r.getAttribute('data-cp-row') === slug); });
    fill('@', slug, 1);
    swing(bearing(slug));
    pulse(slug);
  }
  /* Phones: the strip names a row only once that row's top has passed under it, and until its end has. */
  var tick = 0, led = false;                                 // led: the strip was the last thing to aim the needle
  function under() {
    tick = 0;
    if (!stripped()) { if (strip) strip.classList.remove('is-on'); return; }   // not shown at this size
    var bar = strip.firstElementChild, line = bar.offsetHeight || 60, hit = '', first = '', top = 0;
    rows.forEach(function (r) {
      var b = r.getBoundingClientRect();
      if (!b.height) return;                                 // filtered out
      if (!first) { first = r.getAttribute('data-cp-row'); top = b.top; }
      if (b.top <= line && b.bottom > line) hit = r.getAttribute('data-cp-row');
    });
    strip.classList.toggle('is-on', hit !== '');
    if (hit) led = true;
    else if (led && top > line) { hit = first; led = false; }   // back above the ledger, where the dial is: the first row again
    if (hit) aim(hit);
  }
  function stripped() { return !!strip && strip.getClientRects().length > 0; }
  if (rows.length) {
    var pick = function (e) {
      var t = e.target.closest && e.target.closest('[data-cp-aim],[data-cp-row]');
      if (t && !t.hidden && !(strip && strip.classList.contains('is-on'))) aim(t.getAttribute('data-cp-aim') || t.getAttribute('data-cp-row'));
    };
    box.addEventListener('focusin', pick);
    box.addEventListener('pointerover', function (e) { if (e.pointerType === 'mouse') pick(e); });
    // Wide screens, where the dial stays beside the ledger: the row crossing the middle of the screen is the one aimed at.
    if ('IntersectionObserver' in w) {
      var mid = new IntersectionObserver(function (list) {
        list.forEach(function (it) { if (it.isIntersecting && !stripped()) aim(it.target.getAttribute('data-cp-row')); });
      }, { rootMargin: '-45% 0px -45% 0px' });
      rows.forEach(function (r) { mid.observe(r); });
    }
    if (strip) {
      var soon = function () { if (!tick) tick = w.requestAnimationFrame(under); };
      w.addEventListener('scroll', soon, { passive: true });
      w.addEventListener('resize', soon);
      under();
    }
  }

  /* ------------------------------------------------------------------ starting city */
  function waText() { return cfg.wa + (explicit ? ', starting from ' + cfg.hubs[hub] : '') + '.'; }
  function address() {                                       // the choices go in the address: shareable, and a reload keeps them
    var p = new URLSearchParams(location.search);
    if (explicit) p.set('hub', hub);
    qa('[data-cp-who]').forEach(function (c) { if (c.checked) p.set(c.name, '1'); else p.delete(c.name); });
    var s = p.toString();
    history.replaceState(history.state, '', location.pathname + (s ? '?' + s : '') + location.hash);
  }
  function formHub() {                                       // the quote form starts from the same city
    var r = q('#quote-form input[name=hub][value="' + hub + '"]');
    if (r) r.checked = true;
  }
  function low(deg) { deg = (deg % 360 + 360) % 360; return deg > 112 && deg < 248; }   // as cp_dial() in PHP
  function turnMarks(old) {                                  // each mark travels round the bezel to its new bearing
    var list = marks.map(function (el) {
      var p = places[el.getAttribute('data-cp-mark')], from = el.cpAt == null ? p[old][0] : el.cpAt;
      return { el: el, from: from, to: near(from, p[hub][0]), text: q('textPath', el) };
    });
    function set(k) {
      list.forEach(function (m) { m.el.cpAt = m.from + (m.to - m.from) * k; m.el.style.transform = 'rotate(' + m.el.cpAt.toFixed(2) + 'deg)'; });
    }
    function done() { set(1); list.forEach(function (m) { if (m.text) m.text.setAttribute('href', '#cp-arc-' + (low(m.to) ? 'b' : 't')); }); }
    var o = { k: 0 };
    motion(function (anime) {
      anime.animate(o, { k: 1, duration: 900, ease: 'inOutCubic', onUpdate: function () { set(o.k); }, onComplete: done });
    });
    if (!on()) done();
  }
  function setHub(key, tell) {
    if (!cfg.hubs[key] || (key === hub && explicit)) return;
    var old = hub, was = waText();
    hub = key; explicit = true;
    qa('[data-cp-hub]').forEach(function (el) { el.textContent = cfg.hubs[key]; });
    Object.keys(places).forEach(function (slug) { fill(slug, slug, 1); });
    fill('@', active, 1);
    if (tell && status) status.textContent = 'Bearings and distances now from ' + cfg.hubs[key] + '.' + (shows ? ' ' + shows : '');
    if (old !== key) { turnMarks(old); swing(bearing(active), 120); pulse(active, 700); }
    // the prefilled WhatsApp message, the links to other compass pages, the form
    var now = waText();
    qa('a[href^="https://wa.me/"]').forEach(function (a) {
      var u = new URL(a.href);
      if (u.searchParams.get('text') === was) { u.searchParams.set('text', now); a.href = u.href; }
    });
    qa('a[data-cp-keep]').forEach(function (a) { var u = new URL(a.href); u.searchParams.set('hub', hub); a.href = u.pathname + u.search; });
    formHub();
    address();
  }
  var status = q('[data-cp-status]'), shows = '';                // shows: what the filter last said
  qa('[data-cp-hubpick]').forEach(function (r) {
    r.addEventListener('change', function () { if (r.checked) setHub(r.value, true); });
    if (r.checked && r.value !== hub) setHub(r.value);       // the browser restored another choice (Back, reload)
  });
  if (explicit && !q('#quote-form input[name=hub]:checked')) formHub();

  /* ------------------------------------------------------------------ who's travelling */
  var who = qa('[data-cp-who]'), empty = q('[data-cp-empty]');
  function filter() {
    var want = who.filter(function (c) { return c.checked; }).map(function (c) { return c.getAttribute('data-cp-who'); });
    var all = !want.length || want.length === who.length, n = 0, total = 0, first = '', fresh = [];
    rows.forEach(function (r) {
      var slug = r.getAttribute('data-cp-row'), soon = r.classList.contains('cp-row--soon');
      var show = all || soon || want.indexOf(r.getAttribute('data-type')) > -1;
      var mark = q('[data-cp-mark="' + slug + '"]'), link = mark && q('a', mark);
      if (!soon) { total++; if (show) { n++; first = first || slug; } }
      if (show && r.hidden) fresh.push(r);
      r.hidden = !show;
      if (mark) mark.classList.toggle('is-off', !show);
      if (link) ['tabindex', 'aria-hidden'].forEach(function (a, i) { if (show) link.removeAttribute(a); else link.setAttribute(a, i ? 'true' : '-1'); });
    });
    if (empty) empty.hidden = n > 0;
    shows = all ? '' : 'Showing ' + n + ' of ' + total + ' open trips.';
    if (status) status.textContent = shows;
    var row = q('[data-cp-row="' + active + '"]');
    if (row && row.hidden && first) aim(first);
    if (fresh.length) motion(function (anime) {
      anime.animate(fresh, { opacity: { from: 0, to: 1 }, translateY: { from: 16, to: 0 }, duration: 520, delay: anime.stagger(70), ease: 'outCubic', onComplete: clean });
    });
    address();
    if (strip) under();                                      // the rows moved
  }
  who.forEach(function (c) { c.addEventListener('change', filter); });
  if (who.some(function (c) { return c.checked; })) filter();

  /* Women-first is not a filter: it opens the note. */
  var wf = q('[data-cp-wf]'), note = wf && d.getElementById(wf.getAttribute('aria-controls'));
  if (note) {
    note.hidden = true;
    wf.setAttribute('aria-expanded', 'false');
    wf.addEventListener('click', function () {
      var open = wf.getAttribute('aria-expanded') !== 'true';
      wf.setAttribute('aria-expanded', open ? 'true' : 'false');
      note.hidden = !open;
      if (open) motion(function (anime) {
        anime.animate(note, { opacity: { from: 0, to: 1 }, translateY: { from: -8, to: 0 }, duration: 360, ease: 'outCubic', onComplete: clean });
      });
    });
  }

  /* ------------------------------------------------------------------ motion */
  if (!UR) return;
  UR.onReady(function () {
    motion(function (anime) {
      var dial = q('.cp-dial'), fresh = !UR.painted;         // painted: the page was on screen before us, so nothing blinks off and on

      /* The dial assembles: ticks sweep round, the rose opens, the marks land, the needle swings in and settles. */
      if (dial) {
        var to = angle.a, ticks = qa('.cp-tick', dial), nums = qa('.cp-d-nums text', dial), ins = qa('.cp-mark__in', dial), rose = q('.cp-d-rose', dial);
        if (fresh) {
          anime.createTimeline({ onComplete: clean })
            .add(ticks, { opacity: { from: 0, to: 1 }, duration: 240, delay: anime.stagger(9), ease: 'outQuad' }, 0)
            .add(q('.cp-d-ticks', dial), { rotate: { from: -30, to: 0 }, duration: 1300, ease: 'outExpo' }, 0)
            .add(rose, { opacity: { from: 0, to: 1 }, scale: { from: 0.5, to: 1 }, rotate: { from: -45, to: 0 }, duration: 900, ease: 'outExpo' }, 180)
            .add(nums, { opacity: { from: 0, to: 1 }, duration: 380, delay: anime.stagger(40), ease: 'outQuad' }, 420)
            .add(ins, { opacity: { from: 0, to: 1 }, scale: { from: 0.2, to: 1 }, delay: anime.stagger(110), ease: anime.createSpring({ stiffness: 220, damping: 14 }) }, 620);
        }
        angle.a = fresh ? (to > 180 ? 360 : 0) : to - 26;     // from north; or, already on screen, from a little short
        paint();
        swing(to, fresh ? 700 : 150);
        pulse(active, fresh ? 1300 : 600);
        if (fresh) qa('.cp-read [data-cp-deg],.cp-read [data-cp-km]').forEach(function (el) { put(el, 2); });
      }

      /* Place names come in letter by letter. Meghalaya's letters arrive as outlines and stay that way. */
      qa('[data-cp-letters]').forEach(function (el) {
        if (!fresh && seen(el)) return;
        el.classList.add('cp-wait');
        UR.inView(el, function () {
          motion(function (anime) {
            var split = anime.splitText(el, { chars: { class: 'cp-char' } });
            try {
              split.chars.forEach(function (c) { c.style.opacity = 0; });
              el.classList.remove('cp-wait');
              anime.animate(split.chars, {
                opacity: { from: 0, to: 1 }, translateY: { from: '0.38em', to: '0em' }, rotate: { from: 5, to: 0 },
                duration: 900, delay: anime.stagger(42), ease: 'outExpo',
                onComplete: function () { split.revert(); }
              });
            } catch (err) { split.revert(); throw err; }
          });
          el.classList.remove('cp-wait');
        }, { margin: '0px 0px -10% 0px' });
      });

      /* The ground line under a name draws itself; the dashed one (not open yet) only fades in. */
      qa('.cp-ground').forEach(function (g) {
        if (!fresh && seen(g)) return;
        g.classList.add('cp-wait');
        UR.inView(g, function () {
          motion(function (anime) {
            g.classList.remove('cp-wait');
            anime.animate(g, { opacity: { from: 0, to: 1 }, duration: 500, ease: 'outQuad', onComplete: clean });
            if (!g.closest('.cp-row--soon')) {
              anime.animate(anime.createDrawable(qa('path', g)), { draw: { from: '0 0', to: '0 1' }, duration: function (t, i) { return 1300 + i * 350; }, ease: 'inOutQuart' });
            }
          });
          g.classList.remove('cp-wait');
        });
      });

      /* A row's bearing and distance count up as the row arrives. */
      rows.forEach(function (r) {
        if (!fresh && seen(r)) return;
        UR.inView(r, function () {
          qa('.cp-row__facts [data-cp-deg],.cp-row__facts [data-cp-km]', r).forEach(function (el) { put(el, 2); });
        });
      });
    });
  });
})();
