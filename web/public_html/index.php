<?php
/* Home: the road. One drawn road leaves the circle in the hero, runs down the page with every
   section as a stop on it, and ends in the navy band. The road here is whole and still;
   assets/js/road.js draws it in step with scrolling and sends the vehicle along it. */
require __DIR__ . '/../private_lib/render.php';
require_once __DIR__ . '/../private_lib/bunny.php';
$bunny = ur_bunny_on(ur_config());
ur_page_start([
    'title'  => 'Unraveled Road: small-group and couple trips across India',
    'family' => 'road',
    'path'   => '/',
    'css'    => $bunny ? ['road', 'bunny'] : ['road'],
    'js'     => ['road'],
    'intro'  => true, // the founder's tunnel intro, once per session. A fixed rule: it stays on the home page
    'jsonld' => [ur_jsonld_agency()],
]);

/* A stretch of road in an SVG: the blue bed and its dashed centre line. $rd marks a piece road.js stitches. */
$road = fn(string $d, bool $rd = true): string =>
    '<path class="rd-bed"' . ($rd ? ' data-rd' : '') . ' d="' . $d . '"/><path class="rd-mid" d="' . $d . '"/>';
$bend = fn(string $class, string $d): string =>
    '<svg class="rd-bend ' . $class . '" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">' . $road($d) . '</svg>';

/* Drawings for the trips. Our own drawings, not photos: the page says so. */
$disc = [
    'goa-couple-getaway' => '<circle class="rd-f-paper" cx="36" cy="36" r="34"/><circle class="rd-f-sun" cx="50" cy="25" r="9"/>'
        . '<path class="rd-f-road" d="M2 40h68a34 34 0 0 1-68 0z"/><path class="rd-s-mist" d="M10 50q5-4 10 0t10 0M40 57q5-4 10 0t10 0"/>'
        . '<path class="rd-f-sand" d="M4 48c12-4 26 4 34 22a34 34 0 0 1-34-22z"/>'
        . '<path class="rd-s-navy" stroke-width="2.6" d="M22 60c2-12 1-21-3-29M19 31c-6-5-12-4-15 1M19 31c-2-7 1-12 6-14M19 31c5-6 11-6 15-2M19 31c6 0 10 3 11 8"/>',
    'kashmir-couple' => '<circle class="rd-f-paper" cx="36" cy="36" r="34"/>'
        . '<path class="rd-f-ridge" d="M3 45 21 17l11 15 8-10 26 23z"/><path class="rd-f-paper" d="M21 17l6 8-4 2-3-3-4 3zM40 22l6 6-4 1-3-2-2 1z"/>'
        . '<path class="rd-f-mist" d="M2 43h68a34 34 0 0 1-68 0z"/><path class="rd-s-paper" d="M12 53h18M38 60h20"/>'
        . '<path class="rd-f-navy" d="M52 44l4-11 4 11zM59 44l3-8 3 8z"/>',
    'jaisalmer-desert-camp' => '<circle class="rd-f-paper" cx="36" cy="36" r="34"/><circle class="rd-f-sun" cx="23" cy="23" r="9"/>'
        . '<path class="rd-f-line" d="M2.5 42q20-14 38-3t29-4a34 34 0 0 1-67 7z"/><path class="rd-f-sand" d="M4 50q22-13 40-2t24-3a34 34 0 0 1-64 5z"/>'
        . '<path class="rd-f-navy" d="M40 54l9-13 9 13z"/><path class="rd-f-paper" d="M49 46l3 8h-6z"/>',
];
$kind = ['couple' => 'Couple', 'group' => 'Small group'];
?>
<div class="rd-journey" data-rd-journey>

<section class="rd-hero">
  <div class="ur-wrap rd-hero__text">
    <h1 data-rise><span class="rd-line">Where every road</span> <span class="rd-line">tells a story.</span></h1><?php /* UR_TAGLINE, in the two lines it breaks into on wide screens */ ?>
    <p class="ur-lede">Small-group &amp; couple trips across India. Checked stays. One person on WhatsApp.</p>
    <div class="ur-actions" data-bar-after>
      <a class="ur-btn ur-btn--primary" href="#quote" data-quote-open>Get my quote</a>
      <a class="ur-wa-link" href="<?= e(ur_wa()) ?>"><span class="ur-wa-link__disc"><?= ur_icon('wa') ?></span><span>Chat on WhatsApp</span></a>
    </div>
    <p class="rd-hours"><?= e(UR_HOURS) ?></p>
  </div>
  <div class="rd-hero__art" aria-hidden="true">
    <div class="rd-scene">
      <svg viewBox="0 0 400 400" focusable="false">
        <clipPath id="rd-clip"><circle cx="200" cy="200" r="200"/></clipPath>
        <g clip-path="url(#rd-clip)">
          <rect class="rd-f-navy" width="400" height="400"/>
          <g class="rd-f-cream rd-stars"><circle cx="92" cy="92" r="2.2"/><circle cx="152" cy="50" r="1.8"/><circle cx="214" cy="84" r="2.2"/><circle cx="330" cy="76" r="1.8"/><circle cx="58" cy="158" r="1.8"/><circle cx="258" cy="40" r="1.6"/></g>
          <circle class="rd-f-sun rd-sun" cx="286" cy="130" r="40"/>
          <g class="rd-ridge"><path class="rd-f-mist" d="M-10 262 46 178l40 38 62-84 58 80 44-36 68 56 92-46v230H-10z"/><path class="rd-f-paper" d="M148 132l19 26-12-9-9 11-8-10-10 8zM46 178l17 16-9-4-7 8-7-8-7 4z"/></g>
          <path class="rd-f-ridge rd-ridge" d="M-10 262c50-32 106-28 160-12s112-34 168-12 66-4 92-12v190H-10z"/>
          <g class="rd-ridge"><path class="rd-f-sand" d="M-10 266c70-16 130-10 200 0s140-18 220-6v160H-10z"/>
            <path class="rd-s-line" stroke-width="2.5" d="M36 306q34-10 68 0M226 352q40-12 84 0M250 300q26-7 52 0"/>
            <path class="rd-f-navy" d="M78 292l9-25 9 25zM98 297l7-19 7 19zM330 288l8-22 8 22z"/></g>
        </g>
        <?= $road('M270 252C296 262 318 274 300 294C278 318 196 300 176 330', false) ?>

        <?= $road('M176 330C162 351 144 360 144 392') ?>

        <circle class="rd-s-navy" stroke-width="3" cx="200" cy="200" r="198.5"/>
      </svg>
      <img class="rd-parked" src="<?= e(ur_asset('/assets/img/road/car.svg')) ?>" alt="" width="48" height="28">
    </div>
    <?= $bend('rd-hero__road', 'M100 0C100 55 0 45 0 100') ?>

  </div>
</section>

<section class="rd-leg rd-trips" id="trips" aria-labelledby="trips-h">
  <i class="rd-lane" data-rd aria-hidden="true"></i>
  <div class="ur-wrap">
    <div class="rd-head">
      <p class="ur-eyebrow">Trips</p>
      <h2 id="trips-h">Who’s travelling?</h2>
      <div class="ur-chips rd-who" role="group" aria-labelledby="trips-h">
        <label class="ur-chip"><input type="checkbox" id="who-couple"><span>Couples</span></label>
        <label class="ur-chip"><input type="checkbox" id="who-group"><span>Small groups</span></label>
        <button type="button" class="ur-chip rd-wf" aria-expanded="true" aria-controls="who-note" data-rd-wf><span>Women-first<i aria-hidden="true"></i></span></button>
      </div>
      <p class="rd-note" id="who-note">Women-first trips — coming with a named female trip captain. <a href="<?= e(ur_wa('Hi Unraveled Road, please add me to the Women-first list.')) ?>">Join the list</a>.</p>
      <p class="rd-status ur-muted" role="status"></p>
      <p class="ur-muted">Price on request. It depends on your dates and stay; the quote is free.</p>
    </div>
    <ol class="rd-stops">
<?php foreach (ur_packages() as $p): ?>
<?php if ($p['status'] !== 'waitlist'): ?>
      <li class="rd-stop rd-trip" data-who="<?= e($p['type']) ?>" data-reveal>
        <span class="rd-dot rd-pop" aria-hidden="true"></span>
        <svg class="rd-disc" viewBox="0 0 72 72" aria-hidden="true" focusable="false"><?= $disc[$p['slug']] ?? '<circle class="rd-f-paper" cx="36" cy="36" r="34"/>' ?><circle class="rd-s-navy" cx="36" cy="36" r="34"/></svg>
        <h3><a href="/trips/<?= e($p['slug']) ?>/"><?= e($p['title']) ?></a></h3>
        <p class="rd-meta"><?= e(implode(' · ', array_filter([ur_trip_length($p), $kind[$p['type']] ?? '']))) ?><?= $p['type'] === 'group' ? '<span>Groups of 8–10 · ages 18–35</span>' : '' ?></p>
        <p class="ur-badges"><?php foreach (ur_trip_badges($p) as $b): ?><span class="ur-badge"><?= e($b) ?></span> <?php endforeach; ?></p>
        <a class="ur-btn ur-btn--ghost" href="#quote" data-quote-open data-package="<?= e($p['slug']) ?>">Get my quote<span class="ur-vh"> for <?= e($p['title']) ?></span></a>
      </li>
<?php else: ?>
      <li class="rd-stop rd-stop--soon" data-reveal>
        <svg class="rd-spur rd-pop" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 0C0 62 22 100 100 100"/></svg>
        <span class="rd-dot rd-dot--soon rd-pop" aria-hidden="true"></span>
        <div class="rd-trip rd-soon ur-band--navy">
          <svg class="rd-disc" viewBox="0 0 72 72" aria-hidden="true" focusable="false"><circle class="rd-s-mist" stroke-dasharray="3 5" cx="36" cy="36" r="34"/><path class="rd-s-mist" stroke-width="2.2" d="M23 36a8 8 0 0 1 3-15 11 11 0 0 1 21 2 7 7 0 0 1 2 13zM27 43l-2 6M36 43l-2 6M45 43l-2 6"/></svg>
          <h3><a href="/trips/<?= e($p['slug']) ?>/"><?= e($p['title']) ?></a></h3>
          <p class="rd-meta">Not open for booking yet</p>
          <p class="ur-badges"><?php foreach (ur_trip_badges($p) as $b): ?><span class="ur-badge ur-badge--soon"><?= e($b) ?></span> <?php endforeach; ?></p>
          <a class="ur-btn ur-btn--ghost" href="/trips/<?= e($p['slug']) ?>/#waitlist" data-quote-open data-package="<?= e($p['slug']) ?>" data-type="waitlist">Join the waitlist<span class="ur-vh"> for <?= e($p['title']) ?></span></a>
        </div>
      </li>
<?php endif; ?>
<?php endforeach; ?>
    </ol>
  </div>
</section>

<div class="rd-turn">
  <?= $bend('', 'M0 0C0 12 100 0 100 50C100 100 0 88 0 100') ?>

  <p class="rd-sign rd-pop">Drawings, not photos. We have no trip photos yet.</p>
</div>

<?php if ($bunny): // Bunny, the AI guide: only when it is switched on in config.php ?>
<section class="rd-leg" id="bunny" aria-labelledby="bunny-h">
  <i class="rd-lane" data-rd aria-hidden="true"></i>
  <div class="ur-wrap">
    <div class="rd-head bn-home" data-reveal>
      <img src="<?= e(ur_asset('/assets/img/bunny/bunny.webp')) ?>" alt="Bunny, our cartoon guide, in a red checked shirt and jeans" width="315" height="900" loading="lazy">
      <p class="bn-line"><?= e(UR_BUNNY_LINE) ?></p>
    </div>
    <div class="bn-home__say" data-reveal>
      <p class="ur-eyebrow">AI trip guide</p>
      <h2 id="bunny-h">Hi, main Bunny!</h2>
      <p class="ur-lede">Chhutti kab hai, mood kaisa hai, kahan se nikloge? Itna batao, main offbeat jagahon ka plan bana deta hoon.</p>
      <a class="ur-btn ur-btn--secondary" href="/plan-my-trip/">Bunny se plan banwao</a>
    </div>
  </div>
</section>

<div class="rd-turn">
  <?= $bend('', 'M0 0C0 12 100 0 100 50C100 100 0 88 0 100') ?>

</div>
<?php endif; ?>

<section class="rd-leg rd-how ur-band--sand" id="how" aria-labelledby="how-h">
  <i class="rd-lane" data-rd aria-hidden="true"></i>
  <div class="ur-wrap">
    <div class="rd-head">
      <h2 id="how-h">How it works</h2>
    </div>
    <div>
      <ol class="rd-stops">
<?php /* the step titles are those of /how-it-works/, word for word */
foreach (['Enquire', 'Your quote, in 24 hours', 'A 30–50% advance', 'Your voucher in 2 hours, or a full refund'] as $n => $step): ?>
        <li class="rd-stop rd-step" data-reveal>
          <span class="rd-dot rd-dot--num rd-pop" aria-hidden="true"><?= $n + 1 ?></span>
          <h3><?= e($step) ?></h3>
        </li>
<?php endforeach; ?>
      </ol>
      <div class="rd-stop rd-whys" data-reveal>
        <span class="rd-dot rd-pop" aria-hidden="true"></span>
        <h3>Why travel with us</h3>
        <ul class="ur-ticks">
          <li>One person on WhatsApp, reply within 1 hour</li>
          <li>Stays we’ve checked ourselves</li>
          <li>What’s included, what’s not, what extras cost — before you pay</li>
          <li>Pay only to our business account, with a numbered invoice</li>
        </ul>
      </div>
    </div>
  </div>
</section>

<div class="rd-turn">
  <?= $bend('', 'M0 0C0 12 100 0 100 50C100 100 0 88 0 100') ?>

  <p class="rd-sign rd-pop"><?= e(UR_BASE_CITY) ?></p>
</div>

<section class="rd-leg rd-founder" id="founder" aria-labelledby="adi-h">
  <i class="rd-lane" data-rd aria-hidden="true"></i>
  <div class="ur-wrap">
    <div class="rd-head">
      <div class="ur-standin rd-photo" role="img" aria-label="Photo of adi, not added yet"><span>Photo of adi: not added yet</span></div>
    </div>
    <div>
    <div class="rd-stop" data-reveal>
      <span class="rd-dot rd-pop" aria-hidden="true"></span>
      <h2 id="adi-h">Hi, I’m adi.</h2>
      <p class="ur-lede">About two years of independent travel across India. Based in Jaipur.</p>
      <p>I’m the one person on WhatsApp for your whole trip.</p>
      <p class="rd-links"><a href="/about/">Read our story</a> <a href="https://www.instagram.com/<?= e(UR_IG_FOUNDER) ?>/">@<?= e(UR_IG_FOUNDER) ?> on Instagram</a></p>
    </div>
    <div class="rd-stop rd-new" data-reveal>
      <span class="rd-dot rd-pop" aria-hidden="true"></span>
      <p><strong>We’re new.</strong> First departures are from February 2027, so there are no reviews yet. What protects you: you pay only to the business account, you get a numbered invoice, and your voucher comes within 2 hours of confirmation or you get a full refund.</p>
    </div>
    </div>
  </div>
</section>

<?php /* The road ends in the navy of the closing band: an empty circle, yours to fill. */ ?>
<div class="rd-end ur-band--navy" aria-hidden="true">
  <?= $bend('rd-end__road', 'M0 0C0 60 100 40 100 100') ?>

  <span class="rd-ring rd-pop"></span>
</div>

</div>
<?php
ur_closing();
ur_page_end();
