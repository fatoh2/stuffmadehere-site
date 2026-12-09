import { mountServo } from './mechanisms/servo';
import { mountLock } from './mechanisms/lock';
import { mountProjector, type Frame } from './mechanisms/projector';
import { mountReveal } from './lib/reveal';
import { mountSoundToggle } from './lib/sound';
import { mountPosters } from './lib/posters';
import { mountToTop } from './lib/totop';

const $ = <T extends HTMLElement>(sel: string): T => document.querySelector<T>(sel)!;

mountReveal();

// PROTOTYPE (branch prototype/hoop-looks): ?variant=C3 rebuilds this page's machines in 3D in the workshop, dev and preview builds only
const variant = __PROTO__ ? (new URLSearchParams(location.search).get('variant') ?? __PROTO__) : 'A';
// PROTOTYPE: ?only=reel,lock mounts just those C3 parts (faster to test); the rest stay as today
const only = __PROTO__ ? new URLSearchParams(location.search).get('only')?.split(',') : undefined;
if (variant === 'C3' && !only) mountPosters('log'); // PROTOTYPE: stills until the 3D has drawn (lib/posters.ts)
const c3 = (k: string): boolean => variant === 'C3' && (!only || only.includes(k));
if (variant === 'C3') void import('./prototype/log-look.css');
const servo = mountServo(document.getElementById('servoPanel'), ['top', 'reel', 'frames', 'watch']);
mountToTop((y) => servo.scrollTo(y));
mountLock(
  $('#lock'),
  [
    { id: 'reel', label: 'The projector' },
    { id: 'frames', label: 'All sixteen frames' },
    { id: 'watch', label: 'Watch' },
  ],
  (y) => servo.scrollTo(y),
);
if (c3('servo')) void import('./prototype/servo-look').then((m) => m.mountServoLook({ servo, panel: document.getElementById('servoPanel') }));
if (c3('lock')) void import('./prototype/lock-look').then((m) => m.mountLockLook({ nav: $('#lock') }));
if (c3('hero')) {
  $('#top').classList.add('proto-hold');
  void import('./prototype/bay').then((m) => {
    m.mountBay($('#top'));
    $('#top').classList.remove('proto-hold');
  });
  // the title is milled from a bar like the About page's name; heading-look wants the .cnc markup round the words
  const head = $('.lhero__head');
  const line = Object.assign(document.createElement('span'), { className: 'hero__line', textContent: head.textContent });
  const words = Object.assign(document.createElement('span'), { className: 'cnc__text' });
  words.append(line);
  head.classList.add('cnc');
  head.replaceChildren(words);
  void import('./prototype/heading-look').then((m) => m.mountHeadingLook(head, { seconds: 2.6 }));
}
$('a[href="#reel"]').addEventListener('click', (e) => {
  e.preventDefault();
  servo.scrollTo($('#reel').getBoundingClientRect().top + window.scrollY);
});

/* ---------- the frames come from the list in the page ---------- */
const frames: Frame[] = Array.from(document.querySelectorAll<HTMLElement>('#reelList .reel__frame')).map((li) => {
  const img = li.querySelector('img')!;
  const cap = li.querySelector('figcaption')!;
  const b = cap.querySelector('b')!;
  return { src: img.getAttribute('src') ?? '', title: b.textContent?.replace(/^\d+\.\s*/, '') ?? '', text: (cap.textContent ?? '').replace(b.textContent ?? '', '').trim() };
});
let current = 0;
const title = $('#logTitle');
const text = $('#logText');
const count = $('#logCount');
const showFrame = (i: number): void => {
  const f = frames[i];
  if (!f) return;
  title.textContent = f.title;
  text.textContent = f.text;
  count.textContent = `Frame ${i + 1} of ${frames.length}`;
  current = i;
};
// PROTOTYPE: in C3 the projector is a 3D cinematograph throwing the frames onto a screen; today's if the look fails to load
if (c3('reel')) $('#reel').classList.add('proto-hold');
const projector = c3('reel')
  ? import('./prototype/projector-look').then(
      (m) => m.mountProjectorLook({ section: $('#reel'), canvas: $('#projectorCanvas'), frames, onFrame: showFrame, tag: document.querySelector('.projector__tag') }),
      (e: unknown) => {
        console.warn('C3 look failed, showing today’s projector', e);
        return mountProjector($('#projectorCanvas'), frames, showFrame);
      },
    ).finally(() => $('#reel').classList.remove('proto-hold'))
  : Promise.resolve(mountProjector($('#projectorCanvas'), frames, showFrame));
$('#logBack').addEventListener('click', () => void projector.then((p) => p.step(-1)));
// a frame in the index cranks the projector to it
document.querySelectorAll<HTMLAnchorElement>('.reel__link').forEach((a, i) =>
  a.addEventListener('click', (e) => {
    e.preventDefault();
    void projector.then((p) => p.step(i - current));
    servo.scrollTo($('#reel').getBoundingClientRect().top + window.scrollY);
  }),
);
$('#logNext').addEventListener('click', () => void projector.then((p) => p.step(1)));

mountSoundToggle(Array.from(document.querySelectorAll<HTMLButtonElement>('[data-sound-toggle]')));
