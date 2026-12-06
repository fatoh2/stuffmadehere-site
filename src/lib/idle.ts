/** Waits for an idle moment (at most 1.5 s), or 300 ms at most where the browser has no idle callback. */
export const idle = (timeout = 1500): Promise<void> =>
  new Promise((res) => ('requestIdleCallback' in window ? requestIdleCallback(() => res(), { timeout }) : setTimeout(res, Math.min(timeout, 300))));
export const pause = (ms: number): Promise<void> => new Promise((res) => setTimeout(res, ms));

/* speed: work that stalls the page for 0.1-0.5 s (mounting a machine, compiling its shaders, its first frame) runs in
 * turn: one job at a time, four times as long apart as the last one took (200 ms at most), only once the page has sat
 * still for 0.6 s (no scroll, wheel, touch, press or key) and is idle, so a stall never lands mid-scroll and jobs never
 * stack into one long freeze. A small job (one that keeps to about 10 ms) waits for an idle moment for 50 ms only.
 * The job nearest the view goes first (one without an element before any). A job for something on screen may go at
 * once; the rest wait until the page has loaded and gone idle, or until the promise given to holdTurns resolves (the
 * home page: its hero's cut is over, or the hero has left the view). */
let gate: Promise<unknown> = (document.readyState === 'complete' ? Promise.resolve() : new Promise((res) => addEventListener('load', res, { once: true }))).then(() => idle());
let open = false;
const openOn = (p: Promise<unknown>): void => void p.then(() => p === gate && ((open = true), kick()));
openOn(gate);
export const holdTurns = (until: Promise<unknown>): void => openOn((gate = until));
let moved = 0;
for (const e of ['scroll', 'wheel', 'touchmove', 'pointerdown', 'keydown'])
  addEventListener(e, () => ((moved = performance.now()), kick()), { passive: true, capture: true });
/** the page has not moved for 0.6 s */
export const settled = (): boolean => performance.now() - moved >= 600;
const still = async (): Promise<void> => {
  while (!settled()) await pause(200);
};
type Job = { run: () => void; skip: () => boolean; el?: Element; small: boolean };
const jobs: Job[] = [];
/** px from the view to an element, 0 on screen; a job without an element goes before any */
export const away = (el?: Element): number => {
  if (!el) return -1;
  const r = el.getBoundingClientRect();
  return r.top > innerHeight ? r.top - innerHeight : r.bottom < 0 ? -r.bottom : 0;
};
const due = (j: Job): boolean => open || (!!j.el && away(j.el) === 0);
const drop = (): void => {
  for (let i = jobs.length; i--; ) if (jobs[i].skip()) jobs.splice(i, 1);
};
let running = false;
function kick(): void {
  if (!running && jobs.length) void drain();
}
async function drain(): Promise<void> {
  running = true;
  let rest = 200;
  for (drop(); jobs.some(due); drop()) {
    await pause(rest);
    await still();
    drop();
    let best = -1;
    for (let i = 0; i < jobs.length; i++) if (due(jobs[i]) && (best < 0 || away(jobs[i].el) < away(jobs[best].el))) best = i;
    if (best < 0) continue;
    const j = jobs[best];
    await idle(j.small ? 50 : 1500);
    if (!settled() || j.skip()) continue;
    jobs.splice(jobs.indexOf(j), 1);
    const t = performance.now();
    try {
      j.run();
    } catch (e) {
      setTimeout(() => { throw e; }); // reported, and the next jobs still run
    }
    await pause(0); // what it set off at once counts too (near in main.ts: the mount)
    rest = Math.min(200, 4 * (performance.now() - t));
  }
  running = false; // a scroll, a new job or the gate opening starts it again
}
// skip: checked until the turn comes; a job no longer needed gives its turn up. el: where on the page the job is for
export function inTurn(run: () => void, skip = (): boolean => false, el?: Element, small = false): void {
  jobs.push({ run, skip, el, small });
  kick();
}

/** how many 3D machines may stay live: Chrome keeps 8 WebGL contexts a page on Android and 16 elsewhere, and past that it
 *  blanks the one drawn longest ago. Two fewer on Android: a machine can open two as it mounts (hoop-looks.ts onLight) */
export const LIVE = /Android/.test(navigator.userAgent) ? 6 : 16;
