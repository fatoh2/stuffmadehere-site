import { mountServo } from './mechanisms/servo';
import { mountLock } from './mechanisms/lock';
import { mountCnc } from './mechanisms/cnc';
import { mountPainter } from './mechanisms/painter';
import { mountMocap } from './mechanisms/mocap';
import { mountSorter } from './mechanisms/sorter';
import { mountJigsaw } from './mechanisms/jigsaw';
import { mountBat } from './mechanisms/bat';
import { mountBow } from './mechanisms/bow';
import { mountReveal } from './lib/reveal';
import { reducedMotion } from './lib/visible';
import { mountSoundToggle } from './lib/sound';
import { mountPosters } from './lib/posters';
import { mountToTop } from './lib/totop';

const $ = <T extends HTMLElement>(sel: string): T => document.querySelector<T>(sel)!;
const $$ = <T extends HTMLElement>(sel: string): T[] => Array.from(document.querySelectorAll<T>(sel));

mountReveal();

// PROTOTYPE (branch prototype/hoop-looks): ?variant=C3 rebuilds this page's machines in 3D in the workshop, dev and preview builds only
const variant = __PROTO__ ? (new URLSearchParams(location.search).get('variant') ?? __PROTO__) : 'A';
// PROTOTYPE: ?only=painter,bow mounts just those C3 machines (faster to test); the rest stay as today
const only = __PROTO__ ? new URLSearchParams(location.search).get('only')?.split(',') : undefined;
if (variant === 'C3' && !only) mountPosters('about'); // PROTOTYPE: stills until the 3D has drawn (lib/posters.ts)
const c3 = (k: string): boolean => variant === 'C3' && (!only || only.includes(k));

/* ---------- page-wide: servo scroll with this page's notches, and the lock ---------- */
const servo = mountServo(document.getElementById('servoPanel'), ['top', 'shop', 'builds', 'work', 'jigsaw', 'bat', 'bow', 'watch']);
mountToTop((y) => servo.scrollTo(y));
mountLock(
  $('#lock'),
  [
    { id: 'shop', label: 'The shop' },
    { id: 'builds', label: 'What he builds' },
    { id: 'work', label: 'How he works' },
    { id: 'jigsaw', label: 'The hardest jigsaw' },
    { id: 'bat', label: 'Powder charge' },
    { id: 'bow', label: 'Aimed by cameras' },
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

/* ---------- the machines ---------- */
// PROTOTYPE (branch prototype/hoop-looks): in C3 the headings are milled in 3D like the home page's name, dev and preview builds only
const headings = c3('headings') ? import('./prototype/heading-look') : null;
const nameLook = headings?.then((m) => m.mountHeadingLook($('#aboutMark'), { seconds: 3.2 }));
const nameCut = nameLook ? { run: () => void nameLook.then((l) => l.run()) } : mountCnc($('#aboutMark'), { seconds: 3.2 });
if (headings) void headings.then((m) => m.mountHeadingLook($('#shop-h'), { seconds: 2 }));
else mountCnc($('#shop-h'), { seconds: 2 });

const count = document.getElementById('paintCount');
const paintCount = (done: number, total: number): void => {
  if (count) count.textContent = `${done.toLocaleString('en-US')} of ${total.toLocaleString('en-US')} dots`;
};
const painterLook = c3('painter') ? import('./prototype/painter-look').then((m) => m.mountPainterLook({ section: $('#top'), canvas: $('#paintCanvas'), onProgress: paintCount })) : null;
const painter = painterLook ? { run: () => void painterLook.then((p) => p.run()) } : mountPainter($('#paintCanvas'), paintCount);

if (c3('mocap')) void import('./prototype/mocap-look').then((m) => m.mountMocapLook({ section: $('#shop'), stage: $('#shopFloor'), canvas: $('#mocapCanvas'), tools: $$('#shopTools li') }));
else mountMocap($('#shopFloor'), $('#mocapCanvas'), $$('#shopTools li'));

const sorterLook = c3('sorter')
  ? import('./prototype/sorter-look').then((m) => m.mountSorterLook({ section: $('#builds'), root: $('#sorter'), canvas: $('#sorterCanvas'), cardEls: $$('#sorter .sort__card'), binEls: $$('#sorter .sort__bin'), counts: $$('#sorter .sort__count') }))
  : null;
const line = sorterLook ? { run: () => void sorterLook.then((l) => l.run()) } : mountSorter($('#sorter'), $('#sorterCanvas'), $$('#sorter .sort__card'), $$('#sorter .sort__bin'), $$('#sorter .sort__count'));

/* ---------- three more from the videos, with their working shown ---------- */
const jigLook = c3('jigsaw') ? import('./prototype/jigsaw-look').then((m) => m.mountJigsawLook({ section: $('#jigsaw'), canvas: $('#jigsawCanvas'), stat: $('#jigsawStat'), pictureSrc: 'https://i.ytimg.com/vi/WsPHBD5NsS0/hqdefault.jpg' })) : null;
const jig = jigLook ? { reset: () => void jigLook.then((j) => j.reset()) } : mountJigsaw($('#jigsawCanvas'), $('#jigsawStat'), 'https://i.ytimg.com/vi/WsPHBD5NsS0/hqdefault.jpg');
$('#jigsawAgain').addEventListener('click', () => jig.reset());
if (c3('bat')) void import('./prototype/bat-look').then((m) => m.mountBatLook({ section: $('#bat'), canvas: $('#batCanvas'), loadBtn: $('#batLoad'), out: $('#batStat') }));
else mountBat($('#batCanvas'), $('#batLoad'), $('#batStat'));
const bowLook = c3('bow') ? import('./prototype/bow-look').then((m) => m.mountBowLook({ section: $('#bow'), canvas: $('#bowCanvas'), stat: $('#bowStat') })) : null;
const bowRig = bowLook ? { launch: () => void bowLook.then((b) => b.launch()) } : mountBow($('#bowCanvas'), $('#bowStat'));
$('#bowLaunch').addEventListener('click', () => bowRig.launch());

/* ---------- replay controls ---------- */
const replay = (id: string, fn: () => void): void => {
  const b = document.getElementById(id) as HTMLButtonElement | null;
  if (!b || reducedMotion()) return;
  b.hidden = false;
  b.addEventListener('click', fn);
};
replay('replayName', () => nameCut.run());
replay('replayPaint', () => painter.run());
replay('sortAgain', () => line.run());

/* ---------- sound, off until switched on ---------- */
mountSoundToggle(Array.from(document.querySelectorAll<HTMLButtonElement>('[data-sound-toggle]')));
