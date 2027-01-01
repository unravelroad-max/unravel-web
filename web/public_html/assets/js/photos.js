/* Unraveled Road: the site's photographs come alive. Snow falls and slides off the slopes, water rings, mist drifts, flags
   and leaves take the wind, the tiger looks at you.
   - A full-screen photo moves while it is on screen. A card moves under the pointer; on a phone, which has no pointer,
     while it is on screen. Out of sight, it stops. A pointer or a finger stirs what is near it.
   - What moves in each photo, and where, is in scenes.js. People never move.
   - One WebGL context draws them all and copies each one onto a canvas over its ordinary <img>, which it starts and ends on.
   No WebGL, reduced motion, data saver or no script: the ordinary photo, always. */
window.UR && UR.onReady(function (UR) {
  'use strict';
  var d = document, w = window, TOUCHES = 8, LIFE = 2.8; // gusts and rings at once, seconds one lives
  var SLIDE = 6.5;                                       // seconds one snow slide lasts

  var COMMON = 'precision highp float;varying vec2 v;uniform sampler2D im,ma,mb;uniform vec4 mr;uniform vec2 sc,at,px,turn;' +
    'uniform float on,t,ar,nod,blink,ear;uniform vec3 d[' + TOUCHES + '],mist,smoke,loose;' +
    'float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}' +
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}' +
    'float fbm(vec2 p){return n(p)*.5+n(p*2.1+7.3)*.28+n(p*4.3+3.1)*.15+n(p*8.9)*.07;}' +
    'vec3 tx(vec2 q){return texture2D(im,(q-mr.xy)/mr.zw).rgb;}' +
    'float oval(vec2 q,vec2 c,vec2 r){return 1.-smoothstep(.3,1.,length((q-c)/r));}' +
    // how much of touch c (x, y, age) is still in the air at P
    'float gust(vec2 P,vec3 c){vec2 e=P-c.xy-vec2(.08,-.02)*c.z;float r=.08+.06*c.z;return exp(-dot(e,e)/(r*r))*smoothstep(0.,.15,c.z)*exp(-c.z*1.3);}\n';

  /* Things in the air. C is the point in CSS pixels, so a flake is as big on a phone as on a wide screen. */
  var FALL = {
    snow: 'float fl(vec2 C,float cell,float r,float sp,float seed,float soft){vec2 g=C;g.x-=WIND*sp*.6*t+sin(t*.4+seed)*cell*.35;g.y-=sp*t;g/=cell;g.x+=seed*7.3;' +
      'g.y+=h(vec2(floor(g.x),seed))*13.;vec2 i=floor(g),f=g-i;float a=h(i+seed),b=h(i.yx+seed*3.1);if(a>MUCH*.62)return 0.;' +
      'vec2 o=vec2(.5+.27*sin(t*(.5+b)+a*40.),.3+.4*b);float R=r*(.5+.9*b)/cell;return smoothstep(R,R*soft,length((f-o)*vec2(1.,.84)))*(.6+.4*b);}' +
      'vec3 fall(vec3 c,vec2 C,float g){float k=clamp(px.y/800.,.62,1.1);C/=k;' +
      // far flakes are many, small and slow; near ones few, large, fast and out of focus
      'float a=fl(C,13.,.95,24.,1.,.1)*.5+fl(C,21.,1.35,37.,2.,.15)*.65+fl(C,36.,2.,57.,3.,.2)*.85+fl(C,64.,2.9,86.,4.,.25)*.95+fl(C,118.,4.3,128.,5.,.2);' +
      'a+=fl(C,300.,13.,205.,6.,0.)*.3;' +
      // the far view dims behind falling snow, in slow curtains
      'float veil=smoothstep(.3,.8,fbm(vec2(C.x*.0035-t*.05*WIND,C.y*.0016-t*.16)))*.16*MUCH;' +
      'return mix(c,mix(loose,vec3(1.),.75),min(.96,a*on+veil*on+g*.1));}',
    rain: 'float ra(vec2 C,vec2 cell,float sp,float seed){C.x+=C.y*WIND*-.22;vec2 g=C;g.y-=sp*t;g/=cell;g.y+=h(vec2(floor(g.x),seed))*9.;vec2 i=floor(g),f=g-i;float a=h(i+seed);if(a>MUCH*.6)return 0.;' +
      'float x=abs(f.x-.2-.6*h(i.yx+seed))*cell.x;return smoothstep(.75,.1,x)*smoothstep(.1,.75,f.y)*smoothstep(.98,.9,f.y);}' +
      'vec3 fall(vec3 c,vec2 C,float g){float a=ra(C,vec2(9.,70.),620.,1.)*.16+ra(C,vec2(17.,110.),860.,2.)*.22+ra(C,vec2(38.,190.),1200.,3.)*.26;return c*(1.-.1*on*MUCH)+vec3(.82,.88,.95)*a*on;}',
    leaves: '', petals: '',
    dust: 'float mo(vec2 C,float cell,float r,float seed){vec2 g=C+vec2(-t*(7.+seed*3.)*(WIND+.25)*2.+sin(t*.3+seed)*9.,t*(2.+seed)+cos(t*.23+seed*2.)*12.);g/=cell;vec2 i=floor(g),f=g-i;float a=h(i+seed),b=h(i.yx+seed);if(a>MUCH*.6)return 0.;' +
      'float R=r*(.5+b)/cell;return smoothstep(R,0.,length(f-.3-.4*vec2(b,h(i+9.)))) *(.45+.55*sin(t*(.5+b)+a*50.));}' +
      'vec3 fall(vec3 c,vec2 C,float g){float a=max(0.,mo(C,34.,1.5,1.))*.5+max(0.,mo(C,66.,2.2,2.))*.6+max(0.,mo(C,190.,6.,3.))*.22;return c+vec3(1.,.9,.7)*a*(on+g)*.8;}',
    fireflies: 'float fi(vec2 C,float cell,float seed){vec2 g=C/cell,i=floor(g),f=g-i;float a=h(i+seed),b=h(i.yx+seed);if(a>MUCH*.45)return 0.;vec2 o=.5+.3*vec2(sin(t*(.3+b*.4)+a*30.),cos(t*(.25+a*.4)+b*30.));' +
      'float l=length(f-o)*cell;return (exp(-l*l*.12)+exp(-l*l*.008)*.22)*pow(.5+.5*sin(t*(.7+b)+a*60.),3.);}' +
      'vec3 fall(vec3 c,vec2 C,float g){return c+vec3(1.,.86,.35)*(fi(C,90.,1.)+fi(C,150.,2.))*on;}',
    embers: 'vec3 fall(vec3 c,vec2 C,float g){float a=0.;for(int k=0;k<2;k++){float s=float(k)+1.,cell=70.*s;vec2 p=(C+vec2(sin(t*.7+C.y*.02)*10.-WIND*t*20.,t*34.*s))/cell;p.y+=h(vec2(floor(p.x),s))*7.;vec2 i=floor(p);float b=h(i+s);' +
      'if(b<MUCH*.45){float l=length(fract(p)-.3-.4*vec2(h(i+5.),b))*cell;a+=(exp(-l*l*.5)+exp(-l*l*.03)*.2)*(.5+.5*sin(t*5.+b*50.));}}return c+vec3(1.,.5,.15)*a*on;}'
  };
  ['leaves', 'petals'].forEach(function (k) { // a thin blade that turns over as it falls
    FALL[k] = 'vec4 le(vec2 C,float cell,float r,float sp,float s){vec2 g=C;g.x-=WIND*sp*t+sin(t*.6+s)*22.;g.y-=sp*t;g/=cell;g.y+=h(vec2(floor(g.x),s))*11.;vec2 i=floor(g),f=g-i;float a=h(i+s),b=h(i.yx+s);if(a>MUCH*.42)return vec4(0.);' +
      'vec2 e=(f-.5-.24*vec2(sin(t*(.9+b)+a*30.),b-.5))*cell/(r*(.7+.6*b));float an=t*(.8+b)+a*20.;e=mat2(cos(an),-sin(an),sin(an),cos(an))*e;float fp=.25+.75*abs(cos(t*(1.6+a)+b*9.));e.y/=fp;' +
      'float m=smoothstep(1.,.8,length(e*vec2(1.,' + (k === 'leaves' ? '2.1+1.2*abs(e.x)' : '1.35') + ')));' +
      'return vec4(mix(' + (k === 'leaves' ? 'vec3(.36,.42,.1),vec3(.78,.56,.14)' : 'vec3(.93,.5,.62),vec3(1.,.82,.86)') + ',b)*(.62+.45*fp),m);}' +
      'vec3 fall(vec3 c,vec2 C,float g){vec4 a=le(C,120.,5.,42.,1.),b=le(C,230.,8.5,66.,2.);c=mix(c,a.rgb,a.a*on*.9);return mix(c,b.rgb,b.a*on*.95);}';
  });

  function num(x) { x = (+x).toFixed(5); return x; }
  function v2(a, k) { return 'vec2(' + num(a[0] / 100 * (k || 1)) + ',' + num(a[1] / 100 * (k || 1)) + ')'; }

  /* The shader of one photo: only the parts it needs, with its own numbers written in. */
  function source(r, lite) {
    var has = function (k) { return !!r[k]; }, snow = r.fall && r.fall.what === 'snow', S = COMMON;
    var water = has('w'), sway = has('s'), fog = has('d'), rise = has('v'), ground = has('p'), sky = has('birds'), glint = has('g');
    if (r.fall) S += '#define MUCH ' + num(r.fall.much || 1) + '\n#define WIND ' + num(r.fall.wind || 0) + '\n' + FALL[r.fall.what] + '\n';
    if (r.slide) S += 'uniform vec4 sl[' + r.slide.length + '];uniform vec2 sw[' + r.slide.length + '];';
    if (r.parts) S += 'uniform vec4 po[' + r.parts.length + '],pm[' + r.parts.length + '];uniform vec2 pp[' + r.parts.length + '];';
    if (sky) S += 'uniform vec4 fk;';
    if (r.tiger) S += tiger(r.tiger);
    if (ground && !snow) S += 'float blown(vec2 P){vec2 k=vec2(n(P*5.+vec2(-t*.8,0.)),n(P*5.+vec2(9.-t*.7,t*.3)))-.5;P+=k*vec2(.05,.03);float a=n(vec2(P.x*7.-t*2.2,P.y*24.))*.45+n(vec2(P.x*17.-t*4.,P.y*56.))*.3+n(vec2(P.x*41.-t*7.5,P.y*120.))*.25;return smoothstep(.42,.8,a)*(.55+.9*n(vec2(P.x*70.-t*13.,P.y*150.)));}';
    S += 'void main(){vec2 q=mr.xy+(at*(1.-sc)+v*sc)*mr.zw,q0=q,P=vec2(q.x*ar,q.y),C=v*px;vec4 M=texture2D(ma,q),N=texture2D(mb,q);' +
      'vec2 off=vec2(0.),fl_=vec2(0.);float lit=0.,g=0.;';
    if (water) S += 'const float hz=' + num(r.h / 100) + ';float flat_=mix(4.8,2.2,clamp((q.y-hz)/max(.05,1.-hz),0.,1.));';
    S += 'for(int i=0;i<' + TOUCHES + ';i++){vec3 c=d[i];if(c.z<0.)continue;c.x*=ar;g+=gust(P,c);' +
      (water ? 'if(M.r>0.){vec2 e=P-c.xy;if(c.y<hz)e.y=P.y-min(.98,2.*hz-c.y);e.y*=flat_;float l=length(e),k=l-c.z*.2,s=sin(k*95.)*exp(-k*k*190.)*exp(-c.z*1.25)*smoothstep(0.,.1,c.z);' +
        'off+=e/max(l,.001)*s*vec2(.015,.0095);lit+=s*(.4-.5*e.y/max(l,.001));}' : '') + '}g=min(g,1.2);';
    if (r.parts) S += 'for(int i=0;i<' + r.parts.length + ';i++){float o=oval(q,po[i].xy,po[i].zw);if(o>0.){vec2 e=(q-pp[i])*vec2(ar,1.);float a=-pm[i].x*o,s=sin(a),k=cos(a);' +
      'e=mat2(k,s,-s,k)*e*(1.-pm[i].w*o);q=pp[i]+e/vec2(ar,1.)-pm[i].yz*o;}}';
    if (water) { // open water is never quite still: small waves, tighter towards the far shore
      var swell = num(r.swell === undefined ? 1 : r.swell);
      S += 'float a1=n(vec2(P.x*9.+t*.35,P.y*(34.+flat_*9.)-t*1.5))-.5,a2=n(vec2(P.x*21.-t*.6,P.y*(70.+flat_*14.)-t*2.4))-.5,a3=sin(P.y*60.*flat_*.4-t*1.1+n(P*3.)*5.);' +
        'off+=vec2(a1*.012+a2*.005,a1*.0042+a3*.0011)*on*' + swell + ';lit+=(a1*.2+a2*.15+a3*.035)*on*' + swell + ';';
      if (r.fall && r.fall.what === 'rain') S += 'if(M.r>.1){vec2 k=vec2(P.x*24.,P.y*24.*flat_*.6),i=floor(k),f=fract(k)-.5;float a=h(i),l=fract(t*.8+a),rr=length(f);float s=smoothstep(.07,0.,abs(rr-l*.45))*(1.-l)*on;lit+=s*.7;off+=f*s*.006;}';
      S += 'off*=M.r*texture2D(ma,q+off).r;lit*=M.r;';
      if (r.flow) S += 'fl_+=' + v2([r.flow[0] * 6, r.flow[1] * 6]) + '*on*M.r;';
    }
    if (r.tiger) S += 'q=beast(q,q0);';
    if (sway) S += 'float wd=(on*.62+g*1.2)*M.g*' + num(r.sa || 1) + ',ph=n(P*5.)*6.3,gw=.5+n(vec2(P.x*2.2-t*.7,P.y*1.5));' + // boughs swing slowly, leaves flutter, gusts pass over
      'off+=vec2(sin(t*1.7+ph)*.0052+(n(P*26.+vec2(-t*3.2,t))-.5)*.0075,sin(t*2.3+ph*1.7)*.0018+(n(P*31.+vec2(t*2.6,-t*2.))-.5)*.0042)*wd*gw;lit+=(n(vec2(P.x*3.-t*.9,P.y*4.))-.5)*.16*wd;';
    if (fog) S += 'fl_+=vec2(.05,-.004)*(.7+.6*n(P*3.))*(on+g)*M.b;';
    if (rise) S += 'fl_+=vec2(.018*sin(P.y*16.+t),-.075)*on*N.b*' + num(r.va || 1) + ';';
    if (ground) S += 'fl_+=' + (snow ? 'vec2(.004,.012)*g' : 'vec2(.034,-.003)*(g+on*.3)') + '*M.a;';
    // what flows is two copies half a cycle apart, so it never jumps
    S += 'vec2 b=q+off;vec3 c;if(dot(fl_,fl_)>0.){float f1=fract(t*.3),f2=fract(t*.3+.5);c=mix(tx(b-fl_*(f2-.5)),tx(b-fl_*(f1-.5)),1.-abs(2.*f1-1.));}else c=tx(b);c*=1.+lit*.5;' +
      'float l=dot(c,vec3(.3,.6,.1));';
    if (r.shade) S += 'c*=1.+' + num(r.shade) + '*on*(smoothstep(.25,.75,n(P*1.7+vec2(-t*.16,t*.04)))-.55)*.34*(1.-smoothstep(.6,.9,l));';
    if (glint) S += 'if(N.g>0.){vec2 k=P*130.,i=floor(k);float a=h(i),s=pow(.5+.5*sin(t*(1.+3.*a)+a*50.),6.)*step(.45,fract(a*7.));vec2 f=fract(k)-.25-.5*vec2(fract(a*31.),fract(a*57.));s*=exp(-dot(f,f)*(18.+50.*fract(a*13.)));' +
      'c+=c*smoothstep(.45,.95,l)*N.g*on*((n(P*38.+t*vec2(.9,1.6))-.42)*.75+s*1.5);}';
    if (fog) S += 'if(M.b>0.){float a=smoothstep(.34,.78,fbm(vec2(P.x*2.4-t*.075,P.y*5.5+t*.012)+fbm(P*3.+t*.03)*.7));c=mix(c,mist,a*M.b*(on+g*.5)*' + num(0.42 * (r.da || 1)) + ');}';
    if (rise) S += 'if(N.b>0.){float a=smoothstep(.3,.75,fbm(vec2(P.x*11.+sin(P.y*9.-t)*.5,P.y*8.+t*1.15)));c=mix(c,smoke,a*N.b*on*' + num(0.5 * (r.va || 1)) + ');}';
    if (r.plume) { // a chimney's puffs, along the line they really take; each point is x, y, half width
      S += '{float a=0.;vec2 A,B,D;float k,s,x;';
      r.plume.slice(1).forEach(function (b, i) {
        var a = r.plume[i], N = r.plume.length - 1;
        S += 'A=' + v2(a) + '*vec2(ar,1.);B=' + v2(b) + '*vec2(ar,1.);D=B-A;k=clamp(dot(P-A,D)/dot(D,D),0.,1.);s=(' + num(i) + '+k)/' + num(N) + ';x=length(P-A-D*k)/(mix(' + num(a[2] / 100) + ',' + num(b[2] / 100) + ',k)*ar);' +
          'x+=(fbm(P*34.-normalize(D)*t*2.6)-.5)*1.5;a=max(a,(1.-smoothstep(.25,1.,x))*(.72+.28*sin(s*22.-t*5.2))*pow(1.-s,.6)*smoothstep(0.,.04,s+.02));';
      });
      S += 'c=mix(c,smoke*(.86+.16*n(P*60.-t)),a*on*.85);}';
    }
    if (r.lamps) r.lamps.forEach(function (o, i) { // a flame's warm light, never quite steady
      S += '{float a=oval(q,' + v2(o) + ',' + v2(o.slice(2)) + ');c+=c*vec3(1.,.66,.28)*a*a*on*(1.1+.5*n(vec2(t*2.3,' + num(i * 9) + '))+.35*n(vec2(t*9.,' + num(i * 5) + ')));}';
    });
    if (r.dial) S += '{vec2 e=(q-' + v2(r.dial) + ')/' + v2(r.dial.slice(2)) + ';float k=fract(t/22.),an=-1.9+k*1.1,l=length(e),x=abs(dot(e,vec2(-sin(an),cos(an))));' + // the shadow of a sundial goes round
      'c*=1.-.34*on*smoothstep(.09+.07*l,.02+.05*l,x)*step(0.,dot(e,vec2(cos(an),sin(an))))*smoothstep(1.,.9,l)*smoothstep(0.,.12,k)*smoothstep(1.,.88,k);}';
    if (sky) S += 'if(fk.w>0.&&N.r>.02&&abs(P.x-fk.x)<fk.z*26.){for(int i=0;i<' + Math.min(7, r.birds.count || 5) + ';i++){float f=float(i),s=fk.z*(.75+.5*h(vec2(f,3.)));' +
      'vec2 e=P-fk.xy-vec2((h(vec2(f,1.))-.5)*30.+sin(t*.4+f)*1.2,(h(vec2(f,2.))-.5)*13.+cos(t*.5+f*2.)*.9)*fk.z;e/=s*1.35;if(abs(e.x)<1.1&&abs(e.y)<1.){' + // two bent wings that beat, now and then a glide
      'float x=abs(e.x),bt=sin(t*(7.+h(vec2(f,5.))*2.)+f*2.)*smoothstep(-.4,.3,sin(t*.7+f)),y=-(bt*.75+.4)*(1.7*x-1.5*x*x)+.12*x;' +
      'float aa=1.2/(px.y*s);c=mix(c,c*.18,smoothstep(.07*(1.1-x)+aa,.02*(1.1-x),abs(e.y-y)-.07*exp(-x*x*120.))*step(x,1.)*N.r*on*.9);}}}';
    if (r.sun) {
      S += '{vec2 e=P-vec2(' + num(r.sun.at[0] / 100) + '*ar,' + num(r.sun.at[1] / 100) + ');float k=length(e),br=.75+.25*sin(t*.7);float s=exp(-k*3.2)*br*.3;';
      if (r.sun.rays) S += 'float an=atan(e.y,e.x);s+=n(vec2(an*7.,t*.13))*n(vec2(an*19.-t*.09,3.))*exp(-k*1.7)*smoothstep(0.,.1,k)*.48;';
      S += 'c+=(1.-c)*vec3(1.,.84,.58)*s*on*' + num(r.sun.much || 0.6) + ';}';
    }
    if (ground && snow) S += 'if(M.a>0.){vec2 k=P*170.,i=floor(k);float a=h(i);if(a>.9){vec2 f=fract(k)-.5;c+=vec3(1.)*pow(.5+.5*sin(t*(.8+2.*fract(a*91.))+a*400.),20.)*exp(-dot(f,f)*22.)*smoothstep(.45,.8,l)*M.a*on*.75;}}';
    if (ground && !snow) S += 'if(M.a>0.||g>.01){float a=blown(P)*min(1.2,(g*.6+on*.5)*M.a);c*=1.-blown(P-vec2(.008,.012))*a*.2;c=mix(c,loose,min(a*.8,.8));}';
    if (r.slide) S += 'for(int i=0;i<' + r.slide.length + ';i++){float ag=sw[i].y;if(ag<0.)continue;vec2 A=sl[i].xy,D=sl[i].zw-A,e=P-A;float L=length(D),W=sw[i].x;vec2 u=D/L;' +
      'float s=dot(e,u)/L;if(s<-.25||s>1.4||abs(dot(e,vec2(-u.y,u.x)))>W*6.)continue;' +
      // loose snow lets go at the top, runs down faster and faster, and throws up a cloud where it lands
      'float x=dot(e,vec2(-u.y,u.x))+(n(vec2(s*5.,float(i)*5.))-.5)*W,F=min(1.05,ag*ag*.1+ag*.07),wd=W*(.4+.9*clamp(s,0.,1.)+.1*ag);' +
      'float env=(1.-smoothstep(.1,1.,abs(x)/wd))*smoothstep(F+.05,F-.08,s)*smoothstep(-.04,.1,s)*(.42+.58*exp(-max(0.,F-s)*5.)),fd=exp(-max(0.,ag-3.2)*.85);' +
      'vec2 k=vec2(x,s*L-min(F,1.)*L*.7)*(6./W)*vec2(1.,.7)+vec2(float(i)*7.,-ag*.9);float tb=fbm(k),tb2=fbm(k+vec2(-.2,-.32));' + // the cloud rolls with the front; lit from above
      'float a=smoothstep(.12,.85,env*(.5+1.1*tb))*.95,gr=smoothstep(.74,.9,n(vec2(x*620.,(s*L-F*L)*430.)));' +
      'a=max(a,gr*smoothstep(.04,.3,env)*.8)*fd*on;c=mix(c,mix(loose,vec3(1.),.25)*(.92+clamp((tb-tb2)*1.3,-.2,.1)),a);}';
    if (r.fall) S += (snow ? 'for(int i=0;i<' + TOUCHES + ';i++){vec3 k=d[i];if(k.z<0.)continue;k.x*=ar;C-=(P-k.xy)*gust(P,k)*330.;}' : '') + 'c=fall(c,C,g);'; // the air round the pointer pushes the flakes aside
    return S + 'gl_FragColor=vec4(c,1.);}';
  }
  /* The tiger: one head turns, nods, blinks and flicks an ear; the water shows the same head upside down. */
  function tiger(k) {
    var R = k.r, e = k.eyes, f = [R[0] / 0.205, R[1] / 0.175], W = [k.water[0], k.water[1]];
    function at(o, m) { return [W[0] + o[0] - k.head[0], W[1] + m * (o[1] - k.head[1])]; }
    function head(c, face, ear, m) {
      return '{float g=oval(q,' + v2(c) + ',' + v2(R) + ');if(g>0.){float s=oval(q,' + v2(face) + ',' + v2([0.1 * f[0], 0.085 * f[1]]) + ');' +
        'q.x-=turn.x*(' + num(0.019 * f[0] / 100) + '*g+' + num(0.011 * f[0] / 100) + '*s);' +
        'q.y-=' + m.toFixed(1) + '*(turn.y*(' + num(0.013 * f[1] / 100) + '*g+' + num(0.009 * f[1] / 100) + '*s)+nod*(' + num(0.024 * f[1] / 100) + '*g+' + num(0.013 * f[1] / 100) + '*s));' +
        'q.x-=ear*' + num(0.011 * f[0] / 100) + '*oval(q,' + v2(ear) + ',' + v2(k.ear.slice(2)) + ');}}';
    }
    return 'vec2 eye(vec2 q,vec2 c,vec2 r){vec2 e=(q-c)/r;q-=turn*r*vec2(.19,.18)*oval(q,c,r*.9);' +
      'if(abs(e.x)<1.){float s=sqrt(1.-e.x*e.x)*r.y,lid=c.y-s+2.*s*blink;if(blink>.02&&q.y>c.y-s&&q.y<lid)q.y=c.y-s-(lid-q.y)*.55;}return q;}' +
      'vec2 beast(vec2 q,vec2 q0){' + head(k.head, k.face, k.ear, 1) +
      e.map(function (o) { return 'q=eye(q,' + v2(o) + ',' + v2(o.slice(2)) + ');'; }).join('') +
      head(W, at(k.face, -1), at(k.ear, -1), -1) + 'return q;}';
  }

  UR.motion(function () {
    var glass = d.createElement('canvas'), gl, programs = {}, photos = {}, ready = null, dead = false, sharp = 1, slow = 0;
    var all = [], stages = [], raf = 0, before = 0;
    var FAST = !w.matchMedia('(hover:hover) and (pointer:fine)').matches; // no pointer: photos start by themselves

    glass.addEventListener('webglcontextlost', function () { dead = true; stages.forEach(function (s) { s.hide(); }); });
    function context() {
      if (gl || dead) return gl;
      gl = w.createImageBitmap && glass.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
      if (!gl) { dead = true; return null; }
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      return gl;
    }
    function program(name, r) { // made once, off the main thread where the browser can
      return programs[name] || (programs[name] = new Promise(function (done, fail) {
        if (!context()) return fail();
        var side = gl.getExtension('KHR_parallel_shader_compile'), p = gl.createProgram();
        [[gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, source(r)]].forEach(function (s) {
          var sh = gl.createShader(s[0]);
          gl.shaderSource(sh, s[1]); gl.compileShader(sh); gl.attachShader(p, sh);
          p.last = sh;
        });
        gl.bindAttribLocation(p, 0, 'p');
        gl.linkProgram(p);
        (function wait() {
          if (dead) return fail();
          if (side && !gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR)) return setTimeout(wait, 30);
          if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('photos.js, ' + name + ': ' + gl.getShaderInfoLog(p.last)); return fail(); }
          var at = {};
          for (var i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { var u = gl.getActiveUniform(p, i).name.replace('[0]', ''); at[u] = gl.getUniformLocation(p, u); }
          gl.useProgram(p);
          gl.uniform1i(at.im, 0); gl.uniform1i(at.ma, 1); gl.uniform1i(at.mb, 2);
          done({ p: p, at: at });
        })();
      }));
    }

    /* The kinds of motion as two small soft pictures. ma: red water, green leaves, blue mist, alpha ground. mb: red sky, green lights, blue smoke. */
    var KINDS = [['w', 's', 'd', 'p'], ['sky', 'g', 'v']];
    function masks(r, ar) {
      var W = 240, H = Math.round(240 / ar), c = d.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), hard = {};
      c.width = W; c.height = H;
      var soft = KINDS.map(function (kinds) {
        var out = new Uint8Array(W * H * 4);
        kinds.forEach(function (kind, ch) {
          if (!r[kind]) return;
          x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
          x.fillStyle = '#fff';
          r[kind].split('|').forEach(function (shape) {
            x.beginPath();
            shape.trim().split(/\s+/).forEach(function (pt) { pt = pt.split(','); x.lineTo(pt[0] / 100 * W, pt[1] / 100 * H); });
            x.fill();
          });
          x.fillStyle = '#000';
          (r.cut ? r.cut.split('|') : []).forEach(function (o) {
            o = o.split(',');
            x.beginPath(); x.ellipse(o[0] / 100 * W, o[1] / 100 * H, o[2] / 100 * W, o[3] / 100 * H, 0, 0, 7); x.fill();
          });
          var px = x.getImageData(0, 0, W, H).data, one = blur(blur(px, 4), 1);
          hard[kind] = one;
          for (var i = 0; i < W * H; i++) out[i * 4 + ch] = one[i];
        });
        return out;
      });
      function blur(px, step) { // a 3 x 3 mean, so a moving part has no hard edge
        var out = new Uint8Array(W * H);
        for (var y = 0; y < H; y++) for (var i = 0; i < W; i++) {
          var sum = 0;
          for (var j = -1; j < 2; j++) for (var k = -1; k < 2; k++) sum += px[(Math.min(H - 1, Math.max(0, y + j)) * W + Math.min(W - 1, Math.max(0, i + k))) * step];
          out[y * W + i] = sum / 9;
        }
        return out;
      }
      return { w: W, h: H, soft: soft, hard: hard, x: x };
    }
    /* The colour of the mist, smoke or loose snow in this photo: the mean of its brighter half there, a little lighter. */
    function colour(m, kind, photo, mr, other, r) {
      var runs = kind === 'p' && !m.hard.p ? r.slide || [] : [];
      if (!m.hard[kind] && !runs.length) return other;
      m.x.fillRect(0, 0, m.w, m.h); // black
      m.x.drawImage(photo, mr[0] * m.w, mr[1] * m.h, mr[2] * m.w, mr[3] * m.h);
      var px = m.x.getImageData(0, 0, m.w, m.h).data, all = [];
      function add(i) { if (px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2]) all.push([px[i * 4], px[i * 4 + 1], px[i * 4 + 2]]); } // black: outside this file
      if (m.hard[kind]) m.hard[kind].forEach(function (a, i) { if (a > 200) add(i); });
      runs.forEach(function (l) { // no area of loose snow is drawn: its colour is that of the slopes it slides on
        for (var k = 0; k <= 20; k++) add(Math.round((l[1] + (l[3] - l[1]) * k / 20) / 100 * (m.h - 1)) * m.w + Math.round((l[0] + (l[2] - l[0]) * k / 20) / 100 * (m.w - 1)));
      });
      if (!all.length) return other;
      all.sort(function (a, b) { return b[0] + b[1] + b[2] - a[0] - a[1] - a[2]; });
      all = all.slice(0, Math.ceil(all.length / 3));
      return [0, 1, 2].map(function (k) { var s = all.reduce(function (n, p) { return n + p[k]; }, 0) / all.length / 255; return s + (1 - s) * 0.22; });
    }
    function texture(unit, wide, high, px) {
      var x = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, x);
      if (px) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, wide, high, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, wide);
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      return x;
    }
    function load(img, r, name, size) { // one photo file on the graphics card, with what goes with it
      var key = name + '-' + size;
      return photos[key] || (photos[key] = Promise.all([program(name, r), img.decode().then(function () { return createImageBitmap(img); })]).then(function (got) {
        var photo = got[1], m = masks(r, r.ar), mr = r.m[size], o = {
          prog: got[0], mr: mr, ratio: photo.width / photo.height, key: key,
          mist: colour(m, 'd', photo, mr, [0.9, 0.92, 0.95]), smoke: colour(m, 'v', photo, mr, [0.92, 0.92, 0.92]), loose: colour(m, 'p', photo, mr, [0.96, 0.97, 1], r)
        };
        o.tex = [texture(0, photo), texture(1, m.w, m.h, m.soft[0]), texture(2, m.w, m.h, m.soft[1])];
        photo.close();
        return o;
      }));
    }
    function forget() { // keep the graphics memory small: the photos in use, and a few more
      var keep = all.map(function (s) { return s.key; }), old = Object.keys(photos).filter(function (k) { return keep.indexOf(k) < 0; });
      old.slice(0, Math.max(0, old.length - 6)).forEach(function (k) {
        photos[k].then(function (o) { o.tex.forEach(function (x) { gl.deleteTexture(x); }); }, function () {});
        delete photos[k];
      });
    }

    function pulse(t, from, every, long) { // 0 to 1 to 0, first at `from` seconds, then again and again
      t = (t - from) % every;
      return t > 0 && t < long ? Math.pow(Math.sin(t / long * Math.PI), 2) : 0;
    }
    /* What one moving part does at t seconds: angle, shift in x and y, growth. */
    function part(p, i, t) {
      var k = p.much || 1, T = p.every || { swing: 3.4, bob: 4.2, twitch: 4.5, nod: 6, breathe: 3.8, drift: 11 }[p.do], a = t * 6.283 / T + i * 1.7;
      switch (p.do) {
        case 'swing': return [0.085 * k * Math.sin(a) * (0.75 + 0.25 * Math.sin(a * 0.31)), 0, 0, 0];
        case 'bob': return [0.014 * k * Math.sin(a * 0.8), 0.0012 * k * Math.sin(a * 0.5), 0.0042 * k * Math.sin(a), 0];
        case 'twitch': return [0.24 * k * (pulse(t, 0.8 + i * 0.7, T, 0.3) - 0.6 * pulse(t, 1.1 + i * 0.7, T, 0.26) + 0.7 * pulse(t, 1.35 + i * 0.7, T, 0.26)), 0, 0, 0];
        case 'nod': return [0.05 * k * pulse(t, 0.7 + i, T, 1.7), 0, 0.006 * k * pulse(t, 0.7 + i, T, 1.7), 0];
        case 'breathe': return [0, 0, 0, 0.022 * k * (0.5 + 0.5 * Math.sin(a))];
        default: return [0.05 * k * Math.sin(a * 0.9), 0.012 * k * Math.sin(a * 0.7), 0.012 * k * Math.sin(a * 1.13 + 1), 0];
      }
    }

    /* One photo on the page. `full` is the screen-wide kind. */
    function Stage(img, full) {
      var canvas = d.createElement('canvas'), pen = canvas.getContext('2d', { alpha: false }), o = null, r = null, turnNow = 0;
      var inside = false, on = 0, born = 0, touches = [], turn = [0, 0], aim = null, last = [0, 0, 0], slides = [];
      var me = { img: img, start: start, stop: stop, hide: hide, stir: stir, draw: draw, key: '' };
      all.push(me);
      canvas.className = 'pl-live';
      canvas.hidden = true;
      canvas.setAttribute('aria-hidden', 'true');
      // another file is showing: the phone was turned, or the search went to another place
      img.addEventListener('load', function () { if (inside && me.key !== file().join('-')) { hide(); start(); } });

      function file() { return (/\/plans\/([a-z-]+)-(wide|tall|card|small)\./.exec(img.currentSrc || img.src) || ['', '', '']).slice(1); }
      function start() {
        var f = file();
        inside = true;
        if (dead || !UR.scenes[f[0]]) return;
        if (o) return run();
        if (me.key === f.join('-')) return; // on its way
        r = UR.scenes[f[0]];
        me.key = f.join('-');
        var mine = ++turnNow;
        load(img, r, f[0], f[1]).then(function (got) {
          if (mine !== turnNow || dead) return;
          o = got;
          born = performance.now();
          slides = (r.slide || []).map(function (s, i) { return born + 700 + i * 1900; }); // when each slide lets go next
          if (stages.indexOf(me) < 0) stages.push(me);
          img.after(canvas);
          run();
        }).catch(function () { if (mine === turnNow) me.key = ''; }); // no photo or no WebGL: nothing to bring alive
      }
      function stop() { inside = false; aim = null; if (!o) hide(); }
      function hide() {
        inside = false; turnNow++; o = null; me.key = '';
        canvas.hidden = true;
        on = 0; touches = []; turn = [0, 0]; aim = null;
        stages = stages.filter(function (s) { return s !== me; });
        forget();
      }
      function cover() { // object-fit: cover, as the share of the photo that shows on each axis
        var c = img.offsetWidth / img.offsetHeight;
        return c > o.ratio ? [1, o.ratio / c] : [c / o.ratio, 1];
      }
      function place() { return getComputedStyle(img).objectPosition.split(' ').map(function (p) { return parseFloat(p) / 100; }); }
      function stir(e) { // a pointer or a finger: rings, a gust, and the snow above it lets go
        if (!o || !inside) return;
        var b = img.getBoundingClientRect(), s = cover(), at = place(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
        var qx = o.mr[0] + (at[0] * (1 - s[0]) + x * s[0]) * o.mr[2], qy = o.mr[1] + (at[1] * (1 - s[1]) + y * s[1]) * o.mr[3];
        if (r.tiger) aim = [Math.max(-1, Math.min(1, (qx - r.tiger.head[0] / 100) * 5)), Math.max(-1, Math.min(1, (qy - r.tiger.head[1] / 100) * 3))];
        if (e.type === 'pointermove' && (Math.hypot(e.clientX - last[0], e.clientY - last[1]) < 24 || e.timeStamp - last[2] < 150)) return;
        last = [e.clientX, e.clientY, e.timeStamp];
        var now = performance.now();
        touches.push([qx, qy, now]);
        if (touches.length > TOUCHES) touches.shift();
        (r.slide || []).forEach(function (l, i) {
          var ax = l[0] / 100 * r.ar, ay = l[1] / 100, bx = l[2] / 100 * r.ar - ax, by = l[3] / 100 - ay, k = Math.max(0, Math.min(1, ((qx * r.ar - ax) * bx + (qy - ay) * by) / (bx * bx + by * by)));
          if (Math.hypot(qx * r.ar - ax - k * bx, qy - ay - k * by) < 0.07 && slides[i] > now) slides[i] = now;
        });
      }
      function draw(now, dt) {
        var t = (now - born) / 1000 % 900, at = o.prog.at, i;
        on += ((inside ? 1 : 0) - on) * (1 - Math.exp(-dt * (inside ? 1.8 : 3.5)));
        touches = touches.filter(function (p) { return now - p[2] < LIFE * 1000; });
        if (!inside && on < 0.01) return hide();
        // nobody is pointing: the tiger looks about by itself
        var to = !inside ? [0, 0] : aim || [Math.sin(t * 0.8) * 0.8 + Math.sin(t * 0.21) * 0.3, Math.sin(t * 0.37) * 0.45];
        for (i = 0; i < 2; i++) turn[i] += (to[i] - turn[i]) * (1 - Math.exp(-dt * 3));
        var bw = img.offsetWidth, bh = img.offsetHeight;
        if (!bw || !bh) return hide();
        var k = Math.min(w.devicePixelRatio || 1, full ? 1.5 : 2, Math.sqrt((full ? 1.5e6 : 6e5) / (bw * bh))) * sharp, cw = Math.max(2, Math.round(bw * k)), ch = Math.max(2, Math.round(bh * k));
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
        if (glass.width < cw || glass.height < ch) { glass.width = Math.max(glass.width, cw); glass.height = Math.max(glass.height, ch); }
        canvas.style.cssText = 'left:' + (full ? 0 : img.offsetLeft) + 'px;top:' + (full ? 0 : img.offsetTop) + 'px;width:' + bw + 'px;height:' + bh + 'px;transform:' + getComputedStyle(img).transform;

        gl.viewport(0, 0, cw, ch);
        gl.useProgram(o.prog.p);
        o.tex.forEach(function (x, u) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, x); });
        gl.uniform4fv(at.mr, o.mr);
        gl.uniform2fv(at.sc, cover()); gl.uniform2fv(at.at, place());
        gl.uniform2f(at.px, bw, bh);
        gl.uniform1f(at.on, on); gl.uniform1f(at.t, t); gl.uniform1f(at.ar, r.ar);
        ['mist', 'smoke', 'loose'].forEach(function (c) { gl.uniform3fv(at[c] || null, o[c]); });
        var list = new Float32Array(TOUCHES * 3).fill(-1);
        touches.forEach(function (p, j) { list.set([p[0], p[1], Math.max(0, now - p[2]) / 1000], j * 3); });
        gl.uniform3fv(at.d, list);
        if (r.tiger) {
          gl.uniform2fv(at.turn, [turn[0] * on, turn[1] * on]);
          gl.uniform1f(at.nod, on * pulse(t, 0.9, 7.5, 1.3));
          gl.uniform1f(at.blink, on * Math.min(1, 1.3 * (pulse(t, 2.2, 4.3, 0.42) + pulse(t, 7, 12.9, 0.28))));
          gl.uniform1f(at.ear, on * (pulse(t, 1.6, 5.3, 0.22) - pulse(t, 1.82, 5.3, 0.2)));
        }
        if (r.parts) {
          var where = [], pivot = [], how = [];
          r.parts.forEach(function (p, j) {
            var m = part(p, j, t).map(function (x) { return x * on; }), v = p.pivot || p.at;
            where.push(p.at[0] / 100, p.at[1] / 100, p.r[0] / 100, p.r[1] / 100); pivot.push(v[0] / 100, v[1] / 100); how.push(m[0], m[1], m[2], m[3]);
          });
          gl.uniform4fv(at.po, where); gl.uniform2fv(at.pp, pivot); gl.uniform4fv(at.pm, how);
        }
        if (r.slide) {
          var line = [], run_ = [];
          r.slide.forEach(function (s, j) {
            var age = (now - slides[j]) / 1000;
            if (age > SLIDE) { slides[j] = now + 1500 + 1000 * ((j * 2.3 + t) % 4); age = -1; }
            line.push(s[0] / 100 * r.ar, s[1] / 100, s[2] / 100 * r.ar, s[3] / 100);
            run_.push((s[4] || 2) / 100 * r.ar, age < 0 ? -1 : age);
          });
          gl.uniform4fv(at.sl, line); gl.uniform2fv(at.sw, run_);
        }
        if (r.birds) { // across what is showing, then a while of empty sky
          var B = r.birds, c = (t + 2) % 26 / 15, z = 0.011 * (B.size || 0.7), x0 = o.mr[0] * r.ar - z * 20, x1 = (o.mr[0] + o.mr[2]) * r.ar + z * 20;
          gl.uniform4f(at.fk, B.dir < 0 ? x1 + (x0 - x1) * c : x0 + (x1 - x0) * c, B.y / 100 + Math.sin(c * 5) * 0.012, z, c < 1 ? 1 : 0);
        }
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        pen.drawImage(glass, 0, glass.height - ch, cw, ch, 0, 0, cw, ch);
        canvas.hidden = false;
      }
      return me;
    }

    function run() { if (!raf) { before = 0; raf = requestAnimationFrame(frame); } }
    function frame(now) {
      raf = 0;
      if (dead || !stages.length) return;
      var gap = before ? now - before : 16;
      before = now;
      // a slow phone gets a softer picture, not a jerky one
      slow = gap > 200 ? slow : slow * 0.95 + gap * 0.05;
      if (slow > 25 && sharp > 0.5) { sharp *= 0.85; slow = 16; }
      stages.slice().forEach(function (s) { s.draw(now, Math.min(0.05, gap / 1000)); });
      raf = requestAnimationFrame(frame);
    }

    /* ---- when each one plays ---- */
    var watched = [];
    function watch(eye, el) { eye.observe(el); watched.push([eye, el]); }
    function go() {
      var scene = d.querySelector('.pl-scene img');
      if (scene) {
        // the photo is fixed behind the page: it is in sight while the words over it are, or, where nothing covers it, its whole block
        var over = scene.closest('.hm-hero') || (d.querySelector('.pl-paper') ? d.querySelector('.pl-hero') : d.querySelector('.pl-over')), big = Stage(scene, true);
        watch(new IntersectionObserver(function (l) { if (l[l.length - 1].isIntersecting) big.start(); else big.hide(); }), over);
        ['pointermove', 'pointerdown'].forEach(function (k) { over.addEventListener(k, function (e) { if (!e.target.closest('.pl-card')) big.stir(e); }, { passive: true }); });
      }
      var cards = new Map(), seen = new IntersectionObserver(function (l) {
        l.forEach(function (e) { var s = cards.get(e.target); if (e.isIntersecting && e.intersectionRatio >= 0.3) s.start(); else if (!e.isIntersecting) s.hide(); });
      }, { threshold: [0, 0.3] });
      d.querySelectorAll('.pl-card a').forEach(function (a) {
        var img = a.querySelector('img'), s = Stage(img, false);
        a.addEventListener('pointermove', s.stir, { passive: true });
        a.addEventListener('pointerdown', s.stir, { passive: true });
        if (FAST) { cards.set(img, s); watch(seen, img); return; }
        a.addEventListener('pointerenter', s.start);
        a.addEventListener('pointerleave', s.stop);
      });
    }
    if (d.documentElement.hasAttribute('data-intro')) d.addEventListener('ur:intro-end', go, { once: true });
    else go();
    // the still photo is what travels to the next page
    w.addEventListener('pageswap', function () { stages.slice().forEach(function (s) { s.hide(); }); });
    w.addEventListener('pageshow', function (e) { // back to a page the browser had kept: look again at what is in sight
      if (e.persisted) watched.forEach(function (o) { o[0].unobserve(o[1]); o[0].observe(o[1]); });
    });
  });
});
