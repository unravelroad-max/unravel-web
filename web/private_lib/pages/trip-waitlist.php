<?php
/* A trip that is waitlist only (Meghalaya): the road that is not open yet, on navy. Gets $trip.
   Only what the founder's documents say is here: the draft route, what is still being checked,
   and the waitlist form. No itinerary, no dates, no promises. */
ur_page_start([
    'title'       => $trip['seo']['title'],
    'description' => $trip['seo']['description'],
    'family'      => 'road',
    'path'        => '/trips/' . $trip['slug'] . '/',
    'css'         => ['brand', 'road'],
    'js'          => ['road'],
    'package'     => $trip['slug'],
    'bar'         => false, // the form is in the page
]);
$route  = ['Shillong' => [18.75, 12], 'Sohra' => [78, 36], 'Nongriat' => [22, 64], 'Shnongpat / Dawki' => [75, 92]];
$checks = ['Stays', 'Drive times', 'Local cabs', 'Root-bridge guides'];
?>
<div class="rd-wl ur-band--navy">

<section class="rd-wl__hero">
  <div class="ur-wrap">
    <p class="rd-crumb"><a href="/trips/">‹ Trips</a></p>
    <p class="ur-badges"><?php foreach (ur_trip_badges($trip) as $b): ?><span class="rd-coming"><?= e($b) ?></span> <?php endforeach; ?></p>
    <h1 data-rise><?= e($trip['title']) ?>, slowly.</h1>
    <p class="ur-lede">Not open for booking yet. Join the waitlist and we’ll message you on WhatsApp.</p>
    <p class="ur-actions"><a class="ur-btn ur-btn--primary" href="#waitlist">Join the waitlist</a></p>
  </div>
  <?php /* Drawn 1200 wide; the 520 in the middle is what a phone shows. Taller screens see more sky above. */ ?>
  <svg class="rd-mist" viewBox="340 0 520 420" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
    <filter id="rd-soft" x="-5%" y="-60%" width="110%" height="220%"><feGaussianBlur stdDeviation="4"/></filter>
    <g class="rd-f-cream rd-layer" opacity=".7">
      <circle cx="402" cy="-214" r="1.8"/><circle cx="512" cy="-150" r="2.2"/><circle cx="640" cy="-236" r="1.6"/><circle cx="716" cy="-52" r="1.8"/><circle cx="452" cy="-48" r="2"/><circle cx="832" cy="-188" r="1.8"/><circle cx="586" cy="-84" r="1.6"/><circle cx="372" cy="-112" r="1.6"/><circle cx="806" cy="16" r="2"/><circle cx="548" cy="30" r="1.6"/><circle cx="388" cy="52" r="1.8"/><circle cx="664" cy="48" r="1.6"/>
      <circle cx="120" cy="40" r="2"/><circle cx="236" cy="66" r="1.6"/><circle cx="-40" cy="60" r="1.8"/><circle cx="960" cy="34" r="1.8"/><circle cx="1090" cy="20" r="2"/><circle cx="1230" cy="62" r="1.6"/>
      <path d="M766-131a22 22 0 1 0 12 33.600a19 19 0 0 1-12-33.600z"/>
    </g>
    <path class="rd-f-ridge rd-layer" opacity=".16" d="M-300 420V150c100 0 140-30 200-30h220c50 0 60-24 110-24h240c50 0 70 42 130 42s100-54 160-54h250c50 0 70 44 130 44h160c60 0 100 22 200 22v270z"/>
    <path class="rd-f-mist rd-layer" opacity=".2" filter="url(#rd-soft)" d="M-100 168C40 150 180 172 320 160s240-14 380-2 200 14 310 4c-50 16-150 18-250 22s-240-12-380 0-300-8-480-16z"/>
    <path class="rd-f-ridge rd-layer" opacity=".3" d="M-300 420V262c100-22 200-12 300 18 90-44 170-16 260-46s170 22 270-10 190 40 290 4 250-30 380 6c100 18 200 6 300 28v158z"/>
    <g class="rd-f-mist rd-layer" opacity=".26" filter="url(#rd-soft)">
      <path d="M-60 300C60 286 150 306 250 294s180-16 270-4 100 14 148 8c-28 14-88 14-148 18s-140-8-230 2-190-8-350 6z"/>
      <path d="M1260 260c-110-8-180 10-280 2s-180-10-260 2-80 12-124 8c44 12 104 10 164 12s140-8 240 2 160-8 260 2z"/>
    </g>
    <path class="rd-f-ridge rd-layer" opacity=".62" d="M-300 420v-90c100-12 200 18 300 6 70-26 150-30 230-16s130-34 210-30 100 32 160 30 100-30 170-26 130 26 210 18 140-20 220-10c100-12 200 14 300 8v110z"/>
    <path class="rd-f-mist rd-layer" opacity=".3" filter="url(#rd-soft)" d="M250 350c80-14 170 2 270-8s180-12 280-2 120 12 168 6c-38 14-108 12-178 16s-150-8-250 2-190-6-290-14z"/>
    <g class="rd-layer">
      <path class="rd-f-navy" d="M-300 420v-48c100 8 210 8 300-10 90-20 220-32 330-28 62 2 106 4 134 10 24 6 34 32 56 52 26 20 120 20 148 4 22-16 38-28 70-36 52-10 122-18 202-18 100 0 180 6 260 12 100 8 200-4 300 4v58z"/>
      <path class="rd-s-mist" opacity=".5" d="M566 408q8-3 16 0t16 0M610 411q7-3 14 0"/>
      <g transform="translate(0 -10)">
        <path class="rd-f-navy" d="M372 300c-10-16 4-32 22-32 4-18 30-26 46-16 12-14 42-12 50 4 18-4 34 10 28 26 12 8 6 24-8 24-10 8-26 6-32 0-16 8-38 6-46-2-12 8-32 8-38 0-10 4-20 2-22-4z"/>
        <path class="rd-s-navy" stroke-width="10" d="M456 358c0-18-6-32-10-52"/>
        <path class="rd-s-navy" stroke-width="6" d="M466 356c0-16 4-30 12-48"/>
        <path class="rd-s-navy" stroke-width="4" d="M444 356c-2-16-8-32-16-50"/>
        <path class="rd-s-navy" stroke-width="1.8" d="M392 306q-2 14 0 26M404 310q2 10 0 18M416 310q-1 16 1 30M494 310q2 10 0 20M506 306q-1 8 1 14"/>
        <path class="rd-s-navy" stroke-width="2.6" d="M756 376c0-28-2-50-6-76M780 372c0-36 2-66 8-98M806 366c0-20-2-36-4-52"/>
        <path class="rd-s-navy" stroke-width="2.6" d="M750 300q-10-8-19-2M750 300q-6-12-16-13M750 300q0-12 5-17M750 300q9-10 17-7M750 300q11-3 18 5M788 274q-10-8-19-2M788 274q-6-12-16-13M788 274q0-12 5-17M788 274q9-10 17-7M788 274q11-3 18 5M802 314q-10-8-19-2M802 314q-6-12-16-13M802 314q0-12 5-17M802 314q9-10 17-7M802 314q11-3 18 5"/>
        <path class="rd-s-navy" stroke-width="12" d="M460 353c76 32 192 46 284 21"/>
        <path class="rd-s-navy" stroke-width="4" d="M450 330c40 14 64 26 100 30s70 10 104 6 70-8 98-15"/>
        <path class="rd-s-navy" stroke-width="3" d="M452 322c28 16 48 30 72 34s36 14 76 8 40-10 82-2 48 4 72-6"/>
        <path class="rd-s-navy" stroke-width="2.4" d="M488 343q5 10 3 21M517 352q-4 10-1 20M552 360q4 9 1 19M581 363q-4 10 0 20M618 365q3 11 0 22M649 366q-4 11 1 22M686 363q4 11 0 22M716 358q-3 12 1 23"/>
        <path class="rd-s-navy" stroke-width="2.2" d="M498 369q-2 5 1 11M512 373q2 9-1 18M527 377q-2 12 1 24M543 380q1 6 0 12M559 382q3 14-2 27M574 384q-1 8 1 15M589 386q-2 15 1 30M606 387q2 10 0 19M622 388q-3 14 2 28M638 389q2 7-1 13M652 389q-1 11 0 22M666 388q2 6-1 12M678 387q-1 5 0 9"/>
      </g>
    </g>
  </svg>
</section>

<div class="ur-wrap rd-wl__grid">
  <section aria-labelledby="route-h">
    <div class="rd-tag">
      <h2 id="route-h" data-reveal>The draft route</h2>
      <span class="ur-badge">Draft</span>
    </div>
    <div class="rd-map">
      <svg viewBox="0 0 320 400" aria-hidden="true" focusable="false"><path class="rd-dots" d="M60 48C60 112 250 78 250 144C250 214 70 188 70 256C70 326 240 304 240 368"/></svg>
      <img class="rd-map__car" src="<?= e(ur_asset('/assets/img/road/car.svg')) ?>" alt="" width="48" height="28">
      <ol aria-label="Draft route, in order">
<?php foreach ($route as $place => [$x, $y]): ?>
        <li style="--x:<?= e((string) $x) ?>%;--y:<?= e((string) $y) ?>%"><span class="rd-pin rd-pop" aria-hidden="true"></span><?= e($place) ?></li>
<?php endforeach; ?>
      </ol>
    </div>
    <p data-reveal>A draft. The route can change before we open this trip.</p>
  </section>

  <?php /* the form comes before the list: at 1440x900 its yellow button and the closing band's are then never on one screen */ ?>
  <div class="rd-wl__side">
  <section class="rd-join" id="waitlist" aria-labelledby="join-h">
    <div class="ur-panel">
      <h2 id="join-h">Join the waitlist</h2>
      <p>We’ll message you on WhatsApp when rates are locked.</p>
<?php ur_lead_form(['id' => 'waitlist-form', 'type' => 'waitlist', 'package' => $trip['slug']]); ?>
    </div>
  </section>

  <section aria-labelledby="checks-h">
    <h2 id="checks-h" data-reveal>What we’re checking on the ground before we sell this</h2>
    <ul class="rd-checks" data-reveal-group>
<?php foreach ($checks as $c): ?>
      <li data-reveal><?= e($c) ?></li>
<?php endforeach; ?>
    </ul>
  </section>
  </div>
</div>

</div>
<?php
ur_closing(['heading' => 'Somewhere else in mind?']);
ur_page_end();
