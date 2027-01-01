/* The Bunny section on the home page: he waves while he is on screen, and a question goes where the form says. */
UR.onReady(function (UR) {
  'use strict';
  var form = document.querySelector('[data-hello-ask]');
  if (!form) return;
  var text = form.elements.q, img = document.querySelector('[data-hello]'), still = img.src;
  UR.motion(function () {
    UR.inView(img, function () { img.src = img.dataset.hello; }, { once: false, leave: function () { img.src = still; } });
  });
  text.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
  });
  form.addEventListener('submit', function (e) {
    if (form.hasAttribute('action')) return; // the chat is open: an ordinary form to its page
    e.preventDefault();                      // the site's security policy lets a form post only to this site
    if (text.value.trim()) location.href = UR.wa(text.value.trim());
  });
});
