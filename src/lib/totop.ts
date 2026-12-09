/* Back to the top: a small steel plate in the bottom-right corner, the menu key's plate with an arrow in its plug.
 * It shows once the page is scrolled most of a screen, and scrolls through the page's own servo (scrollTo). */
export function mountToTop(scrollTo: (y: number) => void): void {
  const a = document.createElement('a');
  a.className = 'totop';
  a.href = '#top';
  a.setAttribute('aria-label', 'Back to top');
  a.innerHTML = `<svg viewBox="0 0 44 44" aria-hidden="true" focusable="false">
    <rect class="key__plate" x="0" y="0" width="44" height="44" rx="5"/>
    <rect class="key__plateEdge" x="2.5" y="2.5" width="39" height="39" rx="3.5"/>
    <g class="key__screws"><circle cx="7.5" cy="7.5" r="2.2"/><circle cx="36.5" cy="7.5" r="2.2"/><circle cx="7.5" cy="36.5" r="2.2"/><circle cx="36.5" cy="36.5" r="2.2"/></g>
    <g class="key__slots"><rect x="5.5" y="7" width="4" height="1"/><rect x="34.5" y="7" width="4" height="1"/><rect x="5.5" y="36" width="4" height="1"/><rect x="34.5" y="36" width="4" height="1"/></g>
    <circle class="key__plug" cx="22" cy="22" r="11.5"/>
    <path class="totop__arrow" d="M22 14.5l6.5 7.5h-4v6.5h-5V22h-4z"/>
  </svg>`;
  document.body.append(a);
  a.addEventListener('click', (e) => {
    e.preventDefault();
    scrollTo(0);
    // keyboard users land at the top too, not on a button that has just hidden itself
    const top = document.getElementById('top');
    if (top) {
      top.tabIndex = -1;
      top.focus({ preventScroll: true });
    }
  });
  const set = (): void => void a.classList.toggle('is-on', window.scrollY > innerHeight * 0.8);
  addEventListener('scroll', set, { passive: true });
  set();
}
