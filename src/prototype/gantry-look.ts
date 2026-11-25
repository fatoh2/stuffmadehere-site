// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The 404's pick-and-place in the C3 look. The page turns into a workshop bay (bay.ts). Behind the words like the
 * bay (so its quill never covers a letter), on its own transparent canvas, the gantry from the home page's "Building now"
 * (copied from now-look.ts, which is tied to the gimbal player): an aluminium rail, a blue carriage with its stepper,
 * a quill and an orange bellows cup. On a wide screen a conveyor runs in at the top right. It first brings an empty
 * nest marked with the missing path: the cup goes down on it and comes back with nothing, as the page says. Then it
 * brings the three pages the site does have and the gantry sets each one where the layout wants it. On a narrow
 * screen the parts come down from above the top edge. The motion plan is today's (src/mechanisms/pickplace.ts). */
import { RGBELoader } from 'https://esm.sh/three@0.170.0/examples/jsm/loaders/RGBELoader.js';
import { mountBay } from './bay';
import { HDRI, SHOP_ROT } from './hoop-looks';
import { axis, stepAxis, clamp } from '../lib/motor';
import { addTicker } from '../lib/loop';


export function mountGantryLook({ section, path = '', ready = Promise.resolve() }) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let railY = 54; // px from the top of the page to the middle of the rail; higher on a short phone, over the wordmark
  let zRest = railY + 44; // px, where the cup waits under the carriage
  let held = false; // the probe can stop the run to compare the cup with the part it carries
  const els = [...section.querySelectorAll('[data-part]')];
  // the links work from the first frame: each waits in its place as a footprint (a dashed outline with its name, see
  // missing-look.css) while the gantry carries a stand-in, a copy hidden from assistive tech and the pointer
  const stand = new Map(
    els.map((el) => {
      const c = el.cloneNode(true);
      c.removeAttribute('href');
      c.removeAttribute('data-part');
      c.setAttribute('aria-hidden', 'true');
      c.classList.add('gantry-carry');
      section.append(c);
      return [el, c];
    }),
  );
  if (!reduce) els.forEach((el) => el.classList.add('is-pending'));
  const bay = mountBay(section, { viewH: 1.5 });
  const { THREE, M, part, cyl, rbox } = bay;

  /* ---------- the gantry's layer: its own canvas and scene, under the words (missing-look.css), the bay's camera ---------- */
  const front = document.createElement('canvas');
  front.className = 'bay bay--front';
  front.setAttribute('aria-hidden', 'true');
  section.append(front);
  const rf = new THREE.WebGLRenderer({ canvas: front, antialias: true, alpha: true });
  rf.setPixelRatio(Math.min(devicePixelRatio, 2));
  rf.outputColorSpace = THREE.SRGBColorSpace;
  rf.toneMapping = THREE.ACESFilmicToneMapping;
  const sf = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera();
  let dirty = 2;
  new RGBELoader().load(HDRI('workshop'), (tex) => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(rf);
    sf.environment = pm.fromEquirectangular(tex).texture;
    sf.environmentRotation.y = -SHOP_ROT + Math.PI;
    tex.dispose();
    pm.dispose();
    dirty = 2;
  });
  const keyF = new THREE.DirectionalLight(0xfff4e6, 2.0);
  const rimF = new THREE.DirectionalLight(0xffffff, 0.7);
  sf.add(keyF, keyF.target, rimF, rimF.target, new THREE.HemisphereLight(0xffffff, 0x8d8c88, 0.2));

  /* ---------- the gantry (now-look.ts) ---------- */
  const F = {
    delrin: new THREE.MeshStandardMaterial({ color: 0x232427, roughness: 0.55 }),
    cup: new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.55 }),
    // the vacuum line: clear tubing with a pale blue tint, faint where it passes behind the words
    tube: new THREE.MeshStandardMaterial({ color: 0xa9c6e4, roughness: 0.3, transparent: true, opacity: 0.38, depthWrite: false }),
    belt: new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.9 }),
  };
  const add = (geo, mat, x, y, z, parent) => part(geo, mat, x, y, z, parent, false);
  const box = (w, h, d, r = 0.003) => rbox(w, h, d, r);
  const hex = (x, y, z, parent, r = 0.005) => {
    const h = add(cyl(r, 0.004, 6), M.bolt, x, y, z, parent);
    h.rotation.x = Math.PI / 2;
  };
  const gantry = new THREE.Group();
  sf.add(gantry);
  let rail = null;
  const carriage = new THREE.Group();
  gantry.add(carriage);
  add(box(0.12, 0.1, 0.008, 0.004), M.blue, 0, -0.004, 0.032, carriage); // carriage plate
  for (const [x, y] of [[-0.04, 0.031], [0.04, 0.031], [-0.04, -0.031], [0.04, -0.031]]) {
    const w = add(cyl(0.012, 0.01, 24), F.delrin, x, y, 0.022, carriage); // V-wheels on the rail
    w.rotation.x = Math.PI / 2;
    hex(x, y, 0.0375, carriage, 0.004);
  }
  add(box(0.044, 0.044, 0.04, 0.003), M.black, -0.022, 0.06, 0.048, carriage); // the stepper on top
  add(box(0.046, 0.008, 0.042, 0.002), M.steel, -0.022, 0.036, 0.048, carriage);
  add(box(0.046, 0.008, 0.042, 0.002), M.steel, -0.022, 0.084, 0.048, carriage);
  add(box(0.03, 0.05, 0.03, 0.003), M.black, 0.03, -0.01, 0.052, carriage); // the quill's bearing block
  const quill = new THREE.Group(); // its origin is the bottom of the cup
  gantry.add(quill);
  const QL = 2.4;
  add(cyl(0.0065, QL, 16), M.steel, 0, 0.03 + QL / 2, 0, quill);
  {
    const prof = [[0, 0], [0.019, 0], [0.02, 0.003], [0.016, 0.006], [0.019, 0.009], [0.015, 0.012], [0.018, 0.015], [0.011, 0.019], [0.007, 0.022], [0, 0.022]].map(([x, y]) => new THREE.Vector2(x, y));
    add(new THREE.LatheGeometry(prof, 32), F.cup, 0, 0, 0, quill); // the bellows cup
    add(cyl(0.008, 0.012, 6), M.bolt, 0, 0.026, 0, quill); // the fitting
    const pts = [];
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      pts.push(new THREE.Vector3(0.011 * Math.cos(t * 26), 0.03 + t * 0.6, 0.011 * Math.sin(t * 26)));
    }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.0028, 8), F.tube, 0, 0, 0, quill); // the vacuum line
  }
  const conveyor = new THREE.Group(); // wide screens: the parts ride in at the top right
  gantry.add(conveyor);
  const beltTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 16;
    const x = c.getContext('2d');
    x.fillStyle = '#1a1b1d';
    x.fillRect(0, 0, 256, 16);
    x.fillStyle = '#2a2b2e';
    for (let i = 0; i < 256; i += 16) x.fillRect(i, 0, 6, 16);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const beltMat = new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.9 });

  /* ---------- the nest: an empty fixture marked with the path nobody could find ---------- */
  const nestEl = document.createElement('span');
  nestEl.className = 'gantry-nest';
  nestEl.setAttribute('aria-hidden', 'true');
  nestEl.textContent = path;
  section.append(nestEl);
  const nest = { el: nestEl, x: 0, y: 0, w: 0, h: 0 };

  /* ---------- the plan (pickplace.ts, with real parts) ---------- */
  let cw = 1;
  let S = 600;
  let wide = true;
  let parts = [];
  let maxH = 0;
  let feedX = 0;
  let beltY = 0; // px, the top of the conveyor belt
  let inRow = true; // the parts sit side by side (else stacked, one full-width row each)
  let leadBottom = 0; // px, the bottom of the lead paragraph
  let textRight = 0; // px, the right edge of the words
  const hx = axis(0, 2400, 16000);
  const z = axis(zRest, 2600, 22000);
  const beltA = axis(0, 1800, 14000);
  let seq = [];
  let si = 0;
  let wait = 0;
  let live = false;
  let ran = false;
  let carrying = null;
  const conveyorIn = { t: 0 }; // the conveyor slides away once the page is built
  const X = (px) => px / S;
  const Y = (py) => bay.Y(py);

  function measureParts() {
    // the way out home first; a carried part never passes over text (see plan), so the order is free
    parts = els.map((el) => ({ el, c: stand.get(el), ...bay.rect(el) }));
    parts.forEach((p) => Object.assign(p.c.style, { width: `${p.w}px`, height: `${p.h}px` }));
    maxH = Math.max(...parts.map((p) => p.h));
    feedX = Math.round(cw * 0.66);
    beltY = zRest + maxH + 8;
    inRow = parts.length > 1 && Math.abs(parts[0].y - parts[1].y) < 2;
    const box = (sel) => bay.rect(section.querySelector(sel));
    const lead = box('.missing__lead');
    leadBottom = lead.y + lead.h;
    textRight = Math.max(...['.missing__head', '.missing__lead', '.missing__note'].map((sel) => box(sel).x + box(sel).w));
    nest.w = parts[0].w; // the size of the part that should have been there
    nest.h = parts[0].h;
    Object.assign(nestEl.style, { width: `${nest.w}px`, height: `${nest.h}px` });
  }
  // a part travels as its stand-in, the nest as itself; both sit at the section's top left until moved
  const placeEl = (o, x, y) => ((o.c ?? o.el).style.transform = `translate3d(${x}px, ${y}px, 0)`);
  const pickZ = (p) => beltY - p.h; // a part's top as it rides the belt
  // the height a part travels at: in a row, the lane between the words and the row (missing-look.css makes room for
  // it); stacked, each part is a full-width row of its own and slides in at its own height
  const travelY = (p) => (inRow ? leadBottom + Math.max(0, (p.y - leadBottom - p.h) / 2) : p.y);
  // where a part comes down from the belt: clear of the words on their right
  const dropX = (p) => Math.min(cw - p.w / 2 - 16, Math.max(feedX, textRight + 24 + p.w / 2));
  // where the cup takes a part: its middle off the belt; off the belt, near its right end, so the quill keeps right
  const grip = (p) => (wide ? p.w / 2 : p.w - 28);
  function showNext(i) {
    parts.forEach((p, j) => {
      if (j < i) return;
      if (j === i) {
        p.c.style.visibility = 'visible';
        if (wide) {
          beltA.p = cw + 30;
          beltA.v = 0;
          placeEl(p, beltA.p, pickZ(p));
        } else placeEl(p, cw + 8, travelY(p)); // it waits just off the right edge
      } else p.c.style.visibility = 'hidden';
    });
  }
  function plan() {
    seq = [];
    if (wide) seq.push({ act: 'wait', t: 0.6 }); // the conveyor slides in
    if (wide && path) {
      // the search: the nest rides in, the cup goes down on it, a beat, and up again with nothing; the nest rides out
      seq.push({ act: 'belt', o: nest, to: feedX - nest.w / 2 });
      seq.push({ act: 'z', z: pickZ(nest) + 3 });
      seq.push({ act: 'wait', t: 0.5 });
      seq.push({ act: 'z', z: zRest });
      seq.push({ act: 'wait', t: 0.25 });
      seq.push({ act: 'belt', o: nest, to: cw + 30, out: true });
    }
    // a carried part keeps to clear space: down the side to the right of the words, along the lane (or its own row)
    // and into its footprint, so it never passes over the words, the path or another part
    parts.forEach((p, i) => {
      seq.push({ act: 'show', i });
      const ty = travelY(p);
      if (wide) {
        seq.push({ act: 'belt', o: p, to: feedX - p.w / 2 });
        seq.push({ act: 'move', x: feedX });
        seq.push({ act: 'z', z: pickZ(p) });
        seq.push({ act: 'pick', i });
        seq.push({ act: 'z', z: zRest });
        seq.push({ act: 'move', x: dropX(p) });
        seq.push({ act: 'z', z: ty });
      } else {
        seq.push({ act: 'move', x: cw + 8 + grip(p) });
        seq.push({ act: 'z', z: ty });
        seq.push({ act: 'pick', i });
      }
      seq.push({ act: 'move', x: p.x + grip(p) });
      if (ty !== p.y) seq.push({ act: 'z', z: p.y });
      seq.push({ act: 'drop', i });
      seq.push({ act: 'z', z: zRest });
    });
    seq.push({ act: 'move', x: wide ? feedX : cw * 0.5 });
    seq.push({ act: 'done' });
    si = 0;
  }
  function start() {
    if (reduce) return;
    els.forEach((el) => {
      el.classList.add('is-pending');
      stand.get(el).style.visibility = 'hidden';
    });
    measureParts();
    buildConveyor();
    hx.p = wide ? feedX : cw * 0.5;
    hx.v = 0;
    z.p = zRest;
    z.v = 0;
    carrying = null;
    if (wide && path) {
      beltA.p = cw + 30;
      beltA.v = 0;
      nestEl.style.visibility = 'visible';
      placeEl(nest, beltA.p, pickZ(nest));
    }
    plan();
    live = true;
    ran = true;
  }
  function stepAssembly(dt) {
    const step = seq[si];
    if (!live || !step) return;
    switch (step.act) {
      case 'show':
        showNext(step.i);
        si++;
        break;
      case 'belt': {
        stepAxis(beltA, step.to, dt);
        placeEl(step.o, beltA.p, pickZ(step.o));
        beltTex.offset.x = beltA.p / S / 0.05;
        stepAxis(hx, feedX, dt); // the head travels to the pick point while the belt runs
        if (beltA.p === step.to) {
          if (step.out) step.o.el.style.visibility = 'hidden';
          si++;
        }
        break;
      }
      case 'move':
        stepAxis(hx, step.x, dt);
        if (hx.p === step.x) si++;
        break;
      case 'z':
        stepAxis(z, step.z, dt);
        if (z.p === step.z) si++;
        break;
      case 'wait':
        wait += dt;
        if (wait >= step.t) {
          wait = 0;
          si++;
        }
        break;
      case 'pick':
        carrying = step.i;
        si++;
        break;
      case 'drop':
        carrying = null;
        parts[step.i].c.style.visibility = 'hidden'; // set on its footprint: the real link takes its place
        parts[step.i].el.classList.remove('is-pending');
        si++;
        break;
      case 'done':
        live = false;
        parts.forEach((p) => {
          p.c.style.visibility = 'hidden';
          p.el.classList.remove('is-pending');
        });
        break;
    }
    if (carrying != null) placeEl(parts[carrying], hx.p - grip(parts[carrying]), z.p);
  }

  /* ---------- layout: the rail across the top, the conveyor at the top right ---------- */
  function buildGantry() {
    if (rail) gantry.remove(rail);
    rail = new THREE.Group();
    gantry.add(rail);
    const L = cw / S + 0.6;
    const ry = Y(railY);
    add(box(L, 0.04, 0.04, 0.002), M.alu, cw / S / 2, ry, 0, rail); // 40 x 40 extrusion
    for (const dy of [-0.01, 0.01]) add(box(L, 0.004, 0.002), M.slot, cw / S / 2, ry + dy, 0.0205, rail);
    add(box(L, 0.006, 0.003, 0.001), F.belt, cw / S / 2, ry - 0.026, 0.024, rail); // the belt under the rail
    for (const fx of [0.12, 0.88]) {
      const x = (cw / S) * fx;
      add(cyl(0.008, 1.2, 12), M.steel, x, ry + 0.62, -0.01, rail); // hangers up to the ceiling
      add(box(0.05, 0.03, 0.05, 0.003), M.black, x, ry + 0.035, -0.005, rail);
    }
  }
  function buildConveyor() {
    conveyor.clear();
    if (!wide) return;
    const top = Y(beltY);
    const x0 = X(feedX - 260);
    const x1 = X(cw + 80);
    const len = x1 - x0;
    const cx = (x0 + x1) / 2;
    // seen from the front: the belt's edge over a 20 x 40 side rail, the rollers end-on, two hangers
    add(box(len, 0.014, 0.09, 0.005), beltMat, cx, top - 0.007, -0.05, conveyor);
    beltTex.repeat.set(len / 0.05, 1);
    add(box(len + 0.04, 0.04, 0.02, 0.002), M.alu, cx, top - 0.034, 0.005, conveyor);
    for (const dy of [-0.01, 0.01]) add(box(len + 0.04, 0.003, 0.002), M.slot, cx, top - 0.034 + dy, 0.0155, conveyor);
    for (const x of [x0 + 0.02, x1 - 0.02]) {
      const r = add(cyl(0.016, 0.11, 28), M.steel, x, top - 0.016, -0.05, conveyor);
      r.rotation.x = Math.PI / 2;
      const cap = add(cyl(0.011, 0.006, 6), M.bolt, x, top - 0.034, 0.018, conveyor);
      cap.rotation.x = Math.PI / 2;
    }
    for (let x = x0 + 0.12; x < x1 - 0.08; x += 0.16) hex(x, top - 0.034, 0.0165, conveyor, 0.0045);
    for (const f of [0.2, 0.75]) {
      add(cyl(0.007, 1.2, 12), M.steel, x0 + len * f, top + 0.6, -0.05, conveyor);
      add(box(0.04, 0.02, 0.1, 0.003), M.black, x0 + len * f, top + 0.012, -0.05, conveyor);
    }
  }
  bay.onResize(() => {
    cw = bay.cw;
    S = bay.S;
    wide = cw >= 1024;
    rf.setSize(cw, bay.ch, false);
    front.style.width = `${cw}px`;
    front.style.height = `${bay.ch}px`;
    cam.copy(bay.cam);
    cam.updateMatrixWorld();
    const camX = cw / S / 2;
    keyF.position.set(camX - 1.6, bay.VIEW_H + 1.7, 2.4);
    keyF.target.position.set(camX, bay.VIEW_H * 0.4, 0);
    rimF.position.set(camX + 2.5, 2.2, -2);
    rimF.target.position.set(camX, bay.VIEW_H * 0.4, 0);
    if (!live) {
      // a short phone starts the words near the top: the rail goes up (part of the carriage off the edge) to clear them
      const mark = section.querySelector('.wordmark');
      railY = clamp((mark ? bay.rect(mark).y : 88) - 34, 16, 54);
      zRest = railY + 44;
      if (!ran) z.p = zRest;
    }
    buildGantry();
    if (!live) {
      measureParts();
      buildConveyor();
      if (!ran) hx.p = wide ? feedX : cw * 0.5;
    }
    dirty = 2;
  });

  addTicker((dt) => {
    if (!bay.visible) return;
    if (!held) stepAssembly(dt);
    // the conveyor slides off to the right once the last part is down
    const was = conveyorIn.t;
    conveyorIn.t = clamp(conveyorIn.t + (live ? dt : -dt) * 1.6, 0, 1);
    const k = conveyorIn.t * conveyorIn.t * (3 - 2 * conveyorIn.t);
    conveyor.position.x = ((1 - k) * cw * 0.45) / S;
    conveyor.visible = conveyorIn.t > 0.001;
    carriage.position.set(X(hx.p), Y(railY), 0);
    quill.position.set(X(hx.p) + 0.03, Y(z.p), 0.052);
    if (live || was !== conveyorIn.t) dirty = Math.max(dirty, 1);
    if (dirty > 0) {
      rf.render(sf, cam);
      dirty--;
    }
  });

  // the page is one screen: the run starts once the type is laid out and the heading's cut (if any) is done
  void Promise.all([document.fonts.ready, ready]).then(() => window.setTimeout(start, 300));
  window.__gantryLook = {
    start,
    hold: (v) => (held = v),
    state: () => ({ live, si, n: seq.length, act: seq[si]?.act, wide, hx: hx.p, z: z.p, c: carrying, railY }),
  };
  return { start };
}
