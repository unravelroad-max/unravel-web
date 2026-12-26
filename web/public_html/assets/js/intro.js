/* Unraveled Road: the intro. A drive out of a dark tunnel into a snow valley, then the scene drops away to
   show the page. Plain JavaScript, no libraries (not anime.js).

   This file is fetched only when the intro is going to play: intro-gate.js, in <head>, decides that, puts the
   dark cover up (html[data-intro=wait], styled by intro.css) and adds this script to the page. The overlay's
   HTML is private_lib/partials/intro.php. A page opts in with 'intro' => true in ur_page_start().

   html[data-intro] is "wait" (covered, this script not here yet: the gate's), then "play" (this script's),
   then "out" (sliding away), then removed. When it is removed, by this script or by the gate, the event
   ur:intro-end fires on document.

   First the scene (the old site's loader/sceneMarkup.ts and loader/scene.ts, types removed, nothing else
   changed), then the player (the old loader/Loader.tsx). */
(function () {
  'use strict';

  // The intro's SVG, as one string: createScene() puts it in the page and draws into the empty elements.
  // The car and its paint (ids l6paint to l6clip, and the l6car group) are the founder-approved drawing
  // from the v6 mockup, unchanged. The viewBox is set by resize() to match the screen. Where the SVG sits and
  // the typeface of the speed-limit sign are in intro.css.
  const SCENE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" focusable="false">
        <defs>
          <radialGradient id="l6lampg"><stop offset="0" stop-color="#ffe9b0" stop-opacity=".95"/><stop offset=".25" stop-color="#ffd27a" stop-opacity=".45"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
          <radialGradient id="l6pool"><stop offset="0" stop-color="#ffd98a" stop-opacity=".22"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
          <radialGradient id="l6beam"><stop offset="0" stop-color="#fff3c4" stop-opacity=".42"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></radialGradient>
          <!-- paint: bright shoulder, darker lower body -->
          <linearGradient id="l6paint" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#f3f78a"/><stop offset=".3" stop-color="#dfe92b"/><stop offset=".62" stop-color="#c6d11a"/><stop offset="1" stop-color="#8d970f"/></linearGradient>
          <linearGradient id="l6round" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset=".12" stop-color="#000" stop-opacity="0"/>
            <stop offset=".88" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient>
          <linearGradient id="l6glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a4162"/><stop offset=".5" stop-color="#101b2c"/><stop offset="1" stop-color="#070c14"/></linearGradient>
          <linearGradient id="l6tyre" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#040405"/><stop offset=".5" stop-color="#202327"/><stop offset="1" stop-color="#040405"/></linearGradient>
          <linearGradient id="l6black" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2f34"/><stop offset="1" stop-color="#0c0d0f"/></linearGradient>
          <radialGradient id="l6spare"><stop offset=".55" stop-color="#17191c"/><stop offset=".8" stop-color="#2a2d32"/><stop offset="1" stop-color="#060607"/></radialGradient>
          <radialGradient id="l6rim" cx=".4" cy=".35"><stop offset="0" stop-color="#eef1f5"/><stop offset=".6" stop-color="#9299a3"/><stop offset="1" stop-color="#4c525b"/></radialGradient>
          <linearGradient id="l6tail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a6a"/><stop offset=".5" stop-color="#ff2a2a"/><stop offset="1" stop-color="#a80f0f"/></linearGradient>
          <linearGradient id="l6duffel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ea7a3a"/><stop offset="1" stop-color="#9c3d16"/></linearGradient>
          <linearGradient id="l6tent" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d8399"/><stop offset="1" stop-color="#394757"/></linearGradient>
          <radialGradient id="l6mat" cx=".4" cy=".35"><stop offset="0" stop-color="#5fae80"/><stop offset="1" stop-color="#2a5a40"/></radialGradient>
          <linearGradient id="l6can" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d43a2f"/><stop offset=".5" stop-color="#b3261e"/><stop offset="1" stop-color="#7a140f"/></linearGradient>
          <linearGradient id="l6chair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a9a4c"/><stop offset="1" stop-color="#4d5a26"/></linearGradient>
          <linearGradient id="l6sheen" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#fff8d8" stop-opacity="0"/><stop offset=".5" stop-color="#fff8d8" stop-opacity=".5"/><stop offset="1" stop-color="#fff8d8" stop-opacity="0"/></linearGradient>
          <filter id="l6blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>
          <filter id="l6soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
          <path id="l6bodyshape" d="M-114 -38 Q-114 -30 -106 -30 L106 -30 Q114 -30 114 -38 L114 -118 Q114 -126 108 -128 L100 -196 Q99 -206 90 -206 L-90 -206 Q-99 -206 -100 -196 L-108 -128 Q-114 -126 -114 -118 Z"/>
          <clipPath id="l6clip"><use href="#l6bodyshape"/></clipPath>
          <linearGradient id="l6day" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#071d49"/><stop offset=".55" stop-color="#11478f"/><stop offset="1" stop-color="#4f8fd0"/></linearGradient>
          <linearGradient id="l6snowm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d3e2f0"/></linearGradient>
          <linearGradient id="l6shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a3bcd9"/><stop offset="1" stop-color="#6f8db1"/></linearGradient>
          <linearGradient id="l6snowg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfd4e8"/><stop offset=".5" stop-color="#eef5fb"/><stop offset="1" stop-color="#ffffff"/></linearGradient>
          <linearGradient id="l6droad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#46586e"/><stop offset=".12" stop-color="#1c232c"/><stop offset="1" stop-color="#0e1115"/></linearGradient>
          <linearGradient id="l6wet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcebfa" stop-opacity=".5"/><stop offset=".35" stop-color="#dcebfa" stop-opacity="0"/></linearGradient>
          <radialGradient id="l6cloud"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#ffffff" stop-opacity=".92"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
          <radialGradient id="l6wallg" gradientUnits="userSpaceOnUse" cx="500" cy="210" r="720"><stop offset="0" stop-color="#030405"/><stop offset=".5" stop-color="#0c0e11"/><stop offset="1" stop-color="#191c20"/></radialGradient>
          <linearGradient id="l6floorg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c0d0f"/><stop offset="1" stop-color="#24262a"/></linearGradient>
          <radialGradient id="l6pg"><stop offset="0" stop-color="#ffffff" stop-opacity=".9"/><stop offset=".35" stop-color="#dff0ff" stop-opacity=".35"/><stop offset="1" stop-color="#dff0ff" stop-opacity="0"/></radialGradient>
          <!-- things the frame loop places with <use>: drawn at depth 1, base or centre at 0,0 -->
          <g id="l6tree">
            <rect x="-2" y="-14" width="4" height="14" fill="#3b2a1e"/>
            <path d="M-18.5 -12L0 -62L18.5 -12ZM-14.8 -40L0 -84L14.8 -40ZM-10.4 -66L0 -100L10.4 -66Z" fill="#17352a"/>
            <path d="M-9.3 -42L0 -62L9.3 -42ZM-7.4 -68L0 -84L7.4 -68ZM-5.2 -83L0 -100L5.2 -83Z" fill="#f4f8fc" opacity=".92"/>
          </g>
          <g id="l6lamp"><circle r="80" fill="url(#l6lampg)"/><circle r="7" fill="#fff6d8"/></g>
          <ellipse id="l6poolu" rx="300" ry="34" fill="url(#l6pool)"/>
          <g id="l6sign">
            <circle r="44" fill="#eef1f4"/><circle r="37" fill="none" stroke="#d21f1f" stroke-width="11"/>
            <text y="13" text-anchor="middle" font-size="37" font-weight="700" fill="#14160a">40</text>
          </g>
        </defs>

        <!-- OUTSIDE: sky, mountain, valley and wet road, seen through the tunnel mouth and after the exit -->
        <g id="l6out"></g>
        <g id="l6trees"></g>
        <!-- TUNNEL: dark wall with a hole for the mouth, ribs, floor, wall strips, LED rows, lamps and signs -->
        <g id="l6tun">
          <path id="l6wall" fill="url(#l6wallg)" fill-rule="evenodd"/>
          <path id="l6ribs" fill="#262a30" fill-rule="evenodd"/>
          <path id="l6floor" fill="url(#l6floorg)"/>
          <path id="l6edge" fill="#b9bcc2" opacity=".55"/>
          <path id="l6strip" fill="#d8b84a" opacity=".3"/>
          <path id="l6wash" fill="#dfe9f3" opacity=".05"/>
          <path id="l6ledg" fill="#bcd8ff" opacity=".2"/>
          <path id="l6led" fill="#f6faff"/>
          <g id="l6props"></g>
          <circle id="l6pglow" fill="url(#l6pg)"/>
        </g>
        <path id="l6dash" fill="#f1f3f5"/>

        <!-- boxy 4x4 seen from behind; ground line is y=0 -->
        <g id="l6car">
          <ellipse cx="0" cy="-70" rx="340" ry="80" fill="url(#l6beam)" class="l6night"/>
          <ellipse cx="0" cy="4" rx="150" ry="18" fill="#000" opacity=".75" filter="url(#l6blur)"/>
          <ellipse cx="-100" cy="16" rx="46" ry="8" fill="#ff2a2a" opacity=".28" filter="url(#l6blur)" class="l6night"/>
          <ellipse cx="100" cy="16" rx="46" ry="8" fill="#ff2a2a" opacity=".28" filter="url(#l6blur)" class="l6night"/>

          <!-- tyres, mud flaps -->
          <rect x="-127" y="-58" width="43" height="58" rx="10" fill="url(#l6tyre)"/><rect x="84" y="-58" width="43" height="58" rx="10" fill="url(#l6tyre)"/>
          <path d="M-123 -46h35M-123 -36h35M-123 -26h35M-123 -16h35M-123 -6h35M88 -46h35M88 -36h35M88 -26h35M88 -16h35M88 -6h35" stroke="#000" stroke-width="2.5" opacity=".7"/>
          <rect x="-125" y="-30" width="39" height="22" rx="2" fill="#0a0b0c" opacity=".9"/><rect x="86" y="-30" width="39" height="22" rx="2" fill="#0a0b0c" opacity=".9"/>

          <!-- painted body -->
          <use href="#l6bodyshape" fill="url(#l6paint)"/>
          <use href="#l6bodyshape" fill="url(#l6round)"/>
          <rect x="-111" y="-128" width="222" height="3" rx="1.5" fill="#fff" opacity=".55"/>
          <rect x="-92" y="-122" width="184" height="86" rx="7" fill="none" stroke="#7f8a0d" stroke-width="1.6" opacity=".9"/>
          <rect x="-91" y="-121" width="182" height="2" fill="#fff" opacity=".25"/>
          <rect x="82" y="-112" width="8" height="12" rx="2" fill="#15171a"/><rect x="82" y="-62" width="8" height="12" rx="2" fill="#15171a"/>
          <rect x="-88" y="-90" width="18" height="7" rx="2.5" fill="#15171a"/>
          <text x="64" y="-44" font-size="9" font-weight="700" fill="#14160a" opacity=".75" font-family="system-ui,sans-serif">4x4</text>

          <!-- glass -->
          <path d="M-88 -136 L-82 -186 Q-81 -192 -74 -192 L74 -192 Q81 -192 82 -186 L88 -136 Q88 -131 83 -131 L-83 -131 Q-88 -131 -88 -136 Z" fill="url(#l6glass)" stroke="#090b0d" stroke-width="3"/>
          <rect x="-58" y="-172" width="30" height="34" rx="9" fill="#04070b" opacity=".8"/><rect x="28" y="-172" width="30" height="34" rx="9" fill="#04070b" opacity=".8"/>
          <path d="M-72 -188 L-30 -188 L-54 -134 L-84 -134 Z" fill="#fff" opacity=".10"/>
          <path d="M-18 -188 L-6 -188 L-30 -134 L-42 -134 Z" fill="#fff" opacity=".06"/>
          <rect x="-20" y="-190" width="40" height="4" rx="2" fill="#ff4b4b"/>
          <path d="M22 -133 L64 -152" stroke="#090b0d" stroke-width="3" stroke-linecap="round"/>

          <!-- the light that sweeps down the body under each lamp -->
          <g clip-path="url(#l6clip)"><rect id="l6sheenr" x="-130" y="-400" width="260" height="120" fill="url(#l6sheen)" opacity="0"/></g>

          <!-- black roof, mirrors, antenna -->
          <rect x="-98" y="-212" width="196" height="13" rx="6" fill="url(#l6black)"/>
          <rect x="-135" y="-152" width="21" height="15" rx="4" fill="url(#l6black)"/><rect x="114" y="-152" width="21" height="15" rx="4" fill="url(#l6black)"/>
          <path d="M84 -210 L96 -268" stroke="#15171a" stroke-width="1.6" stroke-linecap="round"/>

          <!-- tail lights with glow -->
          <rect x="-116" y="-116" width="22" height="50" rx="6" fill="#ff2a2a" opacity=".55" filter="url(#l6blur)"/>
          <rect x="94" y="-116" width="22" height="50" rx="6" fill="#ff2a2a" opacity=".55" filter="url(#l6blur)"/>
          <rect x="-111" y="-114" width="15" height="46" rx="4.5" fill="url(#l6tail)" stroke="#5a0808" stroke-width="1"/>
          <rect x="96" y="-114" width="15" height="46" rx="4.5" fill="url(#l6tail)" stroke="#5a0808" stroke-width="1"/>
          <rect x="-108" y="-110" width="4" height="20" rx="2" fill="#fff" opacity=".45"/><rect x="99" y="-110" width="4" height="20" rx="2" fill="#fff" opacity=".45"/>

          <!-- fender flares, bumper, plate, reflectors, tow hook, exhaust -->
          <rect x="-131" y="-73" width="51" height="19" rx="8" fill="url(#l6black)"/><rect x="80" y="-73" width="51" height="19" rx="8" fill="url(#l6black)"/>
          <rect x="-123" y="-55" width="246" height="27" rx="7" fill="url(#l6black)"/>
          <rect x="-118" y="-53" width="236" height="2" rx="1" fill="#fff" opacity=".14"/>
          <rect x="-112" y="-46" width="22" height="6" rx="2" fill="#d21f1f"/><rect x="90" y="-46" width="22" height="6" rx="2" fill="#d21f1f"/>
          <rect x="-29" y="-51" width="58" height="17" rx="2.5" fill="#f2f5f9" stroke="#9aa0a8" stroke-width="1"/>
          <path d="M-22 -42h10M-8 -42h6M2 -42h8M14 -42h8" stroke="#1b1e22" stroke-width="5"/>
          <rect x="-6" y="-31" width="12" height="8" rx="2" fill="#b3261e"/>
          <ellipse cx="72" cy="-27" rx="7" ry="4" fill="#aab0b8"/><ellipse cx="72" cy="-27" rx="4" ry="2.2" fill="#15171a"/>

          <!-- spare wheel on the tailgate -->
          <circle cx="0" cy="-84" r="50" fill="#000" opacity=".35" filter="url(#l6soft)"/>
          <circle cx="0" cy="-86" r="46" fill="url(#l6spare)"/>
          <circle cx="0" cy="-86" r="42.5" fill="none" stroke="#000" stroke-width="5" stroke-dasharray="4 5" opacity=".7"/>
          <circle cx="0" cy="-86" r="33" fill="none" stroke="#33373c" stroke-width="1.5"/>
          <circle cx="0" cy="-86" r="25" fill="url(#l6rim)"/>
          <g fill="#23272c"><circle cx="0" cy="-102" r="5"/><circle cx="15.2" cy="-91" r="5"/><circle cx="9.4" cy="-73" r="5"/><circle cx="-9.4" cy="-73" r="5"/><circle cx="-15.2" cy="-91" r="5"/></g>
          <circle cx="0" cy="-86" r="7" fill="#1b1e22"/><circle cx="0" cy="-86" r="3" fill="#d6e11c"/>
          <path d="M-40 -108 A46 46 0 0 1 -12 -130" stroke="#fff" stroke-width="2.5" fill="none" opacity=".28" stroke-linecap="round"/>

          <!-- roof rack -->
          <rect x="-102" y="-219" width="204" height="6" rx="3" fill="#454a51"/>
          <rect x="-102" y="-219" width="204" height="2" rx="1" fill="#fff" opacity=".25"/>
          <rect x="-94" y="-214" width="6" height="6" fill="#2f3338"/><rect x="88" y="-214" width="6" height="6" fill="#2f3338"/>

          <!-- load: duffel, tent bag, mat roll, jerry can, camp-chair bag, bungee cords -->
          <rect x="-98" y="-261" width="100" height="42" rx="16" fill="url(#l6duffel)"/>
          <rect x="-90" y="-258" width="84" height="5" rx="2.5" fill="#fff" opacity=".22"/>
          <rect x="-74" y="-261" width="7" height="42" fill="#4a1e0c"/><rect x="-24" y="-261" width="7" height="42" fill="#4a1e0c"/>
          <rect x="-76" y="-244" width="11" height="8" rx="1.5" fill="#b9bec6"/><rect x="-26" y="-244" width="11" height="8" rx="1.5" fill="#b9bec6"/>
          <rect x="-88" y="-279" width="78" height="20" rx="10" fill="url(#l6tent)"/>
          <rect x="-80" y="-277" width="62" height="3.5" rx="1.75" fill="#fff" opacity=".22"/>
          <circle cx="30" cy="-241" r="22" fill="url(#l6mat)"/>
          <path d="M30 -241 m-4 0 a4 4 0 1 1 8 0 a8 8 0 1 1 -16 0 a12 12 0 1 1 24 0 a16 16 0 1 1 -32 0" fill="none" stroke="#1f4631" stroke-width="2.2"/>
          <rect x="62" y="-261" width="34" height="42" rx="4.5" fill="url(#l6can)"/>
          <path d="M67 -256 L91 -224 M91 -256 L67 -224" stroke="#6e120d" stroke-width="3" stroke-linecap="round"/>
          <rect x="72" y="-268" width="13" height="8" rx="2" fill="#6e120d"/><rect x="64" y="-259" width="3" height="38" rx="1.5" fill="#fff" opacity=".25"/>
          <rect x="6" y="-277" width="92" height="14" rx="7" fill="url(#l6chair)"/>
          <rect x="12" y="-275" width="78" height="3" rx="1.5" fill="#fff" opacity=".2"/>
          <path d="M-100 -216 Q-46 -300 6 -218 M10 -218 Q52 -298 98 -218" stroke="#f1e9c8" stroke-width="1.8" fill="none" opacity=".7"/>
        </g>
        <rect id="l6flash" fill="#fff" opacity="0"/>
      </svg>`;


  // The intro scene: a pseudo-3D road drawn into one SVG, ported from the v6 mockup.
  // World units are the mockup's. The camera sits on the centre line, K above the road, looking along it.
  // A point X sideways, Y up and z deep lands on screen at (cx + X/z, h0 + (K - Y)/z).

  const K = 350; // camera height
  const V = 8; // road speed, depth units a second
  const TE = 2.9; // second the camera leaves the tunnel
  const ZS = 1 + V * TE; // how far ahead the tunnel mouth is at the start
  const S = 1.7; // car size
  const XO = -235; // the car's lane, left of the centre line
  // Tunnel cross-section: road half-width, wall half-width, straight wall height, corner rise and corner width.
  const RW = 520;
  const TW = 620;
  const TS = 430;
  const TR = 250;
  const TC = 300;
  const LEDS = [[556, 585], [318, 676]]; // the LED rows: one in the rounded corner, one on the roof
  const LAMP = [110, 672]; // the warm roof lamps
  const FAR = 130; // deep enough to count as the vanishing point

  /** Second the scene is over and the overlay should drop away. */
  const T_END = 4.8;


  /**
   * Fits the scene to a screen. On a wide screen the scene needs a box 620 wide and 560 tall and gets the
   * mockup's framing. A tall screen cannot give the car, the tunnel and both lanes that much width without
   * leaving the car small in the middle of an empty screen, so the box narrows, down to 440 on a phone: the
   * cruising car (372 from its left mirror to the vanishing point, wheels 280 below it) fills the width, the
   * vanishing point moves right to make room for it, and the right-hand lane is cropped. The spare height is
   * shared between tunnel roof (or sky) and road.
   */
  function layout(vw, vh) {
    const box = Math.min(620, Math.max(440, (620 * vw) / vh));
    const u = Math.min(vw / box, vh / 560);
    const w = vw / u;
    const h = vh / u;
    const h0 = 210 + (h - 560) * 0.65;
    return { w, h, cx: Math.max(w / 2, 376), h0, zn: Math.min(0.5, K / (h - h0)), u };
  }

  // The mountain, in its own box: x from -1 to 1 across, y from 0 at the valley floor to 1 at the summit.
  const SKYLINE = [
    [-1.15, 0], [-1.15, 0.4], [-0.97, 0.5], [-0.86, 0.47], [-0.74, 0.61], [-0.63, 0.57], [-0.51, 0.73], [-0.42, 0.7],
    [-0.3, 0.85], [-0.2, 0.82], [-0.1, 0.95], [-0.03, 0.97], [0, 1], [0.07, 0.94], [0.15, 0.9], [0.22, 0.8], [0.32, 0.77],
    [0.4, 0.66], [0.5, 0.63], [0.6, 0.52], [0.72, 0.5], [0.82, 0.4], [0.95, 0.38], [1.15, 0.28], [1.15, 0],
  ];
  // Faces turned away from the light, each to the right of a ridge.
  const SHADES = [
    [[0, 1], [0.07, 0.94], [0.15, 0.9], [0.22, 0.8], [0.32, 0.77], [0.4, 0.66], [0.5, 0.63], [0.6, 0.52], [0.72, 0.5], [0.82, 0.4], [0.95, 0.38], [1.15, 0.28], [1.15, 0], [0.34, 0], [0.28, 0.16], [0.17, 0.3], [0.19, 0.46], [0.08, 0.62], [0.1, 0.78], [0.02, 0.9]],
    [[-0.3, 0.85], [-0.2, 0.82], [-0.17, 0.66], [-0.2, 0.5], [-0.12, 0.3], [-0.13, 0.14], [-0.08, 0], [-0.26, 0], [-0.27, 0.16], [-0.24, 0.34], [-0.31, 0.52], [-0.27, 0.7]],
    [[-0.74, 0.61], [-0.63, 0.57], [-0.6, 0.42], [-0.63, 0.28], [-0.56, 0.12], [-0.55, 0], [-0.7, 0], [-0.71, 0.18], [-0.68, 0.34], [-0.75, 0.46]],
  ];
  // The cloud lying on the left-hand ridge: centre x, centre y, half-width, half-height.
  const CLOUD = [
    [-0.78, 0.57, 0.15, 0.06], [-0.63, 0.63, 0.18, 0.08], [-0.48, 0.71, 0.2, 0.09], [-0.34, 0.78, 0.16, 0.07],
    [-0.23, 0.83, 0.12, 0.05], [-0.55, 0.73, 0.1, 0.05],
  ];

  const r = (n) => Math.round(n * 100) / 100;
  const mod = (n, m) => ((n % m) + m) % m;
  const seg = (t, a, b) => Math.min(Math.max((t - a) / (b - a), 0), 1);
  const rnd = (i) => mod(Math.sin(i * 127.1) * 43758.5453, 1); // the same "random" numbers every time
  /** Height of the mountain skyline at x. */
  function ridgeAt(a) {
    let i = 2;
    while (i < SKYLINE.length - 2 && SKYLINE[i][0] < a) i++;
    const [a0, b0] = SKYLINE[i - 1];
    const [a1, b1] = SKYLINE[i];
    return b0 + ((b1 - b0) * (a - a0)) / (a1 - a0);
  }

  /** Puts the scene in `host` (which it fills) and returns how to size it and how to draw second `t`. */
  function createScene(host) {
    host.innerHTML = SCENE_SVG;
    const svg = host.firstElementChild;
    const el = (id) => svg.querySelector('#l6' + id);
    const out = el('out');
    const trees = el('trees');
    const tun = el('tun');
    const wall = el('wall');
    const ribs = el('ribs');
    const floor = el('floor');
    const edge = el('edge');
    const strip = el('strip');
    const wash = el('wash');
    const ledGlow = el('ledg');
    const led = el('led');
    const props = el('props');
    const mouthGlow = el('pglow');
    const dash = el('dash');
    const car = el('car');
    const sheen = el('sheenr');
    const flash = el('flash');
    const wallGrad = el('wallg');
    const night = svg.querySelectorAll('.l6night');

    let L = layout(1000, 560);
    let hadTrees = false;

    const px = (X, z) => r(L.cx + X / z);
    const py = (Y, z) => r(L.h0 + (K - Y) / z);
    // A strip between two points of the cross-section, running from depth n to depth f. `both` mirrors it.
    const band = (X1, Y1, X2, Y2, n, f) =>
      `M${px(X1, n)} ${py(Y1, n)}L${px(X2, n)} ${py(Y2, n)}L${px(X2, f)} ${py(Y2, f)}L${px(X1, f)} ${py(Y1, f)}Z`;
    const both = (X1, Y1, X2, Y2, n, f) =>
      band(X1, Y1, X2, Y2, n, f) + band(-X1, Y1, -X2, Y2, n, f);
    // The tunnel's outline at depth z: straight walls, rounded corners, flat crown.
    const arch = (z) => {
      const corner = `A${r(TC / z)} ${r(TR / z)} 0 0 1 `;
      const ys = py(TS, z);
      return `M${px(-TW, z)} ${py(0, z)}V${ys}${corner}${px(TC - TW, z)} ${py(TS + TR, z)}H${px(TW - TC, z)}${corner}${px(TW, z)} ${ys}V${py(0, z)}Z`;
    };
    const disc = (x, y, q) =>
      `M${r(x - q)} ${r(y)}a${r(q)} ${r(q)} 0 1 0 ${r(2 * q)} 0a${r(q)} ${r(q)} 0 1 0 ${r(-2 * q)} 0`;
    const use = (id, X, Y, z, size = 1, opacity = 1) =>
      `<use href="#l6${id}" transform="translate(${px(X, z)} ${py(Y, z)}) scale(${size / z})" opacity="${r(opacity)}"/>`;

    // Everything outside the tunnel that does not move: redrawn only when the screen changes shape.
    function backdrop() {
      const { w, h, cx, h0, zn } = L;
      const mh = 0.9 * h0;
      const mw = Math.max(0.62 * w, 1.15 * mh);
      const mx = cx + 0.08 * w;
      const path = (pts) => 'M' + pts.map(([a, b]) => `${r(mx + a * mw)} ${r(h0 - b * mh)}`).join('L') + 'Z';
      // Dark rock showing through the snow: slivers that start under the skyline and run down the slope,
      // leaning away from the peak above them.
      let rock = '';
      for (let i = 0; i < 80; i++) {
        const a = -1.12 + 2.24 * rnd(i * 3 + 1);
        const top = ridgeAt(a) * (0.97 - 0.62 * rnd(i * 3 + 2) ** 2);
        const len = Math.min(0.06 + 0.16 * rnd(i * 3 + 3), top - 0.1);
        if (len < 0.05) continue;
        const wd = 0.004 + 0.009 * rnd(i * 3 + 4);
        const lean = -Math.sign(ridgeAt(a + 0.02) - ridgeAt(a - 0.02)) * len * (mh / mw) * (0.2 + 0.5 * rnd(i * 3 + 5));
        rock += path([[a - wd, top], [a + wd * 0.7, top + 0.012], [a + lean * 0.55 + wd * 0.6, top - len * 0.55], [a + lean, top - len], [a + lean * 0.45 - wd * 0.7, top - len * 0.5]]);
      }
      // A line of forest on one side of the valley, lower towards the road. Odd points are the tree tops.
      const forest = (sg, height, gap, phase) => {
        let d = `M${r(cx + sg * gap)} ${h0 + 2}`;
        const reach = Math.max(cx, w - cx) + 30;
        for (let s = gap, i = 0; s < reach; s += 5, i++) {
          const rise = Math.min(1, (s - gap) / (0.4 * w)) ** 0.6 * (0.78 + 0.22 * Math.sin(s * 0.023 + phase));
          d += `L${r(cx + sg * s)} ${r(h0 - height * rise - (i % 2) * height * 0.14 * (0.5 + 0.5 * Math.sin(i * 1.7 + phase)))}`;
        }
        return `${d}L${r(cx + sg * reach)} ${h0 + 2}Z`;
      };
      const clouds = CLOUD.map(
        ([a, b, rx, ry]) => `<ellipse cx="${r(mx + a * mw)}" cy="${r(h0 - b * mh)}" rx="${r(rx * mw)}" ry="${r(ry * mh)}" fill="url(#l6cloud)"/>`,
      ).join('');
      return (
        `<rect x="-10" y="-10" width="${w + 20}" height="${h0 + 14}" fill="url(#l6day)"/>` +
        `<path d="${path(SKYLINE)}" fill="url(#l6snowm)"/>` +
        `<path d="${SHADES.map(path).join('')}" fill="url(#l6shade)"/>` +
        `<path d="${rock}" fill="#1c2531" opacity=".88"/>` +
        clouds +
        `<path d="${forest(-1, 0.2 * h0, 14, 0)}${forest(1, 0.2 * h0, 14, 2)}" fill="#3f5d7a" stroke="#e8f1f8" stroke-opacity=".5" stroke-width="1.2"/>` +
        `<path d="${forest(-1, 0.11 * h0, 60, 4)}${forest(1, 0.11 * h0, 60, 1)}" fill="#14252f" stroke="#e8f1f8" stroke-opacity=".35" stroke-width="1"/>` +
        `<rect x="-10" y="${h0}" width="${w + 20}" height="${h - h0 + 10}" fill="url(#l6snowg)"/>` +
        `<path d="${both(RW, 0, RW + 100, 44, zn, FAR)}" fill="#f6fafd"/>` +
        `<path d="${both(RW, 0, RW + 24, 18, zn, FAR)}" fill="#b4c9de"/>` +
        `<path d="${band(-RW, 0, RW, 0, zn, FAR)}" fill="url(#l6droad)"/>` +
        `<path d="${band(-RW, 0, RW, 0, zn, FAR)}" fill="url(#l6wet)"/>` +
        `<path d="${both(474, 0, 484, 0, zn, FAR)}" fill="#f4f6f8" opacity=".9"/>`
      );
    }

    /** Call when the host changes size. */
    function resize() {
      L = layout(host.clientWidth || 1000, host.clientHeight || 560);
      svg.setAttribute('viewBox', `0 0 ${r(L.w)} ${r(L.h)}`);
      out.innerHTML = backdrop();
      wallGrad.setAttribute('cx', `${L.cx}`);
      wallGrad.setAttribute('cy', `${L.h0}`);
      wallGrad.setAttribute('r', `${0.72 * Math.max(L.w, L.h)}`);
      flash.setAttribute('width', `${L.w}`);
      flash.setAttribute('height', `${L.h}`);
    }

    /** Draws the scene as it is `t` seconds in. */
    function draw(t) {
      const { zn } = L;
      const x = t * V;
      const ze = ZS - x; // how far ahead the tunnel mouth is

      // centre stripes
      let d = '';
      for (let z = -(x % 1.5); z < 40; z += 1.5) if (z + 0.6 > zn) d += band(-9, 0, 9, 0, Math.max(z, zn), z + 0.6);
      dash.setAttribute('d', d);

      // snowy pines outside, two rows a side, far ones first
      let h = '';
      if (ze < 18) {
        for (let k = 16; k >= 1; k--) {
          const z = 2.5 * k - (x % 5);
          if (z >= 0.5) for (const sg of [-1, 1]) h += use('tree', sg * (k % 2 ? 720 : 1150), 0, z, 6.2);
        }
      }
      if (h || hadTrees) trees.innerHTML = h;
      hadTrees = h !== '';

      if (ze > 0.9) {
        tun.style.display = '';
        wall.setAttribute('d', `M-60 -60H${r(L.w + 60)}V${r(L.h + 60)}H-60Z${arch(ze)}`);
        const inside = ze > 1.02;
        floor.setAttribute('d', inside ? band(-RW, 0, RW, 0, zn, ze) : '');
        edge.setAttribute('d', inside ? both(474, 0, 484, 0, zn, ze) : '');
        strip.setAttribute('d', inside ? both(TW, 110, TW, 150, zn, ze) : '');
        wash.setAttribute('d', inside ? both(604, 515, 486, 648, zn, ze) : '');

        // ribs: a thin ring of the outline every 3 units
        d = '';
        for (let z = 3 - (x % 3); z < ze && z < 45; z += 3) if (z >= 0.45) d += arch(z) + arch(z * 1.02);
        ribs.setAttribute('d', d);

        // LED rows along both upper walls and the roof, running to the mouth
        d = '';
        let g = '';
        for (let z = 0.5 - (x % 0.5); z < ze && z < 46; z += 0.5) {
          if (z < 0.4) continue;
          const q = Math.max(3.6 / z, 0.9 / L.u); // never thinner than a pixel or so, or the far end of the row vanishes
          for (const [X, Y] of LEDS) {
            for (const sg of [-1, 1]) {
              d += disc(L.cx + (sg * X) / z, L.h0 + (K - Y) / z, q);
              g += disc(L.cx + (sg * X) / z, L.h0 + (K - Y) / z, q * 2.4);
            }
          }
        }
        led.setAttribute('d', d);
        ledGlow.setAttribute('d', g);

        // warm roof lamps with their pools of light every 6 units, and now and then a speed-limit sign
        h = '';
        for (let k = 3; k >= 0; k--) {
          const z = 6 - (x % 6) + 6 * k;
          if (z >= ze || z < 0.45) continue;
          for (const sg of [-1, 1]) h += use('poolu', sg * 240, 0, z) + use('lamp', sg * LAMP[0], LAMP[1], z, 1, Math.min(1, 3 / z + 0.25));
        }
        for (let k = 1; k >= 0; k--) {
          for (const [sg, at] of [[-1, 4], [1, 12]]) {
            const z = mod(at - x, 16) + 16 * k;
            if (z < ze && z >= 0.45) h += use('sign', sg * 570, 255, z);
          }
        }
        props.innerHTML = h;

        mouthGlow.setAttribute('cx', `${L.cx}`);
        mouthGlow.setAttribute('cy', `${py((TS + TR) / 2, ze)}`);
        mouthGlow.setAttribute('r', `${Math.min(1500 / ze, 1000)}`);
      } else tun.style.display = 'none';

      // eyes adjusting to daylight at the exit
      // (peak .6, rising over the last half second in the tunnel: a gentle brightening, not a flash)
      flash.setAttribute('opacity', `${t < TE ? 0.6 * seg(1 - (ze - 1) / 4, 0, 1) ** 2 : 0.6 * Math.max(0, 1 - (t - TE) / 0.8)}`);

      // car: 1) rolls in from under the camera  2) cruises close in the left lane  3) pulls away
      let zc;
      let yOff = 0;
      let op = 1;
      if (t < 1.1) {
        const u = 1 - (1 - seg(t, 0.2, 1.1)) ** 3;
        zc = 0.95 + 0.3 * u;
        yOff = (1 - u) * (L.h - L.h0 + 140);
      } else if (t < 3.8) {
        zc = 1.25 + 0.25 * seg(t, 1.1, 3.8);
      } else {
        zc = 1.5 * (14 / 1.5) ** (seg(t, 3.8, 4.9) ** 1.6);
        if (zc > 7) op = Math.max(0, 1 - (zc - 7) / 7);
      }
      const bob = (Math.sin(t * 11) * 1.4) / zc;
      const inside = ze > zc;
      car.setAttribute('transform', `translate(${L.cx + XO / zc},${L.h0 + K / zc + yOff + bob}) scale(${S / zc})`);
      car.setAttribute('opacity', `${op}`);
      // lamp light sweeping down the paint (only inside); daylight outside
      const rel = mod(6 - (x % 6) - zc + 3, 6) - 3;
      const bell = inside ? Math.max(0, 1 - Math.abs(rel) / 1.5) : 0;
      sheen.setAttribute('y', `${-250 + (1 - (rel + 1.5) / 3) * 260 - 60}`);
      sheen.setAttribute('opacity', `${bell}`);
      car.style.filter = `brightness(${inside ? 0.9 + 0.22 * bell : 1.1})`;
      night.forEach((n) => (n.style.opacity = inside ? '1' : '0'));
    }

    resize();
    return { resize, draw };
  }

  // ---------- the player ----------

  const KEY = 'ur:intro'; // sessionStorage: the intro has played in this browser session
  const html = document.documentElement;

  function play() {
    // Not "wait": the gate has already given the page back (its time limit, or a tap on Skip). Do nothing.
    if (html.getAttribute('data-intro') !== 'wait') return;
    const overlay = document.getElementById('ur-intro');
    // This script is not deferred, so it can be here before the parser has reached the overlay.
    if (!overlay) {
      requestAnimationFrame(play);
      return;
    }
    html.setAttribute('data-intro', 'play'); // ours from here: the gate's time limit and listeners stand down
    try {
      sessionStorage.setItem(KEY, '1');
    } catch (e) {
      // storage is blocked: the intro plays on each load
    }
    // ?loaderT= is a test switch: only on a local copy (the gate has the same rule).
    const frozen = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? parseFloat(new URLSearchParams(location.search).get('loaderT') || '') : NaN;
    // The page is covered, so it must not take focus either: until the intro ends, Tab reaches Skip only.
    // The parser may still be adding to the page, so this runs again when it has finished. Only what was made
    // inert here is released at the end.
    const covered = [];
    const cover = () => {
      if (ending) return;
      for (const el of overlay.parentElement.children) {
        if (el !== overlay && !el.hasAttribute('inert')) {
          el.setAttribute('inert', '');
          covered.push(el);
        }
      }
    };
    let scene;
    let raf = 0;
    let ending = false;

    // Hand over to the page.
    const done = () => {
      cancelAnimationFrame(raf);
      covered.forEach((el) => el.removeAttribute('inert'));
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('DOMContentLoaded', cover);
      overlay.remove();
      html.removeAttribute('data-intro');
      document.dispatchEvent(new Event('ur:intro-end'));
    };
    // Slide the scene off the bottom, then hand over. intro.css does the slide, and lifts the scroll lock at
    // its start: now, while still covered, so the scrollbar's return is not seen.
    // `skipped` (Skip, a tap, a click, Escape): the visitor asked for the page, so the cover fades in 0.2 s instead.
    const end = (skipped) => {
      if (ending) return;
      ending = true;
      if (skipped) overlay.classList.add('is-skipped');
      html.setAttribute('data-intro', 'out');
      setTimeout(done, skipped ? 220 : 800);
    };
    const t0 = performance.now();
    const tick = (now) => {
      const t = Math.max(0, (now - t0) / 1000);
      try {
        scene.draw(t);
      } catch (e) {
        end(); // never leave the page behind a scene that cannot be drawn
        return;
      }
      if (t > T_END) end();
      raf = requestAnimationFrame(tick);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') end(true);
    };
    const onResize = () => {
      scene.resize();
      if (!isNaN(frozen)) scene.draw(frozen);
    };

    try {
      scene = createScene(overlay.firstElementChild);
      // ?loaderT=2.1 holds the scene on that second, for screenshots. A tap or Escape still ends it.
      if (!isNaN(frozen)) scene.draw(frozen);
    } catch (e) {
      ending = true;
      done();
      return;
    }
    cover();
    document.addEventListener('DOMContentLoaded', cover);
    if (isNaN(frozen)) raf = requestAnimationFrame(tick);
    overlay.addEventListener('click', () => end(true)); // a tap anywhere, the Skip button included
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
  }

  play();
})();
