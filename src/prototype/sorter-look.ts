// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The sorting line in the C3 look: an overhead trolley conveyor. A rail of aluminium extrusion hangs on
 * drop rods across the workshop; every video comes along it in the order he made them, a printed card
 * with its thumbnail, hanging from a spring clip on its own trolley. Above each bin a trip lever on the
 * rail swings down as a card for that bin comes up, springs the clip and the card drops, turning a little,
 * into a galvanised steel tote, where it leans back against the others in the order it arrived. The empty
 * trolley runs on out of the room. The labels are on the totes' fronts, the counts count, and every card
 * is still the link to its video: an invisible link sits over each card, shows on keyboard focus, and
 * the card lifts toward you when you point at it. */
import { mountBay } from './bay';
import { axis, stepAxis, clamp } from '../lib/motor';

const G = 2200; // px/s²
const BELT = 420; // px/s
const DROP_VY = 60;

export function mountSorterLook({ section, root, canvas: cv, cardEls, binEls, counts }) {
  const bay = mountBay(section, { skyTurn: 0.9 });
  const { THREE, scene, M, part, cyl, rbox, X, Y } = bay;
  cv.style.visibility = 'hidden';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const families = binEls.map((b) => b.dataset.family ?? '');
  const gates = binEls.map(() => ({ x: 0, flap: axis(0, 9, 90), open: false }));
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');
  const edge = new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.6 });
  const backMat = new THREE.MeshStandardMaterial({ color: 0xe9e8e3, roughness: 0.8 });
  const galv = new THREE.MeshPhysicalMaterial({ color: 0xc5c9cc, metalness: 0.85, roughness: 0.42, roughnessMap: M.alu.roughnessMap });
  const cards = cardEls.map((el) => {
    const family = el.dataset.family ?? 'other';
    const id = new URL(el.href).searchParams.get('v');
    const tex = loader.load(`https://i.ytimg.com/vi/${id}/mqdefault.jpg`, () => bay.dirty());
    tex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
    const g = new THREE.Group();
    scene.add(g);
    const c = { el, family, bin: Math.max(0, families.indexOf(family)), state: 'wait', x: -100, y: 0, vx: 0, vy: 0, rot: 0, at: 0, g, mesh: null, mats: [edge, edge, edge, edge, face, backMat], trolley: null, tx: -100, lift: 0, liftT: 0, n: 0 };
    el.addEventListener('pointerenter', () => (c.liftT = 1));
    el.addEventListener('pointerleave', () => (c.liftT = 0));
    el.addEventListener('focus', () => (c.liftT = 1));
    el.addEventListener('blur', () => (c.liftT = 0));
    return c;
  });
  const totals = binEls.map((_, i) => cards.filter((c) => c.bin === i).length);
  const landed = binEls.map(() => 0);
  const binW = binEls.map(() => 200);

  /* ---------- layout ---------- */
  let W = 10;
  let H = 10;
  let ox = 0; // the root's place in the section, px
  let oy = 0;
  let cw = 88;
  let ch = 50;
  let railY = 12;
  let hangY = 60;
  let binTop = 200;
  let spacing = 0.25;
  const px = (x) => X(ox + x);
  const py = (y) => Y(oy + y);
  const rigG = new THREE.Group();
  scene.add(rigG);
  const levers = [];
  const trolleyGeo = () => {
    const g = new THREE.Group();
    part(rbox(0.032, 0.02, 0.024, 0.003), M.black, 0, 0, 0, g);
    for (const sx of [-1, 1]) part(cyl(0.007, 0.006, 14), M.steel, sx * 0.011, 0.013, 0, g).rotation.x = Math.PI / 2;
    const jawL = part(rbox(0.004, 0.018, 0.012, 0.001), M.steel, -0.004, -0.018, 0, g);
    const jawR = part(rbox(0.004, 0.018, 0.012, 0.001), M.steel, 0.004, -0.018, 0, g);
    part(rbox(0.012, 0.004, 0.006, 0.001), M.red, 0, -0.006, 0.014, g); // the release tab the lever strikes
    scene.add(g);
    return { g, jawL, jawR };
  };

  function build() {
    const r = bay.rect(root);
    ox = r.x;
    oy = r.y;
    W = r.w;
    H = r.h;
    const c0 = cardEls[0];
    cw = c0.offsetWidth || 88;
    ch = c0.offsetHeight || 50;
    spacing = (cw + 14) / BELT;
    railY = 10;
    hangY = railY + 26 + ch / 2;
    binEls.forEach((b, i) => {
      const br = bay.rect(b);
      gates[i].x = br.x - ox + br.w / 2;
      binW[i] = br.w;
      if (i === 0) binTop = br.y - oy;
    });
    const mpp = 1 / bay.S; // metres per px
    // the cards' boards, at this size
    for (const c of cards) {
      if (c.mesh) c.g.remove(c.mesh);
      c.mesh = new THREE.Mesh(new THREE.BoxGeometry(cw * mpp, ch * mpp, 0.0025), c.mats);
      c.mesh.castShadow = c.mesh.receiveShadow = true;
      c.g.add(c.mesh);
    }
    // the rail on its drop rods, the trip levers
    rigG.clear();
    levers.length = 0;
    const ry = py(railY);
    part(rbox(W * mpp + 0.4, 0.03, 0.03, 0.003), M.alu, px(W / 2), ry, -0.005, rigG);
    part(rbox(W * mpp + 0.38, 0.004, 0.002, 0.001), M.slot, px(W / 2), ry, 0.0115, rigG, false);
    for (const fx of [0.08, 0.5, 0.92]) {
      const x = px(W * fx);
      part(cyl(0.005, 1.2, 10), M.steel, x, ry + 0.6, -0.005, rigG);
      part(rbox(0.05, 0.012, 0.04, 0.002), M.black, x, ry + 0.02, -0.005, rigG);
    }
    gates.forEach((g, i) => {
      const x = px(g.x - 30);
      part(rbox(0.04, 0.028, 0.03, 0.004), M.black, x - 0.015, ry + 0.02, 0.022, rigG); // the actuator
      const pivot = new THREE.Group();
      pivot.position.set(x, ry + 0.012, 0.04);
      rigG.add(pivot);
      part(rbox(0.006, 0.05, 0.006, 0.001), M.steel, 0, -0.025, 0, pivot);
      part(rbox(0.01, 0.01, 0.008, 0.002), M.red, 0, -0.05, 0, pivot);
      levers.push(pivot);
    });
    // the totes, at the bins' boxes
    binEls.forEach((b) => {
      const br = bay.rect(b);
      const x0 = X(br.x);
      const x1 = X(br.x + br.w);
      const yb = Y(br.y + br.h);
      const yt = Y(br.y) + 0.03;
      const w = x1 - x0;
      const D = 0.16; // depth
      const zc = -0.05;
      const T = 0.004;
      part(rbox(w, yt - yb, T, 0.001), galv, (x0 + x1) / 2, (yt + yb) / 2, zc - D / 2, rigG); // back
      part(rbox(w, T, D, 0.001), galv, (x0 + x1) / 2, yb + T / 2, zc, rigG); // bottom
      const fh = (yt - yb) * 0.42;
      part(rbox(w, fh, T, 0.001), galv, (x0 + x1) / 2, yb + fh / 2, zc + D / 2, rigG); // front
      for (const sx of [x0, x1]) {
        const side = new THREE.Shape();
        side.moveTo(-D / 2, 0);
        side.lineTo(D / 2, 0);
        side.lineTo(D / 2, fh);
        side.lineTo(-D / 2, yt - yb);
        side.lineTo(-D / 2, 0);
        const sg = new THREE.ExtrudeGeometry(side, { depth: T, bevelEnabled: false });
        const m = part(sg, galv, sx, yb, zc, rigG);
        m.rotation.y = -Math.PI / 2;
      }
      part(cyl(0.004, w, 10), galv, (x0 + x1) / 2, yb + fh, zc + D / 2, rigG).rotation.z = Math.PI / 2; // the rolled lip
      // legs: a low steel stand under the totes, down to the floor
      if (yb > 0.02) for (const sx of [x0 + 0.02, x1 - 0.02]) part(rbox(0.02, yb, 0.02, 0.002), M.black, sx, yb / 2, zc, rigG);
    });
    place();
    bay.dirty();
  }

  /* ---------- the line, as today, with the cards hanging from clips ---------- */
  const restY = (bin) => binTop + 14 + ch / 2;
  const fanStep = (bin) => Math.min(10, Math.max(1.5, (binW[bin] - cw - 10) / Math.max(1, totals[bin] - 1)));
  const restX = (bin, n) => gates[bin].x + (n - (totals[bin] - 1) / 2) * fanStep(bin);
  let t = 0;
  let running = false;

  function land(c) {
    const n = landed[c.bin]++;
    c.state = 'rest';
    c.n = n;
    c.x = restX(c.bin, n);
    c.y = restY(c.bin) + Math.min(28, n * 3);
    c.rot = ((n % 3) - 1) * 2.5;
    counts[c.bin].textContent = `${landed[c.bin]} of ${totals[c.bin]}`;
    c.el.style.zIndex = String(10 + n);
  }
  function reset() {
    t = 0;
    running = true;
    landed.fill(0);
    counts.forEach((el, i) => (el.textContent = `0 of ${totals[i]}`));
    cards.forEach((c, i) => {
      c.state = 'wait';
      c.at = 0.3 + i * spacing;
      c.x = -cw;
      c.y = hangY;
      c.vx = BELT;
      c.vy = 0;
      c.rot = 0;
      c.tx = -cw;
      c.el.classList.remove('is-live');
      c.el.style.zIndex = '';
      if (!c.trolley) c.trolley = trolleyGeo();
      c.trolley.g.visible = false;
    });
    gates.forEach((g) => {
      g.open = false;
      g.flap.p = 0;
      g.flap.v = 0;
    });
  }
  function step(dt) {
    t += dt;
    let active = false;
    gates.forEach((g) => (g.open = false));
    for (const c of cards) {
      if (c.state === 'wait') {
        if (t >= c.at) {
          c.state = 'belt';
          c.el.classList.add('is-live');
          c.trolley.g.visible = true;
        } else continue;
      }
      if (c.state !== 'wait' && c.tx < W + 80) {
        c.tx += BELT * dt; // the trolley runs on, with or without its card
        active = true;
      } else if (c.trolley) c.trolley.g.visible = false;
      if (c.state === 'belt') {
        active = true;
        c.x = c.tx;
        const g = gates[c.bin];
        if (c.x > g.x - 70) g.open = true;
        if (c.x >= g.x - 4) {
          c.state = 'fall';
          c.vy = DROP_VY;
          const n = landed[c.bin] + cards.filter((o) => o !== c && o.bin === c.bin && o.state === 'fall').length;
          const floor = restY(c.bin) + Math.min(28, n * 3);
          const tf = (-DROP_VY + Math.sqrt(DROP_VY * DROP_VY + 2 * G * Math.max(1, floor - c.y))) / G;
          c.vx = (restX(c.bin, n) - c.x) / Math.max(0.05, tf);
          c.fallT = 0;
          c.fallTf = tf;
        }
      } else if (c.state === 'fall') {
        active = true;
        c.fallT += dt;
        c.vy += G * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += dt * 40;
        const floor = restY(c.bin) + Math.min(28, landed[c.bin] * 3);
        if (c.y >= floor) land(c);
      }
    }
    for (const g of gates) stepAxis(g.flap, g.open ? 1 : 0, dt);
    if (!active && t > cards[cards.length - 1].at + 1) running = false;
    return active;
  }
  function placeAll() {
    landed.fill(0);
    cards.forEach((c) => {
      c.el.classList.add('is-live');
      land(c);
      if (c.trolley) c.trolley.g.visible = false;
    });
  }

  /* ---------- drawing: the DOM links where the cards are, the boards and trolleys in 3D ---------- */
  function place() {
    const mpp = 1 / bay.S;
    for (const c of cards) {
      if (c.state !== 'wait') c.el.style.transform = `translate3d(${(c.x - cw / 2).toFixed(1)}px, ${(c.y - ch / 2).toFixed(1)}px, 0) rotate(${c.rot.toFixed(1)}deg)`;
      c.g.visible = c.state !== 'wait';
      if (c.state === 'wait') continue;
      // depth: hanging just in front of the rail, falling into the tote, leaning back once it lands
      let z = 0.015;
      let lean = 0;
      if (c.state === 'fall') {
        const k = clamp(c.fallT / c.fallTf, 0, 1);
        z = 0.015 + (-0.1 - 0.015) * k;
        lean = -0.32 * k;
      } else if (c.state === 'rest') {
        z = -0.1 + c.n * 0.0035;
        lean = -0.32;
      }
      c.lift += (c.liftT - c.lift) * 0.25;
      c.g.position.set(px(c.x), py(c.y), z + c.lift * 0.03);
      c.g.rotation.set(lean, 0, (-c.rot * Math.PI) / 180, 'ZXY');
      c.g.scale.setScalar(1 + c.lift * 0.08);
      if (c.trolley && c.trolley.g.visible) {
        const tr = c.trolley;
        tr.g.position.set(px(c.tx), py(railY) - 0.026, 0.015);
        const open = c.state === 'belt' ? 0 : 1;
        tr.jawL.position.x = -0.004 - open * 0.003;
        tr.jawR.position.x = 0.004 + open * 0.003;
      }
    }
    gates.forEach((g, i) => (levers[i].rotation.z = -g.flap.p * 1.1));
    void mpp;
  }

  bay.onResize(() => {
    build();
    if (!running) placeAll();
  });
  if (still) placeAll();
  else reset();
  bay.tick((dt) => {
    let moving = false;
    if (running) moving = step(Math.min(dt, 0.034)) || running;
    if (cards.some((c) => Math.abs(c.lift - c.liftT) > 0.002)) moving = true;
    if (moving || running) place();
    return moving || running;
  });
  window.__sorterLook = { state: () => ({ running, t: +t.toFixed(2), landed: [...landed] }) };
  return { run: () => reset() };
}
