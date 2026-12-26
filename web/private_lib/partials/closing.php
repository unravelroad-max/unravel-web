<?php
/* The closing band: the same on every page that has one (see ur_closing() in render.php). Reads $c.
   Navy, left-aligned. One button: yellow, or the outline style on phones while the bottom bar
   (which already holds the yellow button) is on the page. */
$page = ur_page();
?>
<section class="ur-section ur-band--navy ur-closing<?= $page['bar'] ? ' ur-closing--bar' : '' ?>" id="closing" aria-labelledby="closing-h">
  <div class="ur-wrap" data-reveal>
    <h2 id="closing-h"><?= e($c['heading']) ?></h2>
<?php if ($c['text'] !== ''): ?>
    <p class="ur-closing__text"><?= e($c['text']) ?></p>
<?php endif; ?>
    <div class="ur-actions">
<?php if ($c['quote']): ?>
      <a class="ur-btn ur-btn--primary" href="#quote" data-quote-open<?= $c['package'] !== '' ? ' data-package="' . e($c['package']) . '"' : '' ?>>Get my quote</a>
<?php else: ?>
      <a class="ur-btn ur-btn--primary" href="/custom-trip/">Plan my custom trip</a>
<?php endif; ?>
      <a class="ur-wa-link" href="<?= e(ur_wa($page['wa_text'])) ?>"><span class="ur-wa-link__disc"><?= ur_icon('wa') ?></span><span>Chat on WhatsApp</span></a>
    </div>
    <p class="ur-closing__hours"><?= e(UR_HOURS) ?></p>
  </div>
</section>
