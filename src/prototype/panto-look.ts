// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The signature pantograph in the C3 look: a real engraving pantograph lying on a maple workbench, the camera
 * looking down on it from the front. Four flat bars make the parallelogram, the two long ones black anodised and
 * the two short ones bright aluminium, stacked in two layers so they pass over each other, with a bronze bushing
 * and a cap screw at every pivot. The fixed pivot is a post on a plate strapped down to the bench, and a ball
 * caster carries the far elbow. A stylus with a red knob runs over a small white pad with a grid; at the big end a
 * diamond drag pen scratches the blue anodised aluminium plate k times larger, and every cut is bright bare
 * aluminium in the blue. The logic is today's (src/mechanisms/pantograph.ts), in its own canvas px laid flat on
 * the bench: the same linkage solve, pad, demo that signs the channel's name in single-stroke letters, and sign,
 * clear and keep. The engraving is drawn into a canvas that is the plate's texture, and keep() exports that
 * canvas with the corner mark. The pointer is cast onto the pad's plane, so you draw where the pad is on screen. */
import './panto-look.css';
import { mountBay } from './bay';
import { capture } from '../lib/pointer';
import { narrow, reducedMotion } from '../lib/visible';
import { strokesFor, textWidth } from '../mechanisms/strokefont';

const D2R = Math.PI / 180;
const BAR = 0.28; // metres from pivot to pivot along each side of the rhombus
const TOP = 0.86; // the bench top
const TB = 0.006; // bar thickness
const L0 = 0.045; // the lower layer of bars, above the bench
const L1 = L0 + TB + 0.002; // the upper layer: a bronze washer between them
const PLATE_TOP = 0.014;
const PAD_TOP = 0.0095;
const R = 2; // plate texture px per layout px
const RP = 3; // pad texture px per layout px

export function mountPantoLook({ section, canvas: cv }) {
  const bay = mountBay(section, { skyTurn: 0.35 });
  const { THREE, scene, cam, M, part, cyl, rbox, key } = bay;
  const still = reducedMotion();
  const fig = cv.parentElement;
  const tag = fig.querySelector('.idea__tag--pad');
  fig.classList.add('panto3d');
  // a little more sun and a little less sky than the frontal bays, so the bars' shadows read on the bench
  key.intensity = 2.7;
  scene.environmentIntensity = 0.8;

  /* ---------- materials ---------- */
  const canvas2 = (w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  };
  const woodTex = (() => {
    // a maple butcher block: strips along the bench, each its own tone, glue lines and a little grain
    const c = canvas2(1024, 512);
    const x = c.getContext('2d');
    const tones = ['#dcbd90', '#e4c9a0', '#d4b286', '#dab98c', '#e7cfa8', '#cfab7e'];
    for (let y = 0; y < 512; ) {
      const h = 22 + Math.random() * 20;
      x.fillStyle = tones[Math.floor(Math.random() * tones.length)];
      x.fillRect(0, y, 1024, h);
      for (let i = 0; i < 12; i++) {
        x.strokeStyle = `rgba(120,78,38,${0.04 + Math.random() * 0.07})`;
        x.lineWidth = 0.6 + Math.random() * 1.3;
        const gy = y + Math.random() * h;
        x.beginPath();
        x.moveTo(0, gy);
        for (let v = 0; v <= 1024; v += 64) x.lineTo(v, gy + Math.sin(v * 0.012 + i) * 1.4 + (Math.random() - 0.5));
        x.stroke();
      }
      // the strips are shorter than the bench: a butt joint here and there
      x.fillStyle = 'rgba(90,58,28,0.25)';
      x.fillRect(Math.random() * 1024, y, 1.2, h);
      x.fillStyle = 'rgba(90,58,28,0.2)';
      x.fillRect(0, y, 1024, 1);
      y += h;
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  })();
  const wood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.6 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0xb37a3a, metalness: 1, roughness: 0.32 });
  const anodEdge = new THREE.MeshStandardMaterial({ color: 0x1d6fc4, metalness: 0.6, roughness: 0.34 });
  const anodBlack = new THREE.MeshStandardMaterial({ color: 0x1c1d21, metalness: 0.55, roughness: 0.36 });
  const knob = new THREE.MeshStandardMaterial({ color: 0xd9281e, metalness: 0.45, roughness: 0.32 });
  const carbide = new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: 1, roughness: 0.2 });
  const powder = new THREE.MeshStandardMaterial({ color: 0x2a2c30, metalness: 0.2, roughness: 0.55 });
  const plateMat = new THREE.MeshStandardMaterial({ metalness: 0.5, roughness: 0.36 });
  const padMat = new THREE.MeshStandardMaterial({ roughness: 0.88 });

  /* ---------- today's layout, in its own canvas px, laid flat on the bench (y down the canvas = toward you) ---------- */
  let k = 3;
  let Wv = 1000;
  let Hv = 470;
  let s = 100;
  let u = 0.001; // metres per layout px
  let O = { x: 0, y: 0 };
  let pad = { x: 0, y: 0, w: 10, h: 10 };
  let plate = { x: 0, y: 0, w: 10, h: 10 };
  const tracer = { x: 0, y: 0, down: false };
  let last = null;
  let userDrawing = false;
  let lastUser = -1e9;
  let demo = null;
  let demoText;
  const root = new THREE.Group();
  scene.add(root);
  const wx = (px) => (px - Wv / 2) * u;
  const wz = (py) => (py - Hv / 2) * u;

  function solve(bx, by) {
    // parallelogram D-A-B-C with B the tracer; O on the line D->A beyond A, Q on the line D->C beyond C
    const alpha = 1 / (k - 1);
    const wx_ = O.x - bx;
    const wy_ = O.y - by;
    const wl = Math.hypot(wx_, wy_);
    if (wl < 1) return null;
    const rhs = (alpha * alpha * s * s + wl * wl - s * s) / (2 * alpha);
    const c = rhs / (s * wl);
    if (c < -1 || c > 1) return null;
    const phi = Math.atan2(wy_, wx_);
    const theta = phi - Math.acos(c);
    const ux = s * Math.cos(theta);
    const uy = s * Math.sin(theta);
    const vx = alpha * ux - wx_;
    const vy = alpha * uy - wy_;
    return { A: [bx - vx, by - vy], C: [bx - ux, by - uy], D: [bx - ux - vx, by - uy - vy], Q: [O.x + k * (bx - O.x), O.y + k * (by - O.y)] };
  }

  /* ---------- the plate's texture: blue anodise, and the cuts in bare aluminium ---------- */
  let baseC = canvas2(1, 1);
  let cutsC = canvas2(1, 1);
  let plateC = canvas2(1, 1);
  let padC = canvas2(1, 1);
  let plateTex = null;
  let padTex = null;
  let texDirty = true; // true: the whole plate; [x0, y0, x1, y1] in its px: only round the new cuts
  const cutW = () => Math.max(2, s * 0.022);
  function makeTextures() {
    const pw = plate.w * R;
    const ph = plate.h * R;
    baseC = canvas2(pw, ph);
    cutsC = canvas2(pw, ph);
    plateC = canvas2(pw, ph);
    padC = canvas2(pad.w * RP, pad.h * RP);
    const x = baseC.getContext('2d');
    // a satin dyed oxide over brushed metal: the chapter's blue, a faint grain along the plate
    x.fillStyle = '#1f6dc2';
    x.fillRect(0, 0, baseC.width, baseC.height);
    for (let i = 0; i < baseC.height; i++) {
      x.fillStyle = Math.random() < 0.5 ? `rgba(255,255,255,${Math.random() * 0.04})` : `rgba(0,18,50,${Math.random() * 0.05})`;
      x.fillRect(0, i, baseC.width, 1);
    }
    plateTex?.dispose();
    padTex?.dispose();
    plateTex = new THREE.CanvasTexture(plateC);
    plateTex.colorSpace = THREE.SRGBColorSpace;
    plateTex.anisotropy = 8;
    padTex = new THREE.CanvasTexture(padC);
    padTex.colorSpace = THREE.SRGBColorSpace;
    padTex.anisotropy = 8;
    plateMat.map = plateTex;
    padMat.map = padTex;
    plateMat.needsUpdate = padMat.needsUpdate = true;
    padBase();
    texDirty = true;
  }
  function padBase() {
    const x = padC.getContext('2d');
    const w = padC.width;
    const h = padC.height;
    x.fillStyle = '#f7f7f3';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#c3d2de';
    x.lineWidth = 1.4;
    for (let i = 1; i < 12; i++) {
      x.beginPath();
      x.moveTo((w * i) / 12, 0);
      x.lineTo((w * i) / 12, h);
      x.moveTo(0, (h * i) / 12);
      x.lineTo(w, (h * i) / 12);
      x.stroke();
    }
    x.strokeStyle = '#8fa6b8';
    x.lineWidth = 2.5;
    x.strokeRect(1.5, 1.5, w - 3, h - 3);
  }
  const seg = (c, x0, y0, x1, y1, lw, col) => {
    const x = c.getContext('2d');
    x.strokeStyle = col;
    x.lineWidth = lw;
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(x0, y0);
    x.lineTo(x1, y1);
    x.stroke();
  };
  // speed: uploading both whole pictures for every cut held frames of the engraving to 50 ms; only what changed goes up.
  // three.js still uploads the whole picture here if its context has none yet
  const patchTex = new THREE.CanvasTexture(canvas2(1, 1));
  const corner = new THREE.Vector2();
  const send = (tex, c, f) => {
    const x0 = Math.max(0, Math.floor(texDirty[0] * f));
    const y0 = Math.max(0, Math.floor(texDirty[1] * f));
    const w = Math.min(c.width, Math.ceil(texDirty[2] * f)) - x0;
    const h = Math.min(c.height, Math.ceil(texDirty[3] * f)) - y0;
    if (w < 1 || h < 1) return; // the pen is off the plate
    const p = patchTex.image;
    p.width = w;
    p.height = h;
    p.getContext('2d').drawImage(c, -x0, -y0);
    bay.renderer.copyTextureToTexture(patchTex, tex, null, corner.set(x0, c.height - y0 - h)); // a texture counts rows from below
  };
  function compose() {
    const x = plateC.getContext('2d');
    x.save();
    if (texDirty !== true) {
      const [x0, y0, x1, y1] = texDirty;
      x.beginPath();
      x.rect(x0, y0, x1 - x0, y1 - y0);
      x.clip();
    }
    x.drawImage(baseC, 0, 0);
    // a cut is a groove: its far wall in shadow, its floor bare and bright
    x.shadowColor = 'rgba(2,16,40,0.9)';
    x.shadowBlur = 1.6 * R;
    x.shadowOffsetX = 0.4 * R;
    x.shadowOffsetY = -0.8 * R;
    x.drawImage(cutsC, 0, 0);
    x.restore();
    if (texDirty === true) {
      if (plateTex) plateTex.needsUpdate = true;
      if (padTex) padTex.needsUpdate = true;
    } else {
      send(plateTex, plateC, 1);
      send(padTex, padC, RP / (R * k));
    }
    texDirty = false;
  }

  const engrave = (x, y, pen) => {
    // the pen's mark on the plate, in plate coordinates, k times the tracer's move; the pad shows the hand faintly
    const px = O.x + k * (x - O.x) - plate.x;
    const py = O.y + k * (y - O.y) - plate.y;
    if (pen && last) {
      seg(cutsC, last.x * R, last.y * R, px * R, py * R, cutW() * R, '#eef2f5');
      seg(padC, (last.x / k) * RP, (last.y / k) * RP, (px / k) * RP, (py / k) * RP, Math.max(1.6, (cutW() / k) * RP * 1.1), 'rgba(64,72,86,0.78)');
      if (texDirty !== true) {
        const m = (cutW() / 2 + 4) * R; // half a cut and the reach of its shadow
        const [x0, y0, x1, y1] = texDirty || [1e9, 1e9, -1e9, -1e9];
        texDirty = [Math.floor(Math.min(x0, last.x * R - m, px * R - m)), Math.floor(Math.min(y0, last.y * R - m, py * R - m)), Math.ceil(Math.max(x1, last.x * R + m, px * R + m)), Math.ceil(Math.max(y1, last.y * R + m, py * R + m))];
      }
    }
    last = pen ? { x: px, y: py } : null;
  };

  /* ---------- the bench and the machine, rebuilt when k changes ---------- */
  let rig = null;
  const J = {}; // the moving joints and bars
  function barGeo(len, w, holes) {
    const r = w / 2;
    const sh = new THREE.Shape();
    sh.moveTo(0, -r);
    sh.lineTo(len, -r);
    sh.absarc(len, 0, r, -Math.PI / 2, Math.PI / 2, false);
    sh.lineTo(0, r);
    sh.absarc(0, 0, r, Math.PI / 2, Math.PI * 1.5, false);
    for (const hx of holes) {
      const h = new THREE.Path();
      h.absarc(hx, 0, 0.0042, 0, Math.PI * 2, true);
      sh.holes.push(h);
    }
    const b = 0.0008;
    const g = new THREE.ExtrudeGeometry(sh, { depth: TB - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 18 });
    g.rotateX(-Math.PI / 2); // flat on the bench, the thickness up
    g.translate(0, b, 0);
    return g;
  }
  const hex = (r, h) => new THREE.CylinderGeometry(r, r, h, 6);
  /** a pivot: a cap screw through both layers, a bronze washer between them, a nut under */
  function pivot(parent, lower = true, upper = true) {
    const g = new THREE.Group();
    parent.add(g);
    const top = (upper ? L1 : L0) + TB;
    part(cyl(0.0068, 0.0045, 20), M.bolt, 0, top + 0.00225, 0, g);
    part(hex(0.0032, 0.0012), M.slot, 0, top + 0.0045, 0, g, false);
    if (lower && upper) part(cyl(0.0078, 0.002, 20), bronze, 0, L0 + TB + 0.001, 0, g);
    if (lower) part(hex(0.0066, 0.004), M.bolt, 0, L0 - 0.002, 0, g);
    return g;
  }
  function buildRig() {
    if (rig) {
      root.remove(rig);
      rig.traverse((m) => m.geometry?.dispose());
    }
    rig = new THREE.Group();
    rig.position.y = TOP;
    root.add(rig);
    /* the bench: a maple butcher block on a black steel frame, big enough for everywhere the bars reach */
    machineBox();
    const bx0 = box.x0 - 0.16;
    const bx1 = box.x1 + 0.2;
    const bz0 = box.z0 - 0.09;
    const bz1 = box.z1 + 0.14;
    const bw = bx1 - bx0;
    const bd = bz1 - bz0;
    const bench = new THREE.Group();
    bench.position.set((bx0 + bx1) / 2, 0, (bz0 + bz1) / 2);
    rig.add(bench);
    part(new THREE.BoxGeometry(bw, 0.045, bd), wood, 0, -0.0225, 0, bench);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) part(rbox(0.05, TOP - 0.045, 0.05, 0.004), powder, sx * (bw / 2 - 0.07), -0.045 - (TOP - 0.045) / 2, sz * (bd / 2 - 0.07), bench);
    for (const sz of [-1, 1]) part(rbox(bw - 0.14, 0.06, 0.03, 0.004), powder, 0, -0.08, sz * (bd / 2 - 0.07), bench);
    for (const sx of [-1, 1]) part(rbox(0.03, 0.06, bd - 0.14, 0.004), powder, sx * (bw / 2 - 0.07), -0.08, 0, bench);
    part(new THREE.BoxGeometry(bw - 0.12, 0.02, bd - 0.12), wood, 0, -TOP + 0.16, 0, bench); // the shelf
    /* the plate: on a black fixture, held by a cap screw at each corner, as today */
    const pcx = wx(plate.x + plate.w / 2);
    const pcz = wz(plate.y + plate.h / 2);
    const pw = plate.w * u;
    const ph = plate.h * u;
    part(rbox(pw + 0.05, 0.01, ph + 0.05, 0.003), anodBlack, pcx, 0.005, pcz, rig);
    part(rbox(pw, 0.004, ph, 0.0012), anodEdge, pcx, 0.012, pcz, rig);
    const pTop = part(new THREE.PlaneGeometry(pw, ph), plateMat, pcx, PLATE_TOP + 0.0002, pcz, rig, false);
    pTop.rotation.x = -Math.PI / 2;
    pTop.receiveShadow = true;
    for (const [cx, cz] of [[10, 10], [plate.w - 10, 10], [10, plate.h - 10], [plate.w - 10, plate.h - 10]]) {
      part(cyl(0.0065, 0.004, 20), M.bolt, wx(plate.x + cx), PLATE_TOP + 0.002, wz(plate.y + cz), rig);
      part(hex(0.003, 0.001), M.slot, wx(plate.x + cx), PLATE_TOP + 0.0042, wz(plate.y + cz), rig, false);
    }
    // the fixture's own screws into the bench, outside the plate
    for (const [cx, cz] of [[-0.018, -0.018], [pw + 0.018, -0.018], [-0.018, ph + 0.018], [pw + 0.018, ph + 0.018]]) part(cyl(0.005, 0.003, 16), M.bolt, wx(plate.x) + cx, 0.0115, wz(plate.y) + cz, rig);
    /* the pad: a white sheet with a grid in an aluminium tray, two clips at the back */
    const qcx = wx(pad.x + pad.w / 2);
    const qcz = wz(pad.y + pad.h / 2);
    part(rbox(pad.w * u + 0.026, 0.008, pad.h * u + 0.026, 0.002), M.alu, qcx, 0.004, qcz, rig);
    const sheet = part(new THREE.PlaneGeometry(pad.w * u, pad.h * u), padMat, qcx, PAD_TOP, qcz, rig, false);
    sheet.rotation.x = -Math.PI / 2;
    sheet.receiveShadow = true;
    for (const sx of [-0.3, 0.3]) part(rbox(0.022, 0.004, 0.016, 0.0015), M.black, qcx + sx * pad.w * u, PAD_TOP + 0.002, wz(pad.y) + 0.002, rig);
    /* the fixed pivot: a post on a plate, a strap clamp over its end and two cap screws into the bench */
    const ox = wx(O.x);
    const oz = wz(O.y);
    part(rbox(0.11, 0.012, 0.08, 0.002), anodBlack, ox - 0.01, 0.006, oz, rig);
    part(cyl(0.015, L0 - 0.012, 28), M.alu, ox, 0.012 + (L0 - 0.012) / 2, oz, rig);
    for (const sz of [-1, 1]) part(cyl(0.0052, 0.004, 16), M.bolt, ox + 0.03, 0.014, oz + sz * 0.026, rig);
    part(rbox(0.026, 0.01, 0.07, 0.002), M.steel, ox - 0.055, 0.017, oz, rig); // the strap
    part(cyl(0.004, 0.045, 12), M.steel, ox - 0.058, 0.03, oz, rig); // its stud
    part(hex(0.008, 0.006), M.bolt, ox - 0.058, 0.025, oz, rig); // and the flange nut
    pivot(rig, true, false).position.set(ox, 0, oz);
    /* the bars: the long ones black anodised, the short ones bright; one layer each way at every pivot */
    const bwid = 0.024;
    const alpha = 1 / (k - 1);
    const m = (geo, mat, level) => {
      const g = new THREE.Group();
      g.position.y = level;
      rig.add(g);
      part(geo, mat, 0, 0, 0, g);
      return g;
    };
    J.bar1 = m(barGeo((1 + alpha) * s * u, bwid, [0, alpha * s * u, (1 + alpha) * s * u]), anodBlack, L0); // O-A-D
    J.bar2 = m(barGeo(k * s * u, bwid, [0, s * u, k * s * u]), anodBlack, L1); // D-C-Q
    J.bar3 = m(barGeo(s * u, bwid * 0.85, [0, s * u]), M.alu, L1); // A-B
    J.bar4 = m(barGeo(s * u, bwid * 0.85, [0, s * u]), M.alu, L0); // C-B
    J.A = pivot(rig);
    J.C = pivot(rig);
    J.D = pivot(rig);
    // a ball caster under the far elbow carries the bars' weight on the bench
    part(cyl(0.0105, L0 - 0.01, 20), M.black, 0, 0.01 + (L0 - 0.01) / 2, 0, J.D);
    part(new THREE.SphereGeometry(0.0075, 16, 12), M.steel, 0, 0.0075, 0, J.D);
    /* the stylus at B: a steel rod through the joint, a grip, a red knob to hold */
    J.B = pivot(rig);
    J.stylus = new THREE.Group();
    J.B.add(J.stylus);
    part(cyl(0.0028, 0.09, 12), M.steel, 0, PAD_TOP + 0.004 + 0.045, 0, J.stylus);
    part(new THREE.ConeGeometry(0.0028, 0.006, 12).rotateX(Math.PI), M.steel, 0, PAD_TOP + 0.003, 0, J.stylus);
    part(cyl(0.0078, 0.03, 24), M.alu, 0, L1 + TB + 0.026, 0, J.stylus);
    part(new THREE.SphereGeometry(0.0098, 20, 14), knob, 0, L1 + TB + 0.046, 0, J.stylus);
    /* the pen at Q: a diamond drag engraver in a clamp on bar 2's end; its diamond scratches through the anodise
       to the bright metal, which is how a plate like this is engraved. A spring cap on top, a knurled body, a lock ring. */
    J.Q = new THREE.Group();
    rig.add(J.Q);
    part(cyl(0.02, TB + 0.008, 32), M.alu, 0, L1 + TB / 2, 0, J.Q);
    part(cyl(0.004, 0.014, 10), M.bolt, 0.02, L1 + TB / 2, 0, J.Q).rotation.z = Math.PI / 2; // the clamp's screw
    J.pen = new THREE.Group();
    J.Q.add(J.pen);
    part(cyl(0.0125, 0.075, 32), M.alu, 0, 0.0725, 0, J.pen);
    for (let i = 0; i < 6; i++) part(new THREE.TorusGeometry(0.0126, 0.0009, 6, 28).rotateX(Math.PI / 2), M.slot, 0, 0.082 + i * 0.0035, 0, J.pen, false); // the knurl
    part(cyl(0.0135, 0.02, 32), anodBlack, 0, 0.12, 0, J.pen); // the spring cap
    part(cyl(0.0095, 0.004, 24), M.alu, 0, 0.1315, 0, J.pen);
    part(cyl(0.014, 0.005, 32), bronze, 0, 0.0365, 0, J.pen); // the lock ring
    part(cyl(0.0035, 0.02, 12), M.steel, 0, 0.024, 0, J.pen); // the shank
    part(new THREE.ConeGeometry(0.0035, 0.008, 12).rotateX(Math.PI), carbide, 0, PLATE_TOP + 0.004, 0, J.pen); // and the diamond
    rig.updateMatrixWorld(true);
  }

  /* ---------- layout ---------- */
  function layout() {
    k = narrow() ? 2 : 3;
    Wv = k === 3 ? 1000 : 700;
    Hv = k === 3 ? 470 : 480;
    const margin = 24;
    // as today: O on the left, the pad about a bar-length to its right, the plate k times as far out. Today's
    // phone layout (k = 2) laid the pad half under the plate; on a bench they cannot overlap, so there the pad is
    // a little smaller and further out, a pad's width plus a gap clear of the plate
    s = Math.min((Wv - 2 * margin) / (k + 1.5), (Hv - 2 * margin) / 2.1);
    O = { x: margin + s * 0.25, y: Hv * 0.5 };
    const padSide = s * (k === 3 ? 0.62 : 0.7);
    const padAt = k === 3 ? s : padSide * 1.5 + s * 0.15;
    pad = { x: O.x + padAt - padSide / 2, y: O.y - padSide / 2, w: padSide, h: padSide };
    plate = { x: O.x + k * (pad.x - O.x), y: O.y + k * (pad.y - O.y), w: padSide * k, h: padSide * k };
    u = BAR / s;
    tracer.x = pad.x + pad.w / 2;
    tracer.y = pad.y + pad.h / 2;
    last = null;
    makeTextures();
    buildRig();
  }

  /* ---------- the camera: down onto the bench, the machine in the canvas's box ---------- */
  const v3 = new THREE.Vector3();
  const box = { x0: 0, x1: 0, z0: 0, z1: 0 };
  function machineBox() {
    let zmin = wz(plate.y);
    for (const [px, py] of [[pad.x, pad.y], [pad.x + pad.w, pad.y], [pad.x, pad.y + pad.h], [pad.x + pad.w, pad.y + pad.h], [pad.x + pad.w / 2, pad.y + pad.h / 2]]) {
      const sol = solve(px, py);
      if (sol) zmin = Math.min(zmin, wz(sol.D[1]));
    }
    box.x0 = wx(O.x) - 0.075;
    box.x1 = wx(plate.x + plate.w) + 0.03;
    box.z0 = zmin - 0.03;
    box.z1 = wz(plate.y + plate.h) + 0.03;
  }
  function frame() {
    const { cw, ch } = bay;
    root.position.set(bay.X(cw / 2), 0, 0);
    root.updateMatrixWorld(true);
    machineBox();
    const r = bay.rect(cv);
    const th = (r.w / r.h > 1.5 ? 42 : 54) * D2R; // a wide box gets a lower look, so the bench's depth does not decide the size
    const c = new THREE.Vector3(root.position.x + (box.x0 + box.x1) / 2, TOP + 0.03, (box.z0 + box.z1) / 2);
    const pts = [];
    for (const x of [box.x0, box.x1]) for (const z of [box.z0, box.z1]) for (const y of [TOP, TOP + 0.12]) pts.push(new THREE.Vector3(root.position.x + x, y, z));
    let d = 2.4;
    let ext = null;
    for (let i = 0; i < 5; i++) {
      cam.clearViewOffset();
      cam.aspect = cw / ch;
      cam.position.set(c.x, c.y + d * Math.sin(th), c.z + d * Math.cos(th));
      cam.lookAt(c);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      ext = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
      for (const p of pts) {
        v3.copy(p).project(cam);
        const sx = (v3.x * cw) / 2;
        const sy = (-v3.y * ch) / 2;
        ext.x0 = Math.min(ext.x0, sx);
        ext.x1 = Math.max(ext.x1, sx);
        ext.y0 = Math.min(ext.y0, sy);
        ext.y1 = Math.max(ext.y1, sy);
      }
      d *= Math.max((ext.x1 - ext.x0) / (r.w * 0.94), (ext.y1 - ext.y0) / (r.h * 0.86));
    }
    const fx = r.x + r.w / 2;
    const fy = r.y + r.h / 2;
    cam.setViewOffset(cw, ch, cw / 2 + (ext.x0 + ext.x1) / 2 - fx, ch / 2 + (ext.y0 + ext.y1) / 2 - fy, cw, ch);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    // the key light from the front left, its shadow box round the bench
    key.target.position.copy(c);
    key.position.set(c.x - 1.5, c.y + 3.0, c.z + 1.9);
    Object.assign(key.shadow.camera, { left: -1.1, right: 1.1, top: 1.1, bottom: -1.1, near: 0.5, far: 9 });
    key.shadow.camera.updateProjectionMatrix();
    // the placard sits on the bench just in front of the pad
    if (tag) {
      // centred under the pad, but never over the plate's fixture
      const fr = bay.rect(fig);
      v3.set(root.position.x + wx(plate.x) - 0.03, TOP, wz(pad.y + pad.h) + 0.022).project(cam);
      const edge = ((v3.x + 1) / 2) * cw - fr.x - 6;
      v3.set(root.position.x + wx(pad.x + pad.w / 2), TOP + 0.005, wz(pad.y + pad.h) + 0.022).project(cam);
      tag.style.left = `${Math.min(((v3.x + 1) / 2) * cw - fr.x, edge - tag.offsetWidth / 2)}px`;
      tag.style.top = `${((1 - v3.y) / 2) * ch - fr.y}px`;
    }
    bay.dirty();
  }

  /* ---------- the pointer, cast onto the pad's plane ---------- */
  const ray = new THREE.Raycaster();
  const padPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(TOP + PAD_TOP));
  const hit = new THREE.Vector3();
  function toLayout(e) {
    const r = bay.canvas.getBoundingClientRect();
    ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, cam);
    if (!ray.ray.intersectPlane(padPlane, hit)) return null;
    return { x: (hit.x - root.position.x) / u + Wv / 2, y: (hit.z - root.position.z) / u + Hv / 2 };
  }
  const inPad = (x, y) => x >= pad.x && x <= pad.x + pad.w && y >= pad.y && y <= pad.y + pad.h;
  const clampPad = (x, y) => [Math.max(pad.x, Math.min(pad.x + pad.w, x)), Math.max(pad.y, Math.min(pad.y + pad.h, y))];

  /* ---------- the demo, as today ---------- */
  function startDemo(custom) {
    demoText = custom;
    const text = custom ?? (narrow() ? 'SMH' : 'STUFF MADE HERE');
    const lines = custom ? custom.split(' ').filter(Boolean).slice(0, 3) : narrow() ? [text] : ['STUFF', 'MADE', 'HERE'];
    const longest = lines.reduce((mx, l) => Math.max(mx, textWidth(l, 1)), 1);
    const size = Math.min(pad.h / (lines.length * 1.5 + 0.4), (pad.w * 0.9) / longest);
    const strokes = [];
    const lineH = size * 1.5;
    lines.forEach((ln, i) => {
      const w = textWidth(ln, size);
      const x0 = pad.x + (pad.w - w) / 2;
      // centred on the pad (today's put each line's top where its baseline should be, so the last line ran off the plate)
      const y0 = pad.y + pad.h / 2 + (i - (lines.length - 1) / 2) * lineH - size / 2;
      strokes.push(...strokesFor(ln, x0, y0, size));
    });
    demo = { strokes, si: 0, pi: 0, t: 0, done: false };
    last = null;
  }
  function stepDemo(dt) {
    if (!demo || demo.done) return;
    const speed = s * 1.6; // px/s at the tracer
    let budget = speed * dt;
    while (budget > 0 && !demo.done) {
      const stroke = demo.strokes[demo.si];
      if (!stroke || stroke.length < 2) {
        demo.si++;
        if (demo.si >= demo.strokes.length) demo.done = true;
        continue;
      }
      if (demo.pi === 0) {
        // travel to the start of the stroke with the pen up
        const [tx, ty] = stroke[0];
        const d = Math.hypot(tx - tracer.x, ty - tracer.y);
        if (d > budget) {
          tracer.x += ((tx - tracer.x) / d) * budget;
          tracer.y += ((ty - tracer.y) / d) * budget;
          tracer.down = false;
          engrave(tracer.x, tracer.y, false);
          budget = 0;
          break;
        }
        tracer.x = tx;
        tracer.y = ty;
        budget -= d;
        tracer.down = true;
        last = null;
        engrave(tx, ty, true);
        demo.pi = 1;
        continue;
      }
      const [tx, ty] = stroke[demo.pi];
      const d = Math.hypot(tx - tracer.x, ty - tracer.y);
      if (d > budget) {
        tracer.x += ((tx - tracer.x) / d) * budget;
        tracer.y += ((ty - tracer.y) / d) * budget;
        engrave(tracer.x, tracer.y, true);
        budget = 0;
        break;
      }
      tracer.x = tx;
      tracer.y = ty;
      budget -= d;
      engrave(tx, ty, true);
      demo.pi++;
      if (demo.pi >= stroke.length) {
        demo.si++;
        demo.pi = 0;
        tracer.down = false;
        last = null;
        if (demo.si >= demo.strokes.length) demo.done = true;
      }
    }
  }

  /* ---------- every frame: the linkage solved from the tracer, the pens up or down ---------- */
  let lift = 1; // 0: stylus and bit down, 1: up
  let posed = '';
  const place = (g, p1, p2) => {
    g.position.x = wx(p1[0]);
    g.position.z = wz(p1[1]);
    g.rotation.y = -Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
  };
  const at = (g, p) => g.position.set(wx(p[0]), 0, wz(p[1]));
  function pose(dt) {
    const want = tracer.down || userDrawing ? 0 : 1;
    const before = lift;
    lift += (want - lift) * Math.min(1, dt * 22);
    if (Math.abs(lift - want) < 0.002) lift = want;
    const sol = solve(tracer.x, tracer.y);
    const sig = `${tracer.x.toFixed(2)},${tracer.y.toFixed(2)}`;
    const moved = sig !== posed || lift !== before;
    if (sol && sig !== posed) {
      const B = [tracer.x, tracer.y];
      place(J.bar1, [O.x, O.y], sol.D);
      place(J.bar2, sol.D, sol.Q);
      place(J.bar3, sol.A, B);
      place(J.bar4, sol.C, B);
      at(J.A, sol.A);
      at(J.C, sol.C);
      at(J.D, sol.D);
      at(J.B, B);
      at(J.Q, sol.Q);
      posed = sig;
    }
    J.stylus.position.y = lift * 0.005;
    J.pen.position.y = lift * 0.006;
    if (texDirty) compose();
    return moved;
  }

  /* ---------- wiring ---------- */
  layout();
  bay.onResize(() => {
    if ((narrow() ? 2 : 3) !== k) {
      const again = demo && !demo.done;
      layout();
      if (again) startDemo(demoText);
      posed = '';
    }
    frame();
  });
  window.__pantoLook = {
    state: () => ({ k, demo: demo ? { si: demo.si, of: demo.strokes.length, done: demo.done } : null, tracer: { ...tracer }, userDrawing, lift: +lift.toFixed(2), cam: cam.position.toArray().map((v) => +v.toFixed(3)) }),
    /** the pad's corners in client px, for tests */
    padScreen() {
      const r = bay.canvas.getBoundingClientRect();
      return [[pad.x, pad.y], [pad.x + pad.w, pad.y], [pad.x + pad.w, pad.y + pad.h], [pad.x, pad.y + pad.h]].map(([px, py]) => {
        v3.set(root.position.x + wx(px), TOP + PAD_TOP, wz(py)).project(cam);
        return [r.left + ((v3.x + 1) / 2) * r.width, r.top + ((1 - v3.y) / 2) * r.height];
      });
    },
  };

  if (still) {
    startDemo();
    for (let i = 0; i < 4000 && demo && !demo.done; i++) stepDemo(0.05);
    tracer.down = false;
    pose(1);
    bay.dirty();
    return { clear: () => undefined, sign: () => undefined, keep: () => '' };
  }

  cv.addEventListener('pointerdown', (e) => {
    const p = toLayout(e);
    if (!p || !inPad(p.x, p.y)) return;
    capture(cv, e);
    e.preventDefault();
    demo = null;
    userDrawing = true;
    lastUser = performance.now();
    const [x, y] = clampPad(p.x, p.y);
    tracer.x = x;
    tracer.y = y;
    tracer.down = true;
    last = null;
    engrave(x, y, true);
  });
  cv.addEventListener('pointermove', (e) => {
    const p = toLayout(e);
    if (!userDrawing) {
      cv.style.cursor = p && inPad(p.x, p.y) ? 'crosshair' : '';
      return;
    }
    if (!p) return;
    const [x, y] = clampPad(p.x, p.y);
    tracer.x = x;
    tracer.y = y;
    lastUser = performance.now();
    engrave(x, y, true);
  });
  const up = () => {
    if (!userDrawing) return;
    userDrawing = false;
    tracer.down = false;
    last = null;
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);

  let started = false;
  bay.tick((dt) => {
    if (!started) {
      started = true;
      startDemo();
    }
    if (!userDrawing && performance.now() - lastUser > 300) stepDemo(dt);
    return pose(dt);
  });

  return {
    clear() {
      cutsC.getContext('2d').clearRect(0, 0, cutsC.width, cutsC.height);
      padBase();
      texDirty = true;
      last = null;
      demo = null;
      tracer.down = false;
      bay.dirty();
    },
    keep() {
      if (texDirty) compose();
      const out = document.createElement('canvas');
      const scale = 2;
      out.width = Math.round(plate.w * scale);
      out.height = Math.round(plate.h * scale);
      const oc = out.getContext('2d');
      oc.drawImage(plateC, 0, 0, out.width, out.height);
      oc.fillStyle = 'rgba(255,255,255,0.8)';
      oc.font = `700 ${Math.round(12 * scale)}px Chivo, sans-serif`;
      oc.textAlign = 'right';
      oc.fillText('engraved on stuffmadehere.vercel.app', out.width - 12 * scale, out.height - 10 * scale);
      return out.toDataURL('image/png');
    },
    sign(text) {
      cutsC.getContext('2d').clearRect(0, 0, cutsC.width, cutsC.height);
      padBase();
      texDirty = true;
      last = null;
      tracer.down = false;
      userDrawing = false;
      lastUser = -1e9;
      startDemo(text.toUpperCase().replace(/[^A-Z0-9 .,!?'’-]/g, '').trim() || 'SMH');
    },
  };
}
