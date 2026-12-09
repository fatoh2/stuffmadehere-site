/* PROTOTYPE (branch prototype/hoop-looks): a still of each section's machines, from first paint until they have drawn, so
 * a section never sits there as plain text while its 3D is built (that waits for the page to sit still, lib/idle.ts).
 * The stills are taken by docs/perf/posters.py at three widths; the one for this width is loaded as its section nears.
 * It fades once as many machines have drawn there as when it was taken (each says so: prototype/hoop-looks.ts ready3d). */
import { POSTERS } from '../data/posters';
import { onceInView } from './visible';

export function mountPosters(page: string): void {
  const size = innerWidth < 768 ? 'phone' : innerWidth < 1024 ? 'tablet' : 'desk';
  if (new URLSearchParams(location.search).has('noposters')) return; // taking them
  for (const [id, need] of Object.entries(POSTERS[page]?.[size] ?? {})) {
    const s = document.getElementById(id);
    if (!s) continue;
    const p = document.createElement('div');
    p.className = 'poster';
    s.classList.add('has-poster');
    if (getComputedStyle(s).position === 'static') s.style.position = 'relative'; // the still covers its own section
    s.prepend(p);
    const off = (): void => {
      if (p.classList.contains('poster--off')) return;
      p.classList.add('poster--off');
      window.setTimeout(() => p.remove(), 700);
    };
    // every machine in the still has drawn; a milled heading (.cnc) is not in it, and draws first
    const drawn = new Set<EventTarget>();
    s.addEventListener('machineshown', (e) => void ((e.target as Element).closest('.cnc') || (drawn.add(e.target!).size >= need && off())));
    onceInView(s, () => void (p.style.backgroundImage = `url(/proto/posters/${page}/${size}/${id}.webp)`), 0, '200% 0px');
    onceInView(s, () => void window.setTimeout(off, 20000), 0); // no 3D after all (it failed, or the flat machine took over)
  }
}
