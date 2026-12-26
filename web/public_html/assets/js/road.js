/* Unraveled Road: motion for the road pages (home, Meghalaya waitlist, thank-you, 404).
   Without this file every road page is complete: the road is drawn whole in the page and in road.css.
   Here it only moves, and only while UR.motionOn is true (see web/README-BUILD.md).
   anime.js is 5.1.0, the trimmed global `anime`; every call below is checked against its .d.ts files. */
(function () {
  'use strict';

  /* Home, "Who's travelling?". Not motion, so it runs whatever else does. The chips filter in road.css;
     here the result is said aloud, and Women-first (not a filter) opens and closes its note. */
  var said = document.querySelector('.rd-status');
  [].forEach.call(document.querySelectorAll('#who-couple,#who-group'), function (chip) {
    chip.addEventListener('change', function () {
      var trips = [].slice.call(document.querySelectorAll('.rd-stops [data-who]'));
      said.textContent = 'Showing ' + trips.filter(function (t) { return t.getClientRects().length; }).length + ' of ' + trips.length + ' trips.';
    });
  });
  var wf = document.querySelector('[data-rd-wf]'), note = wf && document.getElementById(wf.getAttribute('aria-controls'));
  if (note) {
    var toggle = function (open) { wf.setAttribute('aria-expanded', open ? 'true' : 'false'); note.hidden = !open; };
    toggle(false);
    wf.addEventListener('click', function () { toggle(note.hidden); });
  }

  if (!window.UR) return; // site.js did not run: the page is already complete without us

  UR.onReady(function (UR) {
    UR.motion(function (A) {
      var w = window, d = document, root = d.documentElement;
      var NS = 'http://www.w3.org/2000/svg';
      function q(sel, el) { return (el || d).querySelector(sel); }
      function qa(sel, el) { return [].slice.call((el || d).querySelectorAll(sel)); }
      function clean(anim) { A.utils.cleanInlineStyles(anim); }
      /* Springs are made once and shared. anime 5.1.0 names this spring(); the trimmed bundle only has the
         older createSpring(), which warns on every call: so use spring() when the bundle gains it. */
      var springs = {};
      function spring(stiffness, damping) {
        var key = stiffness + '/' + damping;
        return springs[key] || (springs[key] = (A.spring || A.createSpring)({ stiffness: stiffness, damping: damping }));
      }
      /* The tunnel intro (home, once per session) covers the page while <html> carries data-intro. */
      var covered = root.hasAttribute('data-intro');
      /* Already seen by the visitor (a slow first visit): leave it as it is, never hide and replay it. */
      var painted = UR.painted && !covered;
      function seen(el) { return painted && el.getBoundingClientRect().top < w.innerHeight; }

      qa('.rd-pop').forEach(function (el) { if (seen(el)) el.classList.add('is-on'); });
      root.classList.add('rd-on'); // from here the starting states in road.css apply (under html.motion only)

      /* A stop arrives: its mark springs in, with a little follow-through on what it belongs to. */
      function pop(el) {
        if (el.classList.contains('is-on')) return;
        el.classList.add('is-on');
        if (el.classList.contains('rd-spur')) { // the dotted stretch stays dotted: its dots march in and rest
          A.animate(q('path', el), { strokeDashoffset: { from: 46, to: 0 }, opacity: { from: 0, to: 1 }, duration: 1100, ease: 'outExpo', onComplete: clean });
          return;
        }
        var sign = el.classList.contains('rd-sign'), ring = el.classList.contains('rd-ring');
        A.animate(el, {
          scale: { from: sign ? 0.82 : 0, to: 1 },
          rotate: { from: sign ? -5 : ring ? -70 : 0, to: 0 },
          ease: spring(ring ? 120 : 360, ring ? 12 : 15),
          onComplete: clean
        });
        var disc = el.parentNode && q('.rd-disc', el.parentNode);
        if (disc) A.animate(disc, { rotate: { from: -14, to: 0 }, scale: { from: 0.86, to: 1 }, delay: 90, ease: spring(170, 9), onComplete: clean });
      }

      /* ---------------------------------------------------------------- home: the ride */
      var journey = q('[data-rd-journey]');
      if (journey) ride(journey);

      function ride(journey) {
        function svg(tag, cls, parent) {
          var n = d.createElementNS(NS, tag);
          if (cls) n.setAttribute('class', cls);
          parent.appendChild(n);
          return n;
        }
        var LINE = 0.55; // the vehicle rides this far down the screen
        var roadSvg = svg('svg', 'rd-live', journey), carSvg = svg('svg', 'rd-live rd-live--car', journey);
        var ghost = svg('path', 'rd-ghost', roadSvg), drawn = svg('path', 'rd-drawn', roadSvg), mid = svg('path', 'rd-mid', roadSvg);
        var car = svg('g', '', carSvg), hopG = svg('g', '', car), img = svg('image', '', svg('g', 'rd-size', hopG));
        img.setAttribute('href', q('.rd-parked', journey).getAttribute('src'));
        img.setAttribute('x', -24); img.setAttribute('y', -14); img.setAttribute('width', 48); img.setAttribute('height', 28);
        var span = d.createElement('div');
        span.className = 'rd-span';
        journey.appendChild(span);
        [roadSvg, carSvg].forEach(function (s) { s.setAttribute('aria-hidden', 'true'); });

        var pen = A.createDrawable(drawn)[0]; // starts undrawn ('0 0')
        var pieces = qa('[data-rd]', journey), pops = qa('.rd-pop', journey);
        var ys = [], top = 0, height = 1, stops = [], built = 0, anim = null, watch = null, lastP = 0, facing = 1, size = '';
        var marks = [], zone = null, hop = { k: 0, to: 0 }, hopAnim = null, lineY = 0, hopCss = '';

        /* One piece of the road in the journey's own pixels. A lane is a straight line down its middle;
           a bend is its SVG path, stretched the way its SVG is stretched. */
        function piece(el, box, first) {
          var r, out;
          if (el.tagName.toLowerCase() !== 'path') {
            r = el.getBoundingClientRect();
            out = 'M' + (r.left + r.width / 2 - box.left).toFixed(1) + ' ' + (r.top - box.top).toFixed(1) + 'V' + (r.bottom - box.top).toFixed(1);
          } else {
            var owner = el.ownerSVGElement, vb = owner.viewBox.baseVal, i = 0;
            r = owner.getBoundingClientRect();
            out = el.getAttribute('d').replace(/-?\d+(\.\d+)?/g, function (n) {
              return (i++ % 2 ? n * r.height / vb.height + r.top - box.top : n * r.width / vb.width + r.left - box.left).toFixed(1) + ' ';
            });
          }
          return first ? out : out.replace('M', 'L');
        }

        /* The length along the road for a place down the page, as an ease: 0–1 of the road's height in,
           0–1 of its length out. The road never climbs, so this has one answer. */
        function ease(t) {
          var y = top + t * height, lo = 0, hi = ys.length - 1, m;
          if (t <= 0) return 0;
          if (t >= 1) return 1;
          while (hi - lo > 1) { m = (lo + hi) >> 1; if (ys[m] <= y) lo = m; else hi = m; }
          return (lo + (ys[hi] > ys[lo] ? (y - ys[lo]) / (ys[hi] - ys[lo]) : 0)) / (ys.length - 1);
        }

        function measure() {
          var box = journey.getBoundingClientRect(), dAll = '', len, n, i, y;
          pieces.forEach(function (el, k) { dAll += piece(el, box, !k); });
          [roadSvg, carSvg].forEach(function (s) { s.setAttribute('width', box.width); s.setAttribute('height', box.height); });
          [ghost, drawn, mid].forEach(function (p) { p.setAttribute('d', dAll); });
          len = ghost.getTotalLength();
          n = Math.max(2, Math.ceil(len / 6));
          ys = [];
          for (i = 0; i <= n; i++) { y = ghost.getPointAtLength(len * i / n).y; ys.push(i && y < ys[i - 1] ? ys[i - 1] : y); }
          top = ys[0];
          height = Math.max(1, ys[n] - top);
          span.style.top = top + 'px';
          span.style.height = height + 'px';
          stops = pops.map(function (el) {
            var r = el.getBoundingClientRect();
            return { el: el, y: r.height ? r.top + r.height / 2 - box.top : -1 };
          });
          /* the marks on the road itself, and how far from each the vehicle's middle must keep */
          var half = 24 * (parseFloat(getComputedStyle(journey).getPropertyValue('--rd-car')) || 1) + 6;
          marks = qa('.rd-dot:not(.rd-dot--soon)', journey).map(function (el) {
            var r = el.getBoundingClientRect();
            return { y: r.top + r.height / 2 - box.top, r: r.height / 2 + half };
          }).filter(function (m) { return m.r > half; });
          marks.forEach(function (m, i) { // two marks too close to wait between: wait half-way
            var h = i && (m.y - marks[i - 1].y) / 2;
            if (i) { m.r = Math.min(m.r, h); marks[i - 1].r = Math.min(marks[i - 1].r, h); }
          });
          zone = null;
          size = box.width + 'x' + box.height;
        }

        /* The vehicle never rests on a stop's mark. While the reading line is near one it waits short of
           the mark, hops past as the line crosses it, and waits there for the line to catch up. Its own
           x axis lies along the road, so the shift is a translateX on a group inside it. */
        function place() {
          var css = zone ? 'translateX(' + (zone.y + hop.k * zone.r - lineY).toFixed(1) + 'px)' : '';
          if (css !== hopCss) hopG.style.transform = hopCss = css;
        }
        function keepOff(y) {
          var z = null, side;
          marks.forEach(function (m) { if (Math.abs(m.y - y) < m.r) z = m; });
          lineY = y;
          if (z) {
            side = y < z.y ? -1 : 1;
            if (z !== zone) { // came up to this mark, or the page opened or changed shape beside it
              if (hopAnim) hopAnim.pause();
              hop.k = hop.to = side;
            } else if (side !== hop.to) { // the line has crossed the mark
              hop.to = side;
              if (hopAnim) hopAnim.pause();
              hopAnim = A.animate(hop, { k: side, duration: 320, ease: 'inOutQuad', onUpdate: place });
            }
          }
          zone = z;
          place();
        }

        /* Where the reading line is on the road now, 0–1. The same sum anime's scroll observer makes. */
        function here() {
          var y = journey.getBoundingClientRect().top;
          return Math.min(1, Math.max(0, (w.innerHeight * LINE - y - top) / height));
        }

        function tick(a) {
          var p = a.progress, f = ease(p), y = top + p * height, dp = p - lastP;
          if (f > built) { built = f; pen.setAttribute('draw', '0 ' + f.toFixed(5)); } // a built road stays built
          stops.forEach(function (s) { if (s.y >= 0 && s.y <= y + 2) pop(s.el); });
          keepOff(y);
          if (Math.abs(dp) * height > 3) { // really moving: face the way it is going
            if ((dp > 0 ? 1 : -1) !== facing) {
              facing = -facing;
              A.animate(img, { rotate: facing > 0 ? 0 : 180, ease: spring(190, 17) });
            }
            lastP = p;
          }
        }

        /* (Re)join the vehicle to the scroll position. Done again whenever the page changes shape. */
        function link() {
          var path = A.createMotionPath(ghost);
          if (anim) { anim.revert(); watch.revert(); }
          watch = A.onScroll({ target: span, enter: LINE * 100 + '% top', leave: LINE * 100 + '% bottom', sync: 0.5 });
          anim = A.animate(car, {
            translateX: path.translateX, translateY: path.translateY, rotate: path.rotate,
            ease: ease, duration: 1000, autoplay: watch, onUpdate: tick
          });
          anim.seek(here() * 1000);
          tick(anim);
        }

        measure();
        if (painted) { // what the visitor has already seen stays built
          var fold = (w.innerHeight - journey.getBoundingClientRect().top - top) / height;
          built = ease(fold);
          pen.setAttribute('draw', '0 ' + built.toFixed(5));
        } else {
          built = ease(here());
          pen.setAttribute('draw', '0 ' + built.toFixed(5));
          stops.forEach(function (s) { if (s.y >= 0 && s.y <= top + here() * height) s.el.classList.add('is-on'); });
          if (!covered) intro(); // after the tunnel intro the scene is already at rest: nothing settles twice
        }
        link();

        var wait = 0;
        new ResizeObserver(function () {
          var box = journey.getBoundingClientRect();
          if (box.width + 'x' + box.height === size) return;
          clearTimeout(wait);
          wait = setTimeout(function () { UR.motion(function () { measure(); link(); }); }, 120);
        }).observe(journey);

        /* The hero scene settles on load: ridges rise, the sun comes up, the first road is laid, the vehicle
           lands. Its starting states are in road.css under html.rd-intro. Only on a visit with no tunnel intro. */
        function intro() {
          var scene = q('.rd-scene', journey), first = q('.rd-bed:not([data-rd])', scene);
          var pen = A.createDrawable(first); // undrawn from now
          root.classList.add('rd-intro');
          A.createTimeline({ defaults: { duration: 1000, ease: 'outExpo' }, onComplete: function (tl) { root.classList.remove('rd-intro'); clean(tl); } })
            .add(qa('.rd-ridge', scene), { opacity: { from: 0, to: 1 }, translateY: { from: 54, to: 0 }, delay: A.stagger(120) }, 0)
            .add(q('.rd-sun', scene), { opacity: { from: 0, to: 1, duration: 300, ease: 'linear' }, translateY: { from: 90, to: 0 }, scale: { from: 0.7, to: 1 }, ease: spring(70, 11) }, 180)
            .add(qa('.rd-stars circle', scene), { opacity: { from: 0, to: 1 }, scale: { from: 0, to: 1 }, duration: 500, delay: A.stagger(80, { from: 'random' }), ease: 'outBack' }, 600)
            .add(pen, { draw: { from: '0 0', to: '0 1' }, duration: 900, ease: 'inOutQuad' }, 520)
            .add(first.nextElementSibling, { opacity: { from: 0, to: 1 }, duration: 300, ease: 'linear' }, 1300)
            .add(img, { opacity: { from: 0, to: 1, duration: 160, ease: 'linear' }, scale: { from: 0.3, to: 1 }, ease: spring(260, 13) }, 1340);
        }
      }

      /* ---------------------------------------------------------------- thank-you and 404: one short drive */
      qa('[data-rd-drive]').forEach(function (art) {
        var road = q('.rd-bed', art), car = q('.rd-car', art), marks = qa('.rd-pop', art), tick = q('.rd-tick', art);
        if (seen(art)) return;
        UR.inView(art, function () {
          var draws = art.getAttribute('data-rd-drive') === 'draw', time = draws ? 1700 : 3200;
          var path = A.createMotionPath(road);
          var tl = A.createTimeline({ defaults: { duration: time, ease: draws ? 'inOutSine' : 'inOutQuad' } });
          if (draws) tl.add(A.createDrawable(road), { draw: { from: '0 0', to: '0 1' } }, 0); // the road reaches the marker
          tl.add(car, { translateX: path.translateX, translateY: path.translateY, rotate: path.rotate }, 0);
          A.utils.set(marks, { opacity: 0 });
          marks.forEach(function (m) { m.classList.add('is-on'); });
          tl.add(marks, { opacity: { from: 0, to: 1, duration: 200, ease: 'linear' }, scale: { from: 0.4, to: 1 }, ease: spring(240, 12) }, draws ? time - 260 : 500);
          if (tick) tl.add(A.createDrawable(tick), { draw: { from: '0 0', to: '0 1' }, duration: 420, ease: 'outQuad' }, time - 60);
        });
      });

      /* ---------------------------------------------------------------- Meghalaya: the dotted route marches once and rests */
      var mist = qa('.rd-mist .rd-layer');
      if (mist.length && !seen(mist[0])) {
        A.animate(mist, {
          opacity: { from: 0 },
          translateX: { from: function (el, i) { return i % 2 ? 46 : -46; }, to: 0 },
          translateY: { from: 18, to: 0 },
          duration: 1800, delay: A.stagger(140), ease: 'outExpo', onComplete: clean
        });
      }
      var map = q('.rd-map');
      if (map && !seen(map)) {
        UR.inView(map, function () {
          var pins = qa('.rd-pop', map);
          A.animate(q('.rd-dots', map), { strokeDashoffset: { from: 260, to: 0 }, opacity: { from: 0, to: 1, duration: 500, ease: 'linear' }, duration: 2400, ease: 'outExpo', onComplete: clean });
          pins.forEach(function (p) { p.classList.add('is-on'); });
          A.animate(pins, { opacity: { from: 0, to: 1, duration: 200, ease: 'linear' }, scale: { from: 0, to: 1 }, delay: A.stagger(300, { start: 250 }), ease: spring(300, 13), onComplete: clean });
          A.animate(q('.rd-map__car', map), { translateY: { from: -26, to: 0 }, rotate: { from: 90, to: 90 }, opacity: { from: 0, to: 1, duration: 250, ease: 'linear' }, duration: 900, ease: 'outBack' });
        }, { margin: '0px 0px -20% 0px' });
      }
    });
  });
})();
