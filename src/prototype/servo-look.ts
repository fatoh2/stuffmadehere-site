// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The servo scroll in the C3 look. Today the servo is invisible: the wheel sets a target, a PID loop
 * drives the page to it and the detents catch at every section. Here the machine is drawn down the
 * right edge of the window as the page's own scrollbar: a belt-driven linear axis. An aluminium
 * extrusion, a toothed belt from a stepper at the bottom to an idler at the top, and a carriage whose
 * height is the page's position. A red pointer is the target: it jumps when you scroll, the carriage
 * chases it with the tuned response (the gap is the controller's error), the belt and the encoder disc
 * run, and a spring plunger on the carriage drops into a notch at each section top. The LED says
 * seated (green), travelling (amber) or straining against a stop (red). Hover a notch to see its
 * section, click to go there, drag the carriage to scrub. The tuning panel gets a live trace of the
 * target and the page, so changing P, I and D shows the overshoot it causes. Desktop only, like the
 * servo itself. */
import * as THREE from 'https://esm.sh/three@0.170.0';
import { RGBELoader } from 'https://esm.sh/three@0.170.0/examples/jsm/loaders/RGBELoader.js';
import { addTicker } from '../lib/loop';
import { cue } from '../lib/sound';
import { clamp } from '../lib/motor';
import { rbox, brushedMap, HDRI, SHOP_ROT } from './hoop-looks';

const WIDTH = 56; // px, the gutter down the right edge: the page makes room for it, as for a scrollbar
const K = 1.3; // px per model unit
const TOP = 92; // px kept clear under the lock
const RAIL_X = 3;
const BAR_X = -15;
const PULLEY_R = 5;

export function mountServoLook({ servo, panel }) {
  if (!servo.active || !window.__servo) return null;
  panel?.classList.add('proto-servo');
  document.documentElement.classList.add('proto-servo-gutter');
  const canvas = document.createElement('canvas');
  canvas.className = 'servo-rail';
  canvas.setAttribute('aria-hidden', 'true'); // a pointer shortcut; keys and screen readers keep the native scroll
  document.body.append(canvas);
  const tag = document.createElement('p');
  tag.className = 'tag servo-tag';
  tag.hidden = true;
  document.body.append(tag);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8d8c88, 0.5));
  let dirty = 3;
  new RGBELoader().load(HDRI('workshop'), (tex) => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(tex).texture;
    scene.environmentRotation.y = -SHOP_ROT;
    tex.dispose();
    pm.dispose();
    dirty = 3;
  });
  const key = new THREE.DirectionalLight(0xfff6ea, 1.6);
  key.position.set(-60, 80, 120);
  key.castShadow = true;
  key.shadow.mapSize.set(128, 1024);
  key.shadow.radius = 3;
  key.shadow.bias = -0.002;
  scene.add(key, key.target);
  // units are CSS pixels; a straight-on view, the rail turned a little so its sides show
  const cam = new THREE.OrthographicCamera(-WIDTH / 2, WIDTH / 2, 100, -100, 1, 1000);
  cam.position.set(0, 0, 400);

  /* ---------- materials ---------- */
  const brushed = brushedMap();
  brushed.repeat.set(1, 40);
  const mat = {
    alu: new THREE.MeshStandardMaterial({ color: 0xd8dbdf, metalness: 1, roughness: 1, roughnessMap: brushed }),
    steel: new THREE.MeshStandardMaterial({ color: 0x9da2a8, metalness: 1, roughness: 0.35 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1c1d20, metalness: 0.55, roughness: 0.42 }),
    slot: new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.2, roughness: 0.8 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xcaa148, metalness: 1, roughness: 0.28 }),
    red: new THREE.MeshStandardMaterial({ color: 0xd9281e, metalness: 0.2, roughness: 0.45 }),
    led: new THREE.MeshBasicMaterial({ color: 0x37d67a, toneMapped: false }),
  };
  const beltTex = stripes(THREE);
  const beltMat = new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.8, metalness: 0 });
  const encTex = encoderTexture(THREE);

  const add = (geo, m, x, y, z, parent, shadow = true) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = shadow;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  };

  /* ---------- the axis, rebuilt for the window's height ---------- */
  const world = new THREE.Group();
  world.rotation.y = -0.32;
  world.scale.setScalar(K);
  scene.add(world);
  const fixedG = new THREE.Group();
  world.add(fixedG);
  const carG = new THREE.Group();
  world.add(carG);
  const marker = new THREE.Group();
  world.add(marker);
  let H = innerHeight;
  let yTop = 0; // the idler's centre
  let yBot = 0; // the motor pulley's centre
  let cTop = 0; // the carriage's centre at the top of its travel
  let cBot = 0;
  let pulley = null;
  let encoder = null;
  let idler = null;
  const belts = [];
  let notches = [];
  let ball = null;
  let ledMesh = null;
  let catcher = null;

  // the carriage: an anodised plate on four V-wheels, an LED and a spring plunger reaching for the detent bar
  {
    add(rbox(22, 36, 5, 1.2), mat.black, RAIL_X, 0, 12.5, carG);
    add(rbox(17, 30, 1.6, 0.6), mat.alu, RAIL_X, 0, 15.6, carG);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const w = add(new THREE.CylinderGeometry(3.6, 3.6, 3, 16), mat.black, RAIL_X + sx * 9.6, sy * 13, 6, carG);
      w.rotation.x = Math.PI / 2;
      const b = add(new THREE.CylinderGeometry(1.1, 1.1, 1, 10), mat.black, RAIL_X + sx * 6.3, sy * 12.6, 16.7, carG, false);
      b.rotation.x = Math.PI / 2;
    }
    const housing = add(new THREE.CylinderGeometry(2.6, 2.6, 6, 14), mat.brass, -10.5, 0, 8, carG);
    housing.rotation.z = Math.PI / 2;
    ball = add(new THREE.SphereGeometry(2.1, 16, 12), mat.steel, -13.2, 0, 8, carG);
    ledMesh = add(new THREE.SphereGeometry(1.7, 12, 8), mat.led, RAIL_X, 7, 16.6, carG, false);
  }
  // the target: a red pointer on the rail's right-hand side
  {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(7, 4);
    s.lineTo(7, -4);
    s.lineTo(0, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false });
    add(g, mat.red, RAIL_X + 9, 0, 6, marker);
  }

  function build() {
    H = innerHeight;
    renderer.setSize(WIDTH, H, false);
    canvas.style.height = `${H}px`;
    cam.top = H / 2;
    cam.bottom = -H / 2;
    cam.updateProjectionMatrix();
    Object.assign(key.shadow.camera, { left: -40, right: 40, top: H / 2 + 20, bottom: -H / 2 - 20, near: 1, far: 600 });
    key.shadow.camera.updateProjectionMatrix();
    fixedG.clear();
    belts.length = 0;
    yTop = (H / 2 - TOP) / K;
    yBot = (-H / 2 + 40) / K;
    cTop = yTop - 26;
    cBot = yBot + 38;
    const len = yTop - yBot + 14;
    const mid = (yTop + yBot) / 2;
    // the extrusion with its slot, the detent bar beside it
    add(rbox(16, len, 16, 1.4), mat.alu, RAIL_X, mid, 0, fixedG);
    add(rbox(4, len - 4, 0.6, 0.2), mat.slot, RAIL_X, mid, 8.1, fixedG, false);
    add(rbox(4, len - 10, 8, 0.6), mat.steel, BAR_X, mid, 2, fixedG);
    // the belt: two strands on the rail's face, running with the carriage
    for (const sx of [-1, 1]) {
      const t = beltTex.clone();
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(1, (yTop - yBot) / 3);
      t.needsUpdate = true;
      const m = beltMat.clone();
      m.map = t;
      add(new THREE.PlaneGeometry(3.4, yTop - yBot), m, RAIL_X + sx * PULLEY_R, mid, 9.2, fixedG, false);
      belts.push({ t, sx });
    }
    // the idler at the top on its bracket
    add(rbox(20, 12, 4, 1), mat.alu, RAIL_X, yTop + 3, 10.5, fixedG);
    idler = add(new THREE.CylinderGeometry(PULLEY_R + 1, PULLEY_R + 1, 4, 24), mat.steel, RAIL_X, yTop, 13.5, fixedG);
    idler.rotation.x = Math.PI / 2;
    // the stepper at the bottom, its pulley and the encoder disc in front of it
    add(rbox(26, 26, 22, 1.5), mat.black, RAIL_X, yBot - 4, -2, fixedG);
    for (const sy of [-1, 1]) add(rbox(26.4, 2.4, 22.4, 0.6), mat.alu, RAIL_X, yBot - 4 + sy * 9.5, -2, fixedG);
    pulley = add(new THREE.CylinderGeometry(PULLEY_R + 0.6, PULLEY_R + 0.6, 5, 20), mat.alu, RAIL_X, yBot, 11, fixedG);
    pulley.rotation.x = Math.PI / 2;
    encoder = add(new THREE.CircleGeometry(10, 40), new THREE.MeshStandardMaterial({ map: encTex, metalness: 1, roughness: 0.3, transparent: true }), RAIL_X, yBot, 14.2, fixedG, false);
    // the shadow on the page behind
    catcher = add(new THREE.PlaneGeometry((WIDTH * 3) / K, (H * 1.2) / K), new THREE.ShadowMaterial({ opacity: 0.22 }), 0, 0, -12, fixedG, false);
    catcher.castShadow = false;
    notches = [];
    dirty = 3;
  }

  /* ---------- notches: one per section top, a V cut into the bar and a tick on the rail ---------- */
  const names = new Map();
  let notchKey = '';
  function placeNotches(det, max) {
    const k = det.join(',') + '|' + max + '|' + H;
    if (k === notchKey) return;
    notchKey = k;
    for (const n of notches) fixedG.remove(n.v, n.t);
    notches = det.map((y) => {
      const ry = railY(y, max);
      const v = add(new THREE.BoxGeometry(3.4, 3.4, 8.4), mat.slot, BAR_X + 2.2, ry, 2, fixedG, false);
      v.rotation.z = Math.PI / 4;
      const t = add(new THREE.BoxGeometry(5, 0.8, 1), mat.slot, RAIL_X + 9.5, ry, 4, fixedG, false);
      return { y, ry, v, t };
    });
    // the section names: the short ones the lock's menu uses (the top of the page has none, so it reads "Top")
    names.clear();
    for (const a of document.querySelectorAll('#lockList .lock__here a[href^="#"]')) {
      const s = document.getElementById(a.getAttribute('href').slice(1));
      if (s) names.set(Math.round(s.getBoundingClientRect().top + scrollY), a.textContent.trim());
    }
    dirty = 3;
  }
  const railY = (pageY, max) => cTop - (max > 0 ? clamp(pageY / max, 0, 1) : 0) * (cTop - cBot);
  const pageY = (ry, max) => clamp((cTop - ry) / (cTop - cBot), 0, 1) * max;
  const toScreen = (ry) => H / 2 - ry * K;
  const fromScreen = (sy) => (H / 2 - sy) / K;

  /* ---------- the pointer: hover a notch for its section, click to go, drag the carriage ---------- */
  let maxScroll = 1;
  let hover = null;
  let drag = null;
  let carY = 0;
  function nearest(sy) {
    let best = null;
    for (const n of notches) if (!best || Math.abs(toScreen(n.ry) - sy) < Math.abs(toScreen(best.ry) - sy)) best = n;
    return best;
  }
  function showTag(n) {
    if (hover === n) return;
    hover = n;
    if (!n) {
      tag.hidden = true;
      return;
    }
    let name = '';
    for (const [top, t] of names) if (Math.abs(top - n.y) < 3) name = t;
    tag.textContent = name || 'Top';
    tag.style.top = `${toScreen(n.ry)}px`;
    tag.style.right = '';
    tag.hidden = false;
    // never over the panel's side tabs: where the two would meet, the tag moves out past them
    const pr = panel?.getBoundingClientRect();
    const tr = tag.getBoundingClientRect();
    if (pr && pr.width && tr.top < pr.bottom + 6 && tr.bottom > pr.top - 6) tag.style.right = `${document.documentElement.clientWidth - pr.left + 10}px`;
  }
  canvas.addEventListener('pointermove', (e) => {
    if (drag) {
      servo.scrollTo(pageY(fromScreen(e.clientY - drag.dy), maxScroll));
      showTag(null);
      return;
    }
    const n = nearest(e.clientY);
    showTag(n && Math.abs(toScreen(n.ry) - e.clientY) < 14 ? n : null);
  });
  canvas.addEventListener('pointerleave', () => {
    if (!drag) showTag(null);
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const cs = toScreen(carY);
    if (Math.abs(e.clientY - cs) < 26) {
      drag = { dy: e.clientY - cs };
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic */
      }
      canvas.style.cursor = 'grabbing';
      return;
    }
    const n = nearest(e.clientY);
    if (n) servo.scrollTo(n.y);
  });
  const endDrag = () => {
    drag = null;
    canvas.style.cursor = '';
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  /* ---------- the scope in the tuning panel: target and page over the last three seconds ---------- */
  const body = panel?.querySelector('#servoBody');
  let scope = null;
  if (body) {
    scope = document.createElement('canvas');
    scope.className = 'servo-scope';
    scope.width = 480;
    scope.height = 180;
    body.prepend(scope);
  }
  const hist = [];
  let stepAt = -1;
  let stepDir = 0;
  let stepFrom = 0;
  function drawScope(now, sp) {
    const g = scope.getContext('2d');
    const w = scope.width;
    const h = scope.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#15161a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(232,233,230,0.08)';
    g.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      g.beginPath();
      g.moveTo((w * i) / 6, 0);
      g.lineTo((w * i) / 6, h);
      g.stroke();
    }
    for (let i = 1; i < 3; i++) {
      g.beginPath();
      g.moveTo(0, (h * i) / 3);
      g.lineTo(w, (h * i) / 3);
      g.stroke();
    }
    if (hist.length < 2) return;
    let lo = Infinity;
    let hi = -Infinity;
    for (const q of hist) {
      lo = Math.min(lo, q.sp, q.x);
      hi = Math.max(hi, q.sp, q.x);
    }
    if (hi - lo < 60) {
      const c = (hi + lo) / 2;
      lo = c - 30;
      hi = c + 30;
    }
    const pad = (hi - lo) * 0.12;
    lo -= pad;
    hi += pad;
    const X = (t) => w - ((now - t) / 3000) * w;
    const Y = (v) => 14 + ((v - lo) / (hi - lo)) * (h - 28); // down the page is down the screen
    const line = (key, col, stepped) => {
      g.strokeStyle = col;
      g.lineWidth = 3;
      g.beginPath();
      hist.forEach((q, i) => {
        const x = X(q.t);
        const y = Y(q[key]);
        if (!i) g.moveTo(x, y);
        else {
          if (stepped) g.lineTo(x, Y(hist[i - 1][key]));
          g.lineTo(x, y);
        }
      });
      g.stroke();
    };
    line('sp', '#ff4b36', true);
    line('x', '#e8e9e6', false);
    g.font = '700 20px Chivo, sans-serif';
    g.fillStyle = '#ff4b36';
    g.fillText('TARGET', 12, 26);
    g.fillStyle = '#e8e9e6';
    g.fillText('PAGE', 104, 26);
    // the overshoot of the last move, the number the knobs change
    if (stepAt > 0) {
      let over = 0;
      for (const q of hist) if (q.t >= stepAt) over = Math.max(over, (q.x - sp) * stepDir);
      const t = over > 1.5 ? `OVERSHOOT ${Math.round(over)} PX` : 'NO OVERSHOOT';
      g.textAlign = 'right';
      g.fillStyle = 'rgba(232,233,230,0.75)';
      g.fillText(t, w - 12, h - 12);
      g.textAlign = 'left';
    }
  }

  /* ---------- every frame ---------- */
  let lastX = 0;
  let travel = 0;
  let wasOn = true;
  let wasAt = 0;
  let ledState = '';
  let seat = 0;
  build();
  addEventListener('resize', () => {
    build();
    notchKey = '';
  });
  addTicker(() => {
    const st = window.__servo();
    const se = document.scrollingElement || document.documentElement;
    const max = Math.max(1, se.scrollHeight - innerHeight);
    maxScroll = max;
    placeNotches(st.detents, max);
    const now = performance.now();
    // the carriage follows the page, the pointer the target
    const y = railY(st.x, max);
    const tgt = railY(st.sp, max);
    if (Math.abs(y - carY) > 0.02 || Math.abs(marker.position.y - tgt) > 0.02) dirty = 2;
    travel += y - carY;
    carY = y;
    carG.position.y = y;
    marker.position.y = tgt;
    // the belt runs with the carriage, the pulleys and the encoder turn
    for (const b of belts) b.t.offset.y = (b.sx * -travel) / 3;
    if (pulley) {
      pulley.rotation.y = travel / PULLEY_R;
      encoder.rotation.z = -travel / PULLEY_R;
      idler.rotation.y = travel / (PULLEY_R + 1);
    }
    // the plunger: in the notch when seated, riding the bar's edge between notches
    const L = st.latch;
    const onNotch = notches.some((n) => Math.abs(n.ry - y) < 0.8);
    const want = L.on && onNotch ? 1 : 0;
    seat += (want - seat) * 0.35;
    ball.position.x = -13.2 - 1.3 * seat;
    if (L.on && (!wasOn || Math.abs(L.at - wasAt) > 2)) cue.index(); // it dropped into a notch
    wasOn = L.on;
    wasAt = L.at;
    const led = L.on && L.push > 0 ? 'strain' : L.on && Math.abs(st.x - st.sp) < 2 ? 'seated' : 'moving';
    if (led !== ledState) {
      ledState = led;
      mat.led.color.set(led === 'seated' ? 0x37d67a : led === 'strain' ? 0xff4b36 : 0xffb020);
      dirty = 2;
    }
    // the scope's record
    if (scope) {
      const last = hist[hist.length - 1];
      if (last && Math.abs(st.sp - last.sp) > 20) {
        stepAt = now;
        stepDir = Math.sign(st.sp - last.sp);
        stepFrom = last.x;
      }
      hist.push({ t: now, sp: st.sp, x: st.x });
      while (hist.length && hist[0].t < now - 3000) hist.shift();
      if (panel.classList.contains('is-open')) drawScope(now, st.sp);
    }
    lastX = st.x;
    if (dirty > 0) {
      renderer.render(scene, cam);
      dirty--;
    }
  });
  window.__servoLook = { hist: () => hist.map((q) => [Math.round(performance.now() - q.t), Math.round(q.sp), Math.round(q.x)]), notches: () => notches.map((n) => Math.round(toScreen(n.ry))), car: () => Math.round(toScreen(carY)) };
  return { canvas };
}

/* the belt's teeth, across it */
function stripes(THREE) {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 8;
  const x = c.getContext('2d');
  x.fillStyle = '#18191b';
  x.fillRect(0, 0, 8, 8);
  x.fillStyle = '#34363a';
  x.fillRect(0, 0, 8, 3);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return t;
}

/* the encoder disc: aluminium with twelve slots, so it reads as turning */
function encoderTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#c9cdd2';
  x.beginPath();
  x.arc(64, 64, 63, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#16171a';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    x.beginPath();
    x.arc(64, 64, 58, a, a + 0.22);
    x.arc(64, 64, 40, a + 0.22, a, true);
    x.closePath();
    x.fill();
  }
  x.fillStyle = '#8e9399';
  x.beginPath();
  x.arc(64, 64, 12, 0, Math.PI * 2);
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
