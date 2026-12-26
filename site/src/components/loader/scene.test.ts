import { describe, expect, it } from 'vitest';
import { layout } from './scene';

// While it cruises, the car's left mirror is at most 372 units left of the vanishing point, its wheels 280
// below it and its roof load 100 above it. The scene must keep all of that on screen, with the tunnel mouth
// (54 units either side of the vanishing point, 1.6 s in). A wide screen also keeps the right-hand lane.
const screens: [string, number, number][] = [
  ['phone, portrait', 390, 844],
  ['small phone, portrait', 320, 568],
  ['phone, landscape', 844, 390],
  ['tablet, portrait', 768, 1024],
  ['laptop', 1440, 810],
  ['ultra-wide', 2560, 1080],
  ['square', 800, 800],
];

describe('layout', () => {
  it.each(screens)('keeps the car and the tunnel mouth in view: %s', (_name, vw, vh) => {
    const { w, h, cx, h0 } = layout(vw, vh);
    expect(w / h).toBeCloseTo(vw / vh, 6); // same shape as the screen, so nothing is cropped
    expect(cx - 372).toBeGreaterThanOrEqual(0); // left mirror
    expect(w - cx).toBeGreaterThanOrEqual(vw > vh ? 230 : 54); // tunnel mouth, and on a wide screen the right-hand lane
    expect(h0 - 100).toBeGreaterThanOrEqual(100); // roof load, clear of the brand line and Skip
    expect(h0 + 280).toBeLessThanOrEqual(h - 60); // wheels and tail-light glow
  });

  // The car is 372 units wide when the cruise starts and 307 when it ends (mirror to mirror).
  it.each([[390, 844], [360, 740], [320, 568]])('fills a phone held upright: %i x %i', (vw, vh) => {
    const { w, h, h0 } = layout(vw, vh);
    expect(307 / w).toBeGreaterThanOrEqual(0.69); // car width, at its smallest
    expect((h - h0 - 280) / h).toBeLessThanOrEqual(0.25); // bare road under the wheels when the cruise starts
  });

  it('keeps the mockup framing on a screen shaped like the mockup', () => {
    const { w, h, cx, h0 } = layout(1500, 840);
    expect([Math.round(w), Math.round(h), Math.round(cx), Math.round(h0)]).toEqual([1000, 560, 500, 210]);
  });
});
