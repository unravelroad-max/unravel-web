// The intro's SVG, as one string: scene.ts puts it in the page and draws into the empty elements.
// The car and its paint (ids l6paint to l6clip, and the l6car group) are the founder-approved drawing
// from the v6 mockup, unchanged. The viewBox is set by scene.ts to match the screen.
export const SCENE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" focusable="false" style="position:absolute;inset:0;width:100%;height:100%;display:block">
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
          <text y="13" text-anchor="middle" font-size="37" font-weight="700" fill="#14160a" style="font-family:var(--font-display),system-ui,sans-serif">40</text>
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
