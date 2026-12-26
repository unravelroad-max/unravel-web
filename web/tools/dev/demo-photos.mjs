// Draws the DEMO pictures for the seeded stays: plain drawn scenes, each with a "Demo photo" label.
// Run from web/:  node tools/dev/demo-photos.mjs
// The list (file, scene, land) comes from `php tools/dev/seed-stays.php --photos`. Each scene is an SVG,
// saved as a 1600x1067 JPEG through a browser screenshot (this PC's PHP has no GD). Nothing is downloaded.
// The files go to public_html/assets/stays/demo-*.jpg. They are for the preview only: never upload them.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { launch, HERE } from '../checks/lib.mjs';

const WEB = path.join(HERE, '..', '..');
const list = JSON.parse(execFileSync('php', [path.join(WEB, 'tools/dev/seed-stays.php'), '--photos'], { encoding: 'utf8' }));
const W = 1600, H = 1067;
const LANDS = {
  hills: { sky: ['#bcd6ea', '#eef4f3'], far: '#8fafc9', mid: '#4f7398', near: '#2f6b4f', sun: '#fff6d8' },
  dunes: { sky: ['#f3cf95', '#fbefd9'], far: '#ecc27f', mid: '#dba353', near: '#c38433', sun: '#fff1c2' },
  sea: { sky: ['#b5dde6', '#f1f8f3'], far: '#6fb7c6', mid: '#3b93a8', near: '#ecd9ae', sun: '#fff6d8' },
};
const ACCENTS = ['#e89d24', '#2c86d2', '#a3402a', '#2f6b4f', '#4f7398', '#b8862b'];
const WALLS = ['#f3e6d3', '#e9eef0', '#f6ead9', '#e7ece2'];
const rnd = (seed) => () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;

/** A ridge line from left to right at height y, as a closed shape down to `to`. */
function ridge(r, y, rough, to, steps = 8) {
  let d = `M0 ${to}V${y}`;
  for (let i = 1; i <= steps; i++) {
    const x = (W / steps) * i, yy = y + (r() - 0.5) * rough;
    d += `Q${x - W / steps / 2} ${yy - rough * (0.3 + r() * 0.5)} ${x} ${yy}`;
  }
  return d + `V${to}Z`;
}
/** The land outside, drawn into a box w by h (the whole picture, or a window). */
function land(key, n, w = W, h = H) {
  const c = LANDS[key], r = rnd(n * 97 + 5), id = 'sky' + n + w;
  const sx = w / W, sy = h / H;
  const body = key === 'sea'
    ? `<rect y="${H * 0.52}" width="${W}" height="${H}" fill="${c.mid}"/><rect y="${H * 0.52}" width="${W}" height="26" fill="${c.far}"/><path d="${ridge(r, H * 0.74, 40, H, 5)}" fill="${c.near}"/>`
      + `<path d="M${1150 + r() * 200} ${H * 0.8}q-30-260 40-420" fill="none" stroke="#6b4a2b" stroke-width="26" stroke-linecap="round"/><g fill="#2f6b4f" transform="translate(${1210 + r() * 200} ${H * 0.4})"><ellipse rx="170" ry="34" transform="rotate(-24)"/><ellipse rx="170" ry="34" transform="rotate(18)"/><ellipse rx="150" ry="30" transform="rotate(78)"/><ellipse rx="150" ry="30" transform="rotate(-70)"/></g>`
    : `<path d="${ridge(r, H * 0.45, key === 'hills' ? 190 : 60, H)}" fill="${c.far}"/><path d="${ridge(r, H * 0.6, key === 'hills' ? 150 : 70, H)}" fill="${c.mid}"/><path d="${ridge(r, H * 0.78, key === 'hills' ? 90 : 50, H, 5)}" fill="${c.near}"/>`;
  return `<g transform="scale(${sx} ${sy})"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${c.sky[0]}"/><stop offset="1" stop-color="${c.sky[1]}"/></linearGradient></defs>`
    + `<rect width="${W}" height="${H}" fill="url(#${id})"/><circle cx="${300 + r() * 900}" cy="${150 + r() * 120}" r="70" fill="${c.sun}"/>${body}</g>`;
}
/** A room's shell: wall, floor and a window that shows the land. */
function shell(p, wx = 980, ww = 420) {
  const wall = WALLS[p.n % WALLS.length];
  return `<rect width="${W}" height="${H}" fill="${wall}"/><rect y="760" width="${W}" height="307" fill="#c9a777"/><rect y="752" width="${W}" height="16" fill="#a8875a"/>`
    + `<svg x="${wx}" y="150" width="${ww}" height="380" viewBox="0 0 ${ww} 380">${land(p.land, p.n, ww, 380)}</svg>`
    + `<rect x="${wx}" y="150" width="${ww}" height="380" fill="none" stroke="#fffcf7" stroke-width="22"/><path d="M${wx + ww / 2} 150v380" stroke="#fffcf7" stroke-width="12"/>`;
}
function bed(x, y, w, colour, pillows = 2) {
  let s = `<rect x="${x - 20}" y="${y - 150}" width="${w + 40}" height="190" rx="18" fill="#8a6a45"/><rect x="${x}" y="${y}" width="${w}" height="150" rx="14" fill="#fffcf7"/>`
    + `<rect x="${x}" y="${y + 50}" width="${w}" height="130" rx="14" fill="${colour}"/><rect x="${x - 20}" y="${y + 170}" width="${w + 40}" height="40" fill="#6f5334"/>`;
  for (let i = 0; i < pillows; i++) s += `<rect x="${x + 30 + i * (w - 60) / pillows}" y="${y - 40}" width="${(w - 60) / pillows - 30}" height="70" rx="22" fill="#f8efe2" stroke="#d9cbb5" stroke-width="3"/>`;
  return s;
}
function bunk(x, colour) {
  let s = `<g fill="#5b6b82"><rect x="${x}" y="230" width="22" height="560"/><rect x="${x + 420}" y="230" width="22" height="560"/></g>`;
  for (const y of [380, 640]) s += `<rect x="${x}" y="${y}" width="442" height="26" fill="#5b6b82"/><rect x="${x + 22}" y="${y - 56}" width="398" height="56" rx="10" fill="${colour}"/><rect x="${x + 34}" y="${y - 84}" width="110" height="44" rx="16" fill="#fffcf7"/>`;
  return s + `<path d="M${x + 330} 380v410M${x + 390} 380v410M${x + 330} 470h60M${x + 330} 560h60M${x + 330} 700h60" stroke="#1a2d4e" stroke-width="10" fill="none"/>`;
}
const SCENES = {
  view: (p) => land(p.land, p.n) + `<g fill="#1a2d4e"><rect y="800" width="${W}" height="26"/><rect y="1010" width="${W}" height="57"/>${Array.from({ length: 17 }, (_, i) => `<rect x="${i * 100 + 20}" y="800" width="14" height="230"/>`).join('')}</g>`,
  room: (p) => shell(p) + bed(240, 600, 560, p.accent, p.n % 2 ? 1 : 2)
    + `<rect x="850" y="640" width="120" height="150" fill="#8a6a45"/><path d="M880 640l20-90h20l20 90z" fill="${p.accent}"/><rect x="903" y="540" width="14" height="14" fill="#1a2d4e"/>`
    + `<ellipse cx="900" cy="930" rx="420" ry="70" fill="#b8956a"/><rect x="330" y="200" width="200" height="150" fill="#fffcf7" stroke="#8a6a45" stroke-width="12"/><circle cx="430" cy="275" r="38" fill="${p.accent}"/>`,
  dorm: (p) => shell(p, 620, 300) + bunk(110, p.accent) + bunk(1000, '#8fafc9')
    + `<g fill="#4f7398" stroke="#1a2d4e" stroke-width="6">${[0, 1, 2].map((i) => `<rect x="${640 + i * 92}" y="560" width="88" height="220"/>`).join('')}</g>`,
  common: (p) => shell(p, 180, 520)
    + `<rect x="820" y="560" width="560" height="170" rx="40" fill="${p.accent}"/><rect x="790" y="640" width="620" height="150" rx="30" fill="${p.accent}"/><rect x="790" y="640" width="620" height="150" rx="30" fill="#1a2d4e" opacity=".12"/>`
    + `<rect x="900" y="590" width="150" height="110" rx="24" fill="#fffcf7"/><rect x="1150" y="590" width="150" height="110" rx="24" fill="#ebcc28"/>`
    + `<rect x="420" y="800" width="420" height="30" rx="8" fill="#8a6a45"/><path d="M460 830v110M800 830v110" stroke="#8a6a45" stroke-width="22"/><circle cx="630" cy="778" r="24" fill="#fffcf7"/>`
    + `<rect x="1430" y="640" width="70" height="150" rx="10" fill="#a3402a"/><g fill="#2f6b4f"><ellipse cx="1465" cy="560" rx="34" ry="100"/><ellipse cx="1420" cy="590" rx="26" ry="80" transform="rotate(-24 1420 590)"/><ellipse cx="1510" cy="590" rx="26" ry="80" transform="rotate(24 1510 590)"/></g>`,
  tent: (p) => land(p.land, p.n)
    + `<path d="M420 880L800 380l380 500z" fill="#f8efe2"/><path d="M800 380l380 500H940z" fill="#e3d2b4"/><path d="M800 520L690 880h220z" fill="#1a2d4e"/><path d="M800 380v-70" stroke="#6f5334" stroke-width="12"/><path d="M800 310l90 30-90 30z" fill="${p.accent}"/>`
    + `<path d="M420 880L300 930M1180 880l120 50" stroke="#6f5334" stroke-width="8"/><g transform="translate(1340 900)"><path d="M-70 30L70-10M-70-10L70 30" stroke="#6f5334" stroke-width="20" stroke-linecap="round"/><path d="M0-110q50 60 30 100h-60q-24-40 30-100z" fill="#e89d24"/><path d="M0-60q24 30 14 50h-28q-10-22 14-50z" fill="#ebcc28"/></g>`,
};
const draw = (p) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${SCENES[p.scene](p)}`
  + `<rect x="40" y="${H - 132}" width="372" height="92" rx="46" fill="#1a2d4e"/><text x="226" y="${H - 70}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="50" font-weight="700" fill="#fffcf7">Demo photo</text></svg>`;

const browser = await launch();
try {
  const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
  for (const p of list) {
    p.accent = ACCENTS[p.n % ACCENTS.length];
    await page.setContent(`<body style="margin:0">${draw(p)}</body>`);
    await page.screenshot({ path: path.join(WEB, 'public_html/assets/stays', p.file), type: 'jpeg', quality: 70 });
  }
  console.log(list.length + ' demo pictures drawn');
} finally { await browser.close(); }
