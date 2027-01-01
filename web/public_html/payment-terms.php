<?php
/* Payment terms: advance, voucher or refund, balance, where to pay. A draft until the founder confirms it. */
require __DIR__ . '/../private_lib/render.php';
ur_page_start([
    'title'       => 'Payment terms | Unraveled Road',
    'description' => 'A 30–50% advance, paid only to our business account, with a numbered invoice. Voucher in 2 hours or a full refund.',
    'family'      => 'person',
    'path'        => '/payment-terms/',
    'css'         => ['brand', 'person'],
    'js'          => ['person'],
]);
?>
<article class="ur-section ps-doc">
  <div class="ur-wrap ur-read">
    <header class="ps-doc__head" data-bar-after>
      <p class="ur-eyebrow">Policy</p>
      <h1 data-rise>Payment terms</h1>
      <p class="ur-lede">How much you pay, when, and where. Pay only to our business account, with a numbered invoice.</p>
      <p class="ur-standin ps-draft"><span><strong>Draft, being confirmed.</strong> The founder has not confirmed these terms yet. They are not final.</span></p>
    </header>

    <ul class="ps-facts" aria-label="The three figures">
      <li>
        <p class="ps-fig" aria-hidden="true">30–50%</p>
        <p><span class="ur-vh">30–50% </span>of the quote, when you accept it.</p>
      </li>
      <li>
        <p class="ps-fig" aria-hidden="true">2<small>hours</small></p>
        <p><span class="ur-vh">2 hours </span>from confirmation to your voucher — or a full refund.</p>
      </li>
      <li>
        <p class="ps-fig" aria-hidden="true">10–15<small>days</small></p>
        <p><span class="ur-vh">10–15 days </span>before you travel, the balance is due.</p>
      </li>
    </ul>

    <section class="ps-sec" aria-labelledby="before-h" data-reveal>
      <h2 id="before-h">Before you pay anything</h2>
      <p>Price on request — we quote for your exact dates in 24 hours. Your quote says what’s included, what’s not and what extras cost — before you pay.</p>
    </section>

    <section class="ps-sec" aria-labelledby="advance-h" data-reveal>
      <h2 id="advance-h">The advance</h2>
      <p>When you accept your quote, you pay an advance of 30–50%.</p>
    </section>

    <section class="ps-sec" aria-labelledby="voucher-h" data-reveal>
      <h2 id="voucher-h">Your voucher, or your money back</h2>
      <p>Your voucher reaches you within 2 hours of confirmation. If we can’t confirm your booking, you get a full refund.</p>
    </section>

    <section class="ps-sec" aria-labelledby="balance-h" data-reveal>
      <h2 id="balance-h">The balance</h2>
      <p>The rest is due 10–15 days before you travel.</p>
    </section>

    <section class="ps-sec" aria-labelledby="where-h" data-reveal>
      <h2 id="where-h">Where you pay</h2>
      <p>Only to the Unraveled Road business account. Every payment gets a numbered invoice and a written confirmation.</p>
      <p class="ps-never">Never pay to a personal account. If anyone asks you to, don’t — message us on WhatsApp first.</p>
    </section>

    <section class="ps-sec" aria-labelledby="cancel-h" data-reveal>
      <h2 id="cancel-h">If you cancel</h2>
      <p>What you get back depends on how many days are left before departure. The figures are in the <a href="/cancellation-policy/">cancellation policy</a>.</p>
    </section>

    <section class="ps-sec" aria-labelledby="ask-h" data-reveal>
      <h2 id="ask-h">Questions about this</h2>
      <p>One person on WhatsApp, for the whole trip. <?= e(UR_HOURS) ?></p>
      <p><a class="ur-wa-link" href="<?= e(ur_wa('Hi Unraveled Road, I have a question about the payment terms.')) ?>"><span class="ur-wa-link__disc"><?= ur_icon('wa') ?></span><span>Chat on WhatsApp</span></a></p>
      <ul class="ps-also" aria-label="Also read">
        <li><a href="/cancellation-policy/">Cancellation policy</a></li>
        <li><a href="/how-it-works/">How it works</a></li>
        <li><a href="/privacy/">Privacy</a></li>
      </ul>
    </section>
  </div>
</article>
<?php
ur_closing();
ur_page_end();
