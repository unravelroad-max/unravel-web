<?php /* Site footer: navy, same on every page. */ ?>
<footer class="ur-footer">
  <div class="ur-footer__in">
    <img class="ur-footer__logo" src="<?= e(ur_asset('/assets/brand/horizontal-colour-on-dark.svg')) ?>" alt="<?= e(UR_NAME) ?>" width="161" height="48" loading="lazy">
    <ul class="ur-footer__list" aria-label="Contact">
      <li><a href="https://www.instagram.com/<?= e(UR_IG_BRAND) ?>/">Instagram @<?= e(UR_IG_BRAND) ?></a></li>
      <li><a href="https://www.instagram.com/<?= e(UR_IG_FOUNDER) ?>/">Founder @<?= e(UR_IG_FOUNDER) ?></a></li>
      <li><a href="<?= e(ur_wa(ur_page()['wa_text'])) ?>">WhatsApp <?= e(UR_WA_DISPLAY) ?></a></li>
      <li><a href="mailto:<?= e(UR_EMAIL) ?>"><?= e(UR_EMAIL) ?></a></li>
    </ul>
    <ul class="ur-footer__list" aria-label="More">
      <li><a href="/cancellation-policy/">Cancellation policy</a></li>
      <li><a href="/payment-terms/">Payment terms</a></li>
      <li><a href="/privacy/">Privacy</a></li>
<?php if (!empty(ur_config()['stays_nav'])): ?>
      <li><a href="/stays/" style="min-width:44px">Stays</a></li><?php // a short word: base.css gives footer links a height, not a width ?>
<?php endif; ?>
      <li><a href="/partners/">List your stay</a></li>
    </ul>
    <p class="ur-footer__end"><?= e(UR_BASE_CITY) ?><br>© <?= date('Y') ?> <?= e(UR_NAME) ?></p>
  </div>
  <img class="ur-footer__art" src="<?= e(ur_asset('/assets/img/footer-road-1600.webp')) ?>" srcset="<?php foreach ([800, 1600, 2560] as $w) { echo e(ur_asset("/assets/img/footer-road-$w.webp")), " {$w}w, "; } ?>" sizes="100vw" width="1600" height="686" alt="Unraveled Road: a 4x4 with luggage on the roof, on a mountain road at dusk" loading="lazy">
</footer>
