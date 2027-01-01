/* Unraveled Road: the parts of the public pages that follow a finger or a pointer. The resting state is always the
   page without this file: every style set here is taken off again. Runs only while motion is on (see UR in site.js). */
window.UR && UR.onReady(function (UR) {
  'use strict';
  UR.motion(function () {
    var d = document, mouse = matchMedia('(hover:hover) and (pointer:fine)').matches;

    /* A card's photo is a window: the view behind it shifts the other way from the pointer. A press tips the card towards the finger. */
    function at(e, el) { // where in the element, -1 to 1 on each side of its middle
      var r = el.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1];
    }
    d.querySelectorAll('.pl-card a').forEach(function (a) {
      var img = a.querySelector('img');
      function rest() { a.style.transform = ''; }
      if (mouse) {
        a.addEventListener('pointermove', function (e) {
          var p = at(e, a);
          img.style.transform = 'scale(1.08) translate(' + (-p[0] * 2.4).toFixed(2) + '%,' + (-p[1] * 2.4).toFixed(2) + '%)';
        });
        a.addEventListener('pointerleave', function () { img.style.transform = ''; });
      }
      a.addEventListener('pointerdown', function (e) {
        if (e.button) return;
        var p = at(e, a);
        a.style.transform = 'perspective(700px) rotateX(' + (-p[1] * 5).toFixed(1) + 'deg) rotateY(' + (p[0] * 5).toFixed(1) + 'deg) scale(.975)';
      });
      ['pointerup', 'pointercancel', 'pointerleave', 'dragstart'].forEach(function (n) { a.addEventListener(n, rest); });
    });

    /* Ink in a button starts under the finger. */
    d.addEventListener('pointerdown', function (e) {
      var b = e.target.closest && e.target.closest('.ur-btn');
      if (!b || e.button) return;
      var r = b.getBoundingClientRect();
      b.style.setProperty('--px', e.clientX - r.left + 'px');
      b.style.setProperty('--py', e.clientY - r.top + 'px');
      b.animate([{ transform: 'scale(0)', opacity: 0.22 }, { transform: 'scale(' + Math.ceil(r.width / 10) + ')', opacity: 0 }],
        { duration: 600, easing: 'cubic-bezier(.16,1,.3,1)', pseudoElement: '::after' });
    });

    /* Phones: the quote sheet follows the finger that pulls its head down. Far or fast enough and it closes, otherwise it springs back. */
    var sheet = d.querySelector('[data-sheet]'), head = sheet && sheet.querySelector('.ur-sheet__head');
    if (!head) return;
    var from = null, y = 0, t = 0;
    head.addEventListener('pointerdown', function (e) {
      if (e.button || e.target.closest('button') || !matchMedia('(max-width:639.98px)').matches) return;
      from = e.clientY; y = 0; t = e.timeStamp;
      sheet.classList.remove('is-let-go');
      head.setPointerCapture(e.pointerId);
    });
    head.addEventListener('pointermove', function (e) {
      if (from === null) return;
      y = e.clientY - from;
      sheet.style.transform = 'translateY(' + (y > 0 ? y : y / 8) + 'px)'; // upwards it only gives a little
    });
    function drop(e) {
      if (from === null) return;
      var fast = y / Math.max(1, e.timeStamp - t) > 0.6;
      from = null;
      if (e.type === 'pointerup' && (y > sheet.offsetHeight / 4 || (fast && y > 24))) return UR.closeQuote();
      if (!y) return;
      sheet.classList.add('is-let-go');
      sheet.style.transform = '';
    }
    head.addEventListener('pointerup', drop);
    head.addEventListener('pointercancel', drop);
    sheet.addEventListener('transitionend', function (e) { if (e.target === sheet) sheet.classList.remove('is-let-go'); });
  });
});
