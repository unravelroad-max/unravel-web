<?php
/* Cancellation policy: PRD section 6.4, in plain percentages. A draft until the founder confirms it. */
require __DIR__ . '/../private_lib/render.php';

$refunds = [
    ['30 or more', 90, '10% is kept for supplier holds'],
    ['15 to 29', 50, ''],
    ['7 to 14', 25, ''],
    ['Fewer than 7, or no-show', 0, ''],
];

ur_page_start([
    'title'       => 'Cancellation policy | Unraveled Road',
    'description' => 'What you get back if you cancel a trip with Unraveled Road, by how many days are left before departure.',
    'family'      => 'person',
    'path'        => '/cancellation-policy/',
    'css'         => ['brand', 'person'],
    'js'          => ['person'],
]);
?>
<article class="ur-section ps-doc">
  <div class="ur-wrap ur-read">
    <header class="ps-doc__head" data-bar-after>
      <p class="ur-eyebrow">Policy</p>
      <h1 data-rise>Cancellation policy</h1>
      <p class="ur-lede">What you get back if you cancel, by how many days are left before departure.</p>
      <p class="ur-standin ps-draft"><span><strong>Draft, being confirmed.</strong> The founder is checking these figures against each stay’s own terms. They are not final.</span></p>
    </header>

    <section aria-labelledby="refund-h">
      <h2 id="refund-h">If you cancel</h2>
      <p>The refund is a share of the amount you have paid.</p>
      <table class="ps-table">
        <caption class="ur-vh">Refund if you cancel, by days before departure</caption>
        <thead><tr><th scope="col">Days before departure</th><th scope="col">Refund of the amount paid</th></tr></thead>
        <tbody>
<?php foreach ($refunds as [$days, $pct, $note]): ?>
          <tr>
            <th scope="row"><?= e($days) ?></th>
            <td><span class="ps-fig"><?= $pct ?>%</span><span class="ps-meter" aria-hidden="true"><i style="--v:<?= $pct / 100 ?>"></i></span><?= $note !== '' ? '<span class="ps-table__note">' . e($note) . '</span>' : '' ?></td>
          </tr>
<?php endforeach; ?>
        </tbody>
      </table>
    </section>

    <section class="ps-sec" aria-labelledby="change-h" data-reveal>
      <h2 id="change-h">If you need to change your dates</h2>
      <p>One free date change where the supplier allows it.</p>
    </section>

    <section class="ps-sec" aria-labelledby="cannot-h" data-reveal>
      <h2 id="cannot-h">If we can’t confirm your booking</h2>
      <p>You get a full refund. Either your voucher reaches you within 2 hours of confirmation, or your money comes back.</p>
    </section>

    <section class="ps-sec" aria-labelledby="ask-h" data-reveal>
      <h2 id="ask-h">Questions about this</h2>
      <p>One person on WhatsApp, for the whole trip. <?= e(UR_HOURS) ?></p>
      <p><a class="ur-wa-link" href="<?= e(ur_wa('Hi Unraveled Road, I have a question about the cancellation policy.')) ?>"><span class="ur-wa-link__disc"><?= ur_icon('wa') ?></span><span>Chat on WhatsApp</span></a></p>
      <ul class="ps-also" aria-label="Also read">
        <li><a href="/payment-terms/">Payment terms</a></li>
        <li><a href="/how-it-works/">How it works</a></li>
        <li><a href="/privacy/">Privacy</a></li>
      </ul>
    </section>
  </div>
</article>
<?php
ur_closing();
ur_page_end();
