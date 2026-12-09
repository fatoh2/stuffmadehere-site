import { mountServo } from './mechanisms/servo';
import { mountLock } from './mechanisms/lock';
import { mountSplitFlap } from './mechanisms/splitflap';
import { mountBalance } from './mechanisms/balance';
import { mountPantograph } from './mechanisms/pantograph';
import { mountTrebuchet } from './mechanisms/trebuchet';
import { mountEscapement } from './mechanisms/escapement';
import { mountTally } from './mechanisms/ratchet';
import { mountReveal } from './lib/reveal';
import { reducedMotion } from './lib/visible';
import { mountSoundToggle } from './lib/sound';
import { latest, watchUrl } from './data/videos';
import { fetchLive } from './lib/live';
import { mountPosters } from './lib/posters';
import { mountToTop } from './lib/totop';

const $ = <T extends HTMLElement>(sel: string): T => document.querySelector<T>(sel)!;
const $$ = <T extends HTMLElement>(sel: string): T[] => Array.from(document.querySelectorAll<T>(sel));

mountReveal();

// PROTOTYPE (branch prototype/hoop-looks): ?variant=C3 rebuilds this page's machines in 3D in the workshop, dev and preview builds only
const variant = __PROTO__ ? (new URLSearchParams(location.search).get('variant') ?? __PROTO__) : 'A';
// PROTOTYPE: ?only=flap,table mounts just those C3 machines (faster to test); the rest stay as today
const only = __PROTO__ ? new URLSearchParams(location.search).get('only')?.split(',') : undefined;
if (variant === 'C3' && !only) mountPosters('ideas'); // PROTOTYPE: stills until the 3D has drawn (lib/posters.ts)
const c3 = (k: string): boolean => variant === 'C3' && (!only || only.includes(k));
if (variant === 'C3') void import('./prototype/ideas-look.css');
// each look is its own chunk, loaded on demand; a look that is missing or broken falls back to today's machine instead of breaking the page
const looks = import.meta.glob('./prototype/*-look.ts');
const look = (name: string): Promise<any> => looks[`./prototype/${name}-look.ts`]?.() ?? Promise.reject(new Error(`no ${name} look`)); // eslint-disable-line @typescript-eslint/no-explicit-any
/** PROTOTYPE: mount the C3 look of a machine, its flat version hidden until the look's module arrives;
 *  today's machine after 8 s if it never does (or if it fails to load) */
function proto<T>(key: string, section: HTMLElement, load: () => Promise<() => T>, flat: () => T): Promise<T> {
  if (!c3(key)) return Promise.resolve(flat());
  section.classList.add('proto-hold');
  return new Promise<T>((done) => {
    let settled = false;
    const give = (make: () => T): void => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      section.classList.remove('proto-hold');
      done(make());
    };
    const timer = window.setTimeout(() => give(flat), 8000);
    load().then(
      (mount) => give(mount),
      (e: unknown) => {
        console.warn('C3 look failed, showing today\u2019s machine', key, e);
        give(flat);
      },
    );
  });
}

/* ---------- page-wide: servo scroll with this page's notches, and the lock ---------- */
const servo = mountServo(document.getElementById('servoPanel'), ['top', 'table', 'sign', 'learn', 'since', 'vote', 'watch']);
mountToTop((y) => servo.scrollTo(y));
mountLock(
  $('#lock'),
  [
    { id: 'table', label: 'Won’t let it fall' },
    { id: 'sign', label: 'Sign small' },
    { id: 'learn', label: 'A trebuchet that learns' },
    { id: 'since', label: 'Days since' },
    { id: 'vote', label: 'Vote' },
    { id: 'watch', label: 'Watch' },
  ],
  (y) => servo.scrollTo(y),
);
if (c3('servo')) void import('./prototype/servo-look').then((m) => m.mountServoLook({ servo, panel: document.getElementById('servoPanel') }));
if (c3('lock')) void import('./prototype/lock-look').then((m) => m.mountLockLook({ nav: $('#lock') }));
document.querySelectorAll<HTMLAnchorElement>('a[href="#top"]').forEach((a) =>
  a.addEventListener('click', (e) => {
    e.preventDefault();
    servo.scrollTo(0);
  }),
);
// the vote button on the board scrolls through the servo too
$('a[href="#vote"]').addEventListener('click', (e) => {
  e.preventDefault();
  servo.scrollTo($('#vote').getBoundingClientRect().top + window.scrollY);
});

/* ---------- the six machines ---------- */
const board = proto('flap', $('#top'), () => look('flap').then((m) => () => m.mountFlapLook({ section: $('#top'), host: $('#ideasMark') })), () => mountSplitFlap($('#ideasMark')));
const table = proto('table', $('#table'), () => look('table').then((m) => () => m.mountTableLook({ section: $('#table'), canvas: $('#balanceCanvas'), stat: document.getElementById('balanceStat') })), () => mountBalance($('#balanceCanvas'), document.getElementById('balanceStat')));
const panto = proto('sign', $('#sign'), () => look('panto').then((m) => () => m.mountPantoLook({ section: $('#sign'), canvas: $('#pantoCanvas') })), () => mountPantograph($('#pantoCanvas')));
const treb = proto('learn', $('#learn'), () => look('treb').then((m) => () => m.mountTrebLook({ section: $('#learn'), canvas: $('#trebCanvas'), log: document.getElementById('shotLog') })), () => mountTrebuchet($('#trebCanvas'), document.getElementById('shotLog')));
const sinceLink = document.getElementById('sinceLink') as HTMLAnchorElement | null;
if (sinceLink) {
  sinceLink.href = watchUrl(latest.id);
  sinceLink.textContent = latest.title;
}
const sinceOut = { days: document.getElementById('sinceDays'), clock: document.getElementById('sinceClock') };
const sinceStart = new Date(`${latest.date}T12:00:00Z`);
const clock = proto('since', $('#since'), () => look('escape').then((m) => () => m.mountEscapeLook({ section: $('#since'), canvas: $('#escapeCanvas'), since: sinceStart, out: sinceOut })), () => mountEscapement($('#escapeCanvas'), sinceStart, sinceOut));
void fetchLive().then((live) => {
  if (!live || !live.live) return;
  void clock.then((c) => c.setSince(new Date(`${live.latest.date}T12:00:00Z`)));
  if (sinceLink) {
    sinceLink.href = watchUrl(live.latest.id);
    sinceLink.textContent = live.latest.title;
  }
  // the picture and caption under the count follow the same video
  const rel = document.querySelector<HTMLElement>('#since .idea__rel');
  if (rel) {
    rel.querySelectorAll<HTMLAnchorElement>('a').forEach((link) => (link.href = watchUrl(live.latest.id)));
    const img = rel.querySelector('img');
    if (img) {
      img.src = `https://i.ytimg.com/vi/${live.latest.id}/hqdefault.jpg`;
      img.alt = `Thumbnail of the video “${live.latest.title}”`;
    }
    const cap = rel.querySelector<HTMLAnchorElement>('figcaption a');
    if (cap) cap.textContent = live.latest.title;
  }
});
const onVoteLive = (live: boolean): void => {
  const note = document.getElementById('voteNote');
  const reset = document.getElementById('resetVotes');
  if (live && note) note.textContent = 'The counts are everyone’s, kept on the server, fifty taps a day per address.';
  if (live && reset) reset.hidden = true;
};
const resetVotes = document.getElementById('resetVotes') as HTMLButtonElement | null;
void proto('vote', $('#vote'), () => look('tally').then((m) => () => m.mountTallyLook({ section: $('#vote'), buttons: $$<HTMLButtonElement>('button.tally'), resetBtn: resetVotes, onLive: onVoteLive })), () => mountTally($$('button.tally'), resetVotes, onVoteLive));

/* ---------- controls ---------- */
const control = (id: string, fn: () => void): void => {
  const b = document.getElementById(id) as HTMLButtonElement | null;
  if (!b) return;
  if (reducedMotion() && b.classList.contains('replay')) return;
  b.hidden = false;
  b.addEventListener('click', fn);
};
control('replayFlap', () => void board.then((b) => b.run()));
control('shoveBall', () => void table.then((t) => t.shove()));
const tiltBtn = document.getElementById('tiltBall') as HTMLButtonElement | null;
tiltBtn?.addEventListener('click', () => {
  void table.then((t) => t.tilt()).then((ok) => {
    tiltBtn.textContent = ok ? 'Tilting with you' : 'No tilt sensor here';
    tiltBtn.disabled = true;
  });
});
control('clearPlate', () => void panto.then((p) => p.clear()));
control('keepPlate', () => void panto.then((p) => {
  const url = p.keep();
  if (!url) return;
  const a = document.createElement('a');
  a.href = url;
  a.download = 'engraved-plate.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
}));
const signForm = document.getElementById('signForm') as HTMLFormElement | null;
const signText = document.getElementById('signText') as HTMLInputElement | null;
signForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  if (signText?.value.trim()) void panto.then((p) => p.sign(signText.value));
});
control('fireAgain', () => void treb.then((t) => t.reset()));

/* ---------- sound, off until switched on ---------- */
mountSoundToggle(Array.from(document.querySelectorAll<HTMLButtonElement>('[data-sound-toggle]')));
