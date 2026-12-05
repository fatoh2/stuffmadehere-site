// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The machined headings in the C3 look: the hero's router (hero-look.ts, heading mode) mills the heading's letters
 * from a bar of aluminium stock sitting on the heading itself, in the workshop's light, when it comes into view.
 * When the cut is done the router freezes its last frame as a plain picture and lets its WebGL context go (a page
 * has only so many); run() cuts it again with a fresh one. A resize gives the words back to the browser. */
import { mountHeroLook } from './hero-look';
import { onceInView } from '../lib/visible';

export function mountHeadingLook(host, { seconds = 2.5 } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !host.querySelector('.cnc__text')) return { run() {}, prepare() {} };
  let live = null; // the router while it cuts; null once its frame is frozen
  let built = false;
  function build(hold) {
    built = true;
    if (!live) live = mountHeroLook({ hero: host, mark: host, heading: true, seconds, hold, onDone: () => (live = null) });
  }
  let lastW = innerWidth;
  addEventListener('resize', () => {
    if (Math.abs(innerWidth - lastW) < 2) return;
    lastW = innerWidth;
    live?.dispose();
    live = null;
    host.querySelectorAll(':scope > canvas').forEach((c) => c.remove());
    host.classList.remove('is-live');
  });
  function run() {
    void document.fonts.ready.then(() => (live ? live.run() : build(false)));
  }
  onceInView(host, run, 0.4);
  // prepare: the router built ahead (its WebGL context, the stock, its first frame) while nothing else moves, so the
  // section does not stall as it scrolls in; it cuts when in view. Only before the first cut.
  return { run, prepare: () => void document.fonts.ready.then(() => built || build(true)) };
}
