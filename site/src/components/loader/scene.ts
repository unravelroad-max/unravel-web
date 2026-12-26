import { SCENE_SVG } from './sceneMarkup';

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
export const T_END = 4.8;

/** Size of the drawing in world units, the vanishing point (cx, h0), the nearest depth worth drawing, and pixels per unit. */
export type Layout = { w: number; h: number; cx: number; h0: number; zn: number; u: number };

/**
 * Fits the scene to a screen. On a wide screen the scene needs a box 620 wide and 560 tall and gets the
 * mockup's framing. A tall screen cannot give the car, the tunnel and both lanes that much width without
 * leaving the car small in the middle of an empty screen, so the box narrows, down to 440 on a phone: the
 * cruising car (372 from its left mirror to the vanishing point, wheels 280 below it) fills the width, the
 * vanishing point moves right to make room for it, and the right-hand lane is cropped. The spare height is
 * shared between tunnel roof (or sky) and road.
 */
export function layout(vw: number, vh: number): Layout {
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

const r = (n: number) => Math.round(n * 100) / 100;
const mod = (n: number, m: number) => ((n % m) + m) % m;
const seg = (t: number, a: number, b: number) => Math.min(Math.max((t - a) / (b - a), 0), 1);
const rnd = (i: number) => mod(Math.sin(i * 127.1) * 43758.5453, 1); // the same "random" numbers every time
/** Height of the mountain skyline at x. */
function ridgeAt(a: number) {
  let i = 2;
  while (i < SKYLINE.length - 2 && SKYLINE[i][0] < a) i++;
  const [a0, b0] = SKYLINE[i - 1];
  const [a1, b1] = SKYLINE[i];
  return b0 + ((b1 - b0) * (a - a0)) / (a1 - a0);
}

/** Puts the scene in `host` (which it fills) and returns how to size it and how to draw second `t`. */
export function createScene(host: HTMLElement) {
  host.innerHTML = SCENE_SVG;
  const svg = host.firstElementChild as SVGSVGElement;
  const el = (id: string) => svg.querySelector('#l6' + id) as SVGElement;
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
  const night = svg.querySelectorAll<SVGElement>('.l6night');

  let L = layout(1000, 560);
  let hadTrees = false;

  const px = (X: number, z: number) => r(L.cx + X / z);
  const py = (Y: number, z: number) => r(L.h0 + (K - Y) / z);
  // A strip between two points of the cross-section, running from depth n to depth f. `both` mirrors it.
  const band = (X1: number, Y1: number, X2: number, Y2: number, n: number, f: number) =>
    `M${px(X1, n)} ${py(Y1, n)}L${px(X2, n)} ${py(Y2, n)}L${px(X2, f)} ${py(Y2, f)}L${px(X1, f)} ${py(Y1, f)}Z`;
  const both = (X1: number, Y1: number, X2: number, Y2: number, n: number, f: number) =>
    band(X1, Y1, X2, Y2, n, f) + band(-X1, Y1, -X2, Y2, n, f);
  // The tunnel's outline at depth z: straight walls, rounded corners, flat crown.
  const arch = (z: number) => {
    const corner = `A${r(TC / z)} ${r(TR / z)} 0 0 1 `;
    const ys = py(TS, z);
    return `M${px(-TW, z)} ${py(0, z)}V${ys}${corner}${px(TC - TW, z)} ${py(TS + TR, z)}H${px(TW - TC, z)}${corner}${px(TW, z)} ${ys}V${py(0, z)}Z`;
  };
  const disc = (x: number, y: number, q: number) =>
    `M${r(x - q)} ${r(y)}a${r(q)} ${r(q)} 0 1 0 ${r(2 * q)} 0a${r(q)} ${r(q)} 0 1 0 ${r(-2 * q)} 0`;
  const use = (id: string, X: number, Y: number, z: number, size = 1, opacity = 1) =>
    `<use href="#l6${id}" transform="translate(${px(X, z)} ${py(Y, z)}) scale(${size / z})" opacity="${r(opacity)}"/>`;

  // Everything outside the tunnel that does not move: redrawn only when the screen changes shape.
  function backdrop() {
    const { w, h, cx, h0, zn } = L;
    const mh = 0.9 * h0;
    const mw = Math.max(0.62 * w, 1.15 * mh);
    const mx = cx + 0.08 * w;
    const path = (pts: number[][]) => 'M' + pts.map(([a, b]) => `${r(mx + a * mw)} ${r(h0 - b * mh)}`).join('L') + 'Z';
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
    const forest = (sg: number, height: number, gap: number, phase: number) => {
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
  function draw(t: number) {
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
    flash.setAttribute('opacity', `${t < TE ? 0.85 * seg(1 - (ze - 1) / 2.5, 0, 1) ** 2 : 0.85 * Math.max(0, 1 - (t - TE) / 0.8)}`);

    // car: 1) rolls in from under the camera  2) cruises close in the left lane  3) pulls away
    let zc: number;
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
