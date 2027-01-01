/* Unraveled Road: pages with plan cards. In <head>, not deferred: it must be listening before the first paint.
   Every card's photo has a view-transition-name. When the page changes, only one photo should travel:
   - a card and the page it opens: that photo grows or shrinks, the other cards stay where they are;
   - one traveller to another in the same list ("Solo" to "Friends"): the change is marked "filter", and plans.css
     then moves whole cards to their new places.
   Browsers without page transitions open the page as any other. */
['pageswap', 'pagereveal'].forEach(function (event) {
  addEventListener(event, function (e) {
    var t = e.viewTransition, act = e.activation || (window.navigation && navigation.activation);
    if (!t || !act || !act.from || !act.from.url) return;
    var a = new URL(act.from.url), b = new URL(act.entry.url);
    if (a.pathname === b.pathname && a.pathname !== '/' && a.searchParams.get('mood') === b.searchParams.get('mood')) {
      if (t.types) t.types.add('filter');
      return;
    }
    var other = (event === 'pageswap' ? b : a).href, scene = document.querySelector('.pl-scene'), put = [];
    document.querySelectorAll('.pl-card a').forEach(function (link) {
      var img = link.querySelector('img'), name = img && img.style.viewTransitionName;
      if (!name || (link.href === other && !(scene && scene.style.viewTransitionName === name))) return;
      put.push([img, name]);
      img.style.viewTransitionName = 'none';
    });
    function back() { put.forEach(function (p) { p[0].style.viewTransitionName = p[1]; }); }
    t.finished.then(back, back);
  });
});
