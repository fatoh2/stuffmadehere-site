/* PROTOTYPE, throw away (branch prototype/hoop-looks). The variant bar: dev builds only.
 * ← and → cycle the looks; the page reloads on the hoop section with ?variant=. */
const LOOKS: [string, string][] = [
  ['A', 'Today'],
  ['C1', 'Pale workshop'],
  ['C3', 'Clean floor'],
];

export function mountSwitcher(current: string): void {
  const i = Math.max(0, LOOKS.findIndex(([k]) => k === current));
  const go = (d: number): void => {
    const [k] = LOOKS[(i + d + LOOKS.length) % LOOKS.length];
    const u = new URL(location.href);
    u.searchParams.set('variant', k);
    u.hash = 'miss';
    location.replace(u.toString());
  };
  const chev = (flip: boolean): string =>
    `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="${flip ? 'M6 3l5 5-5 5' : 'M10 3L5 8l5 5'}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const bar = document.createElement('div');
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Prototype looks');
  bar.style.cssText =
    'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:9999;display:flex;align-items:center;gap:4px;padding:5px;border-radius:999px;background:#15161a;color:#e8e9e6;font:600 13px/1 Chivo,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.28),0 2px 6px rgba(0,0,0,.2);user-select:none';
  const btn = (label: string, flip: boolean, d: number): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.innerHTML = chev(flip);
    b.style.cssText =
      'display:grid;place-items:center;width:34px;height:34px;border:0;border-radius:999px;background:#2a2c31;color:inherit;cursor:pointer';
    b.addEventListener('click', () => go(d));
    return b;
  };
  const label = document.createElement('span');
  label.style.cssText = 'padding:0 12px;white-space:nowrap;letter-spacing:.01em';
  label.innerHTML = `<span style="opacity:.55;font-weight:500">Prototype</span>&nbsp;&nbsp;<b>${LOOKS[i][0]}</b>&nbsp;&nbsp;${LOOKS[i][1]}`;
  bar.append(btn('Previous look', false, -1), label, btn('Next look', true, 1));
  document.body.append(bar);
  addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, [contenteditable]')) return;
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
  });
}
