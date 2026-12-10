/// <reference types="vite/client" />
import { mountServo } from './mechanisms/servo';
import { mountLock } from './mechanisms/lock';
import { mountHoop, type HoopHandle } from './mechanisms/hoop';
import { mountCartridge } from './mechanisms/cartridge';
import { mountPutter } from './mechanisms/putter';
import { mountEgg } from './mechanisms/egg';
import { mountPickPlace } from './mechanisms/pickplace';
import { mountGimbal } from './mechanisms/gimbal';
import { mountCamshaft, type CamFrame } from './mechanisms/camshaft';
import { mountGeneva } from './mechanisms/geneva';
import { mountPeel } from './mechanisms/peel';
import { mountCnc } from './mechanisms/cnc';
import { mountOdometers } from './mechanisms/odometer';
import { mountDrawers } from './mechanisms/drawers';
import { fetchLive, millions } from './lib/live';
import { latest } from './data/videos';
import { reducedMotion, onceInView, onVisible } from './lib/visible';
import { mountSoundToggle } from './lib/sound';
import { idle, inTurn, holdTurns, LIVE } from './lib/idle';
import { mountPosters } from './lib/posters';
import { mountToTop } from './lib/totop';

const $ = <T extends HTMLElement>(sel: string): T => document.querySelector<T>(sel)!;

/* ---------- reveal once, never leave content hidden ---------- */
(() => {
  const targets = document.querySelectorAll<HTMLElement>('[data-reveal]');
  if (!targets.length) return;
  if (!('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-in'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.1 },
  );
  targets.forEach((el) => io.observe(el));
  window.addEventListener('load', () =>
    setTimeout(() => {
      targets.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < innerHeight && r.bottom > 0) el.classList.add('is-in');
      });
    }, 2500),
  );
})();

/* ---------- page-wide: servo scroll and the lock ---------- */
const servo = mountServo(document.getElementById('servoPanel'));
mountToTop((y) => servo.scrollTo(y));
mountLock(
  $('#lock'),
  [
    { id: 'miss', label: 'Won’t let you miss' },
    { id: 'putt', label: 'Bad aim, good putt' },
    { id: 'now', label: 'Building now' },
    { id: 'all', label: 'All 43' },
    { id: 'drawers', label: 'Parts drawers' },
    { id: 'method', label: 'How a build goes' },
    { id: 'numbers', label: 'The numbers' },
    { id: 'about', label: 'About Shane' },
    { id: 'watch', label: 'Watch' },
  ],
  (y) => servo.scrollTo(y),
);
document.querySelectorAll<HTMLAnchorElement>('a[href="#top"]').forEach((a) =>
  a.addEventListener('click', (e) => {
    e.preventDefault();
    servo.scrollTo(0);
  }),
);

/* ---------- hero: the hoop and the cartridge button ---------- */
const miss = $('#miss');
// PROTOTYPE (branch prototype/hoop-looks): ?variant=B|C|D swaps the hoop for a lit-metal look, dev and preview builds only
const variant = __PROTO__ ? (new URLSearchParams(location.search).get('variant') ?? __PROTO__) : 'A';
// PROTOTYPE: ?only=hero,numbers mounts just those C3 machines (faster to test); the rest stay as today
const only = __PROTO__ ? new URLSearchParams(location.search).get('only')?.split(',') : undefined;
if (variant === 'C3' && !only) mountPosters('home'); // PROTOTYPE: stills until the 3D has drawn (lib/posters.ts)
const c3 = (k: string): boolean => variant === 'C3' && (!only || only.includes(k));
const hoopProto = variant !== 'A' && (variant !== 'C3' || c3('hoop'));
// PROTOTYPE speed: the hero's router gets the GPU first. Every other 3D machine waits for its first picture (at most 15 s),
// then is loaded and built in an idle turn (lib/idle.ts), nearest first and only while the page sits still, the whole page
// ahead: building the next machine as one arrives stalled the one just coming into view. Android keeps too few 3D machines
// live for that (LIVE), so there each is built within a screen of the view
let heroUp = (): void => {};
const heroShown = c3('hero') ? new Promise<void>((res) => (heroUp = res)) : Promise.resolve();
const turn = (el: Element): Promise<void> => new Promise((res) => inTurn(res, undefined, el));
const near = <T>(el: Element, load: () => Promise<T>): Promise<T> =>
  heroShown
    .then(() => new Promise<void>((res) => void onceInView(el, res, 0, LIVE < 16 ? '100% 0px' : '2000% 0px')))
    .then(() => turn(el))
    .then(load)
    .then((m) => turn(el).then(() => m)); // building it waits for its own turn: by the time the code is here the page may be moving
// once the hero's cut is over (at most 20 s) and the page is idle, what is below gets ready ahead, one piece per idle
// turn, nearest the view first: the hoop's heading's router is built, the sections mount (near, above),
// and each machine compiles its shaders and draws one hidden frame (prototype/hoop-looks.ts ready3d, warmHidden). Each
// is a 0.1-0.5 s stall that otherwise landed as its machine scrolled in.
let heroDone = (): void => {};
const heroCutOver = c3('hero') ? new Promise<void>((res) => { heroDone = res; window.setTimeout(res, 20000); }) : Promise.resolve();
const warm = heroCutOver.then(() => idle());
// or sooner, once the hero has left the view: the visitor is on the way down
holdTurns(Promise.race([warm, new Promise<void>((res) => onVisible($('#top'), (v) => void (v || res()), 0))]));
let prepareHeading = (): void => {};
inTurn(() => prepareHeading()); // first: a job with no place on the page goes before the rest
// PROTOTYPE: in C3, "Building now" (gantry and gimbal) is the 3D version, dev only
type NowLook = { gimbal: { play(): void }; assembly: { start(): void } };
let nowLook: NowLook | null = null;
let playPending = false; // Watch pressed before the 3D gimbal is up: it plays when it arrives
if (c3('now')) {
  // the gantry builds the text, so it is hidden from first paint (layout kept); shown anyway if the 3D never arrives
  $('#now').classList.add('proto-bay', 'proto-hold');
  let show = 0;
  void near($('#now'), () => {
    show = window.setTimeout(() => $('#now').classList.remove('proto-hold'), 8000);
    return import('./prototype/now-look');
  }).then((m) => {
    nowLook = m.mountNowLook({ section: $('#now'), videoId: latest.id, title: latest.title });
    window.clearTimeout(show);
    if (playPending) nowLook.gimbal.play();
  });
}
const gimbal = c3('now') ? { play: () => (nowLook ? nowLook.gimbal.play() : (playPending = true)) } : mountGimbal($('#gimbal'), latest.id, latest.title);
let hoop: HoopHandle;
// the dim workshop turns the section dark before the heading machine reads its colour
if (variant === 'C2' || variant === 'C5') miss.classList.add('proto-dark');
// PROTOTYPE: a press on Fire before the C3 cannon has loaded is kept and fired when it arrives
let firePending = false;
if (hoopProto) {
  // a phone gets one short line under the heading so the hoop has the screen; set now, not when the rig mounts, so the
  // still in front of it (lib/posters.ts, taken with these words) never sits over the long ones
  if ((variant.startsWith('C') || variant === 'E') && matchMedia('(max-width: 47.99em)').matches) {
    $('#miss-h').parentElement!.querySelector('p')!.textContent = 'Throw anything. The rig gets there first.';
    if (c3('hoop')) document.querySelector('.miss__hint')!.textContent = 'Or hold Fire to load the cannon, then let go.';
  }
  let real: HoopHandle | null = null;
  hoop = { fire: (x, y, c) => real?.fire(x, y, c), stats: () => real?.stats() ?? { made: 0, shots: 0 }, maths: (on) => real?.maths(on) };
  void near(miss, () => import('./prototype/hoop-looks')).then((m) => {
    real = m.mountHoopLooks(variant, { section: miss, canvas: $('#rig'), score: $('#score'), rack: document.getElementById('rack'), bottom: document.querySelector<HTMLElement>('.miss__bottom'), fire: c3('hoop') ? $('#fire') : null, hint: document.querySelector('.miss__hint'), head: $('#miss-h') });
    if (firePending) real.fire(0, 0, 0.6);
  });
} else {
  hoop = mountHoop({ canvas: $('#rig'), score: $('#score'), rack: document.getElementById('rack'), bottom: document.querySelector<HTMLElement>('.miss__bottom') });
}
if (import.meta.env.DEV) void import('./prototype/switcher').then((m) => m.mountSwitcher(variant));
// PROTOTYPE (branch prototype/hoop-looks): in C3 the lock is a machined cutaway cylinder and a steel deadbolt, dev and preview builds only
if (c3('lock') || new URLSearchParams(location.search).has('lockLook')) void near($('#lock'), () => import('./prototype/lock-look')).then((m) => m.mountLockLook({ nav: $('#lock') }));
// PROTOTYPE (branch prototype/hoop-looks): in C3 the servo scroll is a belt-driven axis down the right edge, dev and preview builds only
if (c3('servo') || new URLSearchParams(location.search).has('servoLook')) void near(document.body, () => import('./prototype/servo-look')).then((m) => m.mountServoLook({ servo, panel: document.getElementById('servoPanel') }));
// PROTOTYPE (branch prototype/hoop-looks): in C3 the button fires a 3D ball cannon (prototype/cannon-look.ts), dev and preview builds only
if (c3('hoop'))
  $('#fire').addEventListener('click', (e) => {
    e.preventDefault();
    firePending = true;
  });
else mountCartridge($('#fire'), hoop, miss);
// the controller overlays: what each machine knows, the way the videos put the maths on the footage
const mathsToggle = (id: string, set: (on: boolean) => void): void => {
  const b = document.getElementById(id) as HTMLButtonElement | null;
  if (!b) return;
  let on = false;
  b.hidden = false;
  b.addEventListener('click', () => {
    on = !on;
    set(on);
    b.textContent = on ? 'Hide the controller' : 'Show the controller';
  });
};
mathsToggle('missMaths', (on) => hoop.maths(on));
$('#heroWatch').addEventListener('click', (e) => {
  e.preventDefault();
  const now = document.getElementById('now');
  if (now) servo.scrollTo(now.getBoundingClientRect().top + window.scrollY);
  window.setTimeout(() => gimbal.play(), 700);
});

/* ---------- bad aim, good putt: the self-correcting club ---------- */
// PROTOTYPE (branch prototype/hoop-looks): the putter in the C3 look, dev and preview builds only
if (c3('putt')) {
  $('#putt').classList.add('proto-bay');
  void near($('#putt'), () => import('./prototype/putter-look')).then((m) => {
    const p = m.mountPutterLook({ section: $('#putt'), read: document.getElementById('puttRead'), stat: document.getElementById('puttStat') });
    mathsToggle('puttMaths', (on) => p.maths(on));
  });
} else {
  const putter = mountPutter($('#green'), $('#puttRead'), $('#puttStat'));
  $('#puttBad').addEventListener('click', () => putter.putt());
  mathsToggle('puttMaths', (on) => putter.maths(on));
}

/* ---------- building now: assembled by the gantry ---------- */
const assembly = c3('now') ? { start: () => nowLook?.assembly.start() } : mountPickPlace($('#now'));

/* ---------- all the videos: the camshaft and the launcher ---------- */
// PROTOTYPE: in C3 the shaft is drawn in 3D by the prototype, from the mechanism's own state, dev only
let camLook: { frame(s: CamFrame): void; hidden(s: CamFrame): void } | null = null;
mountCamshaft({
  frame: c3('all') ? (s) => camLook?.frame(s) : undefined,
  hidden: c3('all') ? (s) => camLook?.hidden(s) : undefined,
  ledger: $('#ledger'),
  shaftEl: $('#camshaft'),
  preview: $('#preview'),
  landing: $('#landing'),
  launcherCanvas: $('#launcherCanvas'),
  fireButton: $('#fireRandom'),
  card: $('#card'),
  scrollTo: (y) => servo.scrollTo(y),
});
// PROTOTYPE (branch prototype/hoop-looks): the launcher in the C3 look, dev and preview builds only
if (c3('all')) {
  $('#all').classList.add('proto-bay');
  // the flat shaft is hidden from first paint until the 3D one has drawn; shown anyway if the 3D never arrives
  $('#ledger').classList.add('proto-hold');
  const showFlatShaft = (): void => $('#ledger').classList.remove('proto-hold');
  void near($('#all'), () => {
    window.setTimeout(showFlatShaft, 8000);
    return import('./prototype/camshaft-look');
  })
    .then((m) => (camLook = m.mountCamshaftLook({ section: $('#all') })))
    .catch(showFlatShaft);
  void near($('#all'), () => import('./prototype/launcher-look')).then((m) =>
    m.mountLauncherLook({ section: $('#all'), button: $('#fireRandom'), note: document.querySelector('.launcher p') }),
  );
}

/* ---------- how a build goes: Geneva drive and plotter ---------- */
// PROTOTYPE (branch prototype/hoop-looks): in C3 the slip printer and the egg cracker are 3D, dev and preview builds only
const methodLook =
  c3('method')
    ? near($('#method'), () => import('./prototype/method-look')).then((m) =>
        m.mountMethodLook({ section: $('#method'), head: $('#method-h'), slip: $('#slip'), printer: $('#printer'), machine: $('#method .method__machine'), notes: $('#slip .slip__notes') }),
      )
    : null;
const feed = c3('method') ? null : mountGeneva({ section: $('#method'), printer: $('#printer'), slip: $('#slip'), notes: $('#slip .slip__notes') });

/* ---------- about: the apple peel ---------- */
// PROTOTYPE (branch prototype/hoop-looks): in C3 the peel is a 3D apple skin cut by a gantry peeler, dev and preview builds only
const aboutLook = c3('about') ? near($('#about'), () => import('./prototype/about-look')).then((m) => m.mountAboutLook({ section: $('#about'), text: $('#aboutText') })) : null;
const peel = aboutLook ? { reset: () => void aboutLook.then((l) => l.reset()) } : mountPeel($('#about'), $('#aboutText'), $('#peel'));

/* ---------- machined headings and the footer wordmark ---------- */
// PROTOTYPE (branch prototype/hoop-looks): in C3 the drawers are a 3D plan chest, dev and preview builds only
// Its layout is set and the flat fronts hidden from first paint; if the 3D never arrives they come back, working as today
if (c3('drawers')) {
  $('#drawers').classList.add('proto-bay', 'proto-hold');
  let flat = false;
  const flatDrawers = (): void => {
    if (flat || !$('#drawers').classList.contains('proto-hold')) return;
    flat = true;
    $('#drawers').classList.remove('proto-bay', 'proto-hold');
    $('#drawers').querySelector('canvas.bay')?.remove();
    mountDrawers($('#cabinet'));
  };
  void near($('#drawers'), () => {
    const hold = window.setTimeout(flatDrawers, 8000);
    return import('./prototype/drawers-look').finally(() => window.clearTimeout(hold));
  })
    .then((m) => void (flat || m.mountDrawersLook({ section: $('#drawers'), cabinet: $('#cabinet'), scrollTo: (y: number) => servo.scrollTo(y) })))
    .catch(flatDrawers);
} else mountDrawers($('#cabinet'));
// PROTOTYPE (branch prototype/hoop-looks): in C3 the nameplate's counters are 3D drum counters, dev and preview builds only
let numLook: { set(k: string, t: string): void } | null = null;
const numPending: [string, string][] = [];
const plate =
  c3('numbers') ? { set: (k: string, t: string) => (numLook ? numLook.set(k, t) : void numPending.push([k, t])) } : mountOdometers($('#nameplate'));
if (c3('numbers'))
  void near($('#numbers'), () => import('./prototype/numbers-look')).then((m) => {
    numLook = m.mountNumbersLook({ section: $('#numbers'), plate: $('#nameplate') });
    for (const [k, t] of numPending) numLook.set(k, t);
  });
void fetchLive().then((live) => {
  if (!live || !live.live) return;
  plate.set('videos', String(live.videos));
  plate.set('views', millions(live.views, 0));
  plate.set('subscribers', millions(live.subscribers, 2));
  const sub = document.getElementById('plateSub');
  if (sub) sub.textContent = `Stuff Made Here · live from YouTube, ${live.asOf} · drums roll when the plate comes into view`;
});
// PROTOTYPE (branch prototype/hoop-looks): in C3 the name is milled on a 3D router bed, dev and preview builds only
const heroLook = c3('hero') ? import('./prototype/hero-look').then((m) => m.mountHeroLook({ hero: $('#top'), mark: $('#heroMark'), onDone: heroDone })) : null;
heroLook?.catch(heroDone);
if (c3('hero')) {
  // the plain title waits hidden until the router's first picture is up (shown at once if the 3D fails to load, after 15 s if it never draws), so the old title never shows first;
  // vite.config.ts puts the same class on from an inline script in index.html, before first paint
  const html = document.documentElement;
  const show = (): void => {
    html.classList.remove('proto-hero-wait');
    heroUp();
  };
  html.classList.add('proto-hero-wait');
  window.setTimeout(show, 15000);
  heroLook?.catch(show);
  new MutationObserver((_, mo) => {
    if (!$('#heroMark').classList.contains('is-live')) return;
    show();
    mo.disconnect();
  }).observe($('#heroMark'), { attributes: true, attributeFilter: ['class'] });
}
const heroCut = heroLook ? { run: () => void heroLook.then((l) => l.run()) } : mountCnc($('#heroMark'), { seconds: 5, textureUrl: '/parts/milled.jpg', textureScale: 0.55 });
// PROTOTYPE (branch prototype/hoop-looks): in C3 the heading is milled in 3D like the hero, dev and preview builds only
if (c3('hoop') || c3('headings'))
  void import('./prototype/heading-look').then((m) => {
    prepareHeading = m.mountHeadingLook($('#miss-h'), { seconds: 2.2 }).prepare;
  });
else mountCnc($('#miss-h'), { seconds: 2.2 });
const egg = c3('method') ? null : mountEgg($('#method-h'));

/* ---------- replay controls: every machine can be run again on demand ---------- */
const replay = (id: string, fn: () => void): void => {
  const b = document.getElementById(id) as HTMLButtonElement | null;
  if (!b || reducedMotion()) return;
  b.hidden = false;
  b.addEventListener('click', fn);
};
replay('replayHero', () => heroCut.run());
replay('replayNow', () => assembly.start());
replay('replayMethod', () => {
  feed?.reset();
  egg?.reset();
  void methodLook?.then((l) => l.reset());
});
replay('replayAbout', () => peel.reset());

/* ---------- sound, off until switched on ---------- */
mountSoundToggle(Array.from(document.querySelectorAll<HTMLButtonElement>('[data-sound-toggle]')));
