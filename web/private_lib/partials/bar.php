<?php
/* Phone bottom bar. site.js shows it once the element marked data-bar-after has scrolled away. */
$page  = ur_page();
$label = $page['form_type'] === 'waitlist' ? 'Join the waitlist' : 'Get my quote';
?>
<nav class="ur-bar" data-bar aria-label="Quick actions" hidden>
  <a class="ur-btn ur-btn--primary" href="#quote" data-quote-open><?= e($label) ?></a>
  <a class="ur-btn ur-btn--wa ur-bar__wa" href="<?= e(ur_wa($page['wa_text'])) ?>" aria-label="Chat on WhatsApp"><?= ur_icon('wa') ?></a>
</nav>
