/* Bunny's chat on /plan-my-trip/: the five opening questions, then the conversation. Server: api/bunny.php. */
(function () {
  'use strict';
  var root = document.querySelector('[data-bunny]');
  if (!root) return;
  var $ = function (s) { return root.querySelector(s); };
  var log = $('[data-log]'), start = $('[data-start]'), say = $('[data-say]'), quick = $('[data-quick]');
  var error = $('[data-error]'), back = $('[data-back]'), next = $('[data-next]'), text = say.elements.text;
  var steps = Array.prototype.slice.call(start.querySelectorAll('[data-q]')), at = 0, busy = false;
  var asked = (new URLSearchParams(location.search).get('q') || '').trim().slice(0, text.maxLength); // from the home page
  var sprite = start.querySelector('.bn-msg img').src; // ".../good-vibes.webp?v=x"

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt) n.textContent = txt; // never innerHTML: the text is the model's or the visitor's
    return n;
  }
  function add(node) {
    log.appendChild(node);
    if (log.scrollHeight > log.clientHeight + 1) log.scrollTop = node.offsetTop - log.offsetTop - 8;
    else node.scrollIntoView({ block: 'nearest' });
    return node;
  }
  function bunny(emote, txt) {
    var m = el('div', 'bn-msg'), i = el('img');
    i.src = sprite.replace(/[a-z-]+\.webp.*$/, emote + '.webp');
    i.alt = ''; i.width = i.height = 72;
    m.appendChild(i); m.appendChild(el('p', '', txt));
    return add(m);
  }
  function you(txt) { add(el('p', 'bn-you', txt)); }
  function waButton(url) {
    var a = el('a', 'ur-btn ur-btn--wa bn-wa', 'WhatsApp par adi se baat karo');
    a.href = url;
    add(a);
  }
  function post(body) {
    return fetch('/api/bunny.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .catch(function () { return { ok: false, error: 'Network nahi mil raha. Ek baar phir try karo.' }; });
  }

  /* ---- the opening questions ---- */
  function show(n, focus) {
    at = n;
    steps.forEach(function (s, i) { s.hidden = i !== n; });
    back.hidden = n === 0;
    next.textContent = n === steps.length - 1 ? 'Plan banao' : 'Next';
    if (focus) steps[n].querySelector('input,select').focus();
  }
  function problem(step) {
    if (step.querySelector('[name=vibe]') && !step.querySelector('[name=vibe]:checked')) return 'Ek mood chuno.';
    var from = start.elements.date_from.value, to = start.elements.date_to.value;
    if (step === steps[0] && from && to && to < from) return 'End date, start date ke baad honi chahiye.';
    var bad = step.querySelector(':invalid');
    if (!bad) return '';
    bad.focus();
    return bad.type === 'checkbox' ? 'WhatsApp par contact karne ki permission chahiye.' : (bad.validationMessage || 'Ye bhar do.');
  }
  function answers() {
    var d = new FormData(start), o = { 'do': 'start', vibe: d.getAll('vibe') };
    d.forEach(function (v, k) { if (k !== 'vibe') o[k] = v; });
    return o;
  }
  function open() { start.hidden = true; say.hidden = false; }

  back.addEventListener('click', function () { error.textContent = ''; show(at - 1, true); });
  start.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (busy) return;
    error.textContent = problem(steps[at]);
    if (error.textContent) return;
    if (at < steps.length - 1) { show(at + 1, true); return; }
    busy = next.disabled = true;
    post(answers()).then(function (r) {
      busy = next.disabled = false;
      if (r.ok) {
        open();
        send(asked || 'Meri dates, mood aur budget ke hisaab se trip suggest karo.');
        return;
      }
      if (r.form_sig) { start.elements.form_ts.value = r.form_ts; start.elements.form_sig.value = r.form_sig; }
      var first = Object.keys(r.errors || {})[0];
      if (first) {
        var field = start.querySelector('[name="' + first + '"]');
        if (field) show(steps.indexOf(field.closest('[data-q]')), true);
      }
      error.textContent = first ? r.errors[first] : r.error;
    });
  });

  /* ---- the conversation ---- */
  function send(txt) {
    if (busy || !txt.trim()) return;
    busy = true;
    you(txt);
    text.value = '';
    quick.textContent = '';
    var wait = bunny('thinking', 'Soch raha hoon…');
    post({ 'do': 'say', text: txt }).then(function (r) {
      busy = false;
      wait.remove();
      if (!r.ok) {
        bunny('facepalm', r.error);
        if (r.wa_url) waButton(r.wa_url);
        text.value = txt; // nothing typed is lost
        return;
      }
      bunny(r.emote, r.reply);
      if (r.cards.length) {
        var box = el('div', 'bn-cards');
        r.cards.forEach(function (c) {
          var a = el('a', 'bn-card'), t = el('span');
          a.href = c.url; a.target = '_blank'; a.rel = 'noopener';
          if (c.img) { var i = el('img'); i.src = c.img; i.alt = c.alt; i.loading = 'lazy'; a.appendChild(i); }
          t.appendChild(el('b', '', c.title)); t.appendChild(el('span', 'ur-muted', c.sub)); t.appendChild(el('span', '', c.price));
          a.appendChild(t); a.appendChild(el('span', 'ur-vh', '(opens in a new tab)'));
          box.appendChild(a);
        });
        log.appendChild(box);
      }
      if (r.wa_url) log.appendChild(Object.assign(el('a', 'ur-btn ur-btn--wa bn-wa', 'WhatsApp par adi se baat karo'), { href: r.wa_url }));
      r.quick.forEach(function (q) {
        var b = el('button', '', q);
        b.type = 'button';
        b.addEventListener('click', function () { send(q); });
        quick.appendChild(b);
      });
    });
  }
  say.addEventListener('submit', function (ev) { ev.preventDefault(); send(text.value); });
  text.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); send(text.value); }
  });

  /* A reload keeps the open chat. */
  show(0, false);
  fetch('/api/bunny.php').then(function (r) { return r.json(); }).then(function (r) {
    if (!r.ok || !r.chat.length || busy || at) return;
    open();
    text.value = asked;
    r.chat.forEach(function (m) { if (m.who === 'you') you(m.text); else bunny(m.emote || 'good-vibes', m.text); });
  }).catch(function () {});
})();
