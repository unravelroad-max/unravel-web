<?php
/* Custom trip: the two-step enquiry form as a full page, with what we can be held to beside it. */
require __DIR__ . '/../private_lib/render.php';
ur_page_start([
    'title'       => 'Plan my custom trip | Unraveled Road',
    'description' => 'Not seeing your trip? Tell us where and when. We quote for your exact dates in 24 hours.',
    'family'      => 'person',
    'path'        => '/custom-trip/',
    'css'         => ['brand', 'person'],
    'js'          => ['person'],
    'bar'         => false,
]);
?>
<section class="ur-section ps-custom">
  <div class="ur-wrap ps-custom__in">
    <div>
      <p class="ur-eyebrow">Plan my custom trip</p>
      <h1 data-rise>Not seeing your trip?</h1>
      <p class="ur-lede">Tell us where you want to go. Price on request — we quote for your exact dates in 24 hours.</p>
    </div>
    <div class="ur-panel ps-custom__form">
<?php ur_lead_form(['id' => 'custom', 'type' => 'custom']); ?>
    </div>
    <ul class="ps-facts ps-custom__held" aria-label="What happens next">
      <li>
        <p class="ps-fig" aria-hidden="true">1<small>hour</small></p>
        <p>A reply on WhatsApp, usually within the hour, 9 AM–9 PM. One person, for the whole trip.</p>
      </li>
      <li>
        <p class="ps-fig" aria-hidden="true">24<small>hours</small></p>
        <p>A yes or a no within 24 hours. If we don’t have checked stays there yet, we say so instead of quoting blind.</p>
      </li>
    </ul>
  </div>
</section>
<?php ur_page_end();
