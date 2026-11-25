// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * "The numbers" in the C3 look: the nameplate is a thick jeweled steel plate riveted to the front of a machine
 * cabinet standing on the shop floor. Each figure is a drum counter behind a window cut through the plate: black
 * drums with the digits round them, rims between them, a glass cover, the window's edge shading the drums.
 * The counters count the way a real one does: the right-hand drum is driven, and each drum to its left turns only
 * while the one before it rolls from 9 to 0, so the carries ripple left and the fast drums blur. Click (or Enter)
 * a counter and its reset knob throws every drum forward to zero, then it counts up again.
 * The engraved text stays in the page; the plate, the drums and the room are drawn behind it. A point on z = 0
 * lands on its own section px (S px per metre), as in the "Building now" look. */
import * as THREE from 'https://esm.sh/three@0.170.0';
import { RGBELoader } from 'https://esm.sh/three@0.170.0/examples/jsm/loaders/RGBELoader.js';
import { GroundedSkybox } from 'https://esm.sh/three@0.170.0/examples/jsm/objects/GroundedSkybox.js';
import { rbox, grain, HDRI, PANO, SHOP_ROT } from './hoop-looks';
import { onVisible } from '../lib/visible';
import { addTicker } from '../lib/loop';
import { cue } from '../lib/sound';

const VIEW_H = 1.5;
const FOV = 28;
const D2R = Math.PI / 180;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (x) => 1 - Math.pow(1 - x, 3);

/** the drum a digit sits on: where it shows for a running value v, carries and all */
function drumPos(v, k) {
  if (k === 0) return v;
  const p = Math.pow(10, k);
  return Math.floor(v / p) + clamp((v % p) - (p - 1), 0, 1);
}

/** perlage, the jeweled finish: rows of overlapping turned spots, each brighter along one axis the way a
 *  circular grain catches the light; tiles seamlessly */
function perlage() {
  const size = 1024;
  const n = 16;
  const s = size / n;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  x.fillStyle = '#b8b8b8';
  x.fillRect(0, 0, size, size);
  const R = s * 0.74;
  for (let j = -1; j <= n; j++)
    for (let i = -1; i <= n; i++) {
      const cx = i * s + s / 2;
      const cy = j * s + s / 2;
      const tilt = 0.5 + Math.sin(i * 12.9898 + j * 78.233) * 0.25;
      for (let r = R; r > 1; r -= 1.6) {
        const grain = (Math.random() - 0.5) * 8;
        for (let q = 0; q < 40; q++) {
          const a0 = (q / 40) * TAU;
          const v = 192 + 18 * Math.cos(2 * (a0 + TAU / 80 - tilt)) * (0.4 + 0.6 * (r / R)) + grain;
          x.strokeStyle = `rgb(${v | 0},${v | 0},${v | 0})`;
          x.lineWidth = 2;
          x.beginPath();
          x.arc(cx, cy, r, a0, a0 + TAU / 40 + 0.01);
          x.stroke();
        }
      }
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function mountNumbersLook(o) {
  const { section, plate } = o;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  section.classList.add('proto-bay');
  const canvas = document.createElement('canvas');
  canvas.className = 'bay';
  canvas.setAttribute('aria-hidden', 'true');
  section.prepend(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(FOV, 1, 0.05, 200);
  let dirty = true;
  new RGBELoader().load(HDRI('workshop'), (tex) => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(tex).texture;
    scene.environmentRotation.y = -SHOP_ROT;
    tex.dispose();
    pm.dispose();
    dirty = true;
  });

  /* ---------- the room: C3 ---------- */
  let sky = null;
  let floorY = 0; // on a phone the floor comes up to just under the plate, so the cabinet is short and the room shows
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
    sky.position.set(cw / S / 2, 2.7 - 0.01 + floorY, 0);
    sky.rotation.y = SHOP_ROT - 0.6;
    sky.material.fog = false;
    sky.renderOrder = -10;
    scene.add(sky);
    dirty = true;
  };
  img.src = PANO('workshop');
  scene.fog = new THREE.Fog(0xd6d2c6, 8, 22);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.86, map: grain(0.03) }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.4, fog: false }));
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.001;
  shade.receiveShadow = true;
  scene.add(shade);
  const key = new THREE.DirectionalLight(0xfff4e6, 2.0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0002;
  key.shadow.normalBias = 0.004;
  key.shadow.radius = 4;
  scene.add(key, key.target, new THREE.HemisphereLight(0xffffff, 0x8d8c88, 0.2));

  /* ---------- materials ---------- */
  const jewel = perlage();
  const M = {
    plate: new THREE.MeshPhysicalMaterial({ color: 0xedebff, map: jewel, metalness: 0.75, roughness: 0.34, envMapIntensity: 1.3 }), // a touch of blue takes out the workshop's warm green: the steel reads neutral
    paint: new THREE.MeshStandardMaterial({ color: 0x434b4a, metalness: 0.35, roughness: 0.55, bumpMap: grain(0.35), bumpScale: 0.6 }), // hammertone
    kick: new THREE.MeshStandardMaterial({ color: 0x1b1c1f, metalness: 0.4, roughness: 0.6 }),
    rivet: new THREE.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 1, roughness: 0.28 }),
    housing: new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.8 }),
    rim: new THREE.MeshStandardMaterial({ color: 0x3a3c40, metalness: 0.6, roughness: 0.4 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.1, envMapIntensity: 1.6, depthWrite: false }),
    foot: new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 1, roughness: 0.35 }),
  };
  // the drums' faces at a few shutter smears: a spinning drum takes the one its speed calls for
  const BLUR = [0, 20, 48, 110, 260]; // px of the 1280 px strip (128 a digit)
  M.digits = BLUR.map(() => new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.05 }));

  /** the digits round a drum: 0 at the top of the strip, each the right way up, squeezed to the drum's pitch */
  let fontCss = '900 100px sans-serif';
  function digitStrip(blur) {
    let c = document.createElement('canvas');
    c.width = 128;
    c.height = 1280;
    const x = c.getContext('2d');
    x.fillStyle = '#141518';
    x.fillRect(0, 0, 128, 1280);
    x.font = fontCss;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    for (let d = -1; d <= 10; d++) {
      x.save();
      x.fillStyle = '#efeee9';
      x.translate(64, d * 128 + 64);
      x.scale(1, 0.72);
      x.fillText(String(((d % 10) + 10) % 10), 0, 6);
      x.restore();
    }
    if (blur) {
      // motion blur along the drum's turn: the mean of the strip slid through the shutter's arc, wrapped round
      const b = document.createElement('canvas');
      b.width = 128;
      b.height = 1280;
      const bx = b.getContext('2d');
      const n = Math.max(2, Math.round(blur / 3));
      for (let i = 0; i < n; i++) {
        bx.globalAlpha = 1 / (i + 1); // a running mean
        for (const w of [-1280, 0, 1280]) bx.drawImage(c, 0, -blur / 2 + (blur * i) / (n - 1) + w);
      }
      c = b;
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }
  function makeStrips() {
    M.digits.forEach((m, i) => {
      m.map?.dispose();
      m.map = digitStrip(BLUR[i]);
      m.needsUpdate = true;
    });
    dirty = true;
  }
  function glyphTex(ch) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 320; // 0.24 em by 1.2 em, the same px per em both ways
    const x = c.getContext('2d');
    x.fillStyle = '#141518';
    x.fillRect(0, 0, 64, 320);
    x.fillStyle = '#efeee9';
    if (ch === '.') {
      // a decimal point you can see: a round dot as wide as a digit's stroke, sitting on the digits' baseline
      x.beginPath();
      x.arc(32, 222, 21, 0, TAU);
      x.fill();
    } else {
      x.font = fontCss.replace(/\d+px/, '240px');
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(ch, 32, 172);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  /** a drum along x, the digit at the front for rotation.x = -2π·pos/10 */
  function drumGeo(r, w) {
    const seg = 80;
    const pos = [];
    const nor = [];
    const uv = [];
    const idx = [];
    for (let i = 0; i <= seg; i++) {
      const th = (i / seg) * TAU;
      for (const s of [-0.5, 0.5]) {
        pos.push(s * w, r * Math.sin(th), r * Math.cos(th));
        nor.push(0, Math.sin(th), Math.cos(th));
        uv.push(s + 0.5, th / TAU + 0.95);
      }
    }
    for (let i = 0; i < seg; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }
  const part = (geo, mat, x, y, z, parent, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    parent.add(m);
    return m;
  };
  const rrect = (sh, x0, y0, x1, y1, r) => {
    sh.moveTo(x0 + r, y0);
    sh.lineTo(x1 - r, y0);
    sh.quadraticCurveTo(x1, y0, x1, y0 + r);
    sh.lineTo(x1, y1 - r);
    sh.quadraticCurveTo(x1, y1, x1 - r, y1);
    sh.lineTo(x0 + r, y1);
    sh.quadraticCurveTo(x0, y1, x0, y1 - r);
    sh.lineTo(x0, y0 + r);
    sh.quadraticCurveTo(x0, y0, x0 + r, y0);
    return sh;
  };

  /* ---------- the subtitle says a counter can be rolled again (and keeps saying it if the live figures rewrite it) ---------- */
  const sub = section.querySelector('#plateSub');
  const HINT = 'click a counter (or press Enter on it) to roll it again';
  const hint = () => {
    const t = sub.textContent.replace('drums roll when the plate comes into view', HINT);
    if (t !== sub.textContent) sub.textContent = t;
  };
  if (sub) {
    hint();
    new MutationObserver(hint).observe(sub, { childList: true, characterData: true, subtree: true });
  }

  /* ---------- the counters: the page's figures become drum windows ---------- */
  const counters = [];
  plate.querySelectorAll('[data-odo]').forEach((el, ci) => {
    const text = (el.dataset.odo ?? el.textContent ?? '').trim();
    const field = el.closest('.plate__field');
    const keyText = field?.querySelector('.plate__key')?.textContent ?? '';
    el.textContent = '';
    el.classList.add('odo', 'odo3d');
    el.setAttribute('role', 'button');
    el.tabIndex = 0;
    const c = { el, text, keyText, digits: [], seps: [], T: Number(text.replace(/\D/g, '')), v: 0, from: 0, t0: -1, dur: 2, delay: ci * 0.12, mode: 'idle', drums: [], reset: null, lastPos: [] };
    for (const ch of text) {
      if (/\d/.test(ch)) c.digits.push(ch);
      else c.seps.push({ ch, after: c.digits.length });
    }
    el.setAttribute('aria-label', `${text}, count it again`);
    counters.push(c);
  });
  function sizeBoxes() {
    for (const c of counters) {
      c.el.style.width = '';
      const em = parseFloat(getComputedStyle(c.el).fontSize);
      c.em = em;
      const w = em * (0.16 + c.digits.length * 0.68 + c.seps.length * 0.24);
      c.el.style.width = `${w.toFixed(1)}px`;
      c.el.style.height = `${(em * 1.16).toFixed(1)}px`;
    }
  }

  /* ---------- layout and build ---------- */
  let cw = 1;
  let ch = 1;
  let S = 600;
  const X = (px) => px / S;
  const Y = (py) => VIEW_H - py / S;
  const world = new THREE.Group();
  scene.add(world);
  let T = 0.01; // the plate's thickness, m
  function measure() {
    sizeBoxes();
    // layout boxes, not painted ones: the fields slide in as they reveal, and the windows must sit where they land
    const rel = (el) => {
      let x = 0;
      let y = 0;
      for (let e = el; e && e !== section; e = e.offsetParent) {
        x += e.offsetLeft;
        y += e.offsetTop;
      }
      return { x0: x, y0: y, x1: x + el.offsetWidth, y1: y + el.offsetHeight, w: el.offsetWidth, h: el.offsetHeight };
    };
    cw = Math.max(1, section.offsetWidth);
    ch = Math.max(1, section.offsetHeight);
    S = ch / VIEW_H;
    renderer.setSize(cw, ch, false);
    const camX = cw / S / 2;
    const dist = VIEW_H / 2 / Math.tan((FOV / 2) * D2R);
    cam.aspect = cw / ch;
    cam.position.set(camX, VIEW_H / 2, dist);
    cam.lookAt(camX, VIEW_H / 2, 0);
    cam.updateProjectionMatrix();
    if (sky) sky.position.x = camX;
    const ext = Math.max(cw, ch) / S / 2 + 0.3;
    key.position.set(camX - 1.6, 3.2, 2.4);
    key.target.position.set(camX, 0.3, 0);
    Object.assign(key.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 0.5, far: 9 });
    key.shadow.camera.updateProjectionMatrix();

    world.clear();
    const pr = rel(plate);
    floorY = cw < 768 ? Math.max(0, Y(pr.y1) - 0.1) : 0;
    floor.position.y = floorY;
    shade.position.y = floorY + 0.001;
    if (sky) sky.position.y = 2.7 - 0.01 + floorY;
    const em0 = counters[0]?.em ?? 60;
    T = clamp(X(em0) * 0.12, 0.006, 0.014);
    // the plate: a rounded slab with a window cut for every counter
    const sh = rrect(new THREE.Shape(), X(pr.x0), Y(pr.y1), X(pr.x1), Y(pr.y0), X(6));
    for (const c of counters) {
      c.r = rel(c.el);
      const p = new THREE.Path();
      rrect(p, X(c.r.x0), Y(c.r.y1), X(c.r.x1), Y(c.r.y0), X(c.em * 0.1));
      sh.holes.push(p);
    }
    const pg = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 3, curveSegments: 6 });
    pg.translate(0, 0, -T);
    const jr = S / 560; // a spot every 35 px or so
    jewel.repeat.set(jr, jr);
    part(pg, M.plate, 0, 0, 0, world);
    // domed rivets where the page puts them
    plate.querySelectorAll('.rivet').forEach((rv) => {
      const r = rel(rv);
      const m = part(new THREE.SphereGeometry(X(r.w / 2), 24, 12, 0, TAU, 0, Math.PI / 2), M.rivet, X(r.x0 + r.w / 2), Y(r.y0 + r.h / 2), 0.0005, world);
      m.rotation.x = Math.PI / 2;
      m.scale.y = 0.45;
    });
    // the cabinet the plate is riveted to, standing on the floor
    const mx = 0.05;
    const top = Y(pr.y0) + 0.07;
    const x0 = X(pr.x0) - mx;
    const x1 = X(pr.x1) + mx;
    const zf = -T; // its face
    const depth = 0.55;
    const kickH = 0.07;
    const y0 = floorY + kickH;
    const cab = new THREE.Group();
    world.add(cab);
    const frame = (ax0, ay0, ax1, ay1) => ax1 > ax0 && ay1 > ay0 && part(new THREE.BoxGeometry(ax1 - ax0, ay1 - ay0, depth), M.paint, (ax0 + ax1) / 2, (ay0 + ay1) / 2, zf - depth / 2, cab);
    frame(x0, Y(pr.y0), x1, top); // above the plate
    frame(x0, y0, x1, Y(pr.y1)); // below it
    frame(x0, Y(pr.y1), X(pr.x0), Y(pr.y0)); // either side
    frame(X(pr.x1), Y(pr.y1), x1, Y(pr.y0));
    part(rbox(x1 - x0 + 0.01, 0.012, depth + 0.01, 0.004), M.paint, (x0 + x1) / 2, top + 0.006, zf - depth / 2, cab); // the top's lip
    part(new THREE.BoxGeometry(x1 - x0 - 0.06, kickH, depth - 0.06), M.kick, (x0 + x1) / 2, floorY + kickH / 2, zf - depth / 2 - 0.03, cab); // the kick plinth
    for (const x of [x0 + 0.05, x1 - 0.05]) {
      part(new THREE.CylinderGeometry(0.022, 0.026, 0.012, 24), M.foot, x, floorY + 0.006, zf - 0.06, cab);
      part(new THREE.CylinderGeometry(0.006, 0.006, kickH, 12), M.foot, x, floorY + kickH / 2, zf - 0.06, cab);
    }
    // a door under the plate: its seam, a row of pressed louvres and a chrome handle
    const dy0 = floorY + kickH + 0.035;
    const dy1 = Y(pr.y1) - 0.045;
    if (dy1 - dy0 > 0.08) {
      const dx0 = x0 + 0.045;
      const dx1 = x1 - 0.045;
      const seam = M.kick;
      for (const [w, h, x, y] of [[dx1 - dx0, 0.003, (dx0 + dx1) / 2, dy0], [dx1 - dx0, 0.003, (dx0 + dx1) / 2, dy1], [0.003, dy1 - dy0, dx0, (dy0 + dy1) / 2], [0.003, dy1 - dy0, dx1, (dy0 + dy1) / 2]])
        part(new THREE.BoxGeometry(w, h, 0.001), seam, x, y, zf + 0.0004, cab, false);
      const lw = Math.min(0.32, (dx1 - dx0) * 0.4);
      const n = Math.max(2, Math.min(7, Math.floor((dy1 - dy0 - 0.06) / 0.03)));
      for (let i = 0; i < n; i++) {
        const y = dy1 - 0.04 - i * 0.03;
        part(new THREE.BoxGeometry(lw, 0.006, 0.002), M.kick, dx0 + 0.04 + lw / 2, y, zf + 0.0006, cab, false); // the slot
        part(rbox(lw, 0.008, 0.008, 0.002), M.paint, dx0 + 0.04 + lw / 2, y + 0.006, zf + 0.003, cab); // its hood
      }
      const hx = dx1 - 0.05;
      const hy = (dy0 + dy1) / 2;
      const boss = part(new THREE.CylinderGeometry(0.012, 0.014, 0.012, 24), M.foot, hx, hy, zf + 0.006, cab);
      boss.rotation.x = Math.PI / 2;
      part(rbox(0.012, 0.075, 0.012, 0.004), M.foot, hx, hy - 0.02, zf + 0.016, cab); // the T-handle, hanging down
    }
    // inside, behind each window: a black housing and the drums
    for (const c of counters) buildCounter(c);
    place();
    dirty = true;
  }
  function buildCounter(c) {
    const g = new THREE.Group();
    world.add(g);
    const em = X(c.em);
    const r = (10 * em * 0.86) / TAU; // ten digits round, 0.86 em apart
    const zFront = -T - 0.008; // set back, so the window's edge shades the drums
    const zAxis = zFront - r;
    const cy = Y(c.r.y0 + c.r.h / 2);
    const left = X(c.r.x0) + em * 0.08;
    const dw = em * 0.62;
    // the housing: a dark box round the drums
    const hw = X(c.r.w) + em * 0.3;
    part(new THREE.BoxGeometry(hw, 2.3 * r, 0.004), M.housing, X(c.r.x0 + c.r.w / 2), cy, zAxis - r - 0.01, g, false);
    for (const s of [-1, 1]) part(new THREE.BoxGeometry(hw, 0.004, 2 * r + 0.02), M.housing, X(c.r.x0 + c.r.w / 2), cy + s * (r + 0.01), zAxis, g, false);
    c.drums = [];
    let x = left;
    const n = c.digits.length;
    const geo = drumGeo(r, dw);
    const rimGeo = new THREE.CylinderGeometry(r * 1.012, r * 1.012, em * 0.025, 48);
    for (let i = 0; i <= n; i++) {
      for (const s of c.seps.filter((q) => q.after === i)) {
        // a separator, painted on a fixed spacer between the drums
        const sw = em * 0.24;
        part(new THREE.PlaneGeometry(sw, em * 1.2), new THREE.MeshStandardMaterial({ map: glyphTex(s.ch), roughness: 0.6 }), x + sw / 2, cy, zFront - 0.001, g, false);
        x += sw;
      }
      if (i === n) break;
      const d = new THREE.Group();
      d.position.set(x + em * 0.34, cy, zAxis);
      g.add(d);
      const face = part(geo, M.digits[0], 0, 0, 0, d, false);
      face.receiveShadow = true;
      for (const sx of [-1, 1]) {
        const rim = part(rimGeo, M.rim, (sx * (dw + em * 0.025)) / 2, 0, 0, d, false);
        rim.rotation.z = Math.PI / 2;
      }
      c.drums.push({ g: d, face, k: n - 1 - i });
      x += em * 0.68;
    }
    // glass over the window
    const gl = part(new THREE.PlaneGeometry(X(c.r.w), X(c.r.h)), M.glass, X(c.r.x0 + c.r.w / 2), cy, -T * 0.45, g, false);
    gl.renderOrder = 2;
  }

  /* ---------- counting ---------- */
  let clock = 0;
  let inView = false;
  let started = false;
  let lastTick = 0;
  function startCount(c, from, delay) {
    c.from = from;
    c.v = from;
    c.mode = 'count';
    c.t0 = clock + delay;
    c.dur = 1.4 + 0.45 * Math.log10(Math.abs(c.T - from) + 1);
  }
  function resetCounter(c) {
    if (still) return;
    cue.pawl();
    // the knob throws every drum forward to the next zero, then the drive counts it up again
    c.mode = 'reset';
    c.reset = { t: 0, from: c.drums.map((d) => drumPos(c.v, d.k)) };
  }
  for (const c of counters) {
    c.el.addEventListener('click', () => resetCounter(c));
    c.el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        resetCounter(c);
      }
    });
  }
  function step(dt) {
    clock += dt;
    let moving = false;
    for (const c of counters) {
      let pos;
      if (c.mode === 'count') {
        if (clock < c.t0) continue;
        const x = clamp((clock - c.t0) / c.dur, 0, 1);
        c.v = c.from + (c.T - c.from) * ease(x);
        if (x >= 1) {
          c.v = c.T;
          c.mode = 'idle';
        }
        pos = c.drums.map((d) => drumPos(c.v, d.k));
        moving = true;
      } else if (c.mode === 'reset') {
        c.reset.t += dt;
        const x = clamp(c.reset.t / 0.45, 0, 1);
        const e = 1 - Math.pow(1 - x, 4);
        pos = c.reset.from.map((p) => p + (Math.ceil(p / 10 - 1e-6) * 10 - p) * e);
        if (x >= 1) {
          c.v = 0;
          startCount(c, 0, 0.25);
        }
        moving = true;
      } else continue;
      c.drums.forEach((d, i) => {
        const p = pos[i];
        const sp = Math.abs(p - (c.lastPos[i] ?? p)) / Math.max(dt, 1e-3); // digits a second
        if (d.k > 0 && Math.floor(p) !== Math.floor(c.lastPos[i] ?? p) && clock - lastTick > 0.045) {
          cue.flap(); // a carry clicks over
          lastTick = clock;
        }
        c.lastPos[i] = p;
        d.g.rotation.x = (-TAU * (p % 10)) / 10;
        const smear = sp * 4.3; // px of strip the drum turns through in a 1/30 s shutter
        let lv = 0;
        for (let j = 1; j < BLUR.length; j++) if (smear >= BLUR[j] * 0.7) lv = j;
        d.face.material = M.digits[lv];
      });
    }
    return moving;
  }
  function place() {
    for (const c of counters) {
      const v = c.mode === 'idle' && !started ? 0 : c.v;
      c.drums.forEach((d, i) => {
        const p = c.lastPos[i] ?? drumPos(v, d.k);
        d.g.rotation.x = (-TAU * (p % 10)) / 10;
        d.face.material = M.digits[0];
      });
    }
  }

  if (still) {
    started = true;
    for (const c of counters) c.v = c.T;
  }
  onVisible(plate, (v) => {
    inView = v;
    if (v && !started && !still) {
      started = true;
      counters.forEach((c) => startCount(c, 0, 0.3 + c.delay));
    }
  }, 0.25);

  makeStrips();
  measure();
  if (still) {
    for (const c of counters) c.lastPos = c.drums.map((d) => drumPos(c.T, d.k));
    place();
  }
  new ResizeObserver(() => measure()).observe(section);
  if (document.fonts?.ready)
    void document.fonts.ready.then(() => {
      const cs = getComputedStyle(counters[0]?.el ?? plate);
      fontCss = `${cs.fontWeight} 190px ${cs.fontFamily}`;
      makeStrips();
      measure();
    });
  {
    const cs = getComputedStyle(counters[0]?.el ?? plate);
    fontCss = `${cs.fontWeight} 190px ${cs.fontFamily}`;
    makeStrips();
  }

  addTicker((dt) => {
    dt = Math.min(dt, 0.05);
    const moving = inView && step(dt);
    if (!moving && !dirty) return;
    dirty = false;
    renderer.render(scene, cam);
  });

  window.__numbers = { state: () => counters.map((c) => ({ text: c.text, v: c.v, mode: c.mode })), reset: (i) => resetCounter(counters[i]) };
  return {
    set(keyName, text) {
      const c = counters.find((q) => q.el.dataset.key === keyName);
      if (!c) return;
      const digits = text.replace(/\D/g, '');
      if (digits.length !== c.digits.length) return; // a different shape of number: leave the plate as built
      c.T = Number(digits);
      c.text = text;
      c.el.setAttribute('aria-label', `${text}, count it again`);
      if (started && !still) startCount(c, c.v, 0);
      else if (still) {
        c.v = c.T;
        c.lastPos = c.drums.map((d) => drumPos(c.T, d.k));
        place();
        dirty = true;
      }
    },
  };
}
