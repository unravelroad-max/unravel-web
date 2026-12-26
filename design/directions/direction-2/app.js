/* Unraveled Road, direction 2. No libraries.
   Without this file the page still works: the quote form sits at the foot of the page as one plain form. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const WA = 'https://wa.me/919509155179?text=';
  const REF = 'UR-2701-0042'; // STAND-IN: the server will issue the real number

  /* ---- who's travelling: Couples and Small groups filter; Women-first only opens a note ---- */
  const picks = $$('.pick[data-who]');
  const wfBtn = $('#wf-btn'), wfNote = $('#wf-note');
  wfNote.hidden = true;
  picks.forEach(b => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    picks.forEach(p => p.setAttribute('aria-pressed', String(p === b && on)));
    $$('.trip[data-who]').forEach(t => { t.hidden = on && t.dataset.who !== b.dataset.who; });
  }));
  wfBtn.addEventListener('click', () => {
    const open = wfBtn.getAttribute('aria-expanded') !== 'true';
    wfBtn.setAttribute('aria-expanded', String(open));
    wfNote.hidden = !open;
  });

  /* ---- phone menu: close it once a link in it is used ---- */
  $('.menu').addEventListener('click', e => { if (e.target.closest('a')) e.currentTarget.open = false; });

  /* ---- phone action bar: hidden while a main button is already on screen ---- */
  const bar = $('#bar');
  if ('IntersectionObserver' in window) {
    const seen = new Set();
    const io = new IntersectionObserver(es => {
      es.forEach(e => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
      bar.classList.toggle('off', seen.size > 0);
    });
    ['#hero-actions', '#end-actions'].forEach(s => io.observe($(s)));
  }

  /* ---- quote form ---- */
  const sec = $('#quote'), form = $('#q-form');
  if (!window.HTMLDialogElement) return; // very old browser: the plain form at the foot of the page still posts

  const dlg = document.createElement('dialog');
  dlg.className = 'q-dialog';
  dlg.setAttribute('aria-labelledby', 'q-title');
  document.body.append(dlg);
  dlg.append(sec);
  form.noValidate = true;

  const s1 = $('#q-1'), s2 = $('#q-2'), done = $('#q-done'), alertBox = $('#q-alert');
  const title = $('#q-title'), count = $('#q-count'), tripLabel = $('#q-trip'), tripInput = $('#f-trip');
  const f = n => form.elements[n];
  let opener = null, step = 1;

  $$('#q-close, #q-back, #pax-less, #pax-more').forEach(b => { b.hidden = false; });

  function show(n) {
    step = n;
    s1.hidden = n !== 1; s2.hidden = n !== 2;
    form.hidden = n === 3; done.hidden = n !== 3;
    $('.q-head').classList.toggle('is-done', n === 3); // keep the close button, drop the form title
    count.textContent = `Step ${Math.min(n, 2)} of 2`;
    alertBox.hidden = true;
    dlg.scrollTop = 0;
  }

  function openForm(e) {
    e.preventDefault();
    opener = e.currentTarget;
    const trip = opener.dataset.trip || '';
    tripInput.value = trip; tripLabel.textContent = trip;
    if (step === 3) { form.reset(); syncWhen(); syncPax(); clearErrors(); }
    show(step === 3 ? 1 : step);
    if (!dlg.open) {
      dlg.showModal();
      history.pushState({ quote: true }, ''); // so Back closes the form before it leaves the page
    }
    title.focus();
  }
  function closeForm() {
    if (history.state && history.state.quote) history.back(); else dlg.close();
  }
  addEventListener('popstate', () => { if (dlg.open) dlg.close(); });
  dlg.addEventListener('cancel', e => { e.preventDefault(); closeForm(); }); // Esc
  dlg.addEventListener('click', e => { if (e.target === dlg) closeForm(); }); // backdrop
  dlg.addEventListener('close', () => { if (opener) opener.focus(); });
  $('#q-close').addEventListener('click', closeForm);
  $$('[data-quote]').forEach(a => a.addEventListener('click', openForm));

  /* when: a month or exact dates */
  const wMonth = $('#w-month'), wDates = $('#w-dates');
  function syncWhen() {
    const dates = f('when').value === 'dates';
    wMonth.hidden = dates; wDates.hidden = !dates;
  }
  $$('input[name="when"]').forEach(r => r.addEventListener('change', () => { syncWhen(); clearError('when'); }));

  /* travellers: 1 to 20, with the note above 10 */
  const pax = $('#f-pax'), paxBig = $('#pax-big');
  function syncPax() { const n = Number(pax.value); paxBig.hidden = !(n > 10 && n <= 20); }
  function bump(d) {
    const n = Math.min(20, Math.max(1, (parseInt(pax.value, 10) || 1) + d));
    pax.value = n; syncPax(); clearError('pax');
  }
  $('#pax-less').addEventListener('click', () => bump(-1));
  $('#pax-more').addEventListener('click', () => bump(1));
  pax.addEventListener('input', syncPax);

  /* ---- validation: say what to do, keep what was typed ---- */
  const digits = () => f('phone').value.replace(/[\s-]/g, '');
  const checks = {
    1: [
      ['when', () => f('when').value === 'dates' ? [f('from'), f('to')] : [f('month')], () => {
        if (f('when').value !== 'dates') return f('month').value ? '' : 'Choose a month';
        if (!f('from').value) return 'Choose your start date';
        if (f('from').value < '2027-02-01') return 'Choose a start date from 1 February 2027';
        if (f('to').value && f('to').value < f('from').value) return 'Choose an end date after the start date';
        return '';
      }],
      ['pax', () => [pax], () => /^\d+$/.test(pax.value.trim()) && pax.value >= 1 && pax.value <= 20 ? '' : 'Enter a number from 1 to 20'],
      ['from', () => $$('input[name="start"]'), () => f('start').value ? '' : 'Choose where you start from'],
    ],
    2: [
      ['budget', () => $$('input[name="budget"]'), () => f('budget').value ? '' : 'Choose a budget range'],
      ['stay', () => $$('input[name="stay"]'), () => f('stay').value ? '' : 'Choose a stay, or “Not sure”'],
      ['name', () => [f('name')], () => f('name').value.trim() ? '' : 'Enter your name'],
      ['phone', () => [f('phone')], () => /^\d{10}$/.test(digits()) ? '' : 'Enter a 10-digit mobile number'],
      ['consent', () => [f('consent')], () => f('consent').checked ? '' : 'Tick the box so we can reply to you on WhatsApp'],
    ],
  };
  function clearError(id) {
    const e = $('#e-' + id); if (!e || e.hidden) return;
    e.hidden = true; e.textContent = '';
    const g = $('#g-' + id); g.classList.remove('bad');
    $$('[aria-invalid]', g).forEach(i => i.removeAttribute('aria-invalid'));
    if (!$('.bad', form)) alertBox.hidden = true; // nothing left to fix
  }
  function clearErrors() { [...checks[1], ...checks[2]].forEach(c => clearError(c[0])); alertBox.hidden = true; }
  function validate(n) {
    let first = null, bad = 0;
    checks[n].forEach(([id, els, test]) => {
      clearError(id);
      const msg = test(); if (!msg) return;
      bad++;
      const e = $('#e-' + id); e.textContent = msg; e.hidden = false;
      $('#g-' + id).classList.add('bad');
      els().forEach(i => i.setAttribute('aria-invalid', 'true'));
      first = first || els()[0];
    });
    alertBox.hidden = !bad;
    if (bad) {
      alertBox.innerHTML = `<strong>${bad === 1 ? 'One thing' : bad + ' things'} to fix below.</strong> Everything you typed is still here. Or skip the form and <a href="${WA}${encodeURIComponent('Hi Unraveled Road, I\'d like a quote.')}">chat on WhatsApp</a>.`;
      first.focus();
    }
    return !bad;
  }
  [...checks[1], ...checks[2]].forEach(([id, els]) => {
    const g = $('#g-' + id);
    ['input', 'change'].forEach(ev => g.addEventListener(ev, () => clearError(id)));
  });

  $('#q-next').addEventListener('click', () => { if (validate(1)) { show(2); $('#g-budget input').focus(); } });
  $('#q-back').addEventListener('click', () => { show(1); title.focus(); });

  form.addEventListener('submit', e => {
    e.preventDefault(); // prototype: there is no server, so nothing is posted
    if (step === 1) { if (validate(1)) { show(2); $('#g-budget input').focus(); } return; }
    if (!validate(2)) return;
    const when = f('when').value === 'dates'
      ? f('from').value + (f('to').value ? ' to ' + f('to').value : '')
      : f('month').value;
    const name = f('name').value.trim();
    const lines = [
      `Hi Unraveled Road, I just sent a quote request (${REF}).`,
      tripInput.value && `Trip: ${tripInput.value}`,
      `When: ${when}`,
      `Travellers: ${pax.value}`,
      `Starting from: ${f('start').value}`,
      `Budget per person: ${f('budget').value}`,
      `Stay: ${f('stay').value}`,
      `Name: ${name}`,
      f('note').value.trim() && `Note: ${f('note').value.trim()}`,
    ].filter(Boolean);
    $('#done-name').textContent = name;
    $('#done-wa').href = WA + encodeURIComponent(lines.join('\n'));
    show(3);
    $('#done-h').focus();
  });

  syncWhen(); syncPax(); show(1);
})();
