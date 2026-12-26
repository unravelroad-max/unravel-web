// In-page layout check shared by 06-reflow.mjs and 06b-text-size.mjs.
// Collisions between the stuck top bar and the page under it are not real (the bar is opaque): they are filtered by the callers.
export const CHECK = () => {
  const dlg = document.querySelector('dialog[open]');
  const intro = document.getElementById('ur-intro');
  const root = dlg ?? (intro?.hasAttribute('data-play') ? intro : document.body);
  const W = document.documentElement.clientWidth, H = innerHeight;
  const label = (el) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''} "${(el.getAttribute('aria-label') || el.innerText || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 36)}"`;
  const res = { hscroll: document.documentElement.scrollWidth - W, bodyScrollWidth: document.body.scrollWidth, W, H, outside: [], clipped: [], spills: [], collisions: [], notes: [] };
  const skip = (el) => !el.checkVisibility() || (!dlg && el.closest('dialog')) || (root !== intro && el.closest('#ur-intro')) || el.closest('[inert]') && root === document.body;
  const seenOut = new Set();
  // text line boxes
  const lines = [];
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = tw.nextNode()); ) {
    const el = n.parentElement;
    if (!n.nodeValue.trim() || !el || el.closest('script,style,svg') || skip(el)) continue;
    const er = el.getBoundingClientRect();
    if (er.width <= 2 || er.height <= 2) continue; // visually hidden
    const range = document.createRange();
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) {
      if (r.width < 1 || r.height < 1) continue;
      lines.push({ n, el, r, text: n.nodeValue.trim().slice(0, 30) });
      // sticks out of the viewport sideways (fixed/sticky things included); the dialog must also fit
      if ((r.right > W + 1 || r.left < -1) && !seenOut.has(el)) {
        seenOut.add(el);
        res.outside.push(`${label(el)} text spans x ${Math.round(r.left)}..${Math.round(r.right)} of ${W}`);
      }
    }
  }
  for (const el of root.querySelectorAll('a[href],button,input,select,[role=radiogroup] label,dialog[open]')) {
    if (skip(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 2) continue;
    if ((r.right > W + 1 || r.left < -1) && !seenOut.has(el)) {
      seenOut.add(el);
      res.outside.push(`${label(el)} box spans x ${Math.round(r.left)}..${Math.round(r.right)} of ${W}`);
    }
  }
  // text cut off inside a box that clips
  for (const el of root.querySelectorAll('*')) {
    if (skip(el)) continue;
    const cs = getComputedStyle(el);
    const cx = ['hidden', 'clip'].includes(cs.overflowX), cy = ['hidden', 'clip'].includes(cs.overflowY);
    if (!cx && !cy) continue;
    if (el.clientWidth <= 2 || el === document.body || el === document.documentElement) continue;
    const r = el.getBoundingClientRect();
    const cut = lines.filter((l) => el.contains(l.el) && ((cx && (l.r.right > r.right + 1.5 || l.r.left < r.left - 1.5)) || (cy && (l.r.bottom > r.bottom + 1.5 || l.r.top < r.top - 1.5))));
    if (cut.length) res.clipped.push(`${label(el).slice(0, 40)} cuts "${cut[0].text}" (${cut.length} line boxes)`);
  }
  // a control's own label spilling out of the control
  for (const el of root.querySelectorAll('a[href],button,[role=radiogroup] label,fieldset label,.tag-zero')) {
    if (skip(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 2) continue;
    const mine = lines.filter((l) => el.contains(l.el));
    const worst = mine.map((l) => Math.max(l.r.right - r.right, r.left - l.r.left, l.r.bottom - r.bottom, r.top - l.r.top)).sort((a, b) => b - a)[0];
    if (worst > 1.5) res.spills.push(`${label(el)} label spills ${Math.round(worst)}px outside its ${Math.round(r.width)}x${Math.round(r.height)} box`);
  }
  // text on text
  for (let i = 0; i < lines.length; i++)
    for (let j = i + 1; j < lines.length; j++) {
      const a = lines[i], b = lines[j];
      if (a.n === b.n || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const ox = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), oy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (ox > 3 && oy > 3 && oy > 0.35 * Math.min(a.r.height, b.r.height)) res.collisions.push(`"${a.text}" overlaps "${b.text}" by ${Math.round(ox)}x${Math.round(oy)}px`);
    }
  res.collisions = [...new Set(res.collisions)].slice(0, 12);
  // sticky bar share and dialog fit
  const header = document.querySelector('header');
  if (header && !dlg) {
    res.headerHeight = Math.round(header.getBoundingClientRect().height);
  }
  if (dlg) {
    const r = dlg.getBoundingClientRect();
    res.dialog = { box: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], fitsViewport: r.left >= 0 && r.right <= W + 0.5 && r.top >= 0 && r.bottom <= H + 0.5, scrollsInside: dlg.scrollHeight > dlg.clientHeight + 1, innerHScroll: dlg.scrollWidth - dlg.clientWidth };
  }
  return res;
};

