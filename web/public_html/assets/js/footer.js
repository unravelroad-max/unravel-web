/* The footer: the sun comes up and the jeep drives in as you scroll to the end; night when it is night in Jaipur.
   The sky, sun, clouds and stars are a WebGL shader; without WebGL the flat ones in base.css stay. */
UR.onReady(function (UR) {
  'use strict';
  var foot = document.querySelector('[data-foot]');
  if (!foot) return;
  var q = function (s) { return foot.querySelector(s); };
  var btn = q('[data-foot-night]'), sun = q('[data-foot-sun]'), sky = q('.ur-footer__sky'), now = UR.jaipur();

  function night(on) {
    foot.classList.toggle('is-night', on);
    btn.textContent = on ? 'See it by day' : 'See it at night';
  }
  function flip() { night(!foot.classList.contains('is-night')); }
  night(now.h < 6 || now.h >= 18);
  btn.addEventListener('click', flip);
  sun.addEventListener('click', flip); // a shortcut for a mouse; the button does the same

  function clock() {
    now = UR.jaipur();
    q('[data-foot-time]').textContent = 'It’s ' + (now.h % 12 || 12) + ':' + ('0' + now.m).slice(-2) + (now.h < 12 ? ' AM' : ' PM') +
      ' in Jaipur. ' + (now.open ? 'We’re replying until 9 PM.' : 'We reply from 9 AM.');
  }
  clock();

  var SKY = [
    'precision highp float;',
    'uniform vec2 size,mouse;uniform vec3 disc;uniform float time,night,px,stir;', // all in CSS pixels from the top left; disc = x, y, radius
    'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+vec2(7.1,3.7);a*=.5;}return v;}',
    'void main(){',
    ' vec2 p=vec2(gl_FragCoord.x,size.y*px-gl_FragCoord.y)/px;float h=p.y/size.y;float R=disc.z;',
    ' vec2 d=p-disc.xy;',
    // heat over the hills: the lower half of the sun wavers
    ' d.x+=(1.-night)*smoothstep(.1,1.,d.y/R)*R*.018*(sin(p.y*.16-time*2.3)+.6*sin(p.y*.31+time*1.7));',
    ' float r=length(d),e=r/R;',
    ' vec3 day=mix(vec3(.933,.655,.408),vec3(.953,.718,.478),smoothstep(0.,.45,h));day=mix(day,vec3(.992,.855,.663),smoothstep(.35,.95,h));',
    ' vec3 dark=mix(vec3(.055,.102,.204),vec3(.102,.176,.306),smoothstep(0.,.5,h));dark=mix(dark,vec3(.157,.290,.380),smoothstep(.4,1.,h));',
    // light round the sun, with slow rays; a tight halo round the moon
    ' float ang=atan(d.y,d.x);float ray=.5+.5*sin(ang*14.+time*.12)*sin(ang*9.-time*.09);',
    ' day=mix(day,vec3(1.,.925,.765),min(1.,.62*exp(-max(e-1.,0.)*1.9)+.26*ray*exp(-max(e-1.,0.)*.8)));',
    ' dark+=vec3(.75,.8,.72)*.30*exp(-max(e-1.,0.)*2.2);',
    // stars, each with its own beat, and now and then a falling one
    ' vec2 g=p/34.,c=floor(g),o=vec2(hash(c),hash(c+9.7))*.7+.15;float s=hash(c+3.3);',
    ' float star=step(.62,s)*smoothstep(.055*s+.02,0.,length(fract(g)-o))*(.55+.45*sin(time*(1.+2.*s)+s*40.));',
    ' float n=floor(time/8.),u=fract(time/8.)*9.;vec2 a=vec2(.25+.6*hash(vec2(n,1.)),.05+.16*hash(vec2(n,2.)))*size+vec2(-1.,.42)*u*size.x*.3;',
    ' vec2 v=normalize(vec2(1.,-.42)),w=p-a;float along=dot(w,v),tail=step(0.,along)*smoothstep(130.,0.,along)*smoothstep(1.8,0.,abs(w.x*v.y-w.y*v.x))*step(u,1.)*(1.-u);',
    ' dark+=vec3(.98,.96,.88)*(star*(1.-.7*h)+tail)*step(1.02,e);',
    ' vec3 col=mix(day,dark,night);',
    // the disc: a lit sun by day, a cratered moon by night
    ' vec3 hot=mix(vec3(.965,.518,.290),vec3(.855,.290,.160),smoothstep(-1.,1.,d.y/R));hot+=.05*(fbm(d/R*3.+time*.05)-.5);hot=mix(hot,vec3(.98,.60,.34),smoothstep(.86,1.,e)*.35);',
    ' float pit=smoothstep(.50,.66,fbm(d/R*2.6+4.))*.13+smoothstep(.55,.62,noise(d/R*5.+11.))*.05;vec3 moon=vec3(.984,.961,.914)*(1.-pit)-smoothstep(.1,1.5,length(d/R+vec2(.5,.35)))*.16;',
    ' col=mix(col,mix(hot,moon,night),smoothstep(.8/R,-.8/R,e-1.));',
    // long thin clouds that drift, cross the sun, and part round the mouse
    ' vec2 m=p-mouse;float near=exp(-dot(m,m)/16000.)*stir;vec2 k=p+m*near*.9;',
    ' k=vec2(k.x*.0024-time*.012,k.y*.0125);float f=fbm(k*1.6+fbm(k*2.1+time*.01)*.7);',
    ' float cloud=smoothstep(.50,.78,f)*smoothstep(.02,.35,h)*(1.-.85*near);',
    ' vec3 tint=mix(mix(vec3(1.,.90,.76),vec3(1.,.80,.60),smoothstep(1.6,.6,e)),vec3(.30,.40,.50),night);',
    ' col=mix(col,tint,cloud*mix(.62,.38,night));',
    ' col+=(hash(gl_FragCoord.xy+fract(time)*61.)-.5)*.035;', // paper grain, and no bands in the gradients
    ' gl_FragColor=vec4(col,1.);}'
  ].join('\n');

  /* Returns paint(seconds, 0 day … 1 night, sharpness 0 … 1), or null when the browser cannot do it. */
  function air() {
    var cv = q('[data-foot-air]'), gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
    if (!gl) return null;
    function part(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var pr = gl.createProgram(), at = {}, lost = false, mouse = { x: -999, y: -999, stir: 0, to: 0 };
    gl.attachShader(pr, part(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(pr, part(gl.FRAGMENT_SHADER, SKY));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(gl.getAttribLocation(pr, 'p'));
    gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
    ['size', 'mouse', 'disc', 'time', 'night', 'px', 'stir'].forEach(function (n) { at[n] = gl.getUniformLocation(pr, n); });
    cv.addEventListener('webglcontextlost', function () { lost = true; foot.classList.remove('has-air'); });
    sky.addEventListener('pointermove', function (e) {
      var b = cv.getBoundingClientRect();
      mouse.x = e.clientX - b.left; mouse.y = e.clientY - b.top; mouse.to = 1;
    }, { passive: true });
    sky.addEventListener('pointerleave', function () { mouse.to = 0; });
    return function (t, dark, sharp) {
      if (lost) return;
      var b = cv.getBoundingClientRect(), s = sun.getBoundingClientRect(), px = Math.min(1.5, window.devicePixelRatio || 1) * sharp;
      var w = Math.round(b.width * px), h = Math.round(b.height * px);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
      mouse.stir += (mouse.to - mouse.stir) * .06;
      gl.uniform2f(at.size, b.width, b.height);
      gl.uniform2f(at.mouse, mouse.x, mouse.y);
      gl.uniform3f(at.disc, s.left + s.width / 2 - b.left, s.top + s.height / 2 - b.top, s.width / 2);
      gl.uniform1f(at.time, t); gl.uniform1f(at.night, dark); gl.uniform1f(at.px, px); gl.uniform1f(at.stir, mouse.stir);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      foot.classList.add('has-air');
    };
  }

  UR.motion(function () {
    var ridge = q('[data-foot-ridge]'), jeep = q('[data-foot-jeep]'), bob = q('[data-foot-bob]'), dust = q('[data-foot-dust]');
    var wheels = foot.querySelectorAll('[data-foot-wheel]');
    var long = ridge.getTotalLength(), end = 805, at = -1, last = 0, raf = 0, on = false;
    var paint, painted = 0, dark = +foot.classList.contains('is-night'), was = 0, speed = 0, sharp = 1, pace = 33, frames = 0;

    function draw(p) {
      foot.style.setProperty('--p', p.toFixed(4));
      var land = ridge.ownerSVGElement, seen = Math.min(1440, land.clientWidth / land.clientHeight * 360);
      var from = Math.max(0, 720 - seen / 2 - 90), d = from + (end - from) * Math.max(0, (p - .25) / .75);
      var a = ridge.getPointAtLength(Math.max(0, d - 42)), b = ridge.getPointAtLength(Math.min(long, d + 44));
      jeep.setAttribute('transform', 'translate(' + (a.x + b.x) / 2 + ' ' + (a.y + b.y) / 2 + ') rotate(' + Math.atan2(b.y - a.y, b.x - a.x) * 57.296 + ')');
      bob.setAttribute('transform', 'translate(0 ' + Math.sin(d / 7) * 1.3 + ') rotate(' + Math.sin(d / 19) * .7 + ')');
      wheels.forEach(function (w) { w.setAttribute('transform', 'rotate(' + d / 17 * 57.296 + ')'); });
      speed += (Math.min(1, Math.max(0, d - was) / 4) - speed) * .15; // forwards only: dust comes from behind
      was = d;
      dust.setAttribute('opacity', (speed * .8).toFixed(2));
    }
    function step(t) {
      var gap = Math.min(200, t - last), k = 1 - Math.exp(-gap / 130); // by time, not by frame: as quick on a slow phone
      raf = 0; last = t;
      if (!UR.motionOn) { foot.classList.remove('has-air', 'is-live'); return draw(1); }
      var r = foot.getBoundingClientRect();
      var to = Math.min(1, Math.max(0, (innerHeight - r.top) / Math.min(r.height, sky.offsetHeight * 1.5))); // done while the picture is still on screen
      if (at !== to || speed > .01) {
        at = at < 0 || Math.abs(to - at) < .0005 ? to : at + (to - at) * k; // eases after the scroll, so a wheel's steps do not show
        draw(at);
      }
      if (paint && r.top + sky.offsetHeight > 0 && (t - painted > 30 || at !== to)) { // clouds are slow: 30 a second is enough
        dark += ((foot.classList.contains('is-night') ? 1 : 0) - dark) * (1 - Math.exp(-Math.min(200, t - painted) / 260));
        pace += (Math.min(400, t - painted) - pace) * .1;
        painted = t;
        paint(t / 1000 % 3600, dark, sharp);
        if (++frames > 20 && pace > 60) { // too much for this device: coarser first, then the flat sky
          if (sharp > .5) { sharp = .5; frames = 0; pace = 33; } else { paint = null; foot.classList.remove('has-air'); }
        }
      }
      if (on && (paint || at !== to || speed > .01)) raf = requestAnimationFrame(step);
    }
    function wake() { if (on && !raf) raf = requestAnimationFrame(step); }
    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', wake);
    UR.inView(foot, function () {
      if (paint === undefined) paint = air();
      on = true; painted = performance.now(); foot.classList.add('is-live'); clock(); wake();
    }, { once: false, margin: '0px', leave: function () { on = false; foot.classList.remove('is-live'); } });
  });
});
