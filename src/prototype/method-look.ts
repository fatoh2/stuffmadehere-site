// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * "How a build goes" in the C3 look: the softened workshop behind the section, which turns light, and two machines.
 *  - The slip printer stands on the shop floor: two aluminium uprights, a black anodised platen between them and a
 *    red head across the bottom, with the paper roll under it. On the head's face, a four-slot Geneva drive: the
 *    crank turns, and each time its pin enters a slot the wheel indexes a quarter turn and the rollers push one stage
 *    of the slip up the platen. In the dwell the paper stands still and a two-arm plotter (the elbow driven by a belt
 *    from the shoulder) writes the stage's note with a red marker, lowering and lifting the pen for every stroke. If
 *    the pen is not done when the pin reaches the next slot, the crank waits there. Drag the crank to turn it by hand.
 *  - The egg cracker above the heading: a parallel gripper holds a brown egg by its ends, a wedge comes down on the
 *    waist, the shell cracks round it, the fingers pull the halves apart and tip them open, and the heading falls out
 *    letter by letter with the yolk as the full stop.
 * The room, the frame, the platen and the egg rig are drawn behind the text; the head and the arm in front of the
 * paper, so the front roller sits over the slip and the arm's shadow falls on it. A point on z = 0 lands on its own
 * section px (S px per metre), as in the "Building now" look. */
import * as THREE from 'https://esm.sh/three@0.170.0';
import { GroundedSkybox } from 'https://esm.sh/three@0.170.0/examples/jsm/objects/GroundedSkybox.js';
import { rbox, brushedMap, grain, loadHDR, ready3d, PANO, SHOP_ROT, PHONE, GPU_DPR, SHADOW } from './hoop-looks';
import { axis, stepAxis, clamp } from '../lib/motor';
import { stepSpring as stepSpring1 } from '../lib/spring';
import { strokesFor, textWidth } from '../mechanisms/strokefont';
import { onVisible } from '../lib/visible';
import { addTicker } from '../lib/loop';
import { cue } from '../lib/sound';

const VIEW_H = 1.5; // the section shows this many metres, top to bottom
const FOV = 28;
const D2R = Math.PI / 180;
const TAU = Math.PI * 2;
const GRAV = 2800; // px/s², the letters
const PEN_SPEED = 1150; // px/s with the pen down; it travels 1.6 times faster lifted
const UP = 0.005; // m, the pen lift
const TILT = 30 * D2R; // the marker leans down in its holder, so its body reads from the front
const HOLD = 0.081 * Math.tan(TILT); // m, the holder sits this far under the tip
const A0 = -Math.PI; // the crank's home before the first index
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** the site's spring, in small enough steps to stay stable when a frame runs long */
function stepSpring(st, target, dt, response, zeta) {
  const n = Math.max(1, Math.ceil(dt / 0.006));
  for (let i = 0; i < n; i++) stepSpring1(st, target, dt / n, response, zeta);
}

/** Geneva wheel angle for a crank angle (4 slots): the pin is in a slot for a quarter turn centred on 0 (mod 2π) */
function genevaAngle(alpha) {
  const turn = Math.floor((alpha + Math.PI / 4) / TAU);
  const a = alpha - turn * TAU;
  const index = (turn * TAU) / 4;
  if (a > Math.PI / 4) return index + TAU / 4;
  const r = Math.SQRT1_2;
  return index + Math.atan2(r * Math.sin(a), 1 - r * Math.cos(a)) + Math.PI / 4;
}

export function mountMethodLook(o) {
  const { section, head, slip, printer, machine, notes } = o;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  section.classList.add('proto-bay');
  const mk = (cls) => {
    const c = document.createElement('canvas');
    c.className = cls;
    c.setAttribute('aria-hidden', 'true');
    return c;
  };
  const back = mk('bay bay--back');
  section.prepend(back);
  const front = mk('bay bay--front');
  section.append(front);
  const crankEl = document.createElement('div');
  crankEl.className = 'crank';
  crankEl.title = 'Turn the drive';
  crankEl.tabIndex = 0;
  crankEl.setAttribute('role', 'slider');
  crankEl.setAttribute('aria-label', 'Drive crank, one stage per turn');
  crankEl.setAttribute('aria-valuemin', '0');
  crankEl.setAttribute('aria-valuenow', '0');
  section.append(crankEl);

  const makeRenderer = (canvas) => {
    const r = new THREE.WebGLRenderer({ canvas, antialias: !PHONE, alpha: true });
    r.setPixelRatio(GPU_DPR);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    return r;
  };
  const rb = makeRenderer(back);
  const rf = makeRenderer(front);
  const sb = new THREE.Scene();
  const sf = new THREE.Scene();
  const camB = new THREE.PerspectiveCamera(FOV, 1, 0.05, 200);
  const camF = new THREE.PerspectiveCamera(FOV, 1, 0.05, 200);
  let dirty = true;
  for (const [r, s] of [[rb, sb], [rf, sf]]) {
    loadHDR('workshop').then((tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      const pm = new THREE.PMREMGenerator(r);
      s.environment = pm.fromEquirectangular(tex).texture;
      s.environmentRotation.y = -SHOP_ROT;
      tex.dispose();
      pm.dispose();
      dirty = true;
    });
  }

  /* ---------- the room (back): C3 ---------- */
  let sky = null;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const x = c.getContext('2d');
    x.filter = 'blur(4.5px) grayscale(0.45) contrast(0.68) brightness(1.1)';
    x.drawImage(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
    sky = new GroundedSkybox(t, 2.7, 60);
    sky.position.set(cw / S / 2, 2.7 - 0.01, 0);
    sky.rotation.y = SHOP_ROT + 0.9;
    sky.material.fog = false;
    sky.renderOrder = -10;
    sb.add(sky);
    dirty = true;
  };
  img.src = PANO('workshop');
  sb.fog = new THREE.Fog(0xd6d2c6, 8, 22);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.86, map: grain(0.03) }));
  floor.rotation.x = -Math.PI / 2;
  sb.add(floor);
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.4, fog: false }));
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.001;
  shade.receiveShadow = true;
  sb.add(shade);
  const keyB = new THREE.DirectionalLight(0xfff4e6, 2.0);
  const keyF = new THREE.DirectionalLight(0xfff4e6, 2.0);
  for (const k of [keyB, keyF]) {
    k.castShadow = true;
    k.shadow.mapSize.set(SHADOW, SHADOW);
    k.shadow.bias = -0.0002;
    k.shadow.normalBias = 0.006;
    k.shadow.radius = 5;
  }
  sb.add(keyB, keyB.target, new THREE.HemisphereLight(0xffffff, 0x8d8c88, 0.15));
  const rimF = new THREE.DirectionalLight(0xffffff, 0.6);
  sf.add(keyF, keyF.target, rimF, rimF.target, new THREE.HemisphereLight(0xffffff, 0x8d8c88, 0.2));

  /* ---------- materials ---------- */
  const brushed = brushedMap();
  const speckle = (() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#c48a58';
    x.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 1400; i++) {
      x.fillStyle = Math.random() < 0.5 ? `rgba(120,70,38,${0.04 + Math.random() * 0.07})` : `rgba(236,196,150,${0.05 + Math.random() * 0.08})`;
      x.beginPath();
      x.arc(Math.random() * 512, Math.random() * 256, 2 + Math.random() * 12, 0, TAU);
      x.fill();
    }
    for (let i = 0; i < 500; i++) {
      x.fillStyle = `rgba(86,48,26,${0.15 + Math.random() * 0.35})`;
      x.beginPath();
      x.arc(Math.random() * 512, Math.random() * 256, 0.5 + Math.random() * 1.3, 0, TAU);
      x.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    return t;
  })();
  const M = {
    alu: new THREE.MeshPhysicalMaterial({ color: 0xcdd0d4, metalness: 1, roughness: 1, roughnessMap: brushed, anisotropy: 0.65 }),
    plate: new THREE.MeshPhysicalMaterial({ color: 0xd9dce0, metalness: 1, roughness: 1, roughnessMap: brushed, anisotropy: 0.8 }),
    steel: new THREE.MeshPhysicalMaterial({ color: 0x9aa0a6, metalness: 1, roughness: 0.5, roughnessMap: brushed, anisotropy: 0.4 }),
    ground: new THREE.MeshPhysicalMaterial({ color: 0xb4bac1, metalness: 0.8, roughness: 0.36, roughnessMap: brushed, anisotropy: 0.3, envMapIntensity: 1.3 }), // ground tool steel, the Geneva parts
    polish: new THREE.MeshStandardMaterial({ color: 0xe8eaec, metalness: 1, roughness: 0.12 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1b1c1f, metalness: 0.65, roughness: 0.4 }),
    anod: new THREE.MeshPhysicalMaterial({ color: 0x9fa4aa, metalness: 0.9, roughness: 1, roughnessMap: (() => { const t = brushed.clone(); t.repeat.set(1, 70); return t; })(), anisotropy: 0.7 }), // the platen, finely brushed
    slot: new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.2, roughness: 0.8 }),
    bolt: new THREE.MeshStandardMaterial({ color: 0xb4b8bd, metalness: 1, roughness: 0.3 }),
    red: new THREE.MeshPhysicalMaterial({ color: 0x8f1a14, metalness: 0.05, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.3 }), // the head, signal red
    rubber: new THREE.MeshStandardMaterial({ color: 0x161618, roughness: 0.9 }),
    paper: new THREE.MeshStandardMaterial({ color: 0xf1f0eb, roughness: 0.92 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x1d6fc4, metalness: 0.3, roughness: 0.45 }),
    belt: new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.85 }),
    penBody: new THREE.MeshStandardMaterial({ color: 0x2c2e33, roughness: 0.35, metalness: 0.1 }),
    penRed: new THREE.MeshStandardMaterial({ color: 0xc4241b, roughness: 0.45 }),
    led: new THREE.MeshStandardMaterial({ color: 0x2cff7a, emissive: 0x2cff7a, emissiveIntensity: 1.2 }),
    shell: new THREE.MeshPhysicalMaterial({ map: speckle, roughness: 0.6, clearcoat: 0.12, clearcoatRoughness: 0.6, sheen: 0.3, sheenColor: 0xffe2c4 }),
    inner: new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.85, side: THREE.BackSide }),
    rim: new THREE.MeshStandardMaterial({ color: 0xf8f3e8, roughness: 0.8, side: THREE.DoubleSide }),
    crack: new THREE.MeshStandardMaterial({ color: 0x3b2a1b, roughness: 0.9 }),
    yolk: new THREE.MeshPhysicalMaterial({ color: 0xf2a01a, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.5, sheenColor: 0xffd27a }),
    white: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.7 }),
    hidden: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), // casts a shadow, draws nothing
  };
  const part = (geo, mat, x, y, z, parent, shadow = false) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    parent.add(m);
    return m;
  };
  const box = (w, h, d, r = 0.002) => rbox(w, h, d, r);
  const cyl = (r, l, s = 32) => new THREE.CylinderGeometry(r, r, l, s);
  const zcyl = (r, l, mat, x, y, z, parent, s = 32, shadow = false) => {
    const m = part(cyl(r, l, s), mat, x, y, z, parent, shadow);
    m.rotation.x = Math.PI / 2;
    return m;
  };
  const hex = (x, y, z, parent, r = 0.004) => zcyl(r, 0.003, M.bolt, x, y, z, parent, 6);
  /** a 40 x 40 (or s x s) extrusion with a T-slot down each face that shows */
  function extrusion(parent, x, y, z, len, dir, s = 0.04) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    const dims = dir === 'y' ? [s, len, s] : dir === 'x' ? [len, s, s] : [s, s, len];
    part(box(...dims, 0.002), M.alu, 0, 0, 0, g, true);
    if (dir === 'y') part(new THREE.BoxGeometry(s * 0.22, len, 0.002), M.slot, 0, 0, s / 2 + 0.0004, g);
    if (dir === 'x') {
      part(new THREE.BoxGeometry(len, s * 0.22, 0.002), M.slot, 0, 0, s / 2 + 0.0004, g);
      part(new THREE.BoxGeometry(len, 0.002, s * 0.22), M.slot, 0, s / 2 + 0.0004, 0, g);
    }
    if (dir === 'z') {
      part(new THREE.BoxGeometry(s * 0.22, 0.002, len), M.slot, 0, s / 2 + 0.0004, 0, g);
      part(new THREE.BoxGeometry(s * 0.34, s * 0.34, 0.002), M.slot, 0, 0, len / 2 + 0.0004, g);
    }
    return g;
  }
  /** a flat link with round ends, centre to centre L, from (0,0) along +x */
  function linkGeo(L, w, t) {
    const s = new THREE.Shape();
    s.absarc(0, 0, w / 2, Math.PI / 2, (3 * Math.PI) / 2, false);
    s.absarc(L, 0, w / 2, -Math.PI / 2, Math.PI / 2, false);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0006, bevelSegments: 2, curveSegments: 16 });
    g.translate(0, 0, -t / 2);
    return g;
  }
  const extrude = (pts, t) => {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: 0.0005, bevelSize: 0.0004, bevelSegments: 1 });
    g.translate(0, 0, -t / 2);
    return g;
  };

  /* ---------- Geneva parts, in units of the centre distance c ---------- */
  function wheelPts(c) {
    const R = c * Math.SQRT1_2; // wheel radius, and the crank radius
    const w = 0.085 * c; // half the slot width
    const ri = c - R; // the deepest the pin goes
    const rl = 0.56 * c; // the locking arcs
    const phi = Math.acos((R * R + c * c - rl * rl) / (2 * R * c));
    const aEdge = Math.asin(w / R);
    const rimL = Math.sqrt(R * R - w * w);
    const pts = [];
    const arc = (cx, cy, r, a0, a1, n) => {
      for (let i = 0; i <= n; i++) {
        const a = a0 + ((a1 - a0) * i) / n;
        pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
      }
    };
    for (let k = 0; k < 4; k++) {
      const th = (k * Math.PI) / 2;
      const ux = Math.cos(th);
      const uy = Math.sin(th);
      const vx = -uy;
      const vy = ux;
      arc(0, 0, R, th - Math.PI / 4 + phi, th - aEdge, 3); // the tip before the slot
      pts.push([ux * rimL - vx * w, uy * rimL - vy * w]);
      arc(ux * ri, uy * ri, w, th - Math.PI / 2, th - (3 * Math.PI) / 2, 10); // the slot's round end
      pts.push([ux * rimL + vx * w, uy * rimL + vy * w]);
      arc(0, 0, R, th + aEdge, th + Math.PI / 4 - phi, 3); // the tip after it
      // the locking arc, concave, centred where the crank sits during the dwell
      const ca = th + Math.PI / 4;
      const Cx = c * Math.cos(ca);
      const Cy = c * Math.sin(ca);
      const p1 = [R * Math.cos(ca - phi), R * Math.sin(ca - phi)];
      const p2 = [R * Math.cos(ca + phi), R * Math.sin(ca + phi)];
      const mid = ca + Math.PI;
      const a1 = mid + wrap(Math.atan2(p1[1] - Cy, p1[0] - Cx) - mid);
      const a2 = mid + wrap(Math.atan2(p2[1] - Cy, p2[0] - Cx) - mid);
      arc(Cx, Cy, rl, a1, a2, 14);
    }
    return pts;
  }
  /** the crank's locking disc: a circle with the bite out of it that lets the wheel's tips pass while the pin drives */
  function lockPts(c) {
    const R = c * Math.SQRT1_2;
    const rd = 0.55 * c;
    const Rc = R * 1.04;
    const pts = [];
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * TAU;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      const dc = -c * dx; // the cut's centre is at (-c, 0)
      const disc = dc * dc - (c * c - Rc * Rc);
      let t = rd;
      if (disc >= 0) {
        const t1 = dc - Math.sqrt(disc);
        if (t1 > 0 && t1 < rd) t = t1;
      }
      pts.push([dx * t, dy * t]);
    }
    return pts;
  }

  /* ---------- the egg's shell: two halves split along a jagged ring round the waist ---------- */
  const eggR = (x, a, b) => b * Math.sqrt(Math.max(0, 1 - (x / a) ** 2)) * (1 + 0.09 * (x / a));
  const zig = (u) => 2 * Math.abs(u - Math.floor(u + 0.5));
  let jagSeed = 0;
  const crackX = (phi, a) => a * (0.02 + 0.07 * zig((phi * 9) / TAU + jagSeed) + 0.025 * Math.sin(phi * 23 + jagSeed * 7));
  function halfGeo(side, a, b, scale) {
    const NU = 26;
    const NP = 72;
    const pos = [];
    const uv = [];
    const idx = [];
    for (let i = 0; i <= NU; i++) {
      for (let j = 0; j <= NP; j++) {
        const phi = -Math.PI / 2 + (j / NP) * TAU; // the seam at the back
        const xc = crackX(phi, a);
        const tc = side < 0 ? Math.acos(clamp(-xc / a, -1, 1)) : Math.acos(clamp(xc / a, -1, 1));
        const t = (tc * i) / NU;
        const x = side < 0 ? -a * Math.cos(t) : a * Math.cos(t);
        const r = eggR(x, a, b);
        pos.push(x * scale, r * Math.cos(phi) * scale, r * Math.sin(phi) * scale);
        uv.push(j / NP, (x / a + 1) / 2);
      }
    }
    for (let i = 0; i < NU; i++)
      for (let j = 0; j < NP; j++) {
        const p = i * (NP + 1) + j;
        const q = p + NP + 1;
        if (side < 0) idx.push(p, p + 1, q, q, p + 1, q + 1);
        else idx.push(p, q, p + 1, q, q + 1, p + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  function rimGeo(a, b, inner) {
    const NP = 72;
    const pos = [];
    const idx = [];
    for (let j = 0; j <= NP; j++) {
      const phi = -Math.PI / 2 + (j / NP) * TAU;
      const x = crackX(phi, a);
      const r = eggR(x, a, b);
      for (const s of [1, inner]) pos.push(x * s, r * Math.cos(phi) * s, r * Math.sin(phi) * s);
    }
    for (let j = 0; j < NP; j++) {
      const p = j * 2;
      idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  /* ---------- scene groups ---------- */
  const frameG = new THREE.Group();
  sb.add(frameG);
  const headG = new THREE.Group();
  sf.add(headG);
  const armG = new THREE.Group();
  sf.add(armG);
  const eggG = new THREE.Group(); // the whole egg rig, moved up and down by the lift
  sb.add(eggG);
  const paperCaster = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.hidden); // the visible slip, for its shadow on the platen
  paperCaster.castShadow = true;
  sb.add(paperCaster);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.26 })); // the arm's shadow on the paper and platen
  catcher.receiveShadow = true;
  sf.add(catcher);
  const yolkM = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), M.yolk);
  yolkM.visible = false;
  sb.add(yolkM);
  const dropMs = [];
  for (let i = 0; i < 7; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), M.white);
    d.visible = false;
    sb.add(d);
    dropMs.push(d);
  }

  /* ---------- layout ---------- */
  let cw = 1;
  let ch = 1;
  let S = 600;
  const X = (px) => px / S;
  const Y = (py) => VIEW_H - py / S;
  const rows = Array.from(slip.querySelectorAll('.slip__group, .slip__row, .slip__total'));
  const N = rows.length;
  const noteText = rows.map((r) => r.dataset.note ?? '');
  // red marker on the paper; on the black total bar a brighter, heavier line, or it sinks into the black
  const noteInk = rows.map((r) => (r.classList.contains('slip__total') ? ['#ff5a47', 2.8] : ['#c4241b', 2.1]));
  let sl = { x0: 0, y0: 0, x1: 1, y1: 1, w: 1, h: 1 }; // the slip, untransformed, section px
  let Hs = 1;
  let stops = [];
  let headH = 84;
  let noteStrokes = []; // per row, strokes in slip px
  let L = 200; // px, each arm link
  let shoulder = { x: 0, y: 0 };
  let crank = { x: 0, y: 0, r: 20 }; // px, for the drag
  let geneva = null; // { wheel, crank }
  let link1 = null;
  let link2 = null;
  let penG = null;
  let elbowPulley = null;
  let inkCtx = null;

  /* the heading, letter by letter, as the production egg cracker splits it */
  const text = head.querySelector('.egg__text');
  const raw = (text.textContent ?? '').replace(/\s+/g, ' ').trim();
  text.textContent = '';
  const srEl = document.createElement('span');
  srEl.className = 'sr-only';
  srEl.textContent = raw;
  const wrapEl = document.createElement('span');
  wrapEl.className = 'egg__letters';
  wrapEl.setAttribute('aria-hidden', 'true');
  const letters = [];
  raw.split(' ').forEach((word, wi) => {
    if (wi) wrapEl.appendChild(document.createTextNode(' '));
    const w = document.createElement('span');
    w.className = 'egg__word';
    for (const chr of word) {
      const el = document.createElement('span');
      el.className = 'egg__ch';
      el.textContent = chr;
      el.style.opacity = '0';
      w.appendChild(el);
      letters.push({ el, tx: 0, ty: 0, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0, state: 'in' });
    }
    wrapEl.appendChild(w);
  });
  text.append(srEl, wrapEl);
  head.classList.add('is-live');
  const E = { ex: 0, ey: 0, eggW: 100, eggH: 70, endX: 0, baseY: 0, yr: 8 }; // section px
  const parts = {}; // egg rig meshes

  function measure() {
    slip.style.transform = '';
    slip.style.clipPath = '';
    const keep = letters.map((l) => l.el.style.transform);
    letters.forEach((l) => (l.el.style.transform = ''));
    const sr = section.getBoundingClientRect();
    const rel = (r) => ({ x0: r.left - sr.left, y0: r.top - sr.top, x1: r.right - sr.left, y1: r.bottom - sr.top, w: r.width, h: r.height });
    cw = Math.max(1, sr.width);
    ch = Math.max(1, sr.height);
    S = ch / VIEW_H;
    sl = rel(slip.getBoundingClientRect());
    Hs = sl.h;
    headH = parseFloat(getComputedStyle(machine).paddingBottom) || 84;
    const pr = rel(printer.getBoundingClientRect());
    // where each index stops: the bottom of the row it brings out
    stops = [0];
    rows.forEach((r, i) => stops.push(i === N - 1 ? Hs : rel(r.getBoundingClientRect()).y1 - sl.y0 + 3));
    // the notes, over each row's dot leader (as the production plotter places them)
    noteStrokes = rows.map((row, i) => {
      const t = noteText[i];
      if (!t) return null;
      const r = rel(row.getBoundingClientRect());
      const dots = row.querySelector('.dots');
      let size = 11;
      let x;
      let y;
      if (dots) {
        const d = rel(dots.getBoundingClientRect());
        const per = textWidth(t, 1);
        size = clamp((d.w - 10) / Math.max(0.01, per), 7.5, 11);
        if (per * size <= d.w - 8) {
          x = d.x0 + 4;
          y = d.y0 - size * 0.95;
        } else {
          size = 8.5;
          x = r.x0 + 1;
          y = r.y0 + 1; // in the row's top padding, clear of its label's caps on a short phone's tighter rows
        }
      } else {
        // the total: larger, in the middle of the black bar, so it reads
        const lab = rel(row.firstElementChild.getBoundingClientRect());
        size = clamp(r.h * 0.38, 11, 17);
        x = lab.x1 + 18;
        y = r.y0 + (r.h - size) / 2;
      }
      return strokesFor(t, x - sl.x0, y - sl.y0, size);
    });
    // the egg over the heading
    const hr = rel(head.getBoundingClientRect());
    const lineH = parseFloat(getComputedStyle(head).lineHeight) || hr.h;
    const oneLine = Math.min(hr.h, lineH * 1.05);
    E.eggH = clamp(oneLine * 1.08, 48, 112);
    E.eggW = E.eggH * 1.42;
    let minX = Infinity;
    let maxX = -Infinity;
    for (const l of letters) {
      const r = rel(l.el.getBoundingClientRect());
      l.tx = r.x0 + r.w / 2;
      l.ty = r.y0 + r.h / 2;
      minX = Math.min(minX, r.x0);
      maxX = Math.max(maxX, r.x1);
      E.baseY = r.y1 - r.h * 0.16;
      if (l.state === 'rest') {
        l.x = l.tx;
        l.y = l.ty;
      }
    }
    E.ex = clamp((minX + maxX) / 2, hr.x0 + E.eggW / 2 + 70, hr.x1 - E.eggW / 2 - 70);
    if (!isFinite(E.ex)) E.ex = hr.x0 + hr.w / 2;
    E.ey = hr.y0 - E.eggH / 2 - 4 - oneLine * (cw < 768 ? 0.2 : 0.5); // on a phone closer, so the rig fits a short screen
    E.yr = clamp(lineH * 0.13, 5, 14);
    E.endX = maxX + E.yr * 1.9;
    letters.forEach((l, i) => (l.el.style.transform = keep[i]));

    // cameras and lights
    rb.setSize(cw, ch, false);
    rf.setSize(cw, ch, false);
    const camX = cw / S / 2;
    const dist = VIEW_H / 2 / Math.tan((FOV / 2) * D2R);
    for (const c of [camB, camF]) {
      c.aspect = cw / ch;
      c.position.set(camX, VIEW_H / 2, dist);
      c.lookAt(camX, VIEW_H / 2, 0);
      c.updateProjectionMatrix();
    }
    if (sky) sky.position.x = camX;
    const ext = Math.max(cw, ch) / S / 2 + 0.3;
    for (const k of [keyB, keyF]) {
      k.position.set(camX - 1.6, VIEW_H / 2 + 3.2, 2.4);
      k.target.position.set(camX, VIEW_H / 2, 0);
      Object.assign(k.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 0.5, far: 9 });
      k.shadow.camera.updateProjectionMatrix();
    }
    keyB.position.y = 3.2;
    keyB.target.position.y = 0.3;
    rimF.position.set(camX + 2.5, 2.2, -2);
    rimF.target.position.set(camX, 0.6, 0);

    buildFrame(pr);
    buildHead();
    buildArm();
    buildEgg();
    sizeInk();
    applyFeed(true);
    placeEgg();
    dirty = true;
  }

  /* ---------- the frame, platen, roll (back) ---------- */
  let xl = 0;
  let xr = 0;
  let nipW = 0;
  function buildFrame(pr) {
    frameG.clear();
    xl = X(sl.x0) - 0.034;
    xr = X(sl.x1) + 0.034;
    nipW = Y(sl.y1);
    const h = headH / S;
    const barY = Y((pr.y0 + pr.y1) / 2);
    const top = barY + 0.02;
    for (const x of [xl, xr]) {
      extrusion(frameG, x, (top + 0.04) / 2, -0.02, top - 0.04, 'y');
      extrusion(frameG, x, 0.02, -0.06, 0.34, 'z'); // the feet
      for (const z of [0.07, -0.19]) part(cyl(0.012, 0.012, 20), M.black, x, 0.006, z, frameG, true); // levelling pads
    }
    extrusion(frameG, (xl + xr) / 2, barY, -0.02, xr - xl + 0.04, 'x'); // top bar
    extrusion(frameG, (xl + xr) / 2, 0.02, -0.2, xr - xl - 0.04, 'x'); // back cross member, on the floor
    // the platen between the uprights
    const py0 = nipW - 0.012;
    const py1 = barY - 0.02;
    const pw = xr - xl - 0.04;
    part(box(pw, py1 - py0, 0.004, 0.0015), M.anod, (xl + xr) / 2, (py0 + py1) / 2, -0.014, frameG, true);
    for (const x of [xl + 0.035, (xl + xr) / 2, xr - 0.035]) for (const y of [py1 - 0.02]) hex(x, y, -0.0105, frameG, 0.0045);
    // the back roller, behind the paper
    const rl = X(sl.x1) - X(sl.x0) + 0.012;
    const br = part(cyl(0.0095, rl, 36), M.rubber, (xl + xr) / 2, nipW, -0.0098, frameG);
    br.rotation.z = Math.PI / 2;
    // the paper roll under the head, on a spindle between the uprights
    const rollR = 0.045;
    const hb = nipW - h;
    const ry = hb - rollR - 0.035;
    if (ry - rollR > 0.06) {
      const roll = part(cyl(rollR, rl - 0.008, 48), M.paper, (xl + xr) / 2, ry, -rollR, frameG, true);
      roll.rotation.z = Math.PI / 2;
      const sp = part(cyl(0.007, xr - xl, 16), M.steel, (xl + xr) / 2, ry, -rollR, frameG);
      sp.rotation.z = Math.PI / 2;
      for (const x of [xl + 0.024, xr - 0.024]) part(box(0.012, 0.03, 0.03), M.black, x, ry, -rollR, frameG, true);
      // the paper from the roll up into the head
      part(new THREE.PlaneGeometry(rl - 0.008, hb - ry), M.paper, (xl + xr) / 2, (ry + hb) / 2, -0.0008, frameG);
    }
    // the head, for its shadow on the floor (it is drawn in front of the paper)
    const hp = part(new THREE.BoxGeometry(xr - xl + 0.06, h, 0.085), M.hidden, (xl + xr) / 2, nipW - h / 2, -0.0145, frameG);
    hp.castShadow = true;
  }

  /* the stage counter: two number drums behind a window, turned off the wheel's shaft */
  let counterTex = null;
  function counterTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  let counterShown = -1;
  function drawCounter() {
    if (!counterTex) return;
    const v = Math.min(99, fedCount);
    if (v === counterShown && counterTex.userData.drawn) return;
    counterShown = v;
    counterTex.userData.drawn = true;
    const x = counterTex.image.getContext('2d');
    x.fillStyle = '#0d0e10';
    x.fillRect(0, 0, 256, 128);
    String(v).padStart(2, '0').split('').forEach((d, i) => {
      const g = x.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, '#5d6066');
      g.addColorStop(0.5, '#f2f1ec');
      g.addColorStop(1, '#5d6066');
      x.fillStyle = g;
      x.fillRect(18 + i * 116, 6, 104, 116);
      x.fillStyle = '#16171a';
      x.font = '700 96px ui-monospace, Menlo, Consolas, monospace';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(d, 70 + i * 116, 68);
    });
    counterTex.needsUpdate = true;
  }

  /* ---------- the head and the Geneva drive (front) ---------- */
  function buildHead() {
    headG.clear();
    const h = headH / S;
    const hw = xr - xl + 0.06;
    const hx = (xl + xr) / 2;
    const hy = nipW - h / 2;
    const zf = 0.028; // the face
    part(box(hw, h, 0.085, 0.008), M.red, hx, hy, zf - 0.0425, headG, true);
    // the front roller over the paper, and its bearing blocks
    const rl = X(sl.x1) - X(sl.x0) + 0.012;
    const fr = part(cyl(0.0095, rl, 36), M.rubber, hx, nipW, 0.0098, headG);
    fr.rotation.z = Math.PI / 2;
    const sh = part(cyl(0.004, rl + 0.03, 12), M.steel, hx, nipW, 0.0098, headG);
    sh.rotation.z = Math.PI / 2;
    for (const x of [X(sl.x0) - 0.016, X(sl.x1) + 0.016]) {
      part(box(0.016, 0.026, 0.034, 0.002), M.black, x, nipW + 0.001, 0.006, headG);
      hex(x, nipW + 0.006, 0.0245, headG, 0.0035);
    }
    // the Geneva drive on a machined plate at the left of the face
    const c = h * 0.46;
    const R = c * Math.SQRT1_2;
    const wx = Math.max(xl - 0.03 + 0.016 + 0.01 + R, R + 0.03); // on a phone the head runs off the screen's edge
    const dx = wx + c;
    const plW = c + R + 0.62 * c + 0.03;
    const plX = wx - R - 0.012 + plW / 2;
    part(box(plW, h * 0.84, 0.004, 0.004), M.black, plX, hy, zf + 0.002, headG, true);
    for (const [x, y] of [[plX - plW / 2 + 0.008, hy + h * 0.34], [plX + plW / 2 - 0.008, hy + h * 0.34], [plX - plW / 2 + 0.008, hy - h * 0.34], [plX + plW / 2 - 0.008, hy - h * 0.34]]) hex(x, y, zf + 0.0045, headG, 0.003);
    const t = 0.006;
    const wheel = new THREE.Group();
    wheel.position.set(wx, hy, zf + 0.004 + t / 2);
    headG.add(wheel);
    part(extrude(wheelPts(c), t), M.ground, 0, 0, 0, wheel, true);
    zcyl(0.15 * c, t + 0.006, M.steel, 0, 0, 0.003, wheel, 32, true); // hub
    zcyl(0.08 * c, 0.004, M.bolt, 0, 0, t / 2 + 0.008, wheel, 6); // the nut
    const crankG = new THREE.Group();
    crankG.position.set(dx, hy, zf + 0.004 + t / 2);
    headG.add(crankG);
    part(extrude(lockPts(c), t), M.ground, 0, 0, 0, crankG, true); // the locking disc, in the wheel's plane
    // the crank arm in front of the wheel, the pin reaching back into the slots
    const arm = part(linkGeo(R, 0.2 * c, 0.005), M.alu, 0, 0, t / 2 + 0.0055, crankG, true);
    arm.rotation.z = Math.PI;
    zcyl(0.12 * c, 0.012, M.steel, 0, 0, t / 2 + 0.004, crankG, 32, true); // hub
    zcyl(0.075 * c, t + 0.012, M.polish, -R, 0, 0.004, crankG, 24, true); // the pin
    zcyl(0.1 * c, 0.003, M.bolt, -R, 0, t / 2 + 0.0095, crankG, 6); // its nut
    zcyl(0.06 * c, 0.004, M.bolt, 0, 0, t / 2 + 0.0115, crankG, 6);
    geneva = { wheel, crankG };
    crank = { x: dx * S, y: (VIEW_H - hy) * S, r: (R + 0.1 * c) * S };
    // the deck the paper comes up through, a seam round the face, a lamp and the stage counter on the right
    part(box(hw - 0.012, 0.014, 0.05, 0.002), M.black, hx, nipW - 0.004, 0.0, headG, true);
    part(new THREE.BoxGeometry(hw - 0.02, 0.0016, 0.001), M.slot, hx, nipW - 0.02, zf + 0.0005, headG);
    for (const x of [xl - 0.012, xr + 0.012]) for (const y of [nipW - 0.034, nipW - h + 0.014]) hex(x, y, zf + 0.0005, headG, 0.0035);
    const cx = xr - 0.075;
    part(box(0.084, 0.05, 0.006, 0.003), M.plate, cx, hy - 0.004, zf + 0.002, headG, true);
    counterTex = counterTexture();
    part(new THREE.PlaneGeometry(0.066, 0.032), new THREE.MeshStandardMaterial({ map: counterTex, roughness: 0.5 }), cx, hy - 0.004, zf + 0.0052, headG);
    const led = part(new THREE.SphereGeometry(0.0038, 12, 8), M.led, cx - 0.03, hy + 0.034, zf + 0.001, headG);
    led.scale.z = 0.5;
    drawCounter();
    crankEl.style.left = `${crank.x - crank.r}px`;
    crankEl.style.top = `${crank.y - crank.r}px`;
    crankEl.style.width = crankEl.style.height = `${crank.r * 2}px`;
  }

  /* ---------- the plotter arm (front), on a bracket off the right upright ---------- */
  function buildArm() {
    armG.clear();
    // just over the nip: the arm works from under the row it writes, never over the rows already written, and
    // from the right, clear of the Geneva drive
    shoulder = { x: Math.min(sl.x1 + 0.034 * S, cw), y: sl.y1 - 0.01 * S };
    // long enough to reach every note's holder point when its row has just come out
    let far = 0;
    noteStrokes.forEach((st, i) => {
      if (!st) return;
      const dy = sl.y0 + (Hs - stops[i + 1]) + HOLD * S;
      for (const s of st) for (const [x, y] of s) far = Math.max(far, Math.hypot(sl.x0 + x - shoulder.x, dy + y - shoulder.y));
    });
    L = Math.max(far * 0.56, 0.12 * S);
    const sx = X(shoulder.x);
    const sy = Y(shoulder.y);
    // bracket and the shoulder motor
    part(box(0.07, 0.07, 0.004, 0.003), M.alu, sx, sy, 0.006, armG, true);
    part(box(0.016, 0.06, 0.03, 0.002), M.alu, xr, sy, -0.006, armG, true);
    part(box(0.056, 0.056, 0.032, 0.003), M.black, sx, sy, 0.026, armG, true);
    part(box(0.056, 0.056, 0.007, 0.004), M.alu, sx, sy, 0.0095, armG, true);
    part(box(0.056, 0.056, 0.007, 0.004), M.alu, sx, sy, 0.0455, armG, true);
    for (const [x, y] of [[-0.02, -0.02], [0.02, -0.02], [-0.02, 0.02], [0.02, 0.02]]) hex(sx + x, sy + y, 0.0505, armG, 0.0032);
    const W1 = 0.036;
    const W2 = 0.028;
    link1 = new THREE.Group();
    link1.position.set(sx, sy, 0);
    armG.add(link1);
    const l1 = L / S;
    part(linkGeo(l1, W1, 0.006), M.alu, 0, 0, 0.056, link1, true);
    // the elbow belt: two pulleys and the belt's two runs along the link
    const pr = 0.0105;
    zcyl(pr, 0.008, M.alu, 0, 0, 0.0625, link1, 28, true);
    zcyl(pr * 1.3, 0.0012, M.alu, 0, 0, 0.0671, link1, 28);
    for (const s of [-1, 1]) part(new THREE.BoxGeometry(l1, 0.0014, 0.006), M.belt, l1 / 2, s * (pr + 0.0007), 0.0625, link1, true);
    elbowPulley = new THREE.Group();
    elbowPulley.position.set(l1, 0, 0);
    link1.add(elbowPulley);
    zcyl(pr, 0.008, M.alu, 0, 0, 0.0625, elbowPulley, 28, true);
    zcyl(pr * 1.3, 0.0012, M.alu, 0, 0, 0.0671, elbowPulley, 28);
    hex(0.006, 0, 0.0675, elbowPulley, 0.0018); // the set screw, to see it turn
    link2 = new THREE.Group();
    armG.add(link2);
    const l2 = L / S;
    part(linkGeo(l2, W2, 0.006), M.alu, 0, 0, 0.071, link2, true);
    zcyl(0.007, 0.008, M.steel, 0, 0, 0.076, link2, 20, true); // the elbow shaft's cap
    // the pen carriage: a block, the lift servo beside it, the marker through it
    part(box(0.038, 0.038, 0.018, 0.003), M.black, l2, 0, 0.081, link2, true);
    penG = new THREE.Group(); // at the holder, kept square to the page by poseArm
    penG.position.set(l2, 0, 0);
    link2.add(penG);
    part(box(0.014, 0.03, 0.024, 0.002), M.blue, 0.027, 0, 0.08, penG, true); // the servo on the holder's right, off the tip
    const marker = new THREE.Group(); // pivots on the tip, HOLD over the holder, its body leaning down through it
    marker.position.y = HOLD;
    marker.rotation.x = TILT;
    penG.add(marker);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0035, 0.012, 16), M.penRed);
    tip.rotation.x = -Math.PI / 2;
    tip.position.z = 0.006;
    marker.add(tip);
    zcyl(0.0085, 0.118, M.penBody, 0, 0, 0.012 + 0.059, marker, 24, true);
    zcyl(0.009, 0.016, M.penRed, 0, 0, 0.13 + 0.008, marker, 24, true); // the cap on the back end
    tip.castShadow = true;
  }
  function poseArm(px, py, lift) {
    if (!link1) return;
    const sx = shoulder.x;
    const sy = shoulder.y;
    let dx = px - sx;
    let dy = sy - (py + HOLD * S); // world y up; the arm carries the holder, HOLD under the tip
    let d = Math.hypot(dx, dy);
    const dmax = 2 * L - 0.5;
    if (d > dmax) {
      dx *= dmax / d;
      dy *= dmax / d;
      d = dmax;
    }
    const a0 = Math.atan2(dy, dx);
    const e = Math.acos(clamp(d / (2 * L), -1, 1));
    const t1 = a0 + e; // the elbow on the left of the line from shoulder to holder: under it, the pen being to the left
    const ex = X(sx) + Math.cos(t1) * (L / S);
    const ey = Y(sy) + Math.sin(t1) * (L / S);
    const t2 = Math.atan2(Y(sy) + dy / S - ey, X(sx) + dx / S - ex);
    link1.rotation.z = t1;
    link2.position.set(ex, ey, 0);
    link2.rotation.z = t2;
    elbowPulley.rotation.z = t2 - t1;
    penG.rotation.z = -t2; // the marker keeps leaning straight down
    penG.position.z = lift;
  }

  /* ---------- the egg rig (back) ---------- */
  function buildEgg() {
    eggG.clear();
    const a = E.eggW / 2 / S;
    const b = E.eggH / 2 / S;
    jagSeed = Math.random();
    parts.a = a;
    parts.b = b;
    parts.egg = new THREE.Group();
    eggG.add(parts.egg);
    parts.halves = [-1, 1].map((side) => {
      const pivot = new THREE.Group();
      parts.egg.add(pivot);
      const g = new THREE.Group();
      g.position.x = -side * a; // the geometry is about the egg's centre; the half swings about its tip
      pivot.add(g);
      const outer = part(halfGeo(side, a, b, 1), M.shell, 0, 0, 0, g, true);
      outer.receiveShadow = true;
      part(halfGeo(side, a, b, 0.955), M.inner, 0, 0, 0, g);
      part(rimGeo(a, b, 0.955), M.rim, 0, 0, 0, g);
      return pivot;
    });
    // the crack: a dark line round the waist, from the top where the wedge lands down the front
    const pts = [];
    for (let i = 0; i <= 90; i++) {
      const phi = (i / 90) * Math.PI;
      const x = crackX(phi, a);
      const r = eggR(x, a, b) * 1.004;
      pts.push(new THREE.Vector3(x, r * Math.cos(phi), r * Math.sin(phi)));
    }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 180, b * 0.016, 5);
    parts.crack = part(tube, M.crack, 0, 0, 0, parts.egg);
    parts.crackCount = tube.index.count;
    parts.crack.geometry.setDrawRange(0, 0);
    // the parallel gripper: a rail over the egg, a carriage and a finger each side with a swivel pad
    const u = b;
    const railY = 2.5 * u;
    const rw = 0.26 * u;
    const railL = a * 2 + 3.2 * u;
    part(box(railL, rw, rw, 0.0015), M.alu, 0, railY, -0.2 * u, eggG, true);
    part(new THREE.BoxGeometry(railL, rw * 0.22, 0.001), M.slot, 0, railY, -0.2 * u + rw / 2 + 0.0004, eggG);
    part(box(rw, 4, rw, 0.0015), M.alu, 0, railY + 2, -0.2 * u - rw, eggG, true); // the drop to the gantry overhead
    part(new THREE.BoxGeometry(rw * 0.22, 4, 0.001), M.slot, 0, railY + 2, -0.2 * u - rw / 2 + 0.0004, eggG);
    parts.fingers = [-1, 1].map((side) => {
      const f = new THREE.Group();
      eggG.add(f);
      part(box(0.55 * u, 0.42 * u, 0.5 * u, 0.003), M.black, side * 0.2 * u, railY, -0.2 * u + 0.1 * u, f, true); // carriage
      part(box(0.2 * u, railY, 0.14 * u, 0.002), M.alu, side * 0.24 * u, railY / 2, 0, f, true); // finger
      const pad = part(cyl(0.2 * u, 0.12 * u, 24), M.rubber, side * 0.06 * u, 0, 0, f, true); // the pad
      pad.rotation.z = Math.PI / 2;
      zcyl(0.06 * u, 0.16 * u, M.steel, side * 0.2 * u, 0, 0, f, 16); // its swivel pin
      return f;
    });
    // the wedge on a small linear actuator in the middle of the rail
    part(box(0.6 * u, 0.8 * u, 0.55 * u, 0.003), M.black, 0, railY - 0.1 * u, 0.12 * u, eggG, true);
    parts.blade = new THREE.Group();
    eggG.add(parts.blade);
    part(extrude([[-0.17 * u, 0.5 * u], [0.17 * u, 0.5 * u], [0.02 * u, 0.02 * u], [0, 0], [-0.02 * u, 0.02 * u]], 1.1 * u), M.ground, 0, 0, 0, parts.blade, true);
    part(box(0.42 * u, 0.3 * u, 0.5 * u, 0.002), M.steel, 0, 0.65 * u, 0, parts.blade, true);
    part(cyl(0.06 * u, 1.6 * u, 16), M.polish, 0, 1.5 * u, 0.12 * u, parts.blade);
    parts.railY = railY;
    // the yolk and the drops are sized here too
    yolkM.scale.setScalar(E.yr / S);
  }

  /* ---------- the slip: fed by the wheel ---------- */
  const inkDone = rows.map(() => []); // finished strokes per row
  const noteDone = rows.map(() => false);
  let F = 0;
  let wheelW = 0; // indexes, fractional
  function feedAt(w) {
    const k = clamp(Math.floor(w), 0, N);
    if (k >= N) return Hs;
    return stops[k] + (stops[k + 1] - stops[k]) * (w - k);
  }
  function applyFeed(force) {
    const nf = feedAt(wheelW);
    if (!force && Math.abs(nf - F) < 0.01) return false;
    F = nf;
    const off = Hs - F;
    slip.style.transform = `translate3d(0, ${off.toFixed(2)}px, 0)`;
    slip.style.clipPath = `inset(0 0 ${off.toFixed(2)}px 0)`;
    // its shadow on the platen
    paperCaster.position.set(X((sl.x0 + sl.x1) / 2), Y(sl.y1 - F / 2), -0.001);
    paperCaster.scale.set(Math.max(0.0001, sl.w / S), Math.max(0.0001, F / S), 1);
    paperCaster.visible = F > 0.5;
    return true;
  }
  function sizeInk() {
    const dpr = Math.min(devicePixelRatio, 2);
    notes.width = Math.round(sl.w * dpr);
    notes.height = Math.round(Hs * dpr);
    inkCtx = notes.getContext('2d');
    inkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawInk();
  }
  function drawInk() {
    if (!inkCtx) return;
    inkCtx.clearRect(0, 0, sl.w, Hs);
    inkCtx.lineCap = 'round';
    inkCtx.lineJoin = 'round';
    const path = (st, upto, row) => {
      [inkCtx.strokeStyle, inkCtx.lineWidth] = noteInk[row];
      inkCtx.beginPath();
      st.forEach((p, i) => (i ? inkCtx.lineTo(p[0], p[1]) : inkCtx.moveTo(p[0], p[1])));
      if (upto) inkCtx.lineTo(upto[0], upto[1]);
      inkCtx.stroke();
    };
    inkDone.forEach((list, row) => list.forEach((st) => path(st, null, row)));
    if (job && (job.k > 0 || job.prog > 0)) {
      const st = noteStrokes[job.row][job.s];
      if (st) path(st.slice(0, job.k + 1), cur(job), job.row);
    }
  }

  /* ---------- the plotter ---------- */
  let job = null; // { row, s, k, prog }
  const pen = { x: 0, y: 0, down: false, lift: { x: UP, v: 0 }, liftT: UP };
  const cur = (j) => {
    const st = noteStrokes[j.row][j.s];
    const a = st[j.k];
    const b = st[j.k + 1] ?? a;
    return [a[0] + (b[0] - a[0]) * j.prog, a[1] + (b[1] - a[1]) * j.prog];
  };
  const toScreen = (p) => ({ x: sl.x0 + p[0], y: sl.y0 + (Hs - F) + p[1] });
  const park = () => ({ x: shoulder.x + 0.05 * S, y: shoulder.y + 1.5 * L - HOLD * S }); // hanging down beside the right upright, the elbow out to the right
  function travel(tx, ty, budget) {
    const d = Math.hypot(tx - pen.x, ty - pen.y);
    if (d < 0.4) {
      pen.x = tx;
      pen.y = ty;
      return budget;
    }
    const step = Math.min(d, budget * 1.6);
    pen.x += ((tx - pen.x) / d) * step;
    pen.y += ((ty - pen.y) / d) * step;
    return budget - step / 1.6;
  }
  /** returns true when the ink changed */
  function stepPen(dt, moving) {
    stepSpring(pen.lift, pen.liftT, dt, 0.035, 1);
    let inked = false;
    if (moving && pen.down) {
      pen.down = false; // the paper is moving: up, and pick it up again after the index
      pen.liftT = UP;
    }
    if (!job && !moving) {
      const i = rows.findIndex((_, r) => r < fedCount && noteStrokes[r] && !noteDone[r]);
      if (i >= 0) job = { row: i, s: inkDone[i].length, k: 0, prog: 0 };
    }
    let budget = PEN_SPEED * dt;
    if (!job || moving) {
      pen.liftT = UP;
      // between notes it waits over the paper, lifted; it parks once the slip is out and written
      if (!job && fedCount >= N && pen.lift.x > UP * 0.5) {
        const p = park();
        travel(p.x, p.y, budget);
      }
      return false;
    }
    while (budget > 0 && job) {
      const st = noteStrokes[job.row][job.s];
      if (!st) {
        noteDone[job.row] = true;
        job = null;
        pen.liftT = UP;
        break;
      }
      const c = toScreen(cur(job));
      if (!pen.down) {
        if (Math.hypot(c.x - pen.x, c.y - pen.y) > 0.4) {
          if (pen.lift.x < UP * 0.6) {
            pen.liftT = UP; // wait until the pen is clear of the paper
            break;
          }
          budget = travel(c.x, c.y, budget);
          continue;
        }
        pen.liftT = 0;
        if (pen.lift.x > 0.0004) break; // still coming down
        pen.down = true;
      }
      const a = st[job.k];
      const b = st[job.k + 1];
      if (!b) {
        inkDone[job.row].push(st);
        job.s++;
        job.k = 0;
        job.prog = 0;
        pen.down = false;
        pen.liftT = UP;
        inked = true;
        continue;
      }
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.01;
      const step = Math.min((1 - job.prog) * len, budget);
      job.prog += step / len;
      budget -= step;
      if (job.prog >= 0.999) {
        job.k++;
        job.prog = 0;
      }
      const p = toScreen(cur(job));
      pen.x = p.x;
      pen.y = p.y;
      inked = true;
    }
    return inked;
  }

  /* ---------- the drive ---------- */
  const drive = axis(A0, 20, 120);
  let alpha = A0;
  let manual = 0;
  let fedCount = 0;
  let drag = null;
  const AMAX = A0 + N * TAU;
  crankEl.setAttribute('aria-valuemax', String(N));
  /** where the scroll puts the crank: a stage per step down the section */
  const goal = () => {
    const r = section.getBoundingClientRect();
    const vh = innerHeight;
    const depth = clamp((vh * 0.85 - r.top) / (Math.min(r.height, vh * 1.1) * 0.9), 0, 1);
    return A0 + TAU * Math.min(N, Math.round(depth * (N + 1)));
  };
  // the arrow keys turn it a stage at a time, forwards or back, as a drag does
  crankEl.addEventListener('keydown', (e) => {
    const dir = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!dir) return;
    e.preventDefault();
    e.stopPropagation(); // the arrows are the crank's here, not the page's (the dev look switcher listens on window)
    const g = goal();
    manual = clamp(Math.round(manual / TAU) * TAU + dir * TAU, A0 - g, AMAX - g);
  });
  const angleAt = (e) => {
    const sr = section.getBoundingClientRect();
    return Math.atan2(-(e.clientY - sr.top - crank.y), e.clientX - sr.left - crank.x);
  };
  crankEl.addEventListener('pointerdown', (e) => {
    crankEl.setPointerCapture(e.pointerId);
    drag = { a: angleAt(e) };
    e.preventDefault();
  });
  crankEl.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const a = angleAt(e);
    const d = wrap(a - drag.a);
    drag.a = a;
    const na = clamp(alpha + d, A0, AMAX);
    manual += na - alpha;
    alpha = na;
    drive.p = alpha;
    drive.v = 0;
  });
  const endDrag = () => {
    if (!drag) return;
    drag = null;
    manual = Math.round(manual / TAU) * TAU; // let go between stops and the motor finishes or takes back the index
  };
  crankEl.addEventListener('pointerup', endDrag);
  crankEl.addEventListener('pointercancel', endDrag);

  let visible = false;
  onVisible(section, (v) => (visible = v), 0.05);
  function stepDrive(dt) {
    const T = clamp(goal() + manual, A0, AMAX);
    if (drag) return;
    let target = T;
    let hold = null;
    const busy = job || pen.down || rows.some((_, i) => i < fedCount && noteStrokes[i] && !noteDone[i]);
    if (busy && target > drive.p) {
      // the next time the pin reaches a slot; inside one, the index finishes
      const m = (((drive.p + Math.PI / 4) % TAU) + TAU) % TAU;
      const inSlot = m > 1e-4 && m < TAU - 1e-4 && m < Math.PI / 2; // waiting exactly at a slot's mouth is not in it
      if (!inSlot) target = hold = Math.min(target, Math.ceil((drive.p + Math.PI / 4) / TAU - 1e-6) * TAU - Math.PI / 4);
    }
    // in 4 ms steps, so the crank brakes into the slot the same way whatever the frame rate
    const n = Math.max(1, Math.ceil(dt / 0.004));
    for (let i = 0; i < n; i++) {
      stepAxis(drive, target, dt / n);
      if (hold != null && drive.p > hold) {
        drive.p = hold; // the pin must not run into the slot
        drive.v = 0;
      }
    }
    alpha = drive.p;
  }

  /* ---------- the egg cracker ---------- */
  let phase = 'wait';
  let headVisible = false;
  onVisible(head, (v) => (headVisible = v), 0.35);
  let t = 0;
  let crackP = 0;
  let next = 0;
  let release = 0;
  const grip = { x: 0, v: 0 };
  const gap = { x: 0, v: 0 };
  const lift = { x: 0, v: 0 };
  const jig = { x: 0, v: 0 };
  const blade = axis(0, 520, 3200);
  let bladeTarget = 0;
  const drops = [];
  const yolk = { x: 0, y: 0, vx: 0, vy: 0, state: 'in', squash: { x: 1, v: 0 } };
  let safety = 0;
  const strikeD = () => E.eggH * 0.25 + 2; // px from the wedge's rest to the shell
  function show() {
    for (const l of letters) {
      l.state = 'rest';
      l.x = l.tx;
      l.y = l.ty;
      l.rot = 0;
      l.el.style.opacity = '';
      l.el.style.transform = '';
    }
  }
  function start(again) {
    for (const l of letters) {
      l.state = 'in';
      l.el.style.opacity = '0';
      l.el.style.transform = '';
      l.rot = 0;
    }
    gap.x = gap.v = 0;
    lift.x = again ? -(E.ey + E.eggH * 2.6) : 0; // a fresh egg comes down from the gantry
    lift.v = 0;
    grip.x = 0;
    jig.x = jig.v = 0;
    blade.p = blade.v = 0;
    bladeTarget = 0;
    crackP = 0;
    next = 0;
    release = 0.1;
    drops.length = 0;
    yolk.state = 'in';
    yolk.squash.x = 1;
    yolk.squash.v = 0;
    eggG.visible = true;
    if (again) buildEgg(); // a new egg cracks along a new line
    phase = 'hold';
    t = 0;
    window.clearTimeout(safety);
    safety = window.setTimeout(() => letters.some((l) => l.state === 'in') && show(), 9000);
  }
  function releaseLetter(l) {
    l.state = 'fly';
    l.el.style.opacity = '';
    l.x = E.ex + (Math.random() - 0.5) * 10;
    l.y = E.ey + 6;
    l.vy = -40 - Math.random() * 90;
    const T = (-l.vy + Math.sqrt(l.vy * l.vy + 2 * GRAV * Math.max(8, l.ty - l.y))) / GRAV;
    l.vx = (l.tx - l.x) / T;
    l.rot = (Math.random() - 0.5) * 0.9;
    l.vr = (Math.random() - 0.5) * 4;
  }
  function releaseYolk() {
    yolk.state = 'fly';
    yolk.x = E.ex;
    yolk.y = E.ey + 4;
    yolk.vy = -30;
    const ty = E.baseY - E.yr;
    const T = (-yolk.vy + Math.sqrt(yolk.vy * yolk.vy + 2 * GRAV * Math.max(8, ty - yolk.y))) / GRAV;
    yolk.vx = (E.endX - yolk.x) / T;
    for (let i = 0; i < dropMs.length; i++) drops.push({ x: E.ex + (Math.random() - 0.5) * 16, y: E.ey + E.eggH * 0.2, vx: (Math.random() - 0.5) * 60, vy: 40 + Math.random() * 80, r: 1.5 + Math.random() * 2.5, life: 0.7 });
  }
  function stepLetters(dt) {
    let landed = false;
    for (const l of letters) {
      if (l.state === 'fly') {
        l.vy += GRAV * dt;
        l.x += l.vx * dt;
        l.y += l.vy * dt;
        l.rot += l.vr * dt;
        if (l.y >= l.ty) {
          l.y = l.ty;
          if (l.vy > 170) {
            l.vy = -l.vy * 0.22;
            l.vr *= 0.4;
            landed = true;
          } else {
            l.state = 'rest';
            l.x = l.tx;
            l.vx = l.vy = 0;
          }
        }
        l.el.style.transform = `translate(${(l.x - l.tx).toFixed(1)}px, ${(l.y - l.ty).toFixed(1)}px) rotate(${l.rot.toFixed(3)}rad)`;
      } else if (l.state === 'rest' && l.rot !== 0) {
        l.rot *= Math.pow(0.0005, dt);
        if (Math.abs(l.rot) < 0.004) {
          l.rot = 0;
          l.el.style.transform = '';
        } else l.el.style.transform = `rotate(${l.rot.toFixed(3)}rad)`;
      }
    }
    if (landed) cue.index();
    if (yolk.state === 'fly') {
      yolk.vy += GRAV * dt;
      yolk.x += yolk.vx * dt;
      yolk.y += yolk.vy * dt;
      const ty = E.baseY - E.yr;
      if (yolk.y >= ty) {
        yolk.y = ty;
        yolk.x = E.endX;
        yolk.state = 'rest';
        yolk.squash.x = 0.62;
        yolk.squash.v = 0;
      }
    } else if (yolk.state === 'rest') stepSpring(yolk.squash, 1, dt, 0.22, 0.7);
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.vy += GRAV * 0.5 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt;
      if (d.life <= 0) drops.splice(i, 1);
    }
  }
  function stepEgg(dt) {
    if (phase === 'wait') {
      if (headVisible) {
        t += dt;
        if (t > 0.5) start(false);
      }
      return false;
    }
    if (phase === 'done') {
      if (yolk.state === 'rest' && Math.abs(yolk.squash.x - 1) > 0.002) {
        stepSpring(yolk.squash, 1, dt, 0.22, 0.7);
        return true;
      }
      return false;
    }
    if (!headVisible) {
      if (letters.some((l) => l.state !== 'rest')) show();
      return false;
    }
    t += dt;
    stepSpring(jig, 0, dt, 0.14, 0.35);
    stepAxis(blade, bladeTarget, dt);
    switch (phase) {
      case 'hold':
        stepSpring(lift, 0, dt, 0.7, 1);
        if (t > 0.5 && Math.abs(lift.x) < 1) {
          phase = 'strike';
          t = 0;
          bladeTarget = strikeD();
        }
        break;
      case 'strike':
        if (blade.p >= bladeTarget - 0.5) {
          cue.pawl();
          jig.v = 260;
          bladeTarget = 0;
          phase = 'crack';
          t = 0;
        }
        break;
      case 'crack':
        crackP = Math.min(1, crackP + dt / 0.32);
        if (crackP >= 1 && t > 0.4) {
          phase = 'open';
          t = 0;
          release = 0.12;
        }
        break;
      case 'open':
        stepSpring(gap, E.eggW * 0.42, dt, 0.5, 0.85);
        release -= dt;
        if (release <= 0) {
          if (next < letters.length) {
            releaseLetter(letters[next++]);
            release = 0.048;
          } else if (yolk.state === 'in') releaseYolk();
        }
        stepLetters(dt);
        if (next >= letters.length && yolk.state === 'rest' && letters.every((l) => l.state === 'rest') && t > 1.2) {
          phase = 'away';
          t = 0;
        }
        break;
      case 'away':
        stepLetters(dt);
        stepSpring(lift, -(E.ey + E.eggH * 2.6), dt, 0.6, 1);
        if (t > 1.2) {
          phase = 'done';
          window.clearTimeout(safety);
          show();
          eggG.visible = false;
        }
        break;
    }
    return true;
  }
  function placeEgg() {
    if (!parts.egg) return;
    const { a, b } = parts;
    eggG.position.set(X(E.ex), Y(E.ey) - lift.x / S, 0);
    parts.egg.position.y = -jig.x / S;
    const open = clamp(gap.x / (E.eggW * 0.3), 0, 1);
    parts.halves.forEach((p, i) => {
      const side = i ? 1 : -1;
      p.position.x = side * (a + gap.x / S);
      p.rotation.z = side * 0.6 * open; // tipped open, the broken edge down
    });
    parts.crack.visible = phase === 'crack' || phase === 'strike' || (phase === 'hold' && crackP > 0);
    parts.crack.geometry.setDrawRange(0, Math.floor(parts.crackCount * crackP / 6) * 6);
    parts.fingers.forEach((f, i) => {
      const side = i ? 1 : -1;
      f.position.x = side * (a + (grip.x + gap.x) / S);
    });
    // the wedge: its edge 0.5 b over the shell at rest
    parts.blade.position.y = b * 1.5 - blade.p / S;
    yolkM.visible = yolk.state !== 'in';
    if (yolkM.visible) {
      const sq = yolk.state === 'rest' ? yolk.squash.x : 1;
      const r = E.yr / S;
      yolkM.scale.set(r / Math.sqrt(sq), r * sq, r / Math.sqrt(sq));
      yolkM.position.set(X(yolk.x), Y(yolk.y) - r * (1 - sq), 0.01);
    }
    dropMs.forEach((m, i) => {
      const d = drops[i];
      m.visible = !!d;
      if (!d) return;
      m.position.set(X(d.x), Y(d.y), 0.01);
      m.scale.setScalar(d.r / S);
    });
    M.white.opacity = drops.length ? clamp(drops[0].life / 0.4, 0, 1) * 0.7 : 0;
  }

  /* ---------- the loop ---------- */
  let lastW = -1;
  function frame(dt) {
    if (!ready3d(rb, sb, camB) | !ready3d(rf, sf, camF)) return; // | not ||: both start compiling
    let changed = dirty;
    if (visible || job) {
      stepDrive(dt);
      const w = genevaAngle(alpha) / (TAU / 4);
      const moving = Math.abs(w - lastW) > 1e-6;
      wheelW = clamp(w, 0, N);
      const n = clamp(Math.floor(wheelW + 1e-6), 0, N);
      if (n > fedCount) cue.index();
      if (crankEl.getAttribute('aria-valuenow') !== String(n)) crankEl.setAttribute('aria-valuenow', String(n));
      fedCount = n;
      drawCounter();
      if (moving) {
        lastW = w;
        applyFeed(false);
        changed = true;
      }
      const inked = stepPen(dt, moving);
      if (inked) drawInk();
      if (inked || moving || Math.abs(pen.lift.x - pen.liftT) > 1e-5 || Math.abs(pen.lift.v) > 1e-4) changed = true;
      const px = pen.x;
      const py = pen.y;
      if (px !== frame.px || py !== frame.py) {
        frame.px = px;
        frame.py = py;
        changed = true;
      }
    }
    if (stepEgg(dt)) changed = true;
    if (!changed) return;
    dirty = false;
    if (geneva) {
      geneva.crankG.rotation.z = alpha;
      geneva.wheel.rotation.z = Math.PI / 4 - genevaAngle(alpha);
    }
    poseArm(pen.x, pen.y, pen.lift.x);
    // the arm's shadow falls on the platen and the slip
    catcher.position.set((xl + xr) / 2, (nipW + Y(sl.y0)) / 2, 0.0004);
    catcher.scale.set(xr - xl, Y(sl.y0) - nipW + 0.02, 1);
    placeEgg();
    rb.render(sb, camB);
    rf.render(sf, camF);
  }

  measure();
  new ResizeObserver(() => measure()).observe(section);
  if (document.fonts?.ready) void document.fonts.ready.then(measure);
  {
    const p = park();
    pen.x = p.x;
    pen.y = p.y;
  }
  function finishAll() {
    alpha = drive.p = AMAX;
    wheelW = N;
    fedCount = N;
    noteStrokes.forEach((st, i) => {
      if (!st) return;
      inkDone[i] = st.slice();
      noteDone[i] = true;
    });
    applyFeed(true);
    drawInk();
    show();
    phase = 'done';
    eggG.visible = false;
    dirty = true;
  }
  if (reduce) finishAll();
  addTicker((dt) => frame(Math.min(dt, 0.05)));

  window.__method = { state: () => ({ alpha, wheelW, fedCount, F, job, phase, pen: { ...pen } }) };
  return {
    reset() {
      if (reduce) return;
      alpha = drive.p = A0;
      drive.v = 0;
      manual = 0;
      fedCount = 0;
      lastW = -1;
      wheelW = 0;
      job = null;
      pen.down = false;
      pen.liftT = UP;
      inkDone.forEach((l) => (l.length = 0));
      noteDone.fill(false);
      applyFeed(true);
      drawInk();
      start(true);
      dirty = true;
    },
  };
}
