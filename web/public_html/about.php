<?php
/* About: the founder, the one person on WhatsApp, the day in Jaipur. Only facts from the brief. */
require __DIR__ . '/../private_lib/render.php';

/* The time in Jaipur, worked out here so the bar is right with no JavaScript; person.js then keeps it live.
   UR_TEST_NOW fixes the clock for the checks and is read by the local preview server only. */
$fake  = PHP_SAPI === 'cli-server' ? (string) getenv('UR_TEST_NOW') : '';
$now   = new DateTimeImmutable($fake !== '' ? $fake : 'now', new DateTimeZone('Asia/Kolkata'));
$mins  = (int) $now->format('G') * 60 + (int) $now->format('i');
$open  = $mins >= 540 && $mins < 1260; // 9 AM to 9 PM
$says  = [
    'open'  => 'Inside reply hours — we usually reply within the hour.',
    'early' => 'Outside reply hours. We reply from 9 AM.',
    'late'  => 'Outside reply hours. It’s late — expect us by 10 AM.',
];

ur_page_start([
    'title'       => 'About | Unraveled Road',
    'description' => 'Unraveled Road is run by one person, adi, from Jaipur. About two years of independent travel across India.',
    'family'      => 'person',
    'path'        => '/about/',
    'css'         => ['person'],
    'js'          => ['person'],
]);
?>
<section class="ur-section ps-hero">
  <div class="ur-wrap ps-hero__in ps-about">
    <div>
      <p class="ur-eyebrow">The founder</p>
      <h1 data-rise>Hi, I’m adi.</h1>
      <p class="ur-lede">About two years of independent travel across India. Based in Jaipur.</p>
      <p class="ps-hero__more">Unraveled Road is a travel company in Jaipur, run by one founder. <a href="https://www.instagram.com/<?= e(UR_IG_FOUNDER) ?>/">@<?= e(UR_IG_FOUNDER) ?> on Instagram</a></p>
      <div class="ur-actions" data-bar-after>
        <a class="ur-btn ur-btn--primary" href="#quote" data-quote-open>Get my quote</a>
        <a class="ur-wa-link" href="<?= e(ur_wa()) ?>"><span class="ur-wa-link__disc"><?= ur_icon('wa') ?></span><span>Chat on WhatsApp</span></a>
      </div>
    </div>
    <div class="ps-about__face" data-reveal>
      <div class="ur-standin ps-face" role="img" aria-label="Photo of adi, not added yet"><span>Photo of adi: not added yet</span></div>
    </div>
  </div>
</section>

<section class="ur-section ur-band--navy" aria-labelledby="one-h">
  <div class="ur-wrap ps-one">
    <svg class="ps-one__fig" viewBox="0 0 56 200" aria-hidden="true" focusable="false"><path d="M4 50 50 6V198"/></svg>
    <h2 class="ps-one__txt" id="one-h"><span class="ur-vh">One </span>person on WhatsApp, for the whole trip.</h2>
    <div class="ps-one__side">
      <p class="ps-day__hours"><?= e(UR_HOURS) ?></p>
      <div class="ps-day<?= $open ? ' is-open' : '' ?>" data-ps-day data-open="<?= e($says['open']) ?>" data-early="<?= e($says['early']) ?>" data-late="<?= e($says['late']) ?>">
        <div class="ps-day__bar" aria-hidden="true" style="--now:<?= round($mins / 14.4, 2) ?>%">
          <span class="ps-day__track"></span><span class="ps-day__open"></span><span class="ps-day__fill"></span>
          <span class="ps-day__t ps-day__t--am">9 AM</span><span class="ps-day__t ps-day__t--pm">9 PM</span>
          <span class="ps-day__now"><span class="ps-day__ring"></span><span class="ps-day__dot"></span></span>
        </div>
        <p class="ps-day__say"><strong><span data-ps-time><?= e($now->format('g:i A')) ?></span> in Jaipur <span data-ps-when>when this page loaded</span>.</strong> <span data-ps-state><?= e($says[$open ? 'open' : ($mins < 540 ? 'early' : 'late')]) ?></span></p>
      </div>
      <a class="ur-wa-link" href="<?= e(ur_wa()) ?>"><span class="ur-wa-link__disc"><?= ur_icon('wa') ?></span><span>Chat on WhatsApp</span></a>
    </div>
  </div>
</section>

<section class="ur-section" aria-labelledby="what-h">
  <div class="ur-wrap">
    <div class="ps-what" data-reveal>
      <h2 id="what-h">What Unraveled Road is</h2>
      <p class="ur-lede">Offbeat small-group trips and private couple trips across India, with local stays we’ve checked ourselves.</p>
      <p>It is not a booking engine, not a discount brand and not a party-trip brand.</p>
    </div>
    <ul class="ps-facts ps-facts--wide">
      <li>
        <p class="ps-fig" aria-hidden="true"><small class="ps-fig__pre">about</small>2<small>years</small></p>
        <p><span class="ur-vh">About 2 years </span>of independent travel across India.</p>
      </li>
      <li>
        <p class="ps-fig" aria-hidden="true">8–10</p>
        <p><span class="ur-vh">8 to 10 </span>travellers in a small group.</p>
      </li>
      <li>
        <p class="ps-fig" aria-hidden="true">18–35</p>
        <p><span class="ur-vh">18 to 35: </span>the ages our small-group trips are for.</p>
      </li>
    </ul>
  </div>
</section>

<section class="ur-section ur-band--sand" aria-labelledby="why-h">
  <div class="ur-wrap ps-split">
    <h2 id="why-h" data-reveal>Why travel with us</h2>
    <ul class="ps-rules ps-why" data-reveal-group>
      <li data-reveal>One person on WhatsApp, reply within 1 hour</li>
      <li data-reveal>Stays we’ve checked ourselves</li>
      <li data-reveal>What’s included, what’s not, what extras cost — before you pay</li>
      <li data-reveal>Pay only to our business account, with a numbered invoice</li>
    </ul>
  </div>
</section>

<?php
ur_closing();
ur_page_end();
