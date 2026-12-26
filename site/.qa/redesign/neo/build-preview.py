#!/usr/bin/env python3
"""Builds the founder's preview of the neo-brutalist layer from the real screenshots.
Writes the fragment the mockup server wraps, and a standalone copy for checking it by eye.
Run: python3 build-preview.py"""
import base64, io
from pathlib import Path
from PIL import Image

SHOTS = Path("/home/recruitkr-server/unraveled road/site/.qa/redesign/neo")
OUT = Path("/home/recruitkr-server/unraveled road/.superpowers/brainstorm/2637402-1797662431/content/neo-preview-v3.html")
COPY = Path("/tmp/claude-1000/s/682676205837/scratchpad/neo/neo-preview-standalone.html")


def img(name, width, crop=None):
    """A screenshot scaled to `width`, as a data URI. Flat colour quantises to a small PNG with no visible loss."""
    im = Image.open(SHOTS / name).convert("RGB")
    if crop:
        im = im.crop(crop)
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.quantize(colors=160, method=Image.MEDIANCUT, dither=Image.Dither.NONE).save(buf, "PNG", optimize=True)
    return f"data:image/png;base64,{base64.b64encode(buf.getvalue()).decode()}", im.width, im.height


LEVELS = [
    ("now", "Now", "Today's build. Soft corners, a soft shadow, no outlines."),
    ("little", "A little", "Recommended. Outlines, a hard shadow, squarer corners. Same colours, same type."),
    ("more", "More", "One step stronger. Thicker outlines, square corners, headings in capitals."),
]


def row(kind, shot, width, alt, crop=None, cls=""):
    cells = []
    for tag, name, line in LEVELS:
        src, w, h = img(f"{tag}-{shot}.png", width, crop)
        pick = ' np-pick' if tag == "little" else ""
        cells.append(
            f'<figure class="np-fig{pick}"><figcaption><strong>{name}</strong><span>{line}</span></figcaption>'
            f'<img src="{src}" width="{w}" height="{h}" alt="{alt}, {name.lower()}"></figure>'
        )
    return f'<div class="np-row np-{kind} {cls}">' + "".join(cells) + "</div>"


grid_src, gw, gh = img("little-trips-1440.png", 1200)

html = f"""<h2>Neo-brutalist layer: now, a little, more</h2>
<p class="subtitle">Your reference, applied lightly to today's page. These are screenshots of the real site with the new style switched on, not drawings. The colours do not change: blue, beige and one orange, and no yellow. No bento grid anywhere. Pick "a little" or "more".</p>

<style>
  .np-root, .np-root *{{box-sizing:border-box;margin:0;padding:0}}
  .np-root{{
    --np-stage:#eef1f5; --np-ink:#1f2a3d; --np-muted:#556176; --np-line:#c5ccd8; --np-pick:#203b6e; --np-card:#ffffff;
    display:grid;gap:48px;padding:24px 16px;border-radius:12px;
    background:var(--np-stage);color:var(--np-ink);
    font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  }}
  .np-h{{font-size:22px;line-height:1.25;font-weight:700}}
  .np-note{{color:var(--np-muted);max-width:68ch;margin-top:4px}}
  .np-row{{display:grid;gap:24px 20px;margin-top:16px;align-items:start}}
  .np-phone{{grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr))}}
  .np-wide{{grid-template-columns:minmax(0,1fr)}}
  .np-fig{{display:grid;gap:8px;justify-items:start;min-width:0}}
  .np-phone .np-fig{{width:100%;max-width:390px;justify-self:center}}
  .np-wide .np-fig{{max-width:1200px}}
  .np-fig figcaption{{display:grid;gap:2px;font-size:14px;color:var(--np-muted);min-height:66px;align-content:start}}
  .np-wide .np-fig figcaption{{min-height:0}}
  .np-fig figcaption strong{{font-size:18px;line-height:1.2;color:var(--np-ink);justify-self:start;padding:2px 0;border-radius:4px}}
  .np-pick figcaption strong{{background:var(--np-pick);color:#fff;padding:2px 8px}}
  .np-fig img{{display:block;width:100%;height:auto;border:1px solid var(--np-line);border-radius:6px;background:#c0d9f3}}
  .np-card .np-fig img{{border:0;border-radius:0}}
  .np-lists{{display:grid;gap:20px;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));margin-top:16px}}
  .np-list{{background:var(--np-card);border:1px solid var(--np-line);border-radius:8px;padding:16px 20px}}
  .np-list h3{{font-size:18px;line-height:1.25;margin-bottom:8px}}
  .np-list ul{{padding-left:20px;display:grid;gap:6px}}
  .np-list li{{font-size:15px;line-height:1.45}}
  .np-pick-box{{border:2px solid var(--np-pick)}}
</style>

<div class="np-root">
  <section>
    <p class="np-h">The first phone screen</p>
    <p class="np-note">390 pixels wide. The round WhatsApp button is left out of these three pictures: the design review is moving it off the first screen, where it covers the two buttons today. It is in the desktop pictures below.</p>
    {row("phone", "top-390-b1", 585, "First phone screen")}
  </section>

  <section>
    <p class="np-h">One trip card</p>
    <p class="np-note">The ticket keeps its shape: the price, the perforation with its two notches, the bill that ends in ₹0, the two buttons. The orange button is now a block that moves into its shadow when you press it.</p>
    {row("phone", "card-390", 573, "Trip card", cls="np-card")}
  </section>

  <section>
    <p class="np-h">The pop-up and the call-back form</p>
    <p class="np-note">Fields and choices get the same outline. A chosen option stays pressed in.</p>
    {row("phone", "popup-390", 585, "Pop-up, first step")}
    {row("phone", "callback-390", 585, "Call-back form")}
  </section>

  <section>
    <p class="np-h">The top of the page on a laptop</p>
    <p class="np-note">1440 pixels wide.</p>
    {row("wide", "top-1440", 1200, "Top of the page at 1440")}
  </section>

  <section>
    <p class="np-h">The trips, "a little"</p>
    <p class="np-note">Not a bento grid: every trip is the same ticket, in even rows of three on a laptop and one under another on a phone.</p>
    <div class="np-row np-wide"><figure class="np-fig"><img src="{grid_src}" width="{gw}" height="{gh}" alt="Trips grid at 1440, a little"></figure></div>
  </section>

  <section>
    <p class="np-h">What changes</p>
    <div class="np-lists">
      <div class="np-list np-pick-box">
        <h3>A little (recommended)</h3>
        <ul>
          <li>A 2 pixel dark-blue outline round every card, panel, pop-up, button and field.</li>
          <li>A hard dark-blue shadow, 4 pixels down and right, with no blur. The soft shadows go.</li>
          <li>Squarer corners: 6 pixels on cards, 4 on buttons (today 14 and 8).</li>
          <li>The orange button is a block. Pressing it pushes it into its shadow.</li>
          <li>One sticker: the ₹0 tag in the headline, tilted a little.</li>
          <li>A square slider handle and a squared switch at the top.</li>
          <li>Same letters, same sizes, no new font. Nothing extra to download.</li>
        </ul>
      </div>
      <div class="np-list">
        <h3>More</h3>
        <ul>
          <li>Everything in "a little", and:</li>
          <li>3 pixel outlines, 6 pixel shadows, fully square corners.</li>
          <li>The headline and section headings in capitals, in a heavier weight. This adds one font file, about 37 KB.</li>
          <li>The quiet buttons get shadows too, and the WhatsApp button becomes a square.</li>
          <li>The dashed lines turn dark blue.</li>
          <li>A second sticker: the ₹0 in "How we earn".</li>
          <li>It is louder. On a 360 pixel phone the two card buttons no longer fit on one row.</li>
        </ul>
      </div>
      <div class="np-list">
        <h3>The same in both</h3>
        <ul>
          <li>The colours: blue, beige, one orange. No yellow outside the intro.</li>
          <li>Outlines and shadows are the page's own dark blue, not black, so it stays calm.</li>
          <li>No bento grid, no rainbow of colours, no moving strips, no tilted boxes apart from the ₹0 tag.</li>
          <li>Every word, price, link and form. The intro is not touched.</li>
          <li>Measured at 320, 360, 390 and 1440 wide: no sideways scroll, every button at least 44 pixels.</li>
        </ul>
      </div>
    </div>
  </section>
</div>
"""

OUT.write_text(html, encoding="utf-8")
COPY.write_text(
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
    "<title>Neo preview v3</title><style>body{margin:0;padding:16px;font-family:system-ui,sans-serif;background:#fff;color:#1f2a3d}"
    "h2{font-size:28px;margin:0 0 8px}.subtitle{margin:0 0 16px;max-width:75ch;color:#556176}</style></head><body>"
    + html + "</body></html>",
    encoding="utf-8",
)
print(f"{OUT} {OUT.stat().st_size / 1e6:.2f} MB")
