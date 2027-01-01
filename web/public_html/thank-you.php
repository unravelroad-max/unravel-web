<?php
/* Where the form lands when it is sent without JavaScript: /thank-you/?ref=UR-2701-0042.
   A small road moment: the road reaches a marker. */
require __DIR__ . '/../private_lib/render.php';
$ref   = is_string($_GET['ref'] ?? null) && preg_match('/^UR-\d{4}-[0-9A-Z]{4,12}$/', $_GET['ref']) ? $_GET['ref'] : '';
$flash = ur_flash(); // the visitor's name and WhatsApp link, when they have just sent the form
$name  = $ref && is_string($flash['name'] ?? null) ? $flash['name'] : '';
$wa    = $ref && is_string($flash['wa_url'] ?? null) && str_starts_with($flash['wa_url'], 'https://wa.me/') ? $flash['wa_url'] : '';
$hour  = (int) (new DateTimeImmutable('now', new DateTimeZone('Asia/Kolkata')))->format('G');
$late  = $hour < 9 || $hour >= 21; // outside reply hours in Jaipur
$wait  = $ref && ($flash['type'] ?? '') === 'waitlist'; // a waitlist joiner is not waiting for a quote
ur_page_start([
    'title'   => ($ref ? 'Request received' : 'Nothing was sent') . ' | Unraveled Road',
    'family'  => 'road',
    'path'    => '/thank-you/',
    'css'     => ['brand', 'road'],
    'js'      => ['road'],
    'noindex' => true,
    'bar'     => false,
    'wa_text' => $ref ? 'Hi Unraveled Road, I sent a request: ' . $ref . '.' : '',
]);
$d = 'M20 178C84 178 96 110 168 112S238 58 270 70';
?>
<section class="ur-section">
  <div class="ur-wrap rd-moment">
<?php if ($ref): ?>
    <svg class="rd-art" viewBox="0 0 360 200" data-rd-drive="draw" aria-hidden="true" focusable="false">
      <path class="rd-f-sand" d="M0 200c40-34 96-40 150-22s120-30 210-8v30z"/>
      <path class="rd-s-line" stroke-width="2.5" d="M36 60q20-9 40 0M250 150q24-9 48 0"/>
      <path class="rd-bed" d="<?= $d ?>"/><path class="rd-mid" d="<?= $d ?>"/>
      <circle class="rd-f-paper" cx="20" cy="178" r="8"/><circle class="rd-s-navy" cx="20" cy="178" r="8"/>
      <g class="rd-pop"><circle class="rd-f-paper" cx="318" cy="91" r="25"/><circle class="rd-s-navy" stroke-width="3" cx="318" cy="91" r="25"/><path class="rd-s-navy rd-tick" stroke-width="3.5" d="M307 92l8 8 15-17"/></g>
      <g class="rd-car" transform="translate(270 70) rotate(20.6)"><image href="<?= e(ur_asset('/assets/img/road/car.svg')) ?>" x="-24" y="-14" width="48" height="28"/></g>
    </svg>
    <div>
      <h1 data-rise>Got it<?= $name !== '' ? ', ' . e($name) : '' ?>.</h1>
      <p class="rd-ref"><?= $wait ? 'You’re on the waitlist' : 'Your request' ?>: <strong><?= e($ref) ?></strong></p>
      <p>We reply on WhatsApp 9 AM–9 PM, usually within the hour.<?= $wait ? '' : ' Your full quote comes within 24 hours.' ?></p>
<?php if ($late): ?>
      <p>It’s late — expect us by 10 AM.</p>
<?php endif; ?>
      <p class="ur-actions"><a class="ur-btn ur-btn--wa" href="<?= e($wa ?: ur_wa(ur_page()['wa_text'])) ?>"><?= ur_icon('wa') ?>Continue on WhatsApp</a></p>
      <p>While you wait: <a href="/how-it-works/">How it works</a> · <a href="/cancellation-policy/">Cancellation policy</a></p>
    </div>
<?php else: ?>
    <div>
      <h1 data-rise>Nothing was sent from this page.</h1>
      <p class="ur-lede">This page shows your request number after you send the form. To start, ask for a quote or message us.</p>
      <p class="ur-actions"><a class="ur-btn ur-btn--primary" href="#quote" data-quote-open>Get my quote</a> <a class="ur-wa-link" href="<?= e(ur_wa()) ?>"><span class="ur-wa-link__disc"><?= ur_icon('wa') ?></span><span>Chat on WhatsApp</span></a></p>
    </div>
<?php endif; ?>
  </div>
</section>
<?php ur_page_end();
