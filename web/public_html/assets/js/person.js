/* Unraveled Road: the "one person, on Jaipur time" pages (How it works, About, the policy pages, Custom trip).
   Every page is complete without this file: the server prints the time bar, the figures and the table.
   Here: the clock stays live, and (only while motion is on) the things below arrive.
   anime.js is 5.1.0, the trimmed global `anime`; every call was checked against tools/anime/node_modules/animejs/dist/modules. */
(function () {
  'use strict';
  if (!window.UR) return; // site.js did not run: the page is already whole

  UR.onReady(function (UR) {
    var d = document;
    function qa(sel, el) { return [].slice.call((el || d).querySelectorAll(sel)); }
    function q(sel, el) { return el.querySelector(sel); }

    /* ---- the time in Jaipur. Not motion: a real clock, always on. The server printed its own reading. ---- */
    var days = qa('[data-ps-day]');
    function clock() {
      var t = UR.jaipur(), mins = t.h * 60 + t.m;
      var text = (t.h % 12 || 12) + ':' + (t.m < 10 ? '0' : '') + t.m + (t.h < 12 ? ' AM' : ' PM');
      days.forEach(function (day) {
        day.classList.toggle('is-open', t.open);
        q('.ps-day__bar', day).style.setProperty('--now', (mins / 14.4).toFixed(2) + '%');
        q('[data-ps-time]', day).textContent = text;
        q('[data-ps-when]', day).textContent = 'now';
        q('[data-ps-state]', day).textContent = day.getAttribute(t.open ? 'data-open' : mins < 540 ? 'data-early' : 'data-late');
      });
    }
    if (days.length) {
      clock();
      setInterval(function () { if (!d.hidden) clock(); }, 15000);
      d.addEventListener('visibilitychange', function () { if (!d.hidden) clock(); });
    }

    UR.motion(function (A) {
      var pop = A.createSpring({ stiffness: 260, damping: 15 });  // a dot lands
      var ride = A.createSpring({ stiffness: 16, damping: 6 });   // the day fills, runs a little past, settles
      function clean(anim) { A.utils.cleanInlineStyles(anim); }
      function rise(px, ms) { return { opacity: { from: 0, to: 1 }, translateY: { from: px, to: 0 }, duration: ms, ease: 'outCubic' }; }

      /* Something the visitor has already seen is left alone: never blink it off and on. */
      function seen(el) { return UR.painted && el.getBoundingClientRect().top < window.innerHeight; }
      function wait(el) { if (seen(el)) return false; el.classList.add('ps-wait'); return true; }
      function ready(el) { el.classList.remove('ps-wait'); }
      /* Run fn when el comes on screen. A throw switches motion off and everything shows. */
      function enter(el, fn) { UR.inView(el, function () { UR.motion(function () { fn(el); }); }); }

      /* Things that arrive together still come in order: each takes the next slot. */
      var free = 0;
      function slot(gap) { var now = performance.now(), at = Math.max(now, free); free = at + gap; return at - now; }

      /* The four steps: the dot lands, the step rises, the line runs on to the next dot.
         A step is readable within 300 ms of touching the screen (it starts at the screen's edge and its words
         are at full strength in 320 ms), and no step shows before the one above it: a step that was jumped
         past is simply shown. One observer for all four, because separate observers do not call back in page
         order. Figures are never counted up: a percentage or an age must not show a wrong value. */
      var steps = qa('.ps-step').filter(function (step) { return wait(step); }), begun = [];
      var stepIO = new IntersectionObserver(function (list) {
        UR.motion(function () {
          list.forEach(function (it) { if (it.isIntersecting) stepIO.unobserve(it.target); });
          steps.forEach(function (step, i) {
            if (begun[i] || !list.some(function (it) { return it.isIntersecting && it.target === step; })) return;
            for (var j = 0; j < i; j++) if (!begun[j]) { begun[j] = 1; ready(steps[j]); }
            begun[i] = 1;
            A.createTimeline({ delay: slot(60), onComplete: function (tl) { ready(step); clean(tl); } })
              .add(q('.ps-step__body', step), { opacity: { from: 0, to: 1, duration: 320 }, translateY: { from: 16, to: 0 }, duration: 600, ease: 'outCubic' }, 0)
              .add(q('.ps-step__dot', step), { scale: { from: 0, to: 1 }, ease: pop }, 0)
              .add(q('.ps-step__line', step), { scaleY: { from: 0, to: 1 }, duration: 900, ease: 'inOutSine' }, 200);
          });
        });
      });
      steps.forEach(function (step) { stepIO.observe(step); });

      /* The day in Jaipur fills to now; the dot rides the tip of the fill and settles.
         The bar is a drawing, so it winds up even on a page already seen; its sentence is then left alone. */
      days.forEach(function (day) {
        var fresh = wait(day);
        enter(day, function () {
          var fill = q('.ps-day__fill', day);
          var tl = A.createTimeline({ onComplete: function (tl) { ready(day); clean(tl); } })
            .add(fill, { scaleX: { from: 0, to: 1 }, ease: ride }, 0)
            .add(q('.ps-day__now', day), { translateX: { from: -fill.offsetWidth, to: 0 }, ease: ride }, 0)
            .add(q('.ps-day__dot', day), { scale: { from: 0, to: 1 }, ease: pop }, 0);
          if (fresh) tl.add(q('.ps-day__say', day), rise(10, 600), 450);
          if (day.classList.contains('is-open')) { // one ring, once, to say the clock is live
            tl.add(q('.ps-day__ring', day), { scale: { from: 1, to: 2.6 }, opacity: { from: 0.8, to: 0 }, duration: 900, ease: 'outCubic' }, 900);
          }
        });
      });

      /* The giant 1 draws on, then its sentence rises (a sentence already seen stays where it is). */
      qa('.ps-one__fig').forEach(function (fig) {
        var txt = q('.ps-one__txt', fig.parentNode), fresh = wait(fig);
        if (fresh) txt.classList.add('ps-wait');
        enter(fig, function () {
          var line = A.createDrawable(q('path', fig));
          line[0].setAttribute('draw', '0 0');
          ready(fig);
          var tl = A.createTimeline().add(line, { draw: { from: '0 0', to: '0 1' }, duration: 1500, ease: 'inOutQuart' }, 0);
          if (fresh) tl.add(txt, rise(18, 800), 800).call(function () { ready(txt); txt.style.opacity = txt.style.transform = ''; });
        });
      });

      /* The refund table: rows one by one, each bar filling to its share. */
      qa('.ps-table').forEach(function (table) {
        var rows = qa('tbody tr', table);
        if (seen(table)) return;
        rows.forEach(function (row) { row.classList.add('ps-wait'); });
        enter(table, function () {
          rows.forEach(function (row, i) {
            var at = i * 90, bar = q('.ps-meter i', row);
            A.animate([].slice.call(row.children), {
              opacity: { from: 0, to: 1 }, translateY: { from: 14, to: 0 }, duration: 640, delay: at, ease: 'outCubic'
            });
            A.animate(bar, {
              scaleX: { from: 0, to: parseFloat(bar.style.getPropertyValue('--v')) || 0 }, delay: at + 120, ease: ride,
              onComplete: function (anim) { ready(row); clean(anim); qa('th,td', row).forEach(function (c) { c.style.opacity = c.style.transform = ''; }); }
            });
          });
        });
      });

      /* Figures in a row: each rises, one after the other. */
      qa('.ps-facts').forEach(function (list) {
        var items = qa('li', list).filter(wait);
        if (!items.length) return;
        enter(list, function () {
          A.animate(items, {
            opacity: { from: 0, to: 1 }, translateY: { from: 18, to: 0 }, duration: 700, delay: A.stagger(150), ease: 'outCubic',
            onComplete: function (anim) { items.forEach(ready); clean(anim); }
          });
        });
      });
    });
  });
})();
