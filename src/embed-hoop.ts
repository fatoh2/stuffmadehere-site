// The hoop alone, for a page that frames it (fhaj.dev). Same rig as the home page's first section, without the video it opens there.
import { mountHoop } from './mechanisms/hoop';

const hoop = mountHoop({
  canvas: document.getElementById('rig') as HTMLCanvasElement,
  score: document.getElementById('score') as HTMLElement,
  rack: document.getElementById('rack'),
  bottom: document.querySelector<HTMLElement>('.miss__bottom'),
});

const maths = document.getElementById('missMaths') as HTMLButtonElement;
let on = false;
maths.addEventListener('click', () => {
  on = !on;
  hoop.maths(on);
  maths.textContent = on ? 'Hide the controller' : 'Show the controller';
});

// tell the framing page the rig is up, so it can drop its still
if (parent !== window) parent.postMessage({ type: 'smh:embed-ready' }, '*');
