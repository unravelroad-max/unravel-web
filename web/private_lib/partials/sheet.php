<?php
/* The quote sheet: on every page, opened by any element with data-quote-open.
   Without JavaScript it is an ordinary section at the foot of the page (the dialog is printed open). */
$page  = ur_page();
$trips = [];
foreach (ur_packages() as $p) {
    $trips[$p['slug']] = ['title' => $p['title'], 'waitlist' => $p['status'] === 'waitlist'];
}
$titles = ['quote' => 'Get my quote', 'custom' => 'Plan my custom trip', 'waitlist' => 'Join the waitlist'];
?>
<dialog class="ur-sheet" id="quote" open aria-labelledby="quote-title" data-sheet
  data-trips="<?= e(json_encode($trips, JSON_UNESCAPED_UNICODE)) ?>"
  data-title-quote="<?= e($titles['quote']) ?>" data-title-custom="<?= e($titles['custom']) ?>" data-title-waitlist="<?= e($titles['waitlist']) ?>">
  <div class="ur-sheet__head">
    <div>
      <h2 class="ur-sheet__title" id="quote-title" tabindex="-1" data-sheet-title><?= e($titles[$page['form_type'] === 'waitlist' ? 'waitlist' : 'quote']) ?></h2>
      <p class="ur-sheet__sub" data-sheet-sub><?= e($trips[$page['package']]['title'] ?? '') ?></p>
    </div>
    <button type="button" class="ur-sheet__close" data-sheet-close data-js aria-label="Close the form"><?= ur_icon('close') ?></button>
  </div>
  <div class="ur-sheet__body">
<?php ur_lead_form(['id' => 'quote-form', 'type' => $page['form_type'], 'package' => $page['package'], 'switchable' => true]); ?>
  </div>
</dialog>
