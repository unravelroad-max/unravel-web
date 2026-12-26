/* Unraveled Road: the intro's gate. Loaded in <head>, not deferred, on pages that opt in, so it runs before
   the first paint. This is the one place that decides whether the intro plays: not with ?loader=off, not for
   reduced motion or data saver, and once per browser session (?loaderT=2.1 always plays, frozen on that
   second, for screenshots: on localhost and 127.0.0.1 only). When it plays, the gate marks <html data-intro="wait">, which intro.css turns
   into the dark cover, and only then fetches intro.js: everyone else never downloads the scene.
   Until intro.js has taken over (it sets data-intro="play"), the cover is the gate's to end: on a tap, Skip
   or Escape, when intro.js fails to load, and by itself when intro.css's time limit runs out. So a script
   that is slow or never arrives leaves the readable page, not a dark screen. For those seconds the gate also
   keeps keyboard focus on Skip (the overlay's last child): intro.js is not there yet to make the covered
   page inert. Without JavaScript nothing here runs and the overlay stays hidden. */
(function (d, w) {
  var html = d.documentElement, KEY = 'ur:intro';
  var src = d.currentScript && d.currentScript.getAttribute('data-intro-src');
  try {
    var q = new URLSearchParams(location.search), conn = navigator.connection, seen = false;
    try { seen = !!sessionStorage.getItem(KEY); } catch (e) {}
    var test = q.has('loaderT') && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    if (!src || q.get('loader') === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches ||
        (conn && conn.saveData) || (seen && !test)) return;
  } catch (e) { return; }

  var mine = function () { return html.getAttribute('data-intro') === 'wait'; };
  var off = function () {
    w.removeEventListener('click', tap, true);
    w.removeEventListener('keydown', key, true);
    w.removeEventListener('focusin', keep, true);
    w.removeEventListener('animationend', late, true);
  };
  var stop = function () {
    if (mine()) { html.removeAttribute('data-intro'); d.dispatchEvent(new Event('ur:intro-end')); }
    off();
  };
  // A skip counts as having seen the intro. Running out of time does not: the next visit may be quicker.
  var tap = function () {
    if (mine()) { try { sessionStorage.setItem(KEY, '1'); } catch (e) {} }
    stop();
  };
  var key = function (e) { if (!mine()) off(); else if (e.key === 'Escape') tap(); };
  var keep = function (e) {
    var o = d.getElementById('ur-intro');
    if (!mine()) off(); else if (o && !o.contains(e.target)) o.lastElementChild.focus();
  };
  var late = function (e) { if (e.animationName === 'ur-intro-wait') stop(); }; // intro.css's time limit

  // The cover locks scrolling, which takes the scrollbar away. Where a scrollbar has a width (desktop),
  // intro.css pads the page by that much meanwhile, so nothing moves when the scrollbar comes back.
  var bar = d.createElement('div');
  bar.style.cssText = 'position:absolute;top:-99px;width:50px;height:50px;overflow:scroll';
  html.appendChild(bar);
  html.style.setProperty('--ur-intro-bar', bar.offsetWidth - bar.clientWidth + 'px');
  html.removeChild(bar);

  html.setAttribute('data-intro', 'wait');
  // The name plate stays hidden (intro.css) until its font is here, or 300 ms, whichever comes first: it
  // never shows in a fallback font and then changes. The stylesheet that names the font may not be read
  // yet, in which case load() finds nothing: ask again.
  var named = function () { html.setAttribute('data-intro-name', ''); };
  var font = function () {
    if (html.hasAttribute('data-intro-name')) return;
    if (!d.fonts || !d.fonts.load) return named();
    d.fonts.load('600 1em "Anek Latin"').then(function (got) { if (got.length) named(); else setTimeout(font, 40); }, named);
  };
  setTimeout(named, 300);
  font();
  w.addEventListener('click', tap, true);
  w.addEventListener('keydown', key, true);
  w.addEventListener('focusin', keep, true);
  w.addEventListener('animationend', late, true);
  var s = d.createElement('script');
  s.src = src;
  s.fetchPriority = 'high'; // the visitor is looking at the cover: the scene is what they are waiting for
  s.onerror = stop;
  d.head.appendChild(s);
})(document, window);
