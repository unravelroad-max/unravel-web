<?php
/* The intro overlay, first thing in <body> on a page that sets 'intro' => true. Hidden unless intro-gate.js
   decides the intro plays; intro.js draws the scene into the first child. Skip must stay the last child. */
?>
<div id="ur-intro" hidden>
<div class="ur-intro__stage" aria-hidden="true"></div>
<p class="ur-intro__name" aria-hidden="true"><span><?= e(UR_NAME) ?></span><span class="ur-intro__line">Small-group &amp; couple trips across India.</span></p>
<button type="button" class="ur-intro__skip" aria-label="Skip intro">Skip intro<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>
</div>
