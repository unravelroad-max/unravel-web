/* The founder's panel. Every screen works without this file: it only asks "sure?" before a change that cannot be undone. */
document.addEventListener('submit', function (e) {
  var ask = e.submitter && e.submitter.getAttribute('data-confirm');
  if (ask && !window.confirm(ask)) e.preventDefault();
});
