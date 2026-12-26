'use client';

import { useEffect, useRef, useState } from 'react';
import { SITE } from '@/lib/site';
import { useUI } from '@/lib/ui';
import { createScene, T_END } from './scene';

const KEY = 'ur:intro';

// How long the dark screen waits for the app before it gives up and shows the page.
const WAIT_MS = 4000;

// Runs before the first paint, straight after the overlay's HTML. This is the one place that decides
// whether the intro plays: not with ?loader=off, not for reduced motion, and once per browser session
// (?loaderT=2.1 always plays, frozen on that second, for screenshots). The overlay is display:none until
// this marks it, so returning visitors and browsers without JavaScript never see a flash of it.
// Until the app has drawn the scene (the stage, the overlay's first child, is still empty) the intro is this
// script's to end: on a tap or Skip, and by itself after WAIT_MS, so scripts that are slow or never arrive
// leave the readable page, not a dark screen. The app then finds no data-play and goes straight to the page.
// For those seconds it also keeps keyboard focus on Skip (the overlay's last child): the app is not there yet
// to make the covered page inert.
// Both listeners sit on window, in the capture phase: while React is still hydrating it stops clicks at the
// document, so a listener on the overlay itself would hear nothing in exactly the seconds this is for.
const DECIDE = `(function(){try{var q=new URLSearchParams(location.search),o=document.getElementById('ur-intro'),seen=false;try{seen=!!sessionStorage.getItem('${KEY}')}catch(e){}if(q.get('loader')!=='off'&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&(q.has('loaderT')||!seen)){o.setAttribute('data-play','');var mine=function(){return !o.firstElementChild.firstChild&&o.hasAttribute('data-play')},off=function(){removeEventListener('click',tap,true);removeEventListener('focusin',keep,true)},stop=function(){if(mine())o.removeAttribute('data-play');off()},tap=function(e){if(!mine())off();else if(o.contains(e.target)){stop();try{sessionStorage.setItem('${KEY}','1')}catch(x){}}},keep=function(e){if(!mine())off();else if(!o.contains(e.target))o.lastElementChild.focus()};addEventListener('click',tap,true);addEventListener('focusin',keep,true);setTimeout(stop,${WAIT_MS})}}catch(e){}})()`;

/** The intro: a drive out of a dark tunnel into a snow valley, then the scene drops away to show the page. */
export function Loader() {
  const { finishIntro } = useUI();
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const overlay = root.current;
    const host = stage.current;
    if (!overlay || !host) return;
    if (!overlay.hasAttribute('data-play')) {
      finishIntro();
      setGone(true);
      return;
    }

    try {
      sessionStorage.setItem(KEY, '1');
    } catch {
      // storage is blocked: the intro plays on each load
    }
    const scene = createScene(host);
    const frozen = parseFloat(new URLSearchParams(location.search).get('loaderT') ?? '');
    const html = document.documentElement;
    html.style.overflow = 'hidden';
    // The page is covered, so it must not take focus either: until the intro ends, Tab reaches Skip only.
    const covered = Array.from(overlay.parentElement?.children ?? []).filter((el) => el !== overlay);
    const setCovered = (on: boolean) => covered.forEach((el) => el.toggleAttribute('inert', on));
    setCovered(true);
    const t0 = performance.now();
    let raf = 0;
    let timer = 0;
    let ending = false;

    // Slide the scene off the bottom, then hand over to the page.
    const end = () => {
      if (ending) return;
      ending = true;
      html.style.overflow = ''; // now, while still covered, so the scrollbar's return is not seen
      overlay.style.transition = 'transform 0.75s cubic-bezier(0.76, 0, 0.24, 1)';
      overlay.style.transform = 'translateY(100%)';
      timer = window.setTimeout(() => {
        setCovered(false);
        finishIntro();
        setGone(true);
      }, 800);
    };
    const tick = (now: number) => {
      const t = Math.max(0, (now - t0) / 1000);
      scene.draw(t);
      if (t > T_END) end();
      raf = requestAnimationFrame(tick);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') end();
    };
    const onResize = () => {
      scene.resize();
      if (!isNaN(frozen)) scene.draw(frozen);
    };

    if (isNaN(frozen)) raf = requestAnimationFrame(tick);
    else scene.draw(frozen);
    overlay.addEventListener('click', end); // a tap anywhere, the Skip button included
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      html.style.overflow = '';
      setCovered(false);
      overlay.removeEventListener('click', end);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [finishIntro, gone]);

  if (gone) return null;
  return (
    <>
      <div
        id="ur-intro"
        ref={root}
        suppressHydrationWarning
        className="fixed inset-0 z-50 hidden touch-none select-none overflow-hidden bg-[#0b0d10] data-[play]:block"
      >
        <div ref={stage} aria-hidden="true" className="absolute inset-0" />
        <p
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-3 flex h-11 items-center px-4 font-display text-sm font-semibold uppercase tracking-[0.35em] text-marking/80 sm:justify-center portrait:top-24 portrait:justify-center portrait:text-[1.75rem] portrait:tracking-[0.2em]"
        >
          {/* Portrait: large, in the tunnel roof above the car. The dark plate (the same as Skip's) keeps it readable over the snow. */}
          <span className="portrait:rounded-md portrait:bg-asphalt-900/80 portrait:py-1 portrait:pl-4 portrait:pr-2.5">{SITE.name}</span>
        </p>
        <button
          type="button"
          aria-label="Skip intro"
          className="absolute right-3 top-3 inline-flex min-h-[44px] items-center gap-1 rounded-md bg-asphalt-900/80 pl-4 pr-3 font-display text-base font-bold uppercase tracking-[0.04em] text-marking"
        >
          Skip
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m9 6 6 6-6 6" />
          </svg>
        </button>
      </div>
      <script dangerouslySetInnerHTML={{ __html: DECIDE }} />
    </>
  );
}
