<?php
/* How it works: the four steps, each with the figure we can be held to, and what happens if something goes wrong. */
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

/* PRD section 6.4. A draft until the founder has checked it against each supplier's terms. */
$refunds = [
    ['30 or more', 90, '10% is kept for supplier holds'],
    ['15 to 29', 50, ''],
    ['7 to 14', 25, ''],
    ['Fewer than 7, or no-show', 0, ''],
];

ur_page_start([
    'title'       => 'How it works | Unraveled Road',
    'description' => 'Enquire, get a quote in 24 hours, pay a 30–50% advance, and get your voucher in 2 hours or a full refund.',
    'family'      => 'person',
    'path'        => '/how-it-works/',
    'css'         => ['brand', 'person'],
    'js'          => ['person'],
]);
?>
<section class="ur-section ps-hero">
  <div class="ur-wrap ps-hero__in">
    <div>
      <h1 data-rise>How it works</h1>
      <p class="ur-lede">Enquire, get your quote in 24 hours, pay a 30–50% advance, and get your voucher in 2 hours — or a full refund.</p>
      <div class="ur-actions" data-bar-after>
        <a class="ur-btn ur-btn--primary" href="#quote" data-quote-open>Get my quote</a>
        <a class="ur-wa-link" href="<?= e(ur_wa()) ?>"><span class="ur-wa-link__disc"><?= ur_icon('wa') ?></span><span>Chat on WhatsApp</span></a>
      </div>
    </div>
    <div data-reveal>
      <aside class="ur-band--navy ps-card" aria-label="Reply hours">
        <p class="ps-day__hours"><?= e(UR_HOURS) ?></p>
        <div class="ps-day<?= $open ? ' is-open' : '' ?>" data-ps-day data-open="<?= e($says['open']) ?>" data-early="<?= e($says['early']) ?>" data-late="<?= e($says['late']) ?>">
          <div class="ps-day__bar" aria-hidden="true" style="--now:<?= round($mins / 14.4, 2) ?>%">
            <span class="ps-day__track"></span><span class="ps-day__open"></span><span class="ps-day__fill"></span>
            <span class="ps-day__t ps-day__t--am">9 AM</span><span class="ps-day__t ps-day__t--pm">9 PM</span>
            <span class="ps-day__now"><span class="ps-day__ring"></span><span class="ps-day__dot"></span></span>
          </div>
          <p class="ps-day__say"><strong><span data-ps-time><?= e($now->format('g:i A')) ?></span> in Jaipur <span data-ps-when>when this page loaded</span>.</strong> <span data-ps-state><?= e($says[$open ? 'open' : ($mins < 540 ? 'early' : 'late')]) ?></span></p>
        </div>
      </aside>
    </div>
  </div>
</section>

<section class="ur-section ps-flush" aria-label="The four steps">
  <div class="ur-wrap">
    <ol class="ps-steps">
      <li class="ps-step">
        <span class="ps-step__rail" aria-hidden="true"><span class="ps-step__dot">1</span><span class="ps-step__line"></span></span>
        <div class="ps-step__body">
          <p class="ps-fig" aria-hidden="true">9<small>AM</small>–&#8202;9<small>PM</small></p>
          <h2 class="ps-step__title">Enquire</h2>
          <div class="ps-step__text">
            <p>Tell us when, how many of you, where you start from and your budget. Two short steps, then it carries on in WhatsApp.</p>
            <p><?= e(UR_HOURS) ?></p>
          </div>
        </div>
      </li>
      <li class="ps-step">
        <span class="ps-step__rail" aria-hidden="true"><span class="ps-step__dot">2</span><span class="ps-step__line"></span></span>
        <div class="ps-step__body">
          <p class="ps-fig" aria-hidden="true">24<small>hours</small></p>
          <h2 class="ps-step__title">Your quote, in 24 hours</h2>
          <div class="ps-step__text">
            <p>Price on request — we quote for your exact dates in 24 hours.</p>
            <p>What’s included, what’s not, what extras cost — before you pay.</p>
          </div>
        </div>
      </li>
      <li class="ps-step">
        <span class="ps-step__rail" aria-hidden="true"><span class="ps-step__dot">3</span><span class="ps-step__line"></span></span>
        <div class="ps-step__body">
          <p class="ps-fig" aria-hidden="true">30–50%</p>
          <h2 class="ps-step__title">A 30–50% advance</h2>
          <div class="ps-step__text">
            <p>Pay only to our business account, with a numbered invoice. The balance is due 10–15 days before you travel.</p>
            <p><a class="ps-more" href="/payment-terms/">Payment terms</a></p>
          </div>
        </div>
      </li>
      <li class="ps-step">
        <span class="ps-step__rail" aria-hidden="true"><span class="ps-step__dot">4</span><span class="ps-step__line"></span></span>
        <div class="ps-step__body">
          <p class="ps-fig" aria-hidden="true">2<small>hours</small></p>
          <h2 class="ps-step__title">Your voucher in 2 hours, or a full refund</h2>
          <div class="ps-step__text">
            <p>Your voucher reaches you within 2 hours of confirmation. If we can’t confirm your booking, you get a full refund.</p>
          </div>
        </div>
      </li>
    </ol>
  </div>
</section>

<section class="ur-section ur-band--sand" aria-labelledby="wrong-h">
  <div class="ur-wrap ps-split">
    <h2 id="wrong-h" data-reveal>What happens if something goes wrong</h2>
    <ul class="ps-rules">
      <li class="ps-if" data-reveal>
        <h3>We can’t confirm your booking</h3>
        <div class="ps-if__then">
          <p>You get a full refund. Either your voucher reaches you within 2 hours of confirmation, or your money comes back.</p>
        </div>
      </li>
      <li class="ps-if" data-reveal>
        <h3>You need to cancel</h3>
        <div class="ps-if__then">
          <p>What you get back depends on how many days are left before departure. One free date change where the supplier allows it.</p>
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
          <p class="ur-standin ps-draft"><span><strong>Draft, being confirmed.</strong> The founder is checking these figures against each stay’s own terms.</span></p>
          <p><a class="ps-more" href="/cancellation-policy/">Cancellation policy</a></p>
        </div>
      </li>
      <li class="ps-if" data-reveal>
        <h3>You need help, before or during the trip</h3>
        <div class="ps-if__then">
          <p>One person on WhatsApp, for the whole trip. <?= e(UR_HOURS) ?></p>
          <p><a class="ur-wa-link" href="<?= e(ur_wa()) ?>"><span class="ur-wa-link__disc"><?= ur_icon('wa') ?></span><span>Chat on WhatsApp</span></a></p>
        </div>
      </li>
      <li class="ps-if" data-reveal>
        <h3>Someone asks you to pay somewhere else</h3>
        <div class="ps-if__then">
          <p>Don’t. Pay only to our business account, with a numbered invoice. Never to a personal account.</p>
          <p><a class="ps-more" href="/payment-terms/">Payment terms</a></p>
        </div>
      </li>
    </ul>
  </div>
</section>

<?php
ur_closing();
ur_page_end();
