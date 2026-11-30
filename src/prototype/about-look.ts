// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * "About Shane" in the C3 look: the softened workshop behind the section, which turns light, and the apple peel.
 * The text block is covered by a sheet of apple skin, red with yellow streaks, waxed, a little domed like the
 * side of an apple, with a glint on its wax. A gantry under it carries a peeler on a telescoping arm (from below, so
 * the arm only ever crosses rows still under the skin): once the section is mostly in view the blade runs along
 * each row and back along the next, as the page's peel always did, about nine seconds for the lot, and the skin it
 * cuts comes off as one continuous peel. The peel hangs from the blade in a red corkscrew, cream on the inside,
 * swinging behind the blade as it turns at the row ends, and trails to one heap on the floor. When the last row is
 * cut the gantry parks and the rest of the peel drops onto the heap. "Peel it again" lays a fresh skin.
 * The room is drawn behind the text; the skin, the gantry and the peel in front of it. A point on z = 0 lands on
 * its own section px (S px per metre), as in the "Building now" look. */
import * as THREE from 'https://esm.sh/three@0.170.0';
import { GroundedSkybox } from 'https://esm.sh/three@0.170.0/examples/jsm/objects/GroundedSkybox.js';
import { rbox, brushedMap, grain, loadHDR, ready3d, PANO, SHOP_ROT, PHONE, GPU_DPR, SHADOW } from './hoop-looks';
import { axis, stepAxis, clamp } from '../lib/motor';
import { onVisible } from '../lib/visible';
import { addTicker } from '../lib/loop';

const VIEW_H = 1.5;
const FOV = 28;
const D2R = Math.PI / 180;
const TAU = Math.PI * 2;
const PER_AXIS = 0.3; // metres of hanging corkscrew per metre of peel
const BULGE = 0.07; // m, how far the skin is domed toward you: enough to turn the light like an apple's side
const PEEL_S = 9; // seconds the whole skin takes
const HS = 1.4; // the peeler head, a size up so the yoke and the blade read

/** apple skin: a deep red blush over a yellow ground, broken into fine streaks running stem to calyx, with
 *  a few pale lenticels */
function skinTexture(renderer) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#c9902e';
  x.fillRect(0, 0, 1024, 512);
  // the blush, in broad soft patches
  for (let i = 0; i < 70; i++) {
    const px = Math.random() * 1024;
    const py = Math.random() * 512;
    const r = 60 + Math.random() * 160;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(140, 14, 20, 0.85)');
    g.addColorStop(1, 'rgba(150, 18, 22, 0)');
    x.fillStyle = g;
    // the gradient is fixed to its centre, so move the canvas, not the rectangle, to wrap it round the tile
    for (const dx of [-1024, 0, 1024])
      for (const dy of [-512, 0, 512]) {
        x.save();
        x.translate(dx, dy);
        x.fillRect(px - r, py - r, r * 2, r * 2);
        x.restore();
      }
  }
  // the streaks
  for (let i = 0; i < 650; i++) {
    const px = Math.random() * 1024;
    const py = Math.random() * 512;
    const len = 30 + Math.random() * 140;
    x.strokeStyle = Math.random() < 0.8 ? `rgba(${110 + Math.random() * 40},${10 + Math.random() * 15},${14 + Math.random() * 10},${0.25 + Math.random() * 0.35})` : `rgba(230, 170, 70, ${0.15 + Math.random() * 0.2})`;
    x.lineWidth = 1 + Math.random() * 3;
    const dx = (Math.random() - 0.5) * 6;
    for (const oy of [0, -512]) {
      x.beginPath();
      x.moveTo(px, py + oy);
      x.lineTo(px + dx, py + len + oy);
      x.stroke();
    }
  }
  x.fillStyle = 'rgba(120, 12, 18, 0.35)';
  x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 260; i++) {
    x.fillStyle = `rgba(236, 206, 150, ${0.3 + Math.random() * 0.3})`;
    x.beginPath();
    x.arc(Math.random() * 1024, Math.random() * 512, 0.6 + Math.random() * 0.9, 0, TAU);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

export function mountAboutLook(o) {
  const { section, text, replay } = o;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = () => matchMedia('(max-width: 47.99em)').matches;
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

  const makeRenderer = (canvas) => {
    const r = new THREE.WebGLRenderer({ canvas, antialias: !PHONE, alpha: true });
    r.setPixelRatio(GPU_DPR);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.localClippingEnabled = true;
    return r;
  };
  const rb = makeRenderer(back);
  const rf = makeRenderer(front);
  const sb = new THREE.Scene();
  const sf = new THREE.Scene();
  const camB = new THREE.PerspectiveCamera(FOV, 1, 0.05, 200);
  const camF = new THREE.PerspectiveCamera(FOV, 1, 0.05, 200);
  let dirtyB = true;
  let dirtyF = true;
  for (const [r, s] of [[rb, sb], [rf, sf]]) {
    loadHDR('workshop').then((tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      const pm = new THREE.PMREMGenerator(r);
      s.environment = pm.fromEquirectangular(tex).texture;
      s.environmentRotation.y = -SHOP_ROT;
      tex.dispose();
      pm.dispose();
      dirtyB = dirtyF = true;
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
    sky.rotation.y = SHOP_ROT + 0.35;
    sky.material.fog = false;
    sky.renderOrder = -10;
    sb.add(sky);
    dirtyB = true;
  };
  img.src = PANO('workshop');
  sb.fog = new THREE.Fog(0xd6d2c6, 8, 22);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.86, map: grain(0.03) }));
  floor.rotation.x = -Math.PI / 2;
  sb.add(floor);
  sb.add(new THREE.HemisphereLight(0xffffff, 0x8d8c88, 0.2));
  const keyF = new THREE.DirectionalLight(0xfff4e6, 2.0);
  keyF.castShadow = true;
  keyF.shadow.mapSize.set(SHADOW, SHADOW);
  keyF.shadow.bias = -0.0002;
  keyF.shadow.normalBias = 0.004;
  keyF.shadow.radius = 4;
  const rimF = new THREE.DirectionalLight(0xffffff, 0.5);
  const glint = new THREE.PointLight(0xffffff, 4.5, 0, 2); // a lamp beside the camera: its reflection is the wax's highlight on the dome
  sf.add(keyF, keyF.target, rimF, rimF.target, glint, new THREE.HemisphereLight(0xffffff, 0x8d8c88, 0.25));
  // the floor's shadows, drawn in front so the heap and the corkscrew can shade it; only a band at the bottom
  const floorShade = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.9), new THREE.ShadowMaterial({ opacity: 0.38 }));
  floorShade.rotation.x = -Math.PI / 2;
  floorShade.position.set(0, 0.001, -0.45);
  floorShade.receiveShadow = true;
  sf.add(floorShade);

  /* ---------- materials ---------- */
  const brushed = brushedMap();
  const skinMap = skinTexture(rf);
  const M = {
    alu: new THREE.MeshPhysicalMaterial({ color: 0xcdd0d4, metalness: 1, roughness: 1, roughnessMap: brushed, anisotropy: 0.65 }),
    steel: new THREE.MeshPhysicalMaterial({ color: 0xb7bcc2, metalness: 1, roughness: 0.28, roughnessMap: brushed, anisotropy: 0.4 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1b1c1f, metalness: 0.65, roughness: 0.4 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x1d6fc4, metalness: 0.75, roughness: 0.32 }),
    slot: new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.2, roughness: 0.8 }),
    bolt: new THREE.MeshStandardMaterial({ color: 0xb4b8bd, metalness: 1, roughness: 0.3 }),
    blade: new THREE.MeshStandardMaterial({ color: 0xe2e5e8, metalness: 1, roughness: 0.16 }),
    flesh: new THREE.MeshStandardMaterial({ color: 0xf3e6c4, roughness: 0.7 }),
    fleshBack: new THREE.MeshStandardMaterial({ color: 0xeedfb8, roughness: 0.75, side: THREE.BackSide }),
  };
  const skinMat = (planes) =>
    new THREE.MeshPhysicalMaterial({ map: skinMap, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, sheen: 0.25, sheenColor: 0xffc9a0, clippingPlanes: planes ?? [] }); // waxed
  const peelSkin = skinMat();
  const part = (geo, mat, x, y, z, parent, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    parent.add(m);
    return m;
  };
  const cyl = (r, l, s = 24) => new THREE.CylinderGeometry(r, r, l, s);

  /* ---------- layout ---------- */
  let cw = 1;
  let ch = 1;
  let S = 600;
  const X = (px) => px / S;
  const Y = (py) => VIEW_H - py / S;
  let box = { x: 0, y: 0, w: 1, h: 1 };
  let strip = 30;
  let rowsN = 1;
  let total = 1;
  const skinG = new THREE.Group();
  sf.add(skinG);
  const gantry = new THREE.Group();
  sf.add(gantry);
  let rows = []; // { mesh, plane }
  let carriage = null;
  let quill = null;
  let head = null;
  let cutFace = null;
  let railY = 0;
  let railPx = 0;
  let rod = null; // the arm's inner rod, stretched to reach the blade
  let holder = null; // the head's holder, stretched back to the arm
  let heapX = 0;
  const heapZ = -0.3;
  const zr = BULGE + 0.045; // the gantry's plane, in front of the dome
  const bulge = (x, y) => {
    const u = (x - X(box.x + box.w / 2)) / (X(box.w) / 2 + 0.05);
    const v = (y - Y(box.y + box.h / 2)) / (X(box.h) / 2 + 0.05);
    return BULGE * Math.max(0, 1 - u * u) * Math.max(0, 1 - v * v);
  };

  function measure() {
    const sr = section.getBoundingClientRect();
    // layout box of the text, not its painted one
    let tx = 0;
    let ty = 0;
    for (let e = text; e && e !== section; e = e.offsetParent) {
      tx += e.offsetLeft;
      ty += e.offsetTop;
    }
    cw = Math.max(1, section.offsetWidth);
    ch = Math.max(1, section.offsetHeight);
    void sr;
    S = ch / VIEW_H;
    box = { x: tx - 8, y: ty - 8, w: text.offsetWidth + 16, h: text.offsetHeight + 16 };
    rowsN = Math.max(1, Math.round(box.h / (narrow() ? 38 : 30)));
    strip = box.h / rowsN; // whole rows that end where the text does
    total = rowsN * box.w;
    blade.vmax = total / PEEL_S;
    blade.amax = blade.vmax * 4;
    // the rail runs under the text, clear of "Peel it again"
    const rp = section.querySelector('.about__replay');
    let ry = box.y + box.h + 0.06 * S;
    if (rp && rp.offsetParent) {
      let y = 0;
      for (let e = rp; e && e !== section; e = e.offsetParent) y += e.offsetTop;
      ry = Math.max(ry, y + rp.offsetHeight + 14);
    }
    railPx = Math.min(ry, ch - 0.12 * S);
    for (const [r, c] of [[rb, back], [rf, front]]) r.setSize(cw, ch, false);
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
    keyF.position.set(camX - 1.6, VIEW_H / 2 + 3.2, 2.4);
    keyF.target.position.set(camX, VIEW_H / 2, 0);
    Object.assign(keyF.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 0.5, far: 9 });
    keyF.shadow.camera.updateProjectionMatrix();
    rimF.position.set(camX + 2.5, 2.2, -2);
    rimF.target.position.set(camX, 0.6, 0);
    {
      // the lamp sits where its mirror image, seen from the camera, falls on the skin a little up and left of centre
      const sx = X(box.x + box.w * 0.3) - camX;
      const sy = Y(box.y + box.h * 0.45) - VIEW_H / 2;
      const f = (dist + 2.2) / dist;
      glint.position.set(camX + sx * f, VIEW_H / 2 + sy * f, 2.2);
    }
    heapX = X(box.x + box.w * 0.8);
    floorShade.position.x = camX;
    buildSkin();
    buildGantry();
    dirtyB = dirtyF = true;
  }

  /* ---------- the skin: one strip per row, each cut back by a clipping plane at the blade ---------- */
  function buildSkin() {
    skinG.clear();
    rows = [];
    const x0 = X(box.x);
    const x1 = X(box.x + box.w);
    const nx = 48;
    for (let i = 0; i < rowsN; i++) {
      const yTop = Y(box.y + i * strip);
      const yBot = Y(box.y + (i + 1) * strip);
      const g = new THREE.PlaneGeometry(x1 - x0, yTop - yBot, nx, 2);
      const p = g.attributes.position;
      const uv = g.attributes.uv;
      for (let k = 0; k < p.count; k++) {
        const wx = p.getX(k) + (x0 + x1) / 2;
        const wy = p.getY(k) + (yTop + yBot) / 2;
        p.setZ(k, bulge(wx, wy));
        uv.setXY(k, wx / 0.9, wy / 0.45); // the texture runs about a metre wide
      }
      // the dome's own normals, so the rows shade as one surface
      const nr = g.attributes.normal;
      for (let k = 0; k < p.count; k++) {
        const wx = p.getX(k) + (x0 + x1) / 2;
        const wy = p.getY(k) + (yTop + yBot) / 2;
        const gx = (bulge(wx + 0.001, wy) - bulge(wx - 0.001, wy)) / 0.002;
        const gy = (bulge(wx, wy + 0.001) - bulge(wx, wy - 0.001)) / 0.002;
        const l = Math.hypot(gx, gy, 1);
        nr.setXYZ(k, -gx / l, -gy / l, 1 / l);
      }
      const plane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
      const m = part(g, skinMat([plane]), (x0 + x1) / 2, (yTop + yBot) / 2, 0.002, skinG);
      rows.push({ mesh: m, plane });
    }
    // the cut face at the blade: the skin's thickness and the flesh under it
    cutFace = part(new THREE.BoxGeometry(0.0025, X(strip), 0.004), M.flesh, 0, 0, 0, skinG, false);
  }

  /* ---------- the gantry under the text: rail on legs, carriage, a telescoping arm up to the peeler head ---------- */
  function buildGantry() {
    gantry.clear();
    railY = Y(railPx);
    const L = cw / S + 0.6;
    const cx = cw / S / 2;
    part(rbox(L, 0.04, 0.04, 0.002), M.alu, cx, railY, zr - 0.035, gantry, false);
    for (const dy of [-0.01, 0.01]) part(new THREE.BoxGeometry(L, 0.004, 0.002), M.slot, cx, railY + dy, zr - 0.0145, gantry, false);
    for (const fx of [0.08, 0.92]) {
      const x = (cw / S) * fx;
      part(cyl(0.008, railY, 12), M.steel, x, railY / 2, zr - 0.04, gantry, false); // a leg to the floor
      part(rbox(0.05, 0.03, 0.05, 0.003), M.black, x, railY - 0.035, zr - 0.035, gantry);
      part(rbox(0.06, 0.012, 0.06, 0.003), M.black, x, 0.006, zr - 0.04, gantry, false); // its foot
    }
    carriage = new THREE.Group();
    gantry.add(carriage);
    part(rbox(0.1, 0.09, 0.008, 0.004), M.blue, 0, -0.004, zr - 0.01, carriage); // the carriage plate
    for (const [x, y] of [[-0.035, 0.028], [0.035, 0.028], [-0.035, -0.028], [0.035, -0.028]]) {
      const w = part(cyl(0.011, 0.01, 24), M.black, x, y, zr - 0.02, carriage);
      w.rotation.x = Math.PI / 2;
    }
    part(rbox(0.042, 0.042, 0.04, 0.003), M.black, -0.03, -0.06, zr - 0.005, carriage); // stepper
    part(rbox(0.036, 0.06, 0.036, 0.004), M.black, 0, 0.03, zr + 0.012, carriage); // the arm's outer tube
    gantry.traverse((m) => (m.castShadow = false)); // the rail and its legs would only draw stray lines on the floor
    quill = new THREE.Group(); // origin at the blade
    gantry.add(quill);
    rod = part(cyl(0.007, 1, 16), M.steel, 0, -0.5, zr + 0.012, quill, false); // stretched each frame down to the carriage
    // the peeler head, a Y peeler seen face on: a blue yoke round the trailing side, the slotted blade across the row
    const w = X(strip);
    const tip = w * 0.62;
    head = new THREE.Group();
    quill.add(head);
    holder = part(rbox(0.03, 0.03, 1, 0.004), M.black, -0.016, -tip - 0.024, 0, head); // its depth is stretched back to the arm
    part(rbox(0.011, tip * 2 + 0.011, 0.011, 0.003), M.blue, -0.03, 0, 0.016, head); // the yoke's back
    for (const s of [-1, 1]) part(rbox(0.04, 0.011, 0.011, 0.003), M.blue, -0.012, s * tip, 0.016, head); // its two arms
    const bl = part(rbox(0.026, tip * 2, 0.002, 0.0008), M.blade, 0.004, 0, 0.012, head);
    bl.rotation.y = 0.35; // raked, the edge into the skin
    const slot = part(new THREE.BoxGeometry(0.006, tip * 1.4, 0.001), M.slot, 0.004, 0, 0.0135, head, false);
    slot.rotation.y = 0.35;
    for (const s of [-1, 1]) {
      const pv = part(cyl(0.006, 0.01, 16), M.bolt, 0.004, s * tip, 0.018, head); // the blade's pivots
      pv.rotation.x = Math.PI / 2;
    }
  }

  /* ---------- the peel: a corkscrew from the blade to the floor, and a heap there ---------- */
  const SEG = 36;
  const MAXP = 1400;
  const helixGeo = new THREE.BufferGeometry();
  helixGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXP * 2 * 3), 3));
  helixGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(MAXP * 2 * 3), 3));
  helixGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(MAXP * 2 * 2), 2));
  {
    const idx = [];
    for (let i = 0; i < MAXP - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    helixGeo.setIndex(idx);
  }
  const helixOut = part(helixGeo, peelSkin, 0, 0, 0, sf);
  const helixIn = part(helixGeo, M.fleshBack, 0, 0, 0, sf, false);
  helixOut.frustumCulled = helixIn.frustumCulled = false;
  // the heap: loose rings of peel lying on the floor
  const RING_R = 0.032;
  const ringGeo = (() => {
    const pos = [];
    const nor = [];
    const uv = [];
    const idx = [];
    const n = 40;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const tw = Math.sin(a * 2) * 0.004; // not quite flat
      for (const h of [-0.5, 0.5]) {
        pos.push(c * RING_R, h + tw, s * RING_R);
        nor.push(c, 0, s);
        uv.push(i / n * 3, h + 0.5);
      }
    }
    for (let i = 0; i < n; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); // wound so the red outside is the front face
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  })();
  const MAXR = 260;
  const heapOut = new THREE.InstancedMesh(ringGeo, peelSkin, MAXR);
  const heapIn = new THREE.InstancedMesh(ringGeo, new THREE.MeshStandardMaterial({ color: 0xeedfb8, roughness: 0.75, side: THREE.BackSide }), MAXR);
  for (const h of [heapOut, heapIn]) {
    h.count = 0;
    h.castShadow = true;
    h.receiveShadow = true;
    h.frustumCulled = false;
    sf.add(h);
  }
  const heap = []; // { x, y, z, rx, ry, rz, sx }
  const dummy = new THREE.Object3D();
  const heapTop = () => RING_R * (1.4 + 0.45 * Math.sqrt(heap.length));
  function addRing() {
    // the peel piles up in one place: rings in a mound, standing on edge so their red outsides face you
    const n = heap.length;
    const spread = RING_R * (1.3 + Math.sqrt(n) * 0.32);
    const dx = (Math.random() - 0.5) * 2 * spread;
    const mound = RING_R * 0.45 * Math.sqrt(n) * Math.max(0, 1 - Math.abs(dx) / spread);
    const r = { x: heapX + dx, y: RING_R + mound * (0.5 + Math.random() * 0.5), z: heapZ + (Math.random() - 0.5) * spread * 0.7, rx: (Math.random() - 0.5) * 0.7, ry: (Math.random() - 0.5) * 0.9, rz: Math.PI / 2 + (Math.random() - 0.5) * 0.7, sx: 0.85 + Math.random() * 0.35 };
    heap.push(r);
    dummy.position.set(r.x, r.y, r.z);
    dummy.rotation.set(r.rx, r.ry, r.rz);
    dummy.scale.set(r.sx, X(strip) * 0.9, r.sx);
    dummy.updateMatrix();
    const k = heap.length - 1;
    if (k < MAXR) {
      heapOut.setMatrixAt(k, dummy.matrix);
      heapIn.setMatrixAt(k, dummy.matrix);
      heapOut.count = heapIn.count = k + 1;
      heapOut.instanceMatrix.needsUpdate = heapIn.instanceMatrix.needsUpdate = true;
    }
  }

  /** the corkscrew round a cubic from the blade, forward of the arm, down over the rows still covered and along to the heap */
  const swing = { x: 0, v: 0 };
  function drawHelix(A, len, dropped) {
    const w = X(strip) * 0.92;
    const pitch = w * 1.35;
    const r = 0.03;
    // where the axis ends: hanging free, or on the heap behind the text
    const floorY = 0.012;
    const reach = A.y - floorY;
    const axisLen = len * PER_AXIS;
    const zf = zr + 0.06; // in front of the arm
    let P;
    if (axisLen < reach + 0.25) {
      const d = Math.min(axisLen, reach);
      const bx = A.x + swing.x * Math.min(1, d / 0.6);
      P = [new THREE.Vector3(A.x, A.y, A.z), new THREE.Vector3(A.x, A.y - d * 0.4, zf), new THREE.Vector3(bx, A.y - d * 0.75, zf), new THREE.Vector3(bx, A.y - d, zf - 0.01)];
    } else {
      const bx = A.x + swing.x;
      P = [new THREE.Vector3(A.x, A.y, A.z), new THREE.Vector3(A.x, Math.max(floorY + 0.1, Math.min(A.y - 0.05, railY - 0.06)), zf + 0.01), new THREE.Vector3(heapX + (bx - heapX) * 0.3, floorY + 0.12, zr), new THREE.Vector3(heapX, heapTop(), heapZ)];
    }
    const curve = new THREE.CubicBezierCurve3(...P);
    const cl = curve.getLength();
    const turns = cl / pitch;
    const n = Math.min(MAXP, Math.max(2, Math.ceil(turns * SEG)));
    const pos = helixGeo.attributes.position.array;
    const nor = helixGeo.attributes.normal.array;
    const uv = helixGeo.attributes.uv.array;
    const up = new THREE.Vector3(0, 0, 1);
    const T = new THREE.Vector3();
    const Nn = new THREE.Vector3();
    const B = new THREE.Vector3();
    const p = new THREE.Vector3();
    const off = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      curve.getPointAt(u, p);
      curve.getTangentAt(u, T);
      Nn.crossVectors(T, up).normalize();
      if (Nn.lengthSq() < 0.5) Nn.set(1, 0, 0);
      B.crossVectors(Nn, T).normalize();
      const th = u * turns * TAU + phase;
      const rr = r * Math.min(1, u * 12 + 0.15); // it leaves the blade flat and opens into the coil
      off.copy(Nn).multiplyScalar(Math.cos(th)).addScaledVector(B, Math.sin(th));
      for (let e = 0; e < 2; e++) {
        const k = (i * 2 + e) * 3;
        const h = (e - 0.5) * w;
        pos[k] = p.x + off.x * rr + T.x * h;
        pos[k + 1] = p.y + off.y * rr + T.y * h;
        pos[k + 2] = p.z + off.z * rr + T.z * h;
        nor[k] = off.x;
        nor[k + 1] = off.y;
        nor[k + 2] = off.z;
        uv[(i * 2 + e) * 2] = (u * cl) / 0.3;
        uv[(i * 2 + e) * 2 + 1] = e;
      }
    }
    helixGeo.setDrawRange(0, (n - 1) * 6);
    helixGeo.attributes.position.needsUpdate = helixGeo.attributes.normal.needsUpdate = helixGeo.attributes.uv.needsUpdate = true;
    helixOut.visible = helixIn.visible = !dropped && len > 0.01;
    return P[3];
  }

  /* ---------- the path, as the page's peel: rows back and forth ---------- */
  function at(s) {
    const row = clamp(Math.floor(s / box.w), 0, rowsN - 1);
    const u = s - row * box.w;
    const dir = row % 2 === 0 ? 1 : -1;
    const x = dir > 0 ? box.x + u : box.x + box.w - u;
    const y = box.y + row * strip + strip / 2;
    return { x, y, dir, row, u };
  }

  /* ---------- the loop ---------- */
  const blade = axis(0, 4200, 26000); // px along the path
  let visible = false;
  onVisible(section, (v) => (visible = v), 0.01);
  // the peeler starts only when the section is mostly in view (or fills most of the screen), not while it scrolls in
  let go = false;
  new IntersectionObserver(
    (es) => {
      for (const e of es) if (e.intersectionRatio >= 0.7 || e.intersectionRect.height >= innerHeight * 0.7) go = true;
    },
    { threshold: [0, 0.25, 0.5, 0.7, 0.85, 1] },
  ).observe(section);
  let phase = 0;
  let lastX = 0;
  let heaped = 0; // metres of peel on the floor
  let done = false;
  let dropT = 0;
  const park = axis(0, 2.5, 8);
  function apply(s) {
    const p = at(s);
    rows.forEach((r, i) => {
      if (i < p.row || (done && s >= total - 1)) {
        r.mesh.visible = false;
        return;
      }
      r.mesh.visible = true;
      if (i > p.row) {
        r.plane.normal.set(1, 0, 0);
        r.plane.constant = 10; // keep all
        return;
      }
      // the current row: keep the skin ahead of the blade
      const wx = X(p.x);
      if (p.dir > 0) {
        r.plane.normal.set(1, 0, 0);
        r.plane.constant = -wx;
      } else {
        r.plane.normal.set(-1, 0, 0);
        r.plane.constant = wx;
      }
    });
    const by = Y(p.y);
    const bx = X(p.x);
    cutFace.visible = !done && s > 0 && s < total - 1;
    cutFace.position.set(bx, by, bulge(bx, by) + 0.002);
    return p;
  }
  function frame(dt) {
    if (!ready3d(rb, sb, camB) | !ready3d(rf, sf, camF)) return; // | not ||: both start compiling
    let movedF = false;
    if (visible || done) {
      const before = blade.p;
      if (!done && go) stepAxis(blade, total, dt); // once it starts, the whole skin in about PEEL_S seconds
      const s = clamp(blade.p, 0, total);
      const p = apply(s);
      // the head: the quill follows the row, the carriage the blade
      let bx = X(p.x);
      let by = Y(p.y);
      if (s >= total - 1 && !done) {
        done = true;
        dropT = 0;
        park.p = 0;
      }
      if (done) {
        stepAxis(park, 1, dt);
        bx = X(p.x) + (X(cw) + 0.3 - X(p.x)) * park.p;
        by = by + (railY + 0.1 - by) * Math.min(1, park.p * 1.6); // down to the rail
        dropT += dt;
      }
      carriage.position.set(bx, railY, 0);
      quill.position.set(bx, by, 0);
      head.rotation.z = 0;
      head.scale.set(p.dir * HS, HS, HS);
      // the head rides the dome; the arm reaches up from the carriage to its holder
      const hz = bulge(bx, by);
      head.position.z = hz;
      holder.scale.z = Math.max(0.01, zr + 0.012 - hz) / HS;
      holder.position.z = holder.scale.z / 2;
      const top = (X(strip) * 0.62 + 0.024) * HS;
      const reach = Math.max(0.01, by - top - railY);
      rod.scale.y = reach;
      rod.position.y = -top - reach / 2;
      // the corkscrew swings behind as the blade moves, and turns as more comes off
      const vx = (bx - lastX) / Math.max(dt, 1e-3);
      lastX = bx;
      swing.v += (-vx * 0.06 - swing.x * 22 - swing.v * 3.2) * dt;
      swing.x += swing.v * dt;
      swing.x = clamp(swing.x, -0.3, 0.3);
      const len = X(s);
      phase = -len / (TAU * 0.03) * 0.25;
      const A = { x: X(p.x) - p.dir * 0.012, y: by, z: bulge(X(p.x), by) + 0.008 };
      const hangCap = (A.y + 0.4) / PER_AXIS;
      if (!done) {
        const onFloor = Math.max(0, len - hangCap);
        drawHelix(A, Math.min(len, hangCap), false);
        while (heaped + TAU * RING_R < onFloor) {
          heaped += TAU * RING_R;
          addRing();
        }
      } else if (dropT < 0.6) {
        // the last of the peel falls onto the heap
        drawHelix({ x: A.x, y: Math.max(0.03, A.y - dropT * dropT * 6), z: A.z }, Math.min(len - heaped, hangCap), false);
        while (heaped + TAU * RING_R < len) {
          heaped += TAU * RING_R;
          addRing();
        }
      } else drawHelix(A, 0, true);
      movedF = Math.abs(blade.p - before) > 0.01 || Math.abs(swing.v) > 1e-3 || (done && (park.p < 1 || dropT < 0.8));
    }
    if (movedF) dirtyF = true;
    if (dirtyB) {
      rb.render(sb, camB);
      dirtyB = false;
    }
    if (dirtyF) {
      rf.render(sf, camF);
      dirtyF = false;
    }
  }

  measure();
  new ResizeObserver(() => measure()).observe(section);
  if (document.fonts?.ready) void document.fonts.ready.then(measure);
  if (still) {
    skinG.visible = false;
    gantry.visible = false;
    helixOut.visible = helixIn.visible = false;
  } else addTicker((dt) => frame(Math.min(dt, 0.05)));

  window.__about = { state: () => ({ s: blade.p, total, done, heap: heap.length }) };
  return {
    reset() {
      if (still) return;
      blade.p = blade.v = 0;
      done = false;
      park.p = park.v = 0;
      heaped = 0;
      heap.length = 0;
      heapOut.count = heapIn.count = 0;
      swing.x = swing.v = 0;
      dirtyF = true;
    },
  };
}
