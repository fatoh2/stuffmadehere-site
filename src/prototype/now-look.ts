// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * "Building now" in the C3 look: the softened workshop and the clean floor behind the section, which
 * turns light. Two machines:
 *  - a pick-and-place gantry across the top: an aluminium rail, a blue carriage with its stepper and
 *    belt, a quill that slides through it and an orange suction cup. On a wide screen the parts ride in
 *    on a conveyor at the top right; on a narrow one they come down from above. It sets the heading,
 *    the facts and the button where the layout wants them.
 *  - the gimbal player: a real aluminium bezel around the video on a floor stand. Scrolling, a fast
 *    cursor nearby or a drag shoves the bezel; a servo keeps the picture level, with visible lag, and a
 *    red level line on the frame shows what is left of the tilt. A readout on the stand gives both.
 * The room and the stand are drawn once into a canvas behind the text; the gantry and the bezel into a
 * transparent canvas in front of it, so the cup can carry a part and the bezel can overlap the video. */
import * as THREE from 'https://esm.sh/three@0.170.0';
import { GroundedSkybox } from 'https://esm.sh/three@0.170.0/examples/jsm/objects/GroundedSkybox.js';
import { axis, stepAxis, clamp } from '../lib/motor';
import { stepSpring } from '../lib/spring';
import { rbox, brushedMap, grain, loadHDR, ready3d, changed, PANO, SHOP_ROT, PHONE, GPU_DPR, SHADOW } from './hoop-looks';

const VIEW_H = 1.5; // the section shows this many metres of wall, top to bottom
const RAIL_Y = 54; // px from the top of the section to the middle of the gantry rail
const Z_REST = RAIL_Y + 44; // px, where the cup waits under the carriage
const FOV = 28;
const READ_K = 1.45; // the stand's readout, scaled up from its 13 x 5.5 cm box so the angles read
const D2R = Math.PI / 180;

export function mountNowLook(o) {
  const section = o.section;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  section.classList.add('proto-bay');
  if (reduce) section.classList.remove('proto-hold'); // no gantry run: the text stands as it is
  const frameEl = section.querySelector('.gimbal__frame');
  const ringEl = section.querySelector('.gimbal__ring');
  const playBtn = section.querySelector('.gimbal__play');
  // built from the bottom up, so a part on its way in never passes over one already set
  const els = [...section.querySelectorAll('[data-part]')].filter((el) => !el.classList.contains('now__object')).reverse();

  const back = document.createElement('canvas');
  back.className = 'bay bay--back';
  back.setAttribute('aria-hidden', 'true');
  section.prepend(back);
  const front = document.createElement('canvas');
  front.className = 'bay bay--front';
  front.setAttribute('aria-hidden', 'true');
  section.append(front);

  const makeRenderer = (canvas, shadows) => {
    const r = new THREE.WebGLRenderer({ canvas, antialias: !PHONE, alpha: true });
    r.setPixelRatio(GPU_DPR);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    if (shadows) {
      r.shadowMap.enabled = true;
      r.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    return r;
  };
  const rb = makeRenderer(back, true);
  const rf = makeRenderer(front, false);
  const sb = new THREE.Scene();
  const sf = new THREE.Scene();
  const camB = new THREE.PerspectiveCamera(FOV, 1, 0.05, 200);
  const camF = new THREE.PerspectiveCamera(FOV, 1, 0.05, 200);
  for (const [r, s] of [[rb, sb], [rf, sf]]) {
    loadHDR('workshop').then((tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      const pm = new THREE.PMREMGenerator(r);
      s.environment = pm.fromEquirectangular(tex).texture;
      s.environmentRotation.y = s === sf ? -SHOP_ROT + Math.PI : -SHOP_ROT;
      tex.dispose();
      pm.dispose();
      dirtyBack = true;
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
    sky.position.y = 2.7 - 0.01;
    sky.rotation.y = SHOP_ROT + 0.35;
    sky.material.fog = false;
    sky.renderOrder = -10;
    sb.add(sky);
    layout();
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
  keyB.castShadow = true;
  keyB.shadow.mapSize.set(SHADOW, SHADOW);
  keyB.shadow.bias = -0.0002;
  keyB.shadow.normalBias = 0.01;
  keyB.shadow.radius = 4;
  Object.assign(keyB.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 12 });
  sb.add(keyB, keyB.target, new THREE.HemisphereLight(0xffffff, 0x8d8c88, 0.15));
  const keyF = new THREE.DirectionalLight(0xfff4e6, 2.0);
  const rimF = new THREE.DirectionalLight(0xffffff, 0.7);
  sf.add(keyF, keyF.target, rimF, rimF.target, new THREE.HemisphereLight(0xffffff, 0x8d8c88, 0.2));

  /* ---------- materials and parts ---------- */
  const brushed = brushedMap();
  const M = {
    alu: new THREE.MeshPhysicalMaterial({ color: 0xcdd0d4, metalness: 1, roughness: 1, roughnessMap: brushed, anisotropy: 0.65 }),
    steel: new THREE.MeshPhysicalMaterial({ color: 0x9aa0a6, metalness: 1, roughness: 0.5, roughnessMap: brushed, anisotropy: 0.4 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1b1c1f, metalness: 0.65, roughness: 0.4 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x1d6fc4, metalness: 0.75, roughness: 0.32 }),
    delrin: new THREE.MeshStandardMaterial({ color: 0x232427, roughness: 0.55 }),
    slot: new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.2, roughness: 0.8 }),
    bolt: new THREE.MeshStandardMaterial({ color: 0xb4b8bd, metalness: 1, roughness: 0.3 }),
    cup: new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.55 }),
    bezel: new THREE.MeshPhysicalMaterial({ color: 0xe6e9ee, metalness: 1, roughness: 0.38, roughnessMap: brushed, anisotropy: 0.5, envMapIntensity: 0.8 }),
    lip: new THREE.MeshPhysicalMaterial({ color: 0x9da2a9, metalness: 1, roughness: 0.45, roughnessMap: brushed, envMapIntensity: 0.7 }),
    tube: new THREE.MeshStandardMaterial({ color: 0x2f7fd6, roughness: 0.35, transparent: true, opacity: 0.9 }),
    belt: new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.9 }),
  };
  const part = (geo, mat, x, y, z, parent, shadow = false) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    parent.add(m);
    return m;
  };
  const box = (w, h, d, r = 0.003) => rbox(w, h, d, r);
  const cyl = (r, l, s = 28) => new THREE.CylinderGeometry(r, r, l, s);
  const hex = (x, y, z, parent, r = 0.005) => {
    const h = part(cyl(r, 0.004, 6), M.bolt, x, y, z, parent);
    h.rotation.x = Math.PI / 2;
    return h;
  };

  /* ---------- the gantry (front) ---------- */
  const gantry = new THREE.Group();
  sf.add(gantry);
  let rail = null;
  const carriage = new THREE.Group();
  gantry.add(carriage);
  part(box(0.12, 0.1, 0.008, 0.004), M.blue, 0, -0.004, 0.032, carriage); // carriage plate
  for (const [x, y] of [[-0.04, 0.031], [0.04, 0.031], [-0.04, -0.031], [0.04, -0.031]]) {
    const w = part(cyl(0.012, 0.01, 24), M.delrin, x, y, 0.022, carriage); // V-wheels on the rail
    w.rotation.x = Math.PI / 2;
    hex(x, y, 0.0375, carriage, 0.004);
  }
  part(box(0.044, 0.044, 0.04, 0.003), M.black, -0.022, 0.06, 0.048, carriage); // the stepper on top
  part(box(0.046, 0.008, 0.042, 0.002), M.steel, -0.022, 0.036, 0.048, carriage);
  part(box(0.046, 0.008, 0.042, 0.002), M.steel, -0.022, 0.084, 0.048, carriage);
  part(box(0.03, 0.05, 0.03, 0.003), M.black, 0.03, -0.01, 0.052, carriage); // the quill's bearing block
  const quill = new THREE.Group(); // its origin is the bottom of the cup
  gantry.add(quill);
  const QL = 2.4;
  part(cyl(0.0065, QL, 16), M.steel, 0, 0.03 + QL / 2, 0, quill);
  {
    const prof = [[0, 0], [0.019, 0], [0.02, 0.003], [0.016, 0.006], [0.019, 0.009], [0.015, 0.012], [0.018, 0.015], [0.011, 0.019], [0.007, 0.022], [0, 0.022]].map(([x, y]) => new THREE.Vector2(x, y));
    part(new THREE.LatheGeometry(prof, 32), M.cup, 0, 0, 0, quill); // the bellows cup
    part(cyl(0.008, 0.012, 6), M.bolt, 0, 0.026, 0, quill); // the fitting
    const pts = [];
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      pts.push(new THREE.Vector3(0.011 * Math.cos(t * 26), 0.03 + t * 0.6, 0.011 * Math.sin(t * 26)));
    }
    part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.0028, 8), M.tube, 0, 0, 0, quill); // the vacuum line, coiled up the quill
  }
  // the conveyor that brings the parts in (wide screens)
  const conveyor = new THREE.Group();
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
  let beltMesh = null;
  // the gimbal's bezel (front): it takes the shove; the picture inside is held level
  const bezel = new THREE.Group();
  sf.add(bezel);
  const laserMat = new THREE.MeshBasicMaterial({ color: 0xff3b2a, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const laser = new THREE.Group(); // on the frame, so it turns with the picture, not with the bezel
  sf.add(laser);
  const laserTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 4;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 4);
    return new THREE.CanvasTexture(c);
  })();
  laserMat.alphaMap = laserTex;
  // the readout on the stand (front)
  const dc = document.createElement('canvas');
  dc.width = 320;
  dc.height = 120;
  const dtex = new THREE.CanvasTexture(dc);
  dtex.colorSpace = THREE.SRGBColorSpace;
  const readBox = new THREE.Group();
  sf.add(readBox);
  part(box(0.13, 0.055, 0.03, 0.005), M.black, 0, 0, 0, readBox);
  part(new THREE.PlaneGeometry(0.116, 0.042), new THREE.MeshBasicMaterial({ map: dtex, toneMapped: false }), 0, 0, 0.0155, readBox);
  let dispText = '';
  const readout = (a, b) => {
    const t = `${a}|${b}`;
    if (t === dispText) return;
    dispText = t;
    const x = dc.getContext('2d');
    x.fillStyle = '#0c0d0f';
    x.fillRect(0, 0, 320, 120);
    x.font = '700 40px Chivo, sans-serif';
    x.textBaseline = 'middle';
    x.fillStyle = '#7c7f86';
    x.fillText('BEZEL', 16, 34);
    x.fillText('LEVEL', 16, 88);
    x.fillStyle = '#ff4b36';
    x.shadowColor = 'rgba(255,60,40,.8)';
    x.shadowBlur = 8;
    x.textAlign = 'right';
    x.fillText(a, 304, 34);
    x.fillText(b, 304, 88);
    x.textAlign = 'left';
    x.shadowBlur = 0;
    dtex.needsUpdate = true;
  };
  // the stand (back): a floor plate, a column and the roll motor behind the middle of the picture
  const stand = new THREE.Group();
  sb.add(stand);

  /* ---------- layout: section px to metres on the wall plane ---------- */
  let cw = 1;
  let ch = 1;
  let S = 600; // px per metre
  let wide = true;
  const X = (px) => px / S;
  const Y = (py) => (ch - py) / S;
  let dirtyBack = true;
  const g = { frame: { cx: 0, cy: 0, w: 0, h: 0 } };
  function frameBox() {
    const sr = section.getBoundingClientRect();
    const r = frameEl.getBoundingClientRect();
    return { cx: r.left + r.width / 2 - sr.left, cy: r.top + r.height / 2 - sr.top, w: frameEl.offsetWidth, h: frameEl.offsetHeight };
  }
  function buildGantry() {
    if (rail) gantry.remove(rail);
    rail = new THREE.Group();
    gantry.add(rail);
    const L = cw / S + 0.6;
    const ry = Y(RAIL_Y);
    part(box(L, 0.04, 0.04, 0.002), M.alu, cw / S / 2, ry, 0, rail); // 40 x 40 extrusion
    for (const dy of [-0.01, 0.01]) part(box(L, 0.004, 0.002), M.slot, cw / S / 2, ry + dy, 0.0205, rail);
    part(box(L, 0.006, 0.003, 0.001), M.belt, cw / S / 2, ry - 0.026, 0.024, rail); // the belt under the rail
    for (const fx of [0.12, 0.88]) {
      const x = (cw / S) * fx;
      part(cyl(0.008, 1.2, 12), M.steel, x, ry + 0.62, -0.01, rail); // hangers up to the ceiling
      part(box(0.05, 0.03, 0.05, 0.003), M.black, x, ry + 0.035, -0.005, rail);
    }
  }
  function buildConveyor(maxH, feedX) {
    conveyor.clear();
    beltMesh = null;
    if (!wide) return;
    const top = Y(belt.y);
    const x0 = X(feedX - 260);
    const x1 = X(cw + 80);
    const len = x1 - x0;
    const cx = (x0 + x1) / 2;
    // seen from the front: the belt's edge over a 20 x 40 side rail, the rollers end-on, two hangers
    beltMesh = part(box(len, 0.014, 0.09, 0.005), beltMat, cx, top - 0.007, -0.05, conveyor);
    beltTex.repeat.set(len / 0.05, 1);
    part(box(len + 0.04, 0.04, 0.02, 0.002), M.alu, cx, top - 0.034, 0.005, conveyor);
    for (const dy of [-0.01, 0.01]) part(box(len + 0.04, 0.003, 0.002), M.slot, cx, top - 0.034 + dy, 0.0155, conveyor);
    for (const x of [x0 + 0.02, x1 - 0.02]) {
      const r = part(cyl(0.016, 0.11, 28), M.steel, x, top - 0.016, -0.05, conveyor);
      r.rotation.x = Math.PI / 2;
      const cap = part(cyl(0.011, 0.006, 6), M.bolt, x, top - 0.034, 0.018, conveyor);
      cap.rotation.x = Math.PI / 2;
    }
    for (let x = x0 + 0.12; x < x1 - 0.08; x += 0.16) hex(x, top - 0.034, 0.0165, conveyor, 0.0045);
    for (const f of [0.2, 0.75]) {
      part(cyl(0.007, 1.2, 12), M.steel, x0 + len * f, top + 0.6, -0.05, conveyor);
      part(box(0.04, 0.02, 0.1, 0.003), M.black, x0 + len * f, top + 0.012, -0.05, conveyor);
    }
  }
  function buildGimbal() {
    const f = frameBox();
    g.frame = f;
    const fw = f.w / S;
    const fh = f.h / S;
    // the bezel: a milled aluminium frame with rounded corners, open in the middle for the picture
    bezel.clear();
    const rr = (s, w, h, r) => {
      s.moveTo(-w / 2 + r, -h / 2);
      s.lineTo(w / 2 - r, -h / 2);
      s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
      s.lineTo(w / 2, h / 2 - r);
      s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
      s.lineTo(-w / 2 + r, h / 2);
      s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
      s.lineTo(-w / 2, -h / 2 + r);
      s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    };
    const bw = fw + 0.1;
    const bh = fh + 0.1;
    const ring = (w0, h0, r0, w1, h1, r1, depth, z, mat, bev) => {
      const sh = new THREE.Shape();
      rr(sh, w0, h0, r0);
      const hole = new THREE.Path();
      rr(hole, w1, h1, r1);
      sh.holes.push(hole);
      const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 12 });
      geo.translate(0, 0, z);
      return part(geo, mat, 0, 0, 0, bezel);
    };
    ring(bw, bh, 0.05, fw + 0.034, fh + 0.034, 0.022, 0.03, -0.016, M.bezel, 0.008); // the milled frame
    ring(fw + 0.03, fh + 0.03, 0.02, fw * 1.004, fh * 1.008, 0.01, 0.012, -0.012, M.lip, 0.003); // the stepped lip, a shade darker
    part(box(bw * 0.4, 0.014, 0.016, 0.004), M.bezel, 0, bh / 2 - 0.022, 0.02, bezel); // the raised bar along the top
    for (const s of [-1, 1]) {
      const p = part(cyl(0.036, 0.034, 40), M.steel, s * (bw / 2 + 0.016), 0, -0.004, bezel); // pivots on both sides
      p.rotation.z = Math.PI / 2;
      const k = part(cyl(0.03, 0.022, 32), M.black, s * (bw / 2 + 0.042), 0, -0.004, bezel);
      k.rotation.z = Math.PI / 2;
      const c = part(cyl(0.012, 0.024, 6), M.bolt, s * (bw / 2 + 0.046), 0, -0.004, bezel);
      c.rotation.z = Math.PI / 2;
      hex(s * (bw / 2 - 0.022), bh / 2 - 0.022, 0.024, bezel);
      hex(s * (bw / 2 - 0.022), -bh / 2 + 0.022, 0.024, bezel);
    }
    bezel.position.set(X(f.cx), Y(f.cy), 0.02);
    // the level line rides on the picture's frame: out from both sides, fading
    laser.clear();
    for (const s of [-1, 1]) {
      const m = part(new THREE.PlaneGeometry(0.42, 0.0032), laserMat, s * (bw / 2 + 0.05 + 0.21), 0, 0.03, laser);
      if (s < 0) m.rotation.z = Math.PI;
    }
    laser.position.copy(bezel.position);
    // the stand: floor plate, column up behind the picture, the roll motor at the middle
    stand.clear();
    const cx = X(f.cx);
    const top = Y(f.cy);
    part(box(0.2, 0.014, 0.15, 0.004), M.black, cx, 0.007, -0.08, stand, true);
    for (const [dx, dz] of [[-0.075, -0.05], [0.075, -0.05], [-0.075, 0.05], [0.075, 0.05]]) {
      const h = part(cyl(0.007, 0.006, 6), M.bolt, cx + dx, 0.016, -0.08 + dz, stand, true);
      void h;
    }
    part(cyl(0.032, 0.03, 28), M.black, cx, 0.03, -0.08, stand, true); // collar
    part(cyl(0.02, top - 0.03, 24), M.black, cx, (top + 0.03) / 2, -0.08, stand, true); // column
    const hub = part(cyl(0.06, 0.04, 40), M.black, cx, top, -0.06, stand, true); // the roll motor behind the picture
    hub.rotation.x = Math.PI / 2;
    // the readout sits on the column, just under the bezel, clear of its corners at a full turn
    readBox.scale.setScalar(READ_K);
    readBox.position.set(cx, Math.max(0.03 * READ_K, Y(f.cy) - bh / 2 - 0.03 - 0.0275 * READ_K), -0.05);
    // on a phone the foot of the stand is under the screen's bottom bars, so the readout sits beside the button, right
    // of it; the facts block, not the button, is measured, as the gantry moves the button while it carries it
    const facts = section.querySelector('.now__facts');
    const btn = facts?.querySelector('.button');
    if (cw < 768 && btn) {
      const sr = section.getBoundingClientRect();
      const tr = facts.getBoundingClientRect();
      readBox.position.x = X(tr.right - sr.left) - 0.065 * READ_K;
      readBox.position.y = Y(tr.bottom - sr.top - btn.offsetHeight / 2);
    }
    dirtyBack = true;
  }
  function layout() {
    const sr = section.getBoundingClientRect();
    cw = Math.max(1, sr.width);
    ch = Math.max(1, sr.height);
    S = ch / VIEW_H;
    wide = cw >= 1024;
    for (const [r, c] of [[rb, back], [rf, front]]) {
      r.setSize(cw, ch, false);
      void c;
    }
    const camX = cw / S / 2;
    const dist = VIEW_H / 2 / Math.tan((FOV / 2) * D2R);
    for (const c of [camB, camF]) {
      c.aspect = cw / ch;
      c.position.set(camX, VIEW_H / 2, dist);
      c.lookAt(camX, VIEW_H / 2, 0);
      c.updateProjectionMatrix();
    }
    if (sky) sky.position.x = camX;
    keyB.position.set(camX - 1.6, 3.2, 2.4);
    keyB.target.position.set(camX, 0, -0.2);
    keyF.position.set(camX - 1.6, 3.2, 2.4);
    keyF.target.position.set(camX, 0.6, 0);
    rimF.position.set(camX + 2.5, 2.2, -2);
    rimF.target.position.set(camX, 0.6, 0);
    buildGantry();
    buildGimbal();
    if (!live) {
      measureParts();
      buildConveyor(maxH, feedX);
    }
    dirtyBack = true;
  }

  /* ---------- the pick-and-place: the same plan as the 2D version, with real parts ---------- */
  let parts = [];
  let maxH = 0;
  let feedX = 0;
  const belt = { y: 0 }; // px, the top of the conveyor belt
  const hx = axis(0, 2400, 16000);
  const z = axis(Z_REST, 2600, 22000);
  const beltA = axis(0, 1800, 14000);
  let seq = [];
  let si = 0;
  let live = false;
  let carrying = null;
  function measureParts() {
    const sr = section.getBoundingClientRect();
    parts = els.map((el) => {
      const t = el.style.transform;
      el.style.transform = '';
      const r = el.getBoundingClientRect();
      el.style.transform = t;
      return { el, x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height };
    });
    maxH = Math.max(...parts.map((p) => p.h));
    feedX = Math.round(cw * 0.66);
    belt.y = Z_REST + maxH + 8;
  }
  const placeEl = (p, x, y) => (p.el.style.transform = `translate3d(${x - p.x}px, ${y - p.y}px, 0)`);
  const pickZ = (p) => (wide ? belt.y - p.h : -p.h - 30); // on a phone the part waits above the top edge
  function showNext(i) {
    parts.forEach((p, j) => {
      if (j < i) return;
      if (j === i) {
        p.el.style.visibility = 'visible';
        if (wide) {
          beltA.p = cw + 30;
          beltA.v = 0;
          placeEl(p, beltA.p, pickZ(p));
        } else placeEl(p, p.x, pickZ(p));
      } else p.el.style.visibility = 'hidden';
    });
  }
  function plan() {
    seq = [];
    parts.forEach((p, i) => {
      const px = wide ? feedX : p.x + p.w / 2;
      if (wide) seq.push({ act: 'belt', i });
      seq.push({ act: 'move', x: px });
      seq.push({ act: 'z', z: pickZ(p) });
      seq.push({ act: 'pick', i });
      seq.push({ act: 'z', z: wide ? Z_REST : Math.min(Z_REST, p.y) });
      seq.push({ act: 'move', x: p.x + p.w / 2 });
      seq.push({ act: 'z', z: p.y });
      seq.push({ act: 'drop', i });
      seq.push({ act: 'z', z: Z_REST });
    });
    seq.push({ act: 'move', x: wide ? feedX : cw * 0.5 });
    seq.push({ act: 'done' });
    si = 0;
  }
  function start() {
    els.forEach((el) => {
      el.style.transform = '';
      el.style.visibility = '';
    });
    measureParts();
    buildConveyor(maxH, feedX);
    hx.p = wide ? feedX : cw * 0.5;
    hx.v = 0;
    z.p = Z_REST;
    z.v = 0;
    carrying = null;
    showNext(0);
    section.classList.remove('proto-hold'); // main.ts hid the parts from first paint; from here the gantry sets each one
    plan();
    live = true;
    conveyorIn.t = 1;
  }
  const conveyorIn = { t: 0 }; // the conveyor slides away once the section is built
  function stepAssembly(dt) {
    const step = seq[si];
    if (!live || !step) return;
    switch (step.act) {
      case 'belt': {
        const p = parts[step.i];
        const target = feedX - p.w / 2;
        stepAxis(beltA, target, dt);
        placeEl(p, beltA.p, pickZ(p));
        beltTex.offset.x = beltA.p / S / 0.05;
        stepAxis(hx, feedX, dt);
        if (beltA.p === target) si++;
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
      case 'pick':
        carrying = step.i;
        si++;
        break;
      case 'drop':
        carrying = null;
        parts[step.i].el.style.transform = '';
        if (step.i + 1 < parts.length) showNext(step.i + 1);
        si++;
        break;
      case 'done':
        live = false;
        parts.forEach((p) => {
          p.el.style.transform = '';
          p.el.style.visibility = '';
        });
        break;
    }
    if (carrying != null) placeEl(parts[carrying], hx.p - parts[carrying].w / 2, z.p);
  }
  let seen = false;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !seen) {
      seen = true;
      if (!reduce) start();
    }
  }, { threshold: 0.12 }).observe(section);

  /* ---------- the gimbal: disturbance on the bezel, a levelling servo on the picture ---------- */
  const ringA = { x: 0, v: 0 };
  const ringY = { x: 0, v: 0 };
  const frameA = { x: 0, v: 0 };
  let lastScroll = window.scrollY;
  let lastScrollV = 0;
  let tilt = 0;
  let tiltOn = false;
  let visible = false;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    const dv = y - lastScroll;
    lastScroll = y;
    if (!visible || reduce) return;
    const accel = dv - lastScrollV;
    lastScrollV = dv;
    ringA.v += clamp(accel, -60, 60) * 1.3;
    ringY.v += clamp(dv, -80, 80) * 1.2;
  }, { passive: true });
  if (matchMedia('(pointer: fine)').matches && !reduce) {
    let px = 0;
    let pt = 0;
    window.addEventListener('pointermove', (e) => {
      if (!visible) return;
      const now = performance.now();
      const dt = (now - pt) / 1000;
      if (pt && dt > 0 && dt < 0.1) {
        const r = frameEl.getBoundingClientRect();
        if (e.clientX > r.left - 100 && e.clientX < r.right + 100 && e.clientY > r.top - 100 && e.clientY < r.bottom + 100) {
          const side = (e.clientY - r.top) / r.height - 0.5;
          ringA.v += clamp(((e.clientX - px) / dt / 1000) * side * 55, -35, 35);
        }
      }
      px = e.clientX;
      pt = now;
    }, { passive: true });
  }
  // the invisible ring image stays as the thing to grab
  Object.assign(ringEl.style, { opacity: '0', pointerEvents: 'auto', touchAction: 'none', cursor: 'grab' });
  let drag = null;
  ringEl.draggable = false; // an image starts the browser's own drag otherwise, and the moves never arrive
  // grab the bezel and turn it about the middle of the picture; it follows the hand 1:1
  const angleAt = (e) => {
    const r = frameEl.getBoundingClientRect();
    return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) / D2R;
  };
  ringEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    ringEl.setPointerCapture(e.pointerId);
    drag = { a0: angleAt(e), r0: ringA.x, t: performance.now() };
    ringEl.style.cursor = 'grabbing';
  });
  ringEl.addEventListener('pointermove', (e) => {
    if (!drag) return;
    let d = angleAt(e) - drag.a0;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    const target = clamp(drag.r0 + d, -18, 18);
    const now = performance.now();
    const dt = Math.max(0.008, (now - drag.t) / 1000);
    ringA.v = ringA.v * 0.4 + ((target - ringA.x) / dt) * 0.6; // the hand's speed, handed to the spring on release
    ringA.x = target;
    drag.t = now;
  });
  const endDrag = () => {
    drag = null;
    ringEl.style.cursor = 'grab';
  };
  ringEl.addEventListener('pointerup', endDrag);
  ringEl.addEventListener('pointercancel', endDrag);
  const needsPrompt = typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';
  if (!reduce && 'DeviceOrientationEvent' in window && !needsPrompt) {
    window.addEventListener('deviceorientation', (e) => {
      if (e.gamma == null) return;
      tilt = clamp(e.gamma, -35, 35);
      tiltOn = true;
    }, { passive: true });
  }
  function play() {
    if (frameEl.querySelector('iframe')) return;
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${o.videoId}?autoplay=1&mute=1&rel=0&playsinline=1`;
    f.title = o.title;
    f.allow = 'autoplay; encrypted-media; picture-in-picture';
    f.setAttribute('allowfullscreen', '');
    frameEl.appendChild(f);
    playBtn?.remove();
  }
  playBtn?.addEventListener('click', play);

  new ResizeObserver(() => layout()).observe(section);
  layout();

  /* ---------- the loop ---------- */
  let last = performance.now();
  const fmt = (a) => `${a >= 0 ? '+' : '-'}${Math.abs(a).toFixed(1)}°`;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (!visible || !ready3d(rb, sb, camB) | !ready3d(rf, sf, camF)) return; // | not ||: both start compiling
    stepAssembly(dt);
    // the conveyor slides off to the right once the last part is down, and back in for a replay
    conveyorIn.t = clamp(conveyorIn.t + (live ? dt : -dt) * 1.6, 0, 1);
    conveyor.position.x = (1 - conveyorIn.t * conveyorIn.t * (3 - 2 * conveyorIn.t)) * (cw * 0.45) / S;
    conveyor.visible = conveyorIn.t > 0.001;
    carriage.position.set(hx.p / S, Y(RAIL_Y), 0);
    quill.position.set(hx.p / S + 0.03, Y(z.p), 0.052);
    if (!reduce) {
      if (!drag) stepSpring(ringA, tiltOn ? tilt * 0.6 : 0, dt, 0.55, 0.72);
      stepSpring(ringY, 0, dt, 0.45, 0.8);
      ringA.x = clamp(ringA.x, -30, 30);
      stepSpring(frameA, 0, dt, 0.42, 1);
      frameA.x += ringA.v * dt * 0.35; // the bezel drags the picture before the servo catches up
      if (drag) ringA.v *= Math.max(0, 1 - dt * 8); // a held bezel stops pushing once the hand stops
    }
    const bez = ringA.x;
    const lvl = frameA.x * 0.5;
    frameEl.style.transform = `translate3d(0, ${(ringY.x * 0.25).toFixed(2)}px, 0) rotate(${lvl.toFixed(2)}deg)`;
    // the picture shows only inside the bezel: clipped to a rectangle under the milled frame, turned and shifted into
    // the picture's own axes, so at a full turn its corners stay behind the frame instead of poking past it
    {
      const rel = (bez - lvl) * D2R;
      const ca = Math.cos(rel);
      const sa = Math.sin(rel);
      const d = ringY.x * 0.75;
      const ox = g.frame.w / 2 + d * Math.sin(lvl * D2R);
      const oy = g.frame.h / 2 + d * Math.cos(lvl * D2R);
      const hw = g.frame.w / 2 + 0.025 * S;
      const hh = g.frame.h / 2 + 0.025 * S;
      let pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => [ox + sx * hw * ca - sy * hh * sa, oy + sx * hw * sa + sy * hh * ca]);
      // cut to the picture's own box first: Chrome drew no clip at all for a polygon with every corner outside it
      for (const f of [(p) => p[0], (p) => g.frame.w - p[0], (p) => p[1], (p) => g.frame.h - p[1]]) pts = clipEdge(pts, f);
      frameEl.style.clipPath = `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})`;
    }
    ringEl.style.transform = `translate3d(0, ${ringY.x.toFixed(2)}px, 0) rotate(${bez.toFixed(2)}deg)`;
    const by = Y(g.frame.cy) - ringY.x / S;
    bezel.position.y = by;
    bezel.rotation.z = -bez * D2R;
    laser.position.y = Y(g.frame.cy) - (ringY.x * 0.25) / S;
    laser.rotation.z = -lvl * D2R;
    laserMat.opacity = clamp((Math.abs(bez) - 1.5) / 5, 0, 1) * 0.9;
    readout(fmt(bez), fmt(lvl));
    if (dirtyBack) {
      rb.render(sb, camB);
      dirtyBack = false;
    }
    if (changed(rf, sf, camF)) rf.render(sf, camF); // a still gantry is not redrawn
  }
  requestAnimationFrame(frame);
  window.__now = { start, state: () => ({ live, si, n: seq.length, bez: ringA.x, lvl: frameA.x * 0.5 }), shove: (v) => (ringA.v += v) };
  return { gimbal: { play }, assembly: { start } };
}

/* one step of Sutherland-Hodgman: the part of a polygon where f(point) >= 0, for a straight edge f */
function clipEdge(pts, f) {
  const out = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const dp = f(p);
    const dq = f(q);
    if (dp >= 0) out.push(p);
    if (dp >= 0 !== dq >= 0) {
      const t = dp / (dp - dq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return out;
}
