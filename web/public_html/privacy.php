<?php
/* Privacy: what the form collects, why, for how long, how to have it deleted. Plain language.
   A draft until a lawyer has reviewed it: this page states what the site does, not legal conclusions. */
require __DIR__ . '/../private_lib/render.php';
require_once __DIR__ . '/../private_lib/bunny.php';
ur_page_start([
    'title'       => 'Privacy | Unraveled Road',
    'description' => 'What Unraveled Road stores when you send an enquiry, why, and how to have it deleted.',
    'family'      => 'person',
    'path'        => '/privacy/',
    'css'         => ['brand', 'person'],
    'js'          => ['person'],
]);
?>
<article class="ur-section ps-doc">
  <div class="ur-wrap ur-read">
    <header class="ps-doc__head" data-bar-after>
      <p class="ur-eyebrow">Policy</p>
      <h1 data-rise>Privacy</h1>
      <p class="ur-lede">What we store when you send an enquiry, why, for how long, and how to have it deleted.</p>
      <p class="ur-standin ps-draft"><span><strong>Draft, waiting for a lawyer’s review.</strong> This page says in plain words what the site does today. It is not final legal wording.</span></p>
    </header>

    <ul class="ps-facts" aria-label="The two figures">
      <li>
        <p class="ps-fig" aria-hidden="true">24<small>months</small></p>
        <p><span class="ur-vh">24 months </span>before an enquiry with no booking is removed.</p>
      </li>
      <li>
        <p class="ps-fig" aria-hidden="true">30<small>days</small></p>
        <p><span class="ur-vh">30 days </span>at most to delete your details, once you ask.</p>
      </li>
    </ul>

    <section class="ps-sec" aria-labelledby="what-h" data-reveal>
      <h2 id="what-h">What the form collects</h2>
      <ul>
        <li>Your name.</li>
        <li>Your WhatsApp number.</li>
        <li>Your travel details: the trip or place, the month or dates, how many travellers, where you start from, your budget band, the kind of stay, and your note if you write one.</li>
        <li>Your consent to be contacted on WhatsApp, with the time you gave it.</li>
        <li>How you reached the form: the page you were on and the link that brought you to the site.</li>
        <li>A scrambled code made from your internet address, used to stop repeated automatic sends. The address itself is not stored.</li>
      </ul>
      <p>We never ask for your email.</p>
    </section>

    <section class="ps-sec" aria-labelledby="why-h" data-reveal>
      <h2 id="why-h">Why</h2>
      <p>To reply to you on WhatsApp about your trip and to prepare your quote. Your enquiry is saved and a copy is emailed to adi, the one person who replies to you.</p>
    </section>

    <section class="ps-sec" aria-labelledby="not-h" data-reveal>
      <h2 id="not-h">What we don’t collect here</h2>
      <p>No ID documents are collected on this website: no Aadhaar, no passport, no ID numbers.</p>
    </section>

    <section class="ps-sec" aria-labelledby="long-h" data-reveal>
      <h2 id="long-h">How long we keep it</h2>
      <p>An enquiry that did not become a booking is removed after 24 months.</p>
    </section>

    <section class="ps-sec" aria-labelledby="delete-h" data-reveal>
      <h2 id="delete-h">How to have it deleted</h2>
      <p>Ask on WhatsApp or by email. It is done within 30 days.</p>
    </section>

<?php if (ur_bunny_on(ur_config())): ?>
    <section class="ps-sec" aria-labelledby="bunny-h" id="bunny" data-reveal>
      <h2 id="bunny-h">If you chat with Bunny, our AI guide</h2>
      <p class="ur-standin ps-draft"><span><strong>Draft, waiting for a lawyer’s review.</strong> This part was added with Bunny and is not final either.</span></p>
      <ul>
        <li>Your name, WhatsApp number and trip answers are saved as an enquiry, as above.</li>
        <li>Your trip answers and what you type are sent to an outside AI service, which writes the reply. Your name is not sent, and a phone number typed in the chat is hidden first. We choose only services that say they do not keep chats or train on them.</li>
        <li>We do not store the chat. It is deleted from our server after about 30 minutes without a message.</li>
      </ul>
    </section>

<?php endif; ?>
    <section class="ps-sec" aria-labelledby="owners-h" id="owners" data-reveal>
      <h2 id="owners-h">If you own a stay and sign up as a partner</h2>
      <p class="ur-standin ps-draft"><span><strong>Draft, waiting for a lawyer’s review.</strong> This part was added with the partner sign-up and is not final either.</span></p>
      <p>The <a href="/partners/">partner sign-up</a> stores more than an enquiry does:</p>
      <ul>
        <li>Your name, your WhatsApp number and your email. Here we do ask for an email: you log in with it.</li>
        <li>Your property’s name, kind and address, and how many rooms or beds it has.</li>
        <li>Your GST number and your tourism or homestay registration number, if you give them.</li>
        <li>Your password, stored only in a scrambled form that we cannot read back.</li>
        <li>The time you accepted the partner terms, and which version.</li>
        <li>The rooms, prices and sold-out dates you enter.</li>
        <li>What we note when we check your stay: which checks are done, when we spoke, and our decision.</li>
      </ul>
      <p>We use these to check your property, to contact you and to show your stay to travellers. Travellers see your area, not your property’s name or address, until their booking is confirmed.</p>
      <p>While you are on the partner pages, one cookie keeps you logged in. It ends when you close the browser or after 30 minutes without use. It is not used to follow you.</p>
      <p>If we would like to list your stay, we may write down its name, town, contact person, phone number and email ourselves and email you an invitation. Tell us and we delete it.</p>
      <p>To have your partner account and its details deleted, ask on WhatsApp or by email.</p>
    </section>

    <section class="ps-sec" aria-labelledby="who-h" data-reveal>
      <h2 id="who-h">Who to contact</h2>
      <p>adi, the founder of Unraveled Road. <?= e(UR_BASE_CITY) ?>.</p>
      <p><a class="ur-wa-link" href="<?= e(ur_wa('Hi Unraveled Road, I have a question about my details and privacy.')) ?>"><span class="ur-wa-link__disc"><?= ur_icon('wa') ?></span><span>WhatsApp <?= e(UR_WA_DISPLAY) ?></span></a></p>
      <p><a class="ps-more" href="mailto:<?= e(UR_EMAIL) ?>"><?= e(UR_EMAIL) ?></a></p>
      <ul class="ps-also" aria-label="Also read">
        <li><a href="/cancellation-policy/">Cancellation policy</a></li>
        <li><a href="/payment-terms/">Payment terms</a></li>
        <li><a href="/how-it-works/">How it works</a></li>
      </ul>
    </section>
  </div>
</article>
<?php
ur_closing();
ur_page_end();
