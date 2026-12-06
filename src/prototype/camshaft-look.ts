// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The camshaft in the C3 look: a real camshaft down the left of "All 42 videos". The production
 * mechanism (src/mechanisms/camshaft.ts) still turns the shaft, scrolls the window and reads the keys;
 * this file draws it through the mechanism's frame hook, and moves each row by its follower's true lift.
 * One cam per video on a vertical ground shaft, the lobe as tall as the views, the phase in upload
 * order. Each cam drives a roller follower: a pushrod through a bronze bushing in a guide rail, with an
 * extension spring pulling it back onto the cam. A bearing bracket at every year. Seen from a little
 * above so the lobes read as they turn; shadows fall on the page behind. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rbox, brushedMap, onLight, ready3d, warmHidden, mergeStatic, SHOP_ROT, PHONE, GPU_DPR } from './hoop-looks';
import { inTurn } from '../lib/idle';

const TAU = Math.PI * 2;
const LOBE_HALF = 0.42; // rad, as the mechanism
const SPRING_L = 30;
const bump = (ps) => {
  ps = Math.atan2(Math.sin(ps), Math.cos(ps));
  return Math.abs(ps) < LOBE_HALF ? 0.5 * (1 + Math.cos((Math.PI * ps) / LOBE_HALF)) : 0;
};

// world units are CSS px; x is the ledger's x (0 = where the rows start); the camera looks down by the
// preset's pitch, and a point on z = 0 at ledger y sits at world y = -y / cos(pitch), on the DOM's row
const PRESETS = {
  wide: { name: 'wide', pitch: 28, R0: 18, T: 8, hub: 8, shaftR: 5, roll: 6, rollH: 7, rod: 1.7, railL: -45, railR: -35, tip: -3, spring: true, maxL: 160, sx: 44, back: 50 },
  // a phone's rows are taller, so it can look further down and show the lobes
  narrow: { name: 'narrow', pitch: 40, R0: 10, T: 6, hub: 5.5, shaftR: 3.5, roll: 3.5, rollH: 5, rod: 1.3, railL: -4.5, railR: -1, tip: -2, spring: false, maxL: 96, sx: 35, back: 40 },
};

export function mountCamshaftLook(o) {
  const section = o.section;
  const ledger = section.querySelector('.ledger');
  const roll = ledger.querySelector('.ledger__roll');
  const hit = ledger.querySelector('.camshaft');
  const years = [...roll.querySelectorAll('.ledger__year')];
  const canvas = document.createElement('canvas');
  canvas.className = 'cam3d';
  canvas.setAttribute('aria-hidden', 'true');
  ledger.insertBefore(canvas, roll);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !PHONE, alpha: true });
  renderer.setPixelRatio(GPU_DPR);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  onLight(renderer, 'workshop', (env) => {
    scene.environment = env;
    scene.environmentRotation.y = -SHOP_ROT + Math.PI; // the camera faces the other way from the launcher's
    dirty = true;
  });
  // key from the upper left and in front, as the launcher's; low enough that shadows land close
  const key = new THREE.DirectionalLight(0xfff4e6, 2.1);
  const KEY = new THREE.Vector3(-0.28, 0.4, 0.88).normalize(); // frontal, so a shadow lands just right of its part
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.5;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xffffff, 0.7);
  const RIM = new THREE.Vector3(0.7, 0.45, -0.55).normalize();
  scene.add(rim, rim.target);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8d8c88, 0.18));
  // the page behind takes the shadows
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.ShadowMaterial({ opacity: 0.15 }));
  wall.receiveShadow = true;
  scene.add(wall);

  const brushed = brushedMap();
  const M = {
    alu: new THREE.MeshPhysicalMaterial({ color: 0xcdd0d4, metalness: 1, roughness: 1, roughnessMap: brushed, anisotropy: 0.65 }),
    cam: new THREE.MeshPhysicalMaterial({ color: 0xb2b7be, metalness: 1, roughness: 0.24, clearcoat: 0.25, clearcoatRoughness: 0.3 }), // ground steel
    rail: new THREE.MeshStandardMaterial({ color: 0x2a2c31, metalness: 0.7, roughness: 0.36 }), // black anodised extrusion
    shaft: new THREE.MeshPhysicalMaterial({ color: 0xc9cdd3, metalness: 1, roughness: 0.16 }),
    steel: new THREE.MeshPhysicalMaterial({ color: 0x8e9399, metalness: 1, roughness: 0.45 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1b1c1f, metalness: 0.6, roughness: 0.42 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x1d6fc4, metalness: 0.75, roughness: 0.32 }), // blue anodised, as the launcher's yoke
    bronze: new THREE.MeshPhysicalMaterial({ color: 0xb8925a, metalness: 1, roughness: 0.36 }),
    bolt: new THREE.MeshStandardMaterial({ color: 0xb4b8bd, metalness: 1, roughness: 0.3 }),
    slot: new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.2, roughness: 0.8 }),
    spring: new THREE.MeshStandardMaterial({ color: 0x303236, metalness: 0.9, roughness: 0.3 }),
    mark: new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.5 }),
  };
  M.cam.envMapIntensity = 0.8; // the shop's bright ceiling otherwise washes the cam faces out
  const part = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const cylY = (r, l, s = 24) => new THREE.CylinderGeometry(r, r, l, s);
  const cylX = (r, l, s = 16) => new THREE.CylinderGeometry(r, r, l, s).rotateZ(Math.PI / 2);

  // a cam: the profile as a solid with a small rounded chamfer on both faces, smooth around the rim
  function camGeo(h, p) {
    const N = 160;
    const c = 0.9;
    const T = p.T;
    const R = (ps) => p.R0 + h * bump(ps);
    const pts = [];
    for (let k = 0; k < N; k++) {
      const ps = (k / N) * TAU;
      const d = 0.002;
      const u = R(ps) * Math.cos(ps);
      const v = R(ps) * Math.sin(ps);
      const tu = R(ps + d) * Math.cos(ps + d) - R(ps - d) * Math.cos(ps - d);
      const tv = R(ps + d) * Math.sin(ps + d) - R(ps - d) * Math.sin(ps - d);
      const tl = Math.hypot(tu, tv);
      pts.push({ u, v, nu: tv / tl, nv: -tu / tl });
    }
    // rings bottom to top: [inset, y, normal's vertical part]
    const rows = [
      [c, -T / 2, -0.85],
      [0, -T / 2 + c, 0],
      [0, T / 2 - c, 0],
      [c, T / 2, 0.85],
    ];
    const pos = [];
    const nor = [];
    for (const [ins, y, ny] of rows) {
      const k = Math.sqrt(1 - ny * ny);
      for (const q of pts) {
        // the profile at angle ps runs toward -z, so the cam turns the way the mechanism's angle does
        pos.push(q.u - q.nu * ins, y, -(q.v - q.nv * ins));
        nor.push(q.nu * k, ny, -q.nv * k);
      }
    }
    const idx = [];
    for (let j = 0; j < rows.length - 1; j++) {
      for (let k = 0; k < N; k++) {
        const a = j * N + k;
        const b = j * N + ((k + 1) % N);
        idx.push(a, b, b + N, a, b + N, a + N);
      }
    }
    const side = new THREE.BufferGeometry();
    side.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    side.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    side.setIndex(idx);
    const shape = (flip) => new THREE.Shape(pts.map((q) => new THREE.Vector2(q.u - q.nu * c, (flip ? -1 : 1) * (q.v - q.nv * c))));
    const top = new THREE.ShapeGeometry(shape(false)).rotateX(-Math.PI / 2).translate(0, T / 2, 0);
    const bot = new THREE.ShapeGeometry(shape(true)).rotateX(Math.PI / 2).translate(0, -T / 2, 0);
    for (const g of [top, bot]) g.deleteAttribute('uv');
    return mergeGeometries([side.toNonIndexed(), top.toNonIndexed(), bot.toNonIndexed()]);
  }

  class Helix extends THREE.Curve {
    constructor(r, n) {
      super();
      this.r = r;
      this.n = n;
    }
    getPoint(t, out = new THREE.Vector3()) {
      const a = t * this.n * TAU;
      return out.set(t * SPRING_L, Math.cos(a) * this.r, Math.sin(a) * this.r);
    }
  }

  /* ---------- the rig, built once the cams are known ---------- */
  let P = PRESETS.wide;
  let sx = 0; // the shaft's x
  let rig = null;
  let shaft = null;
  let rail = null;
  let railSlots = [];
  let stations = [];
  let brackets = [];
  let dirty = true;
  let lastTheta = null;
  let builtFor = '';

  function build(cams) {
    if (rig) {
      scene.remove(rig);
      rig.traverse((m) => m.geometry?.dispose());
    }
    rig = new THREE.Group();
    scene.add(rig);
    const p = P;
    builtFor = p.name;
    // shaft and rail are unit length, stretched to the roll each frame
    shaft = part(cylY(p.shaftR, 1, 28), M.shaft, sx, 0, 0, rig);
    const rw = p.railR - p.railL;
    const rx = (p.railL + p.railR) / 2;
    rail = part(new THREE.BoxGeometry(rw, 1, p.spring ? 14 : 8), M.rail, rx, 0, 0, rig);
    railSlots = p.spring ? [-1, 1].map((s) => part(new THREE.BoxGeometry(1.2, 1, 0.6), M.slot, rx + s * 3, 0, 7.05, rig)) : [];
    for (const m of [shaft, rail, ...railSlots]) m.castShadow = false; // their long shadows on the page read as extra stripes
    const springGeo = p.spring ? new THREE.TubeGeometry(new Helix(2.8, 9), 160, 0.65, 6) : null;
    const rollerGeo = cylY(p.roll, p.rollH, 28);
    const sealGeo = cylY(p.roll * 0.62, p.rollH + 0.3, 24);
    const nutGeo = cylY(p.roll * 0.42, p.rollH + 1.6, 6);
    const hubGeo = cylY(p.hub, p.T + (p.spring ? 8 : 5), 28);
    const screwGeo = cylX(p.spring ? 1.4 : 1, p.spring ? 3 : 2.2, 6);
    const plateGeo = rbox(p.roll * 2 + 5, 1.4, p.roll * 1.9, 0.5);
    const blockGeo = rbox(3, p.rollH + 4, p.roll * 1.9, 0.6);
    const pinGeo = cylY(0.9, p.rollH + 5, 10);
    const capGeo = cylX(p.spring ? 2.5 : 1.9, 4, 18);
    const collarGeo = cylX(3.1, 2.4, 18);
    const bushGeo = cylX(p.rod + 1.6, rw + 3, 18);
    stations = cams.map((c) => {
      const g = new THREE.Group();
      rig.add(g);
      const cam = new THREE.Group();
      cam.position.x = sx;
      g.add(cam);
      part(camGeo(c.h, p), M.cam, 0, 0, 0, cam);
      part(hubGeo, M.steel, 0, 0, 0, cam);
      part(screwGeo, M.black, -p.hub - 0.6, p.spring ? 2.4 : 1.6, 0, cam); // the set screw, opposite the lobe
      // the follower: a roller in a clevis on a pushrod; its origin is the roller's centre
      const fol = new THREE.Group();
      g.add(fol);
      const roller = new THREE.Group();
      fol.add(roller);
      part(rollerGeo, M.steel, 0, 0, 0, roller);
      part(sealGeo, M.black, 0, 0, 0, roller);
      part(nutGeo, M.bolt, 0, 0, 0, roller); // a hex nut on the axle: it shows the roller turning
      for (const s of [-1, 1]) part(plateGeo, M.black, 1.5, s * (p.rollH / 2 + 1.1), 0, fol);
      part(blockGeo, M.black, p.roll + 3, 0, 0, fol);
      part(pinGeo, M.steel, 0, 0, 0, fol);
      const r0 = p.roll + 4.5; // the rod runs from the clevis to the tip
      const r1 = p.tip - sx - p.R0 - p.roll;
      const rod = part(cylX(p.rod, r1 - r0, 12), M.steel, (r0 + r1) / 2, 0, 0, fol);
      const tip = part(capGeo, M.black, r1 - 2, 0, 0, fol);
      let spring = null;
      if (p.spring) {
        part(collarGeo, M.steel, r1 - 10, 0, 0, fol);
        spring = part(springGeo, M.spring, p.railR, 0, 0, g);
      }
      part(bushGeo, M.bronze, rx, 0, 0, g);
      mergeStatic(fol, [tip]); // speed: the clevis plates, block, pin, rod and collar as one mesh per material
      return { g, cam, fol, roller, rod, tip, spring, spin: 0, on: false };
    });
    // a bearing bracket at each year: a blue arm from the rail to a flanged bearing on the shaft
    brackets = years.map(() => {
      const g = new THREE.Group();
      rig.add(g);
      const len = p.railL - sx + 2;
      part(rbox(len, p.spring ? 5 : 3.5, p.spring ? 20 : 12, 1), M.blue, sx + len / 2, 0, 0, g);
      part(cylY(p.shaftR + (p.spring ? 6 : 3.5), p.spring ? 9 : 6, 32), M.black, sx, 0, 0, g);
      part(cylY(p.shaftR + 1.6, p.spring ? 10 : 7, 24), M.steel, sx, 0, 0, g);
      if (p.spring) for (const dz of [-5.5, 5.5]) part(cylY(1.8, 1.8, 6), M.bolt, p.railL - 6, 3.4, dz, g);
      return g;
    });
    dirty = true;
  }

  /* ---------- canvas, camera, light ---------- */
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 5000);
  let PITCH = 0;
  let COS = 1;
  let L0 = -160;
  let cw = 1;
  let ch = 1;
  function layout() {
    const lr = ledger.getBoundingClientRect();
    const sr = section.getBoundingClientRect();
    const avail = Math.floor(lr.left - Math.max(0, sr.left) - 6);
    const wide = matchMedia('(min-width: 64em)').matches && avail >= 148;
    P = wide ? PRESETS.wide : PRESETS.narrow;
    PITCH = THREE.MathUtils.degToRad(P.pitch);
    COS = Math.cos(PITCH);
    L0 = -Math.min(P.maxL, avail);
    sx = L0 + P.sx;
    cw = -L0 + 90;
    ch = Math.max(1, ledger.clientHeight);
    Object.assign(canvas.style, { left: `${L0}px`, width: `${cw}px` });
    // the grab area is the whole machine, not the old 100 px strip
    Object.assign(hit.style, { left: `${L0}px`, width: `${Math.max(40, P.railL - L0)}px` });
    renderer.setSize(cw, ch, false);
    const cx = L0 + cw / 2;
    const cy = -(ch / 2) / COS;
    Object.assign(cam, { left: -cw / 2, right: cw / 2, top: ch / 2, bottom: -ch / 2 });
    cam.position.set(cx, cy + 2000 * Math.sin(PITCH), 2000 * COS);
    cam.lookAt(cx, cy, 0);
    cam.updateProjectionMatrix();
    const c = new THREE.Vector3(cx, cy, 0);
    key.target.position.copy(c);
    key.position.copy(c).addScaledVector(KEY, 1500);
    Object.assign(key.shadow.camera, { left: -cw / 2 - 80, right: cw / 2 + 80, top: ch * 0.75 + 120, bottom: -ch * 0.75 - 120, near: 600, far: 2600 });
    key.shadow.camera.updateProjectionMatrix();
    rim.target.position.copy(c);
    rim.position.copy(c).addScaledVector(RIM, 1500);
    wall.position.set(cx, cy, -P.back);
    wall.material.opacity = P.spring ? 0.15 : 0.1;
    framePlates(cy);
    dirty = true;
  }

  /* ---------- housing plates at the window's top and bottom edges: the shaft and the rail end in them ---------- */
  const over = (m) => Object.assign(m.clone(), { depthTest: false }); // drawn over the cams passing under them
  const PM = { plate: over(M.rail), bearing: over(M.steel), bolt: over(M.bolt) };
  let plates = null;
  function framePlates(cy) {
    if (plates) {
      scene.remove(plates);
      plates.traverse((m) => m.geometry?.dispose());
    }
    plates = new THREE.Group();
    scene.add(plates);
    const p = P;
    const hy = p.spring ? 7 : 5;
    const dz = p.spring ? 18 : 12;
    const x0 = L0 + 3;
    const x1 = p.tip + 1; // across the whole machine, to the followers' tips
    const hs = hy * COS + dz * Math.sin(PITCH); // its height on the screen
    const add = (geo, mat, x, y, z, g, order) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.renderOrder = order;
      g.add(m);
    };
    for (const s of [1, -1]) {
      const g = new THREE.Group();
      g.position.y = cy + (s * (ch / 2 - hs / 2)) / COS; // flush with the window's edge
      plates.add(g);
      add(rbox(x1 - x0, hy, dz, 1), PM.plate, (x0 + x1) / 2, 0, 0, g, 5);
      add(cylY(p.shaftR + (p.spring ? 4 : 2.5), p.spring ? 4 : 3, 28), PM.bearing, sx, -s * (hy / 2 + 1.5), 0, g, 6); // the shaft's bearing, on the window side
      for (const bx of [x0 + 5, x1 - 5]) add(new THREE.CylinderGeometry(p.spring ? 1.8 : 1.3, p.spring ? 1.8 : 1.3, 1.2, 6).rotateX(Math.PI / 2), PM.bolt, bx, 0, dz / 2 + 0.6, g, 7);
    }
  }
  new ResizeObserver(layout).observe(ledger);
  layout();

  // the roller's centre sits where it touches the profile: the furthest point of the profile's offset
  // curve along +x. This is the follower's true lift; the row is moved by it.
  function lift(c, a) {
    const r = P.roll;
    let best = P.R0 + r;
    for (let k = -24; k <= 24; k++) {
      const phi = k * 0.025;
      const R = P.R0 + c.h * bump(phi - a);
      const s = R * Math.sin(phi);
      if (Math.abs(s) >= r) continue;
      const x = R * Math.cos(phi) + Math.sqrt(r * r - s * s);
      if (x > best) best = x;
    }
    return best - (P.R0 + r);
  }

  let last = '';
  const tag = ledger.querySelector('.ledger__tag');
  let tagOff = false;
  function frame(s) {
    if (builtFor !== P.name) build(s.cams);
    const dth = lastTheta == null ? 0 : s.theta - lastTheta;
    lastTheta = s.theta;
    rig.position.y = s.view / COS;
    let lastY = 0;
    for (let i = 0; i < stations.length; i++) {
      const c = s.cams[i];
      const st = stations[i];
      lastY = Math.max(lastY, c.cy);
      const y = c.cy - s.view;
      const vis = y > -70 && y < ch + 70;
      st.g.visible = vis;
      if (!vis) continue;
      st.g.position.y = -c.cy / COS;
      const a = s.theta + c.phase;
      st.cam.rotation.y = a;
      const d = lift(c, a);
      st.fol.position.x = sx + P.R0 + P.roll + d;
      st.spin -= (dth * (P.R0 + d)) / P.roll; // rolls against the cam without slipping
      st.roller.rotation.y = st.spin;
      if (st.spring) st.spring.scale.x = (P.tip - 10 + d - P.railR) / SPRING_L;
      c.row.style.transform = d > 0.3 ? `translate3d(${d.toFixed(1)}px, 0, 0)` : '';
      const on = i === s.on;
      if (on !== st.on) {
        st.on = on;
        st.tip.material = on ? M.mark : M.black;
      }
    }
    let firstY = Infinity;
    years.forEach((el, i) => {
      const cy = el.offsetTop + el.offsetHeight / 2;
      firstY = Math.min(firstY, cy);
      brackets[i].position.y = -cy / COS;
    });
    // the shaft and rail run from the first year's bearing to just past the last cam
    const top = -firstY / COS + 3;
    const bot = -(lastY + 30) / COS;
    for (const m of [shaft, rail, ...railSlots]) {
      m.scale.y = top - bot;
      m.position.y = (top + bot) / 2;
    }
    // the placard fades while the lifted row's preview passes under it (a fast turn can carry the row past the
    // window's middle before the window catches up)
    const f = s.on >= 0 ? s.cams[s.on].row.nextElementSibling : null;
    const py = f?.classList.contains('row__inline') && f.offsetHeight ? f.offsetTop - s.view : null;
    const across = () => {
      // on a phone the placard sits at the left, the preview at the right: they meet only if they overlap sideways too
      const a = f.getBoundingClientRect();
      const b = tag.getBoundingClientRect();
      return a.left < b.right + 20 && a.right > b.left - 20;
    };
    const hit = !!tag && py != null && py < tag.offsetTop + tag.offsetHeight + 20 && py + f.offsetHeight > tag.offsetTop - 20 && across(); // 20 px early, so it is gone by the time the preview arrives
    if (hit !== tagOff) {
      tagOff = hit;
      tag.style.opacity = hit ? '0' : '';
    }
    const sig = `${s.theta.toFixed(4)}|${s.view.toFixed(2)}|${s.on}`;
    if (!ready3d(renderer, scene, cam) || (sig === last && !dirty)) return;
    last = sig;
    dirty = false;
    renderer.render(scene, cam);
    ledger.classList.add('has-cam3d'); // the flat shaft stays hidden (main.ts's proto-hold) or goes, now this one has drawn
    ledger.classList.remove('proto-hold');
  }

  window.__cam3d = { preset: () => P.name, render: () => renderer.render(scene, cam) };
  // off screen the shaft is built, compiled and drawn once ahead, each in an idle turn, not as it scrolls in (a 0.3 s stall)
  let building = false;
  function hidden(s) {
    if (builtFor === P.name) return void warmHidden(scene, () => ready3d(renderer, scene, cam), () => frame(s));
    if (!building) inTurn(() => builtFor === P.name || build(s.cams), () => builtFor === P.name, section);
    building = true;
  }
  return { frame, hidden };
}
