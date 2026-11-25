// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The About hero's painting robot in the C3 look. Where the portrait was, a primed panel stands in the
 * workshop between two aluminium uprights on the floor. A carriage runs on the rail across the top; from
 * it a Y-axis hangs down the panel, and a spray head with three paint cartridges (blue, red, black) runs
 * up and down it. As today, it paints his portrait as a halftone, one colour per pass, row by row: each
 * dot lands as a raised, glossy spot of paint with a couple of specks of overspray, and the cartridge in
 * use mists as it fires. The count under the picture still counts the dots. */
import { mountBay } from './bay';
import { PORTRAIT } from '../data/portrait';

export function mountPainterLook({ section, canvas: cv, onProgress }) {
  const bay = mountBay(section, { skyTurn: 0.2 });
  const { THREE, scene, M, part, cyl, rbox, X, Y } = bay;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  cv.style.visibility = 'hidden';
  const { cell, cols, rows } = PORTRAIT;
  const RAIL = 34;
  const BAND = 3; // rows painted per sweep, one nozzle each
  const MID = (BAND - 1) / 2;
  const W = cols * cell;
  cv.style.aspectRatio = `${W} / ${rows * cell + RAIL}`; // today's painter sizes the figure; it does not run here
  const COL = { blue: 0x1d6fc4, red: 0xd9281e, ink: 0x16171a };
  const passes = ['blue', 'red', 'ink'].map((name) => {
    const flat = PORTRAIT.passes[name];
    const dots = new Map();
    for (let i = 0; i < flat.length; i += 3) {
      const d = { c: flat[i], r: flat[i + 1], rad: flat[i + 2] / 10 };
      if (!dots.has(d.r)) dots.set(d.r, []);
      dots.get(d.r).push(d);
    }
    dots.forEach((l) => l.sort((a, b) => a.c - b.c));
    return { name, colour: new THREE.Color(COL[name]), rows: [...dots.keys()].sort((a, b) => a - b), dots };
  });
  let total = 0;
  passes.forEach((p) => p.dots.forEach((l) => (total += l.length)));

  /* ---------- materials ---------- */
  const primer = new THREE.MeshStandardMaterial({ color: 0xf2f0eb, roughness: 0.92 });
  const paint = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0 });
  const mistTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();

  /* ---------- the rig ---------- */
  const rig = new THREE.Group();
  scene.add(rig);
  const carriage = new THREE.Group();
  rig.add(carriage);
  const head = new THREE.Group();
  carriage.add(head);
  const carts = [];
  let dotsMesh = null;
  let specks = null;
  let mist = null;
  let k = 1; // section px per canvas unit
  let box = { x0: 0, x1: 1, y0: 1, y1: 0 }; // the picture, metres
  const u2x = (u) => box.x0 + (u / W) * (box.x1 - box.x0);
  const v2y = (v) => box.y0 - ((v - RAIL) / (rows * cell)) * (box.y0 - box.y1);
  const dotX = (c) => c * cell + cell / 2;
  const dotY = (r) => RAIL + r * cell + cell / 2;
  let railY = 1;

  function build() {
    rig.clear();
    rig.add(carriage);
    const r = bay.rect(cv);
    k = r.w / W;
    box = { x0: X(r.x), x1: X(r.x + r.w), y0: Y(r.y + RAIL * k), y1: Y(r.y + r.h) };
    const bw = box.x1 - box.x0;
    const bh = box.y0 - box.y1;
    const cx = (box.x0 + box.x1) / 2;
    // the primed panel and its frame on the floor
    part(rbox(bw + 0.03, bh + 0.03, 0.018, 0.003), primer, cx, (box.y0 + box.y1) / 2, -0.01, rig);
    railY = box.y0 + 0.07;
    for (const sx of [-1, 1]) {
      const x = cx + sx * (bw / 2 + 0.05);
      part(rbox(0.04, railY + 0.03, 0.04, 0.004), M.alu, x, (railY + 0.03) / 2, -0.02, rig);
      part(rbox(0.004, railY - 0.06, 0.012, 0.001), M.slot, x + sx * 0.0205, (railY + 0.03) / 2, -0.02, rig);
      part(rbox(0.12, 0.012, 0.22, 0.003), M.black, x, 0.006, -0.02, rig);
      // the panel's clamps
      for (const y of [box.y0 - 0.02, box.y1 + 0.02]) part(rbox(0.03, 0.016, 0.012, 0.002), M.black, x - sx * 0.022, y, 0.004, rig);
    }
    part(rbox(bw + 0.14, 0.04, 0.04, 0.004), M.alu, cx, railY, 0.02, rig);
    part(rbox(bw + 0.12, 0.012, 0.004, 0.001), M.slot, cx, railY, 0.0405, rig);
    // the carriage, its hanging Y-axis, and the head
    carriage.clear();
    carriage.add(head);
    part(rbox(0.08, 0.055, 0.02, 0.004), M.black, 0, 0, 0.05, carriage);
    part(rbox(0.07, 0.045, 0.006, 0.002), M.alu, 0, 0, 0.062, carriage);
    const armL = railY - box.y1 + 0.03;
    part(rbox(0.025, armL, 0.025, 0.003), M.alu, 0, -armL / 2, 0.075, carriage);
    head.clear();
    part(rbox(0.078, 0.05, 0.025, 0.005), M.black, 0, 0, 0.1, head);
    part(rbox(0.07, 0.042, 0.004, 0.002), M.alu, 0, 0, 0.114, head);
    // three spray cans stand on the head's face; an actuator presses the cap of the one in use
    carts.length = 0;
    for (const [i, name] of ['blue', 'red', 'ink'].entries()) {
      const g = new THREE.Group();
      g.position.set(-0.024 + i * 0.024, 0.004, 0.128);
      head.add(g);
      const body = part(cyl(0.0095, 0.05, 20), new THREE.MeshStandardMaterial({ color: COL[name], metalness: 0.5, roughness: 0.35 }), 0, 0, 0, g);
      part(cyl(0.0098, 0.004, 20), M.steel, 0, 0.026, 0, g);
      part(cyl(0.0098, 0.004, 20), M.steel, 0, -0.026, 0, g);
      const cap = part(cyl(0.006, 0.008, 14), new THREE.MeshStandardMaterial({ color: 0xf0f0ec, roughness: 0.5 }), 0, 0.032, 0, g);
      part(rbox(0.012, 0.004, 0.012, 0.001), M.black, 0, 0.042, 0, g); // the actuator's finger
      // its nozzle strip: one nozzle per row of the band, one cell apart, centred on the head
      const cellM = ((box.x1 - box.x0) / W) * cell;
      part(rbox(0.006, cellM * (BAND - 1) + 0.006, 0.003, 0.001), M.black, 0, -0.004, 0.011, g);
      for (let n = 0; n < BAND; n++) part(cyl(0.0014, 0.004, 10).rotateX(Math.PI / 2), M.steel, 0, -0.004 + (n - MID) * cellM, 0.0135, g);
      carts.push({ g, cap, body });
    }
    mist = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, depthWrite: false, opacity: 0 }));
    mist.scale.set(0.035, 0.035, 1);
    rig.add(mist);
    // the paint
    if (dotsMesh) scene.remove(dotsMesh, specks);
    const g = new THREE.CylinderGeometry(1, 1, 1, 14);
    g.rotateX(Math.PI / 2);
    dotsMesh = new THREE.InstancedMesh(g, paint, total);
    specks = new THREE.InstancedMesh(g, paint, total * 2);
    for (const m of [dotsMesh, specks]) {
      m.setColorAt(0, passes[0].colour); // the colour buffer exists from the start, so the shader has it
      m.count = 0;
      m.frustumCulled = false; // its bounds were taken while it was empty
      m.castShadow = false;
      m.receiveShadow = true;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(m);
    }
    replayPainted();
    bay.dirty();
  }

  /* ---------- the machine's state ---------- */
  // Today the head flicks across a row in 0.06 s. Here each sweep covers just the span that has dots, with the
  // carriage accelerating, cruising and braking like a real axis, then a quick step down. Like an inkjet head it
  // has a strip of nozzles, so one sweep paints a band of three rows: the sweep stays slow enough to follow and
  // the portrait takes about 9 s (one row per sweep took 22 s, against 8 s today).
  const V = 4000; // cruise, canvas units per second
  const TA = 0.05; // seconds to reach cruise
  let pi = 0;
  let ri = 0;
  let dir = 1;
  let x = -20;
  let hy = passes[0].rows[0] + MID; // the head's row (the band's middle), fractional while it steps down
  let seg = null; // the move in progress: { row, park, x0, x1, y0, y1, T, t }
  let band = null; // the rows under the nozzles: { n, list } with the dots of all of them sorted along the row
  let kk = 0;
  let pause = 0.5;
  let puff = 0;
  let done = false;
  let painted = [];
  function bandAt() {
    const rs = passes[pi].rows;
    const list = [];
    let n = 0;
    while (ri + n < rs.length && rs[ri + n] < rs[ri] + BAND) list.push(...passes[pi].dots.get(rs[ri + n++]));
    list.sort((a, b) => a.c - b.c);
    return { n, r0: rs[ri], list };
  }
  function next(kind) {
    if (kind === 'park') {
      seg = { park: true, x0: x, x1: W + 30, y0: hy, y1: hy, T: 0.5, t: 0 };
      return;
    }
    band = bandAt();
    const l = band.list;
    const a = dotX(l[0].c) - 12;
    const b = dotX(l[l.length - 1].c) + 12;
    const [s, e] = dir > 0 ? [a, b] : [b, a];
    const r = band.r0 + MID;
    if (kind !== 'row') {
      seg = { x0: x, x1: s, y0: hy, y1: r, T: kind === 'pass' ? 0.35 : 0.06, t: 0 };
      return;
    }
    const D = Math.abs(e - s);
    const acc = V / TA;
    const ta = Math.min(TA, Math.sqrt(D / acc)); // short rows never reach cruise
    const vp = acc * ta;
    seg = { row: true, x0: s, x1: e, y0: r, y1: r, D, acc, ta, vp, T: 2 * ta + (D - acc * ta * ta) / vp, t: 0 };
  }
  // distance along a sweep at time t: accelerate, cruise, brake
  const along = (g, t) => (t < g.ta ? 0.5 * g.acc * t * t : t > g.T - g.ta ? g.D - 0.5 * g.acc * (g.T - t) ** 2 : 0.5 * g.acc * g.ta * g.ta + g.vp * (t - g.ta));
  const ease = (u) => u * u * (3 - 2 * u);
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3();
  const _p = new THREE.Vector3();
  function place(mesh, i, px, py, rad, z) {
    _p.set(px, py, z);
    _s.set(rad, rad, 0.0012);
    _m.compose(_p, _q, _s);
    mesh.setMatrixAt(i, _m);
  }
  function lay(e, i) {
    const { pass, d, sp } = e;
    const mpu = (box.x1 - box.x0) / W; // metres per canvas unit
    place(dotsMesh, i, u2x(dotX(d.c)), v2y(dotY(d.r)), d.rad * mpu, 0.0006);
    dotsMesh.setColorAt(i, pass.colour);
    for (let j = 0; j < 2; j++) {
      place(specks, i * 2 + j, u2x(dotX(d.c) + sp[j][0]), v2y(dotY(d.r) + sp[j][1]), 0.6 * mpu, 0.0004);
      specks.setColorAt(i * 2 + j, pass.colour);
    }
  }
  function flush() {
    for (const m of [dotsMesh, specks]) {
      m.count = m === dotsMesh ? painted.length : painted.length * 2;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
  function replayPainted() {
    painted.forEach((e, i) => lay(e, i));
    flush();
  }
  function spray(pass, d) {
    const sp = [0, 1].map(() => {
      const a = Math.random() * Math.PI * 2;
      const rr = d.rad * (1.2 + Math.random() * 0.8);
      return [Math.cos(a) * rr, Math.sin(a) * rr];
    });
    const e = { pass, d, sp };
    lay(e, painted.length);
    painted.push(e);
    puff = 0.08;
  }
  function reset() {
    painted = [];
    flush();
    pi = 0;
    ri = 0;
    dir = 1;
    x = -20;
    hy = passes[0].rows[0] + MID;
    seg = null;
    band = null;
    kk = 0;
    pause = 0.5;
    puff = 0;
    done = false;
    onProgress?.(0, total);
    bay.dirty();
  }
  function paintAll() {
    for (const p of passes) p.dots.forEach((l) => l.forEach((d) => spray(p, d)));
    flush();
    done = true;
    puff = 0;
    const last = passes[passes.length - 1].rows;
    hy = last[last.length - 1]; // parked by the last row, as if it had painted it
    onProgress?.(painted.length, total);
  }
  function step(dt) {
    // spend the frame's whole time, across as many moves as it covers, so a slow device paints in real time too
    while (dt > 0 && !done) {
      if (pause > 0) {
        const u = Math.min(pause, dt);
        pause -= u;
        dt -= u;
        continue;
      }
      if (!seg) next('shift');
      if (dt >= seg.T - seg.t) {
        dt -= seg.T - seg.t;
        seg.t = seg.T;
      } else {
        seg.t += dt;
        dt = 0;
      }
      move();
    }
  }
  function move() {
    if (seg.row) {
      x = seg.x0 + Math.sign(seg.x1 - seg.x0) * along(seg, seg.t);
      const pass = passes[pi];
      const list = band.list;
      // fire every dot the nozzle has reached (all of them once the sweep ends)
      while (kk < list.length) {
        const d = dir > 0 ? list[kk] : list[list.length - 1 - kk];
        if (seg.t < seg.T && (dir > 0 ? dotX(d.c) > x : dotX(d.c) < x)) break;
        spray(pass, d);
        kk++;
      }
      flush();
      onProgress?.(painted.length, total);
    } else {
      const e = ease(seg.t / seg.T);
      x = seg.x0 + (seg.x1 - seg.x0) * e;
      hy = seg.y0 + (seg.y1 - seg.y0) * e;
    }
    if (seg.t < seg.T) return;
    if (seg.park) {
      done = true;
      puff = 0;
      seg = null;
      return;
    }
    if (!seg.row) return next('row');
    // the band is painted: step down to the next, or change colour, or park when the last colour is on
    kk = 0;
    dir = -dir;
    ri += band.n;
    if (ri < passes[pi].rows.length) return next('shift');
    ri = 0;
    pi++;
    if (pi >= passes.length) return next('park');
    pause = 0.3;
    next('pass');
  }

  bay.onResize(build);
  if (still) paintAll();
  let parked = false;
  let prevNow = 0;
  bay.tick((dt) => {
    // its own clock: the shared loop clips frames to 0.05 s, which would slow the portrait on a phone under 20 fps
    const now = performance.now();
    const real = prevNow ? Math.min((now - prevNow) / 1000, 0.1) : dt;
    prevNow = now;
    if (!dotsMesh) return false;
    if (!done) step(real);
    // the head: over the dot it is painting; parked at the right-hand end when it is done
    const pass = passes[Math.min(pi, passes.length - 1)];
    const hx = done ? W + 30 : x;
    const row = hy;
    carriage.position.set(u2x(hx), railY, 0);
    head.position.y = v2y(dotY(row)) - railY;
    puff = Math.max(0, puff - dt);
    carts.forEach((c, i) => (c.cap.position.y = 0.032 - (passes[i] === pass && !done && puff > 0 ? 0.004 : 0)));
    const active = carts[passes.indexOf(pass)];
    if (mist && active) {
      mist.material.opacity = done ? 0 : puff > 0 ? 0.35 : 0;
      mist.material.color.copy(pass.colour);
      mist.position.set(carriage.position.x + active.g.position.x, carriage.position.y + head.position.y, 0.02);
    }
    if (done) {
      if (parked) return false;
      parked = true;
      return true;
    }
    parked = false;
    return true;
  });
  window.__painterLook = { state: () => ({ painted: painted.length, total, pi, ri, done }) };
  return {
    run() {
      reset();
      parked = false;
    },
  };
}
