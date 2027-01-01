/* Both dashboards. Every screen works without this file: the bell is a link, every change is a form. */
window.UR_JS = 1; // the inline script in <head> takes the "js" class away again when no script says this

/* "Sure?" before a change that cannot be undone. */
document.addEventListener('submit', function (e) {
  var ask = e.submitter && e.submitter.getAttribute('data-confirm');
  if (ask && !window.confirm(ask)) e.preventDefault();
});

/* The phone menu closes on Escape and on a tap outside it. */
(function () {
  var more = document.querySelector('[data-more]');
  if (!more) return;
  document.addEventListener('click', function (e) { if (more.open && !more.contains(e.target)) more.open = false; });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && more.open) { more.open = false; more.querySelector('summary').focus(); }
  });
})();

/* The bell: asks once a minute while the tab is in view, opens the newest notifications under it. */
(function () {
  var bell = document.querySelector('[data-bell]');
  if (!bell) return;
  var pop = document.querySelector('[data-bell-pop]'), num = bell.querySelector('[data-bell-n]'), say = bell.querySelector('[data-bell-say]');
  var api = bell.getAttribute('data-api'), all = bell.getAttribute('href'), timer = 0, stopped = false;

  function get(r) { return fetch(api + '?r=' + r, { headers: { Accept: 'application/json' } }).then(answer); }
  function answer(res) {
    if (res.status === 401) { stopped = true; clearTimeout(timer); } // logged out: stop asking
    if (!res.ok) throw new Error('status ' + res.status);
    return res.json();
  }
  function read(id) {
    var body = new URLSearchParams({ csrf: bell.getAttribute('data-csrf') });
    body.set(id ? 'id' : 'all', id || '1');
    return fetch(api + '?r=read', { method: 'POST', body: body, keepalive: true }).then(answer); // keepalive: the page may be leaving
  }
  function show(n) {
    num.textContent = n; num.hidden = !n; say.textContent = n ? 'unread' : 'nothing new';
  }
  function plan() {
    clearTimeout(timer);
    if (!stopped && !document.hidden) timer = setTimeout(ask, 60000);
  }
  function ask() { get('unread').then(function (d) { show(d.unread); }).catch(function () {}).then(plan); }
  document.addEventListener('visibilitychange', function () { document.hidden ? clearTimeout(timer) : stopped || ask(); });
  plan();

  function el(tag, cls, text) { var x = document.createElement(tag); if (cls) x.className = cls; if (text) x.textContent = text; return x; }
  function link(href, text) { var a = el('a', '', text); a.href = href; return a; }
  function draw(list) {
    pop.textContent = '';
    if (!list.length) pop.append(el('p', '', 'Nothing yet.'));
    list.forEach(function (n) {
      var a = link(n.link, n.title);
      a.setAttribute('data-notice', n.id);
      if (!n.read) a.className = 'is-new';
      a.append(el('span', '', (n.read ? '' : 'New · ') + n.when));
      pop.append(a);
    });
    var foot = el('div', 'dash-pop__foot');
    if (list.some(function (n) { return !n.read; })) {
      var b = el('button', 'ur-textbtn', 'Mark all as read');
      b.type = 'button';
      b.addEventListener('click', function () { read(0).then(function () { show(0); open(); }).catch(fail); });
      foot.append(b);
    }
    foot.append(link(all, 'See all'));
    pop.append(foot);
  }
  function fail() {
    pop.textContent = '';
    pop.append(el('p', '', 'The notifications could not be loaded.'), link(all, 'Open the page instead'));
  }
  function open() {
    pop.hidden = false; bell.setAttribute('aria-expanded', 'true'); pop.setAttribute('aria-busy', 'true');
    if (!pop.firstChild) pop.append(el('p', '', 'Loading…'));
    pop.focus();
    return get('notices').then(function (d) { draw(d.notices.slice(0, 8)); show(d.unread); }).catch(fail).then(function () { pop.removeAttribute('aria-busy'); });
  }
  function close(back) { if (pop.hidden) return; pop.hidden = true; bell.setAttribute('aria-expanded', 'false'); if (back) bell.focus(); }
  bell.setAttribute('role', 'button'); bell.setAttribute('aria-expanded', 'false');
  bell.addEventListener('click', function (e) {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); pop.hidden ? open() : close(true);
  });
  bell.addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); bell.click(); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(true); });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-notice]');
    if (a) read(a.getAttribute('data-notice')).catch(function () {});
    if (!e.target.isConnected || !e.target.closest('.dash-bellbox')) { if (e.target.isConnected) close(false); }
  });
})();

/* The owner's calendar: the first tap picks the first sold-out night, the second the last one. Without this file each day is a link. */
(function () {
  var cal = document.querySelector('[data-cal]'), from = document.getElementById('f-date_from'), to = document.getElementById('f-date_to');
  if (!cal || !from || !to) return;
  var half = false, said = document.querySelector('[data-cal-say]');
  function paint() {
    cal.querySelectorAll('[data-day]').forEach(function (a) {
      var d = a.getAttribute('data-day');
      a.classList.toggle('is-picked', !!from.value && d >= from.value && d <= (to.value || from.value));
    });
  }
  cal.addEventListener('click', function (e) {
    var a = e.target.closest('[data-day]');
    if (!a) return;
    e.preventDefault();
    var d = a.getAttribute('data-day');
    if (half && d >= from.value) { to.value = d; half = false; } else { from.value = to.value = d; half = true; }
    said.textContent = half ? 'First night picked. Tap the last night, or fill in the form for one night.' : 'Nights picked. Check the form, then press “Mark as sold out”.';
    paint();
  });
  [from, to].forEach(function (i) { i.addEventListener('change', paint); });
  if (from.value) paint();
})();
