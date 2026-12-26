/* Unraveled Road: the stays pages (/stays/ and one stay).
   The server has already printed every stay, priced and filtered for the choices in the address, so without
   this file both pages are complete and the choices work through the GET form. This file makes them instant:
   the budget slider and the other choices filter and re-price the cards in the browser (no request), and the
   address follows so a view can be shared. Dates are the one thing sent back to the server: weekend nights
   cost more, and only the server knows each night's price.
   The price sums repeat st_best() and st_party() in private_lib/pages/stays-public.php: change both together.
   Motion is anime.js 5.1.0, only inside UR.motion; every starting state is set here, never in CSS. */
(function () {
  'use strict';
  var w = window, d = document, root = d.documentElement, UR = w.UR;
  if (!UR) return;                                            // site.js did not run: the plain page stays
  function q(sel, el) { return (el || d).querySelector(sel); }
  function qa(sel, el) { return [].slice.call((el || d).querySelectorAll(sel)); }
  function on() { return !!UR.motionOn; }
  function money(paise) { return '₹' + String(Math.ceil(paise / 100)).replace(/(\d)(?=(\d\d)+\d$)/g, '$1,'); }
  function people(n) { return n === 1 ? '1 person' : n + ' people'; }
  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, Math.round(+n) || lo)); }
  function units(room, g) { return room.bed ? g : Math.ceil(g / Math.max(1, room.max)); }
  /* The cheapest way for g people to stay n nights: per person per night, and in total. rooms: [{bed, max, p}] */
  function best(rooms, g, n) {
    var out = null;
    rooms.forEach(function (r) {
      if (r.p == null) return;
      var total = units(r, g) * r.p, ppn = Math.ceil(total / (g * n));
      if (!out || ppn < out.ppn) out = { ppn: ppn, total: total };
    });
    return out;
  }
  function per(g) { return (g === 1 ? 'a night' : 'a person a night') + ' for ' + people(g); }
  function query(o) {                                         // the choices as "?a=b", empty ones left out
    var p = new URLSearchParams();
    Object.keys(o).forEach(function (k) { if (o[k] !== '' && o[k] != null) p.set(k, o[k]); });
    var s = p.toString();
    return s ? '?' + s : '';
  }
  function search(o) {                                        // this page's address with the choices in it; anything else there (utm_...) stays
    var p = new URLSearchParams(location.search);
    Object.keys(o).forEach(function (k) { p.delete(k); if (o[k] !== '' && o[k] != null) p.set(k, o[k]); });
    var s = p.toString();
    return location.pathname + (s ? '?' + s : '');
  }
  function address(o) { history.replaceState(history.state, '', search(o) + location.hash); }
  /* A people stepper: minus, number, plus. */
  function stepper(box, changed) {
    var input = q('[data-st-guests]', box);
    function set(n) { n = clamp(n, 1, 10); if (String(n) !== input.value) input.value = n; changed(n); }
    qa('[data-st-step]', box).forEach(function (b) {
      b.addEventListener('click', function () { set((+input.value || 0) + +b.getAttribute('data-st-step')); });
    });
    input.addEventListener('input', function () { if (input.value !== '') changed(clamp(input.value, 1, 10)); });
    input.addEventListener('change', function () { set(input.value); });
    return clamp(input.value, 1, 10);
  }
  /* A small move that says "this changed". */
  function nudge(els) {
    UR.motion(function (anime) {
      anime.animate(els, { opacity: { from: 0.35, to: 1 }, translateY: { from: 5, to: 0 }, duration: 200, ease: 'outCubic',
        onComplete: function (a) { anime.utils.cleanInlineStyles(a); } });
    });
  }
  function link(a, o) { a.setAttribute('href', a.getAttribute('data-st-link') + query(o)); }

  root.classList.add('st-js');                                // from here the "Show stays" buttons are not needed

  /* ================================================================== /stays/: the list */
  function list(box) {
    var cfg = JSON.parse(box.getAttribute('data-st')), form = q('[data-st-form]', box), ul = q('[data-st-list]', box);
    if (!form || !ul) return;
    var range = q('[data-st-range]', form), val = q('[data-st-val]', form), status = q('[data-st-status]', form);
    var live = q('[data-st-live]', box), empty = q('[data-st-empty]', box), emptyText = q('[data-st-empty-text]', box), raise = q('[data-st-raise]', box);
    var region = q('[data-st-region]', form), kinds = qa('[data-st-kind]', form), dates = qa('[data-st-date]', form);
    var cards = qa('[data-st-card]', ul).map(function (el) {
      return {
        el: el, kind: el.getAttribute('data-kind'), region: el.getAttribute('data-region'),
        rooms: el.getAttribute('data-rooms').split(' ').map(function (t) { t = t.split(':'); return { bed: t[0] === '1', max: +t[1], p: +t[2] }; }),
        price: q('[data-st-price]', el), per: q('[data-st-per]', el), total: q('[data-st-total]', el), link: q('[data-st-link]', el),
        title: q('[data-st-link]', el).textContent, best: null, fit: !el.hidden, out: false, anim: null
      };
    });
    var s = { budget: range ? +range.value : cfg.max, guests: 2, kind: '', region: '' }, later = 0, queued = false;

    function choices(extra) {                                 // what goes in the address and in links
      var o = { budget: s.budget < cfg.max ? s.budget : '', guests: s.guests === 2 ? '' : s.guests, kind: s.kind, region: s.region,
        checkin: cfg.checkin, nights: cfg.checkin ? cfg.nights : '' };
      Object.keys(extra || {}).forEach(function (k) { o[k] = extra[k]; });
      return o;
    }
    function pool(c) { return (!s.kind || c.kind === s.kind) && (!s.region || c.region === s.region); }

    /* Hide and show cards. With motion: a card that no longer fits fades where it stood, and the rest
       slide to close the gap (first place, last place, then only transforms). One read of the layout
       before the change and one after, however many cards there are. */
    function arrange(change) {
      var can = on() && cards.length <= 60;                   // shortcut: past 60 cards they only hide and show; move just the ones on screen if the list grows
      var seen = can ? cards.filter(function (c) { return !c.el.hidden && !c.out; }) : [];
      var frame = can && ul.getBoundingClientRect();
      var first = seen.map(function (c) { return c.el.getBoundingClientRect(); });
      change();
      if (can) UR.motion(function (anime) {
        var stay = [], come = [];
        function run(c, props) {                              // one move per card at a time; when it ends the card is plain again
          props.onComplete = function () { c.anim = null; if (c.out) { c.el.hidden = true; c.out = false; } c.el.style.cssText = ''; };
          c.anim = anime.animate(c.el, props);
        }
        seen.forEach(function (c, i) {
          still(c);
          if (c.fit) { stay.push([c, first[i]]); return; }
          c.out = true;                                       // leaves the flow at once, so the others can close up
          c.el.style.cssText = 'position:absolute;margin:0;pointer-events:none;left:' + (first[i].left - frame.left) + 'px;top:' + (first[i].top - frame.top)
            + 'px;width:' + first[i].width + 'px;height:' + first[i].height + 'px';
        });
        cards.forEach(function (c) {
          if (!c.fit || seen.indexOf(c) > -1) return;
          still(c);
          c.el.hidden = false; c.out = false;
          come.push(c);
        });
        stay.forEach(function (m) { m[2] = m[0].el.getBoundingClientRect(); });   // the one read after the change
        stay.forEach(function (m) {
          var dx = m[1].left - m[2].left, dy = m[1].top - m[2].top;
          if (Math.abs(dx) + Math.abs(dy) >= 1) run(m[0], { translateX: { from: dx, to: 0 }, translateY: { from: dy, to: 0 }, duration: 280, ease: 'outCubic' });
        });
        seen.forEach(function (c) { if (!c.fit) run(c, { opacity: 0, scale: 0.94, duration: 170, ease: 'outQuad' }); });
        come.forEach(function (c) { run(c, { opacity: { from: 0, to: 1 }, scale: { from: 0.94, to: 1 }, duration: 240, ease: 'outCubic' }); });
      });
      if (!on() || !can) cards.forEach(function (c) { still(c); c.el.hidden = !c.fit; c.out = false; });
    }
    function still(c) { if (c.anim) { c.anim.pause(); c.anim = null; } c.el.style.cssText = ''; }

    /* Which cards fit, the count line and the empty state. `price`: the party changed, so work out every price and the order again. */
    function update(price, quiet) {
      var n = 0, low = Infinity, changed = false, order = null;
      if (price) {
        cards.forEach(function (c) { c.best = best(c.rooms, s.guests, cfg.nights); });
        order = cards.slice().sort(function (a, b) { return a.best.ppn - b.best.ppn || (a.title < b.title ? -1 : a.title > b.title ? 1 : 0); });
        if (order.every(function (c, i) { return c === cards[i]; })) order = null;
      }
      var fits = cards.map(function (c) {
        var inPool = pool(c), fit = inPool && c.best.ppn <= s.budget * 100;
        if (inPool) low = Math.min(low, c.best.ppn);
        if (fit) n++;
        if (fit !== c.fit) changed = true;
        return fit;
      });
      function apply() {
        cards.forEach(function (c, i) { c.fit = fits[i]; });
        if (order) { cards = order; cards.forEach(function (c) { ul.appendChild(c.el); }); }
      }
      if (quiet) { apply(); cards.forEach(function (c) { c.el.hidden = !c.fit; }); }
      else if (changed || order) arrange(apply);
      if (price) cards.forEach(function (c) {
        c.price.textContent = money(c.best.ppn);
        c.per.textContent = per(s.guests);
        if (c.total) c.total.textContent = money(c.best.total);
        link(c.link, { guests: s.guests === 2 ? '' : s.guests, checkin: cfg.checkin, nights: cfg.checkin ? cfg.nights : '' });
      });
      var text = n + ' of ' + cards.length + ' stays fit ' + money(s.budget * 100) + ' a person a night for ' + people(s.guests) + '.';
      if (status) status.textContent = text;
      if (empty) {
        empty.hidden = n > 0 || !cards.length;
        if (!empty.hidden) {
          var some = low < Infinity, to = some ? Math.ceil(low / 5000) * 50 : cfg.max;
          emptyText.textContent = some ? 'No stay fits ' + money(s.budget * 100) + ' a person a night for ' + people(s.guests) + '. The lowest price is ' + money(low) + '.'
            : 'No stay of this kind in this region yet.';
          raise.textContent = some ? 'Show stays from ' + money(low) : 'Show every kind and region';
          raise.setAttribute('href', location.pathname + query(some ? choices({ budget: to < cfg.max ? to : '' }) : choices({ budget: '', kind: '', region: '' })));
          raise.stTo = some ? to : null;
        }
      }
      clearTimeout(later);                                    // the address and the spoken line wait until the hand rests
      if (!quiet) later = setTimeout(function () {
        address(choices());
        if (live) live.textContent = text + (s.kind ? ' Kind: ' + q('[data-st-kind]:checked + span', form).textContent + '.' : '') + (s.region ? ' Region: ' + s.region + '.' : '');
      }, 350);
    }

    /* The slider: its own parts are painted on every input; the cards at most once a frame. */
    function paint() {
      var text = money(s.budget * 100);
      val.textContent = text;
      range.setAttribute('aria-valuetext', text + ' a person a night');
      range.style.setProperty('--st-f', ((s.budget - cfg.min) / (cfg.max - cfg.min)).toFixed(4));
    }
    function setBudget(v) { s.budget = clamp(v, cfg.min, cfg.max); if (+range.value !== s.budget) range.value = s.budget; paint(); update(); }
    if (range) range.addEventListener('input', function () {
      s.budget = +range.value;
      paint();
      if (queued) return;
      queued = true;
      w.requestAnimationFrame(function () { queued = false; update(); });
    });
    if (raise) raise.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || !range) return;
      e.preventDefault();
      if (raise.stTo) setBudget(raise.stTo);
      else { s.kind = s.region = ''; if (region) region.value = ''; kinds.forEach(function (k) { k.checked = k.value === ''; }); setBudget(cfg.max); }
      range.focus();
    });

    s.guests = stepper(form, function (n) { if (n !== s.guests) { s.guests = n; update(true); nudge(cards.filter(function (c) { return c.fit; }).map(function (c) { return c.price; })); } });
    kinds.forEach(function (k) {
      if (k.checked) s.kind = k.value;
      k.addEventListener('change', function () { if (k.checked) { s.kind = k.value; update(); } });
    });
    if (region) { s.region = region.value; region.addEventListener('change', function () { s.region = region.value; update(); }); }
    dates.forEach(function (el) {                             // dates go to the server; a number of nights alone changes nothing
      el.addEventListener('change', function () {
        var day = q('[name=checkin]', form).value, nights = q('[name=nights]', form).value;
        if (day || cfg.checkin) location.assign(search(choices({ budget: '', checkin: day, nights: day ? nights : '' })));
      });
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); });   // Enter in the number field: the page has already answered

    if (range) paint();
    update(true, true);                                       // the browser may have restored other choices (Back, reload)

    /* First view: the cards on screen rise in, quickly. Not when the page was already painted. */
    if (!UR.painted) UR.motion(function (anime) {
      cards.filter(function (c) { return c.fit && c.el.getBoundingClientRect().top < w.innerHeight; }).forEach(function (c, i) {
        c.anim = anime.animate(c.el, { opacity: { from: 0, to: 1 }, translateY: { from: 18, to: 0 }, duration: 320, delay: i * 45, ease: 'outCubic',
          onComplete: function () { c.anim = null; c.el.style.cssText = ''; } });
      });
    });
  }

  /* ================================================================== one stay */
  function one(box) {
    var cfg = JSON.parse(box.getAttribute('data-st-one')), form = q('[data-st-form]', box);
    var rooms = qa('[data-st-room]', box).map(function (el) {
      var t = el.getAttribute('data-st-room').split(':');
      return { el: q('[data-st-party]', el), bed: t[0] === '1', max: +t[1], price: +t[2], p: t[3] === '' ? null : +t[3] };
    });
    var price = q('[data-st-price]', box), perEl = q('[data-st-per]', box), sum = q('[data-st-sum]', box), back = q('[data-st-link]', box);
    var where = d.getElementById('quote-form-where'), pax = d.getElementById('quote-form-pax'), dated = cfg.when !== '';

    function party(r, g) {                                    // as st_party() in PHP
      if (dated && r.p == null) return 'No price yet for these dates.';
      var u = units(r, g), total = u * (dated ? r.p : r.price);
      var text = 'For ' + people(g) + (dated ? ', ' + (cfg.nights === 1 ? '1 night' : cfg.nights + ' nights') + ' from ' + cfg.when : '') + ': '
        + u + (r.bed ? ' bed' : ' room') + (u === 1 ? '' : 's') + ', ' + money(total) + (dated ? ' in total.' : ' a night.');
      if (g === 1) return text + (!r.bed && r.max > 1 ? ' One person pays for the whole room.' : '');
      return text + ' That is ' + money(Math.ceil(total / (g * cfg.nights))) + ' a person' + (dated ? ' a night.' : '.');
    }
    function show(g) {
      var b = (dated && best(rooms, g, cfg.nights)) || best(rooms.map(function (r) { return { bed: r.bed, max: r.max, p: r.price }; }), g, 1);
      rooms.forEach(function (r) { r.el.textContent = party(r, g); });
      price.textContent = money(b.ppn);
      perEl.textContent = per(g);
      if (dated && best(rooms, g, cfg.nights)) sum.textContent = money(b.total) + ' in total for ' + (cfg.nights === 1 ? '1 night' : cfg.nights + ' nights') + ' from ' + cfg.when + '.';
      var keep = { guests: g === 2 ? '' : g, checkin: dated ? q('[name=checkin]', form).defaultValue : '', nights: dated ? cfg.nights : '' };
      address(keep);
      link(back, keep);
      // the enquiry form says which stay and how many people, unless the visitor has rewritten the place
      if (where && where.value.indexOf(cfg.where) === 0) where.value = cfg.where + ' · ' + people(g);
      if (pax) pax.value = g;
      nudge(rooms.map(function (r) { return r.el; }).concat(price));
    }
    var guests = stepper(form, function (n) { if (n !== guests) { guests = n; show(n); } });
    qa('[data-st-date]', form).forEach(function (el) {
      el.addEventListener('change', function () { if (q('[name=checkin]', form).value || dated) form.submit(); });
    });
    form.addEventListener('submit', function (e) { if (d.activeElement && d.activeElement.hasAttribute('data-st-guests')) e.preventDefault(); });

    /* The enquiry sheet, opened from this page, is a request for this stay: say so. */
    var send = q('#quote-form [data-form-send]'), title = q('[data-sheet-title]'), sub = q('[data-sheet-sub]');
    if (send) send.setAttribute('data-label-custom', 'Send my request');
    d.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('[data-quote-open]') || !title || !where || where.value.indexOf(cfg.where) !== 0) return;
      title.textContent = 'Request this stay';
      sub.textContent = cfg.title;
    });

    /* Photos: previous and next move one photo; so do the arrow keys when the strip has focus. */
    var track = q('[data-st-track]', box), at = q('[data-st-at]', box), btns = qa('[data-st-go]', box), tick = 0;
    if (track && btns.length) {
      var imgs = qa('img', track);
      var step = function () { return imgs[1].offsetLeft - imgs[0].offsetLeft; }, want = 0, asked = 0;
      var go = function (dir) {                               // a second press while the strip is still moving counts from where it is going
        var from = Date.now() - asked < 600 ? want : Math.round(track.scrollLeft / step());
        want = Math.max(0, Math.min(imgs.length - 1, from + dir));
        asked = Date.now();
        track.scrollTo({ left: want * step(), behavior: on() ? 'smooth' : 'auto' });
      };
      var mark = function () {
        tick = 0;
        var i = Math.round(track.scrollLeft / step()), end = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
        at.textContent = Math.min(imgs.length, (end ? Math.max(i, imgs.length - Math.round(track.clientWidth / step())) : i) + 1);
        btns[0].disabled = track.scrollLeft < 2;
        btns[1].disabled = end;
      };
      btns.forEach(function (b) { b.addEventListener('click', function () { go(+b.getAttribute('data-st-go')); }); });
      track.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        go(e.key === 'ArrowLeft' ? -1 : 1);
      });
      track.addEventListener('scroll', function () { if (!tick) tick = w.requestAnimationFrame(mark); }, { passive: true });
      mark();
    }
  }

  UR.onReady(function () {
    var a = q('[data-st]'), b = q('[data-st-one]');
    if (a) list(a);
    if (b) one(b);
  });
})();
