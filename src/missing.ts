import { mountPickPlace } from './mechanisms/pickplace';

// PROTOTYPE (branch prototype/hoop-looks): ?variant=C3 rebuilds this page's machine in 3D in the workshop, dev only
const query = new URLSearchParams(location.search);
const variant = import.meta.env.DEV ? (query.get('variant') ?? 'A') : 'A';
// PROTOTYPE: ?only=gantry,head mounts just those C3 parts (faster to test); the rest stay as today
const only = import.meta.env.DEV ? query.get('only')?.split(',') : undefined;
const c3 = (k: string): boolean => variant === 'C3' && (!only || only.includes(k));
if (variant === 'C3') void import('./prototype/missing-look.css');
let search = location.search;
if (import.meta.env.DEV && (query.has('variant') || query.has('only'))) {
  // PROTOTYPE: the prototype's own switches are not part of the missing path
  query.delete('variant');
  query.delete('only');
  search = query.toString() ? `?${query}` : '';
}

const path = document.getElementById('missingPath');
if (path) path.textContent = decodeURIComponent(location.pathname + search).slice(0, 80) || '/';

// PROTOTYPE: in C3 the heading is milled from black anodised stock first, like the other pages' titles; the gantry
// waits for the cut (7 s at most), so the two machines never cross
const head = document.querySelector<HTMLElement>('.missing__head');
const milled = new Promise<void>((done) => {
  if (!head || !c3('head')) return done();
  const text = document.createElement('span');
  text.className = 'cnc__text';
  text.textContent = head.textContent;
  head.classList.add('cnc');
  head.replaceChildren(text);
  const finish = (): void => {
    seen.disconnect();
    window.clearTimeout(timer);
    done();
  };
  // the heading look swaps its WebGL canvas for a still picture when the cut is done
  const seen = new MutationObserver((list) => {
    if (list.some((m) => Array.from(m.removedNodes).some((n) => n instanceof HTMLCanvasElement))) finish();
  });
  seen.observe(head, { childList: true });
  const timer = window.setTimeout(finish, 7000);
  import('./prototype/heading-look').then((m) => {
    m.mountHeadingLook(head, { seconds: 2 });
    if (!head.querySelector('canvas') && matchMedia('(prefers-reduced-motion: reduce)').matches) finish(); // no cut
  }, finish);
});

const section = document.getElementById('missing');
const flat = (s: HTMLElement): void => {
  const line = mountPickPlace(s);
  // the page is one screen: the gantry starts as soon as the type is ready, whether or not the observer fired
  document.fonts.ready.then(() => window.setTimeout(() => line.start(), 150));
};
if (section && c3('gantry')) {
  // PROTOTYPE: the C3 gantry; today's if its module fails to load or takes more than 8 s
  section.classList.add('proto-hold');
  let settled = false;
  const give = (make: () => void): void => {
    if (settled) return;
    settled = true;
    window.clearTimeout(timer);
    make();
    section.classList.remove('proto-hold');
  };
  const timer = window.setTimeout(() => give(() => flat(section)), 8000);
  import('./prototype/gantry-look').then(
    (m) => give(() => m.mountGantryLook({ section, path: path?.textContent ?? '', ready: milled })),
    (e: unknown) => {
      console.warn('C3 look failed, showing today’s gantry', e);
      give(() => flat(section));
    },
  );
} else if (section) flat(section);
