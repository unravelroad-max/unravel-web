/* Unraveled Road: "Where to?" on the home page takes you there. The chosen state's photo arrives behind the search, drawn
   with WebGL only while the two change over. Then the page's own <img> is the new photo, and photos.js brings it alive.
   No WebGL, reduced motion, data saver or no script: the opening photo stays. */
window.UR && UR.onReady(function (UR) {
  'use strict';
  var d = document, w = window;
  var hero = d.querySelector('.hm-hero'), scene = hero && hero.querySelector('.pl-scene');
  var pic = scene && scene.querySelector('picture'), img = pic && pic.querySelector('img'), where = d.getElementById('hm-where');
  if (!img || !where) return;

  /* The photo opens out into the chosen state's page: they share a name (nav-gate.js takes it off that state's card). */
  where.form.addEventListener('submit', function () { if (where.value) scene.style.viewTransitionName = 'r-' + where.value; });
  w.addEventListener('pageshow', function () { scene.style.viewTransitionName = 'hero'; }); // back again

  UR.motion(function () {
    var TRAVEL = 1150;                                  // ms to another place
    var home = { wide: img.getAttribute('src'), tall: pic.querySelector('source').getAttribute('srcset'), alt: img.alt };
    var canvas = d.createElement('canvas'), gl = null, prog, loc = {}, tex = [], size = [[1, 1], [1, 1]];
    var raf = 0, seen = true, trip = null, next = null;
    canvas.className = 'hm-lake';
    canvas.hidden = true;
    canvas.setAttribute('aria-hidden', 'true');

    var VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
    var FS = 'precision highp float;varying vec2 v;uniform sampler2D a,b;uniform vec2 sa,sb;uniform float go;' +
      'float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}' +
      'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}' +
      'void main(){vec2 q=(v-.5)*sa+.5;vec3 c;' +
      // to another place: a soft, uneven front crosses from the right, the old view gives way and the new one settles
      'float x=1.-v.x+(n(v*vec2(3.,2.))*.7+n(v*9.)*.3-.5)*.5;float m=smoothstep(-.18,.18,go*1.8-.35-x),e=m*(1.-m);' +
      'c=mix(texture2D(a,q+vec2(-.05*go-.12*e,0.)).rgb,texture2D(b,(v-.5)*sb*(1.-.12*(1.-go))+.5+vec2(.16*e,0.)).rgb,m);' +
      'gl_FragColor=vec4(c,1.);}';

    /* Made once, the first time it is needed, and off the main thread where the browser can: the page keeps scrolling
       meanwhile. Resolves to false when this browser cannot draw it. */
    var ready = null;
    function prepare() {
      return ready || (ready = new Promise(function (done) {
        gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
        if (!gl || !w.createImageBitmap) return done(false);
        var side = gl.getExtension('KHR_parallel_shader_compile');
        prog = gl.createProgram();
        [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (s) {
          var sh = gl.createShader(s[0]);
          gl.shaderSource(sh, s[1]); gl.compileShader(sh); gl.attachShader(prog, sh);
        });
        gl.linkProgram(prog);
        var photo = bitmap(img.currentSrc);
        (function wait() {
          if (side && !gl.isContextLost() && !gl.getProgramParameter(prog, side.COMPLETION_STATUS_KHR)) return setTimeout(wait, 50);
          if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return done(false);
          photo.then(function (p) { setUp(p); done(true); }).catch(function () { done(false); });
        })();
      }));
    }
    function setUp(photo) {
      gl.useProgram(prog);
      ['a', 'b', 'sa', 'sb', 'go'].forEach(function (k) { loc[k] = gl.getUniformLocation(prog, k); });
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var p = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(p);
      gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
      tex = [gl.createTexture(), gl.createTexture()];
      gl.uniform1i(loc.a, 0); gl.uniform1i(loc.b, 1);
      load(0, photo);
      fit();
      pic.appendChild(canvas);
    }
    function bitmap(url) { // the photo from the browser's cache, decoded away from the page
      return fetch(url, { cache: 'force-cache' }).then(function (r) { if (!r.ok) throw r.status; return r.blob(); }).then(function (b) { return createImageBitmap(b); });
    }
    function load(i, photo) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, tex[i]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, photo);
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      size[i] = [photo.naturalWidth || photo.width, photo.naturalHeight || photo.height];
    }
    function fit() {
      var k = Math.min(w.devicePixelRatio || 1, 1.5, Math.sqrt(1.6e6 / (scene.clientWidth * scene.clientHeight)));
      var cw = Math.round(scene.clientWidth * k), ch = Math.round(scene.clientHeight * k);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    }
    /* object-fit: cover, as the share of the photo that shows on each axis */
    function cover(i) {
      var c = scene.clientWidth / scene.clientHeight, p = size[i][0] / size[i][1];
      return c > p ? [1, p / c] : [c / p, 1];
    }

    function draw(now) {
      raf = 0;
      if (!seen || d.hidden) { canvas.hidden = true; if (trip) arrive(); return; }
      fit();
      var go = trip ? Math.min(1, (now - trip.t) / TRAVEL) : 0;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2fv(loc.sa, cover(0)); gl.uniform2fv(loc.sb, cover(1));
      gl.uniform1f(loc.go, go * go * (3 - 2 * go));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.hidden = false;
      if (go === 1) return arrive();
      if (trip) raf = requestAnimationFrame(draw); else canvas.hidden = true;
    }
    function run() { if (!raf) raf = requestAnimationFrame(draw); }

    /* ---- another place ---- */
    function travel() {
      var o = where.selectedOptions[0].dataset, to = o.wide ? o : home;
      if (trip) { next = to; return; }
      if (to.wide === img.getAttribute('src')) { next = null; return; }
      next = to;
      Promise.all([prepare(), bitmap(matchMedia('(max-aspect-ratio:4/5)').matches ? to.tall : to.wide)]).then(function (got) {
        var photo = got[1];
        if (!got[0] || next !== to || trip || gl.isContextLost()) return; // cannot draw, or another choice was made meanwhile
        next = null;
        if (Math.abs(img.naturalWidth / img.naturalHeight - size[0][0] / size[0][1]) > .1) load(0, img); // the phone was turned: the other crop is showing
        load(1, photo);
        canvas.animate({ opacity: [0, 1] }, 250); // what was moving in the old photo fades, it does not vanish
        trip = { to: to, photo: photo, t: performance.now() };
        run();
      }, function () {}); // the photo did not come: this view stays
    }
    function arrive() { // the page's own photo becomes the new one, then the canvas steps aside
      var done = trip;
      trip = null;
      load(0, done.photo);
      pic.querySelector('source').srcset = done.to.tall;
      img.src = done.to.wide;
      img.alt = done.to.alt;
      img.decode().catch(function () {}).then(function () { if (!trip && !raf) canvas.hidden = true; if (next) { next = null; travel(); } });
    }
    where.addEventListener('change', travel);

    canvas.addEventListener('webglcontextlost', function () { canvas.hidden = true; trip = null; where.removeEventListener('change', travel); });
    new IntersectionObserver(function (l) { seen = l[l.length - 1].isIntersecting; }).observe(hero);
  });
});
