// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The lock menu in the C3 look. Today it is two flat drawings: a strip of pin stacks a key slides
 * under as you scroll, and a deadbolt plate that opens the menu door. Here both are machined parts.
 * The cylinder is a cutaway: a brass housing and plug sliced down the middle, nine pin chambers (one
 * per section; today's strip has room for only six), each with a pointed brass key pin, a steel driver
 * (plain, spool or serrated, like security pins) and a coil spring. A brass key comes in from the left
 * as you scroll; its ramp lifts each stack until the key pin's top meets the shear line and the spring
 * is squeezed, at the moment that section arrives. The section you are in has a red key pin. The pins
 * are still the buttons that take you there; hovering one lifts it a touch. The deadbolt beside it is
 * brushed steel with slotted screws, a brass plug with the key in it, a bolt and a lamp: opening the
 * menu turns the key a quarter, draws the bolt back and lights the lamp. */
import * as THREE from 'https://esm.sh/three@0.170.0';
import { RGBELoader } from 'https://esm.sh/three@0.170.0/examples/jsm/loaders/RGBELoader.js';
import { clamp } from '../lib/motor';
import { rbox, brushedMap, HDRI, SHOP_ROT } from './hoop-looks';

const TAU = Math.PI * 2;
const CYL_W = 260;
const LEFT = CYL_W + 40; // px of canvas left of the cylinder: the whole key waits there at the top of the page
const PLUG_Y = -32.5; // the plug's axis, which it turns about when the last pin sets
const PAD = 8;
const SHEAR = -23;
const FLOOR = -38; // the keyway's floor
const TOPC = -4; // the top of the chambers
const RAMP = 9;
const PIN_R = 3.2;

export function mountLockLook({ nav }) {
  nav.classList.add('proto-lock');
  const cylEl = nav.querySelector('.lock__cyl');
  const keyEl = nav.querySelector('.lock__key');
  const list = nav.querySelector('#lockList');
  const pinButtons = () => [...nav.querySelectorAll('.lock__pin')];
  const ids = [...list.querySelectorAll('.lock__here a[href^="#"]')].map((a) => a.getAttribute('href').slice(1));

  const canvas = document.createElement('canvas');
  canvas.className = 'lock3d';
  canvas.setAttribute('aria-hidden', 'true');
  nav.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8d8c88, 0.6));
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
  const key = new THREE.DirectionalLight(0xfff6ea, 1.5);
  key.position.set(-120, 160, 220);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 256);
  key.shadow.bias = -0.002;
  scene.add(key, key.target);
  const cam = new THREE.OrthographicCamera(-100, 100, 30, -30, 1, 2000);
  cam.position.set(0, 0, 800);

  /* ---------- materials ---------- */
  const brushed = brushedMap();
  brushed.repeat.set(1, 6);
  const m = {
    brass: new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 1, roughness: 0.3 }),
    brassCut: new THREE.MeshStandardMaterial({ color: 0xdcbc6a, metalness: 1, roughness: 0.2 }), // the sawn, polished face
    brassDeep: new THREE.MeshStandardMaterial({ color: 0x4a3818, metalness: 1, roughness: 0.6, side: THREE.DoubleSide }),
    key: new THREE.MeshStandardMaterial({ color: 0xe3bb52, metalness: 1, roughness: 0.18, transparent: true }), // it fades under the menu's door
    groove: new THREE.MeshStandardMaterial({ color: 0x4a3818, metalness: 1, roughness: 0.6, transparent: true }),
    plug: new THREE.MeshStandardMaterial({ color: 0xd2ad55, metalness: 1, roughness: 0.24 }),
    keyPin: new THREE.MeshStandardMaterial({ color: 0xd6b25a, metalness: 1, roughness: 0.22 }),
    here: new THREE.MeshStandardMaterial({ color: 0xd9281e, metalness: 0.6, roughness: 0.32 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xb9bdc2, metalness: 1, roughness: 0.28 }),
    spring: new THREE.MeshStandardMaterial({ color: 0x9fa4aa, metalness: 1, roughness: 0.35 }),
    plate: new THREE.MeshStandardMaterial({ color: 0xc3c6ca, metalness: 1, roughness: 1, roughnessMap: brushed }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1c1d20, metalness: 0.55, roughness: 0.42 }),
    slot: new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.2, roughness: 0.8 }),
    lamp: new THREE.MeshBasicMaterial({ color: 0x3a3b3f, toneMapped: false }),
  };
  const add = (geo, mat, x, y, z, parent, shadow = true) => {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z);
    o.castShadow = shadow;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const halfBore = (r, h) => new THREE.CylinderGeometry(r, r, h, 18, 1, true, Math.PI / 2, Math.PI); // the back half of a drilled hole

  const world = new THREE.Group(); // its origin is the deadbolt's middle, so the turn leaves the menu button where the page has it
  world.rotation.set(0.1, -0.22, 0, 'YXZ'); // tilt first, then turn: a long part stays level
  scene.add(world);
  const cylG = new THREE.Group();
  world.add(cylG);
  const plugG = new THREE.Group(); // the plug, its key pins and the key: they turn together once every pin is set
  plugG.position.y = PLUG_Y;
  cylG.add(plugG);
  const boltG = new THREE.Group();
  world.add(boltG);
  const shadeG = new THREE.Group();
  world.add(shadeG);

  /* ---------- the cylinder, cut down the middle ---------- */
  let pins = [];
  let keyG = null;
  function buildCylinder(xs) {
    cylG.clear();
    plugG.clear();
    cylG.add(plugG);
    // the housing's back half and its sawn face, the hole in it the plug's band and the chambers
    add(rbox(CYL_W, 44, 12, 3), m.brass, CYL_W / 2, -22, -6.4, cylG);
    const face = new THREE.Shape();
    face.moveTo(0, -44);
    face.lineTo(CYL_W, -44);
    face.lineTo(CYL_W, 0);
    face.lineTo(0, 0);
    face.lineTo(0, -44);
    const hole = new THREE.Path();
    hole.moveTo(5, -42);
    hole.lineTo(CYL_W - 5, -42);
    hole.lineTo(CYL_W - 5, SHEAR);
    for (let i = xs.length - 1; i >= 0; i--) {
      hole.lineTo(xs[i] + PIN_R + 0.4, SHEAR);
      hole.lineTo(xs[i] + PIN_R + 0.4, TOPC);
      hole.lineTo(xs[i] - PIN_R - 0.4, TOPC);
      hole.lineTo(xs[i] - PIN_R - 0.4, SHEAR);
    }
    hole.lineTo(5, SHEAR);
    hole.lineTo(5, -42);
    face.holes.push(hole);
    add(new THREE.ExtrudeGeometry(face, { depth: 1.6, bevelEnabled: false }), m.brassCut, 0, 0, -0.4, cylG);
    // the plug's back half and its own sawn face: the keyway and the plug's half of each chamber
    const plugBack = add(new THREE.CylinderGeometry(9.4, 9.4, CYL_W - 10, 28, 1, true, Math.PI / 2, Math.PI), m.brassDeep, CYL_W / 2, -32.5 - PLUG_Y, -0.6, plugG);
    plugBack.rotation.z = Math.PI / 2;
    const pf = new THREE.Shape();
    pf.moveTo(5, -42);
    pf.lineTo(CYL_W - 5, -42);
    pf.lineTo(CYL_W - 5, SHEAR);
    pf.lineTo(5, SHEAR);
    pf.lineTo(5, -42);
    const kw = new THREE.Path();
    kw.moveTo(7, FLOOR);
    kw.lineTo(CYL_W - 7, FLOOR);
    kw.lineTo(CYL_W - 7, FLOOR + 8);
    for (let i = xs.length - 1; i >= 0; i--) {
      kw.lineTo(xs[i] + PIN_R + 0.4, FLOOR + 8);
      kw.lineTo(xs[i] + PIN_R + 0.4, SHEAR - 0.6);
      kw.lineTo(xs[i] - PIN_R - 0.4, SHEAR - 0.6);
      kw.lineTo(xs[i] - PIN_R - 0.4, FLOOR + 8);
    }
    kw.lineTo(7, FLOOR + 8);
    kw.lineTo(7, FLOOR);
    pf.holes.push(kw);
    add(new THREE.ExtrudeGeometry(pf, { depth: 1, bevelEnabled: false }), m.plug, 0, -PLUG_Y, -0.9, plugG);
    // the keyway's shadowed back, so the key shows against it
    add(new THREE.BoxGeometry(CYL_W - 14, 8, 0.4), m.slot, CYL_W / 2, FLOOR + 4 - PLUG_Y, -3, plugG, false);
    // the shear line, scribed across the cut
    add(new THREE.BoxGeometry(CYL_W - 10, 0.5, 0.4), m.slot, CYL_W / 2, SHEAR, 1.3, cylG, false);
    // the front flange the key goes through
    add(rbox(5, 50, 16, 1.6), m.brass, -2.5, -22, 0, cylG);
    // each chamber: the back half of its bore, a key pin, a driver and a spring
    pins = xs.map((x, i) => {
      add(halfBore(PIN_R + 0.4, TOPC - SHEAR), m.brassDeep, x, (TOPC + SHEAR) / 2, -0.4, cylG, false);
      add(halfBore(PIN_R + 0.4, SHEAR - (FLOOR + 8)), m.brassDeep, x, (SHEAR + FLOOR + 8) / 2 - PLUG_Y, -0.4, plugG, false);
      const kp = add(new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(PIN_R, 2.2), new THREE.Vector2(PIN_R, 8.4), new THREE.Vector2(PIN_R - 0.5, 9), new THREE.Vector2(0, 9)], 20), m.keyPin, x, 0, 0, plugG);
      const drv = add(driverGeo(i % 3), m.steel, x, 0, 0, cylG);
      const spring = add(springGeo(), m.spring, x, 0, 0, cylG);
      return { x, kp, drv, spring, lift: 0, hover: 0, hoverT: 0 };
    });
    // the key: a blade with a ramp at its tip, a groove along it, a bow with a hole
    keyG = new THREE.Group();
    plugG.add(keyG);
    const blade = new THREE.Shape();
    blade.moveTo(0, 1);
    blade.lineTo(-RAMP, 6);
    blade.lineTo(-CYL_W - 6, 6);
    blade.lineTo(-CYL_W - 6, 9);
    blade.lineTo(-CYL_W - 14, 9);
    blade.lineTo(-CYL_W - 14, -3);
    blade.lineTo(-CYL_W - 6, -3);
    blade.lineTo(-CYL_W - 6, 0);
    blade.lineTo(-1, 0);
    blade.lineTo(0, 1);
    const bow = new THREE.Shape();
    bow.absarc(-CYL_W - 25, 3, 12.5, 0, TAU, false);
    const eye = new THREE.Path();
    eye.absarc(-CYL_W - 29, 3, 3.4, 0, TAU, true);
    bow.holes.push(eye);
    add(new THREE.ExtrudeGeometry([blade, bow], { depth: 2.4, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelSegments: 1 }), m.key, 0, 0, -1.2, keyG);
    add(new THREE.BoxGeometry(CYL_W - 4, 0.7, 0.3), m.groove, -CYL_W / 2 - 8, 3, 1.6, keyG, false);
    keyG.position.y = FLOOR - PLUG_Y;
    dirty = 3;
  }

  /* ---------- the deadbolt: the menu button ---------- */
  let bow = null;
  let bolt = null;
  {
    add(rbox(86, 44, 3, 5), m.plate, 43, -22, 0, boltG);
    for (const [sx, sy] of [[8, -8], [78, -8], [8, -36], [78, -36]]) {
      const s = add(new THREE.SphereGeometry(2.7, 14, 8, 0, TAU, 0, Math.PI / 2), m.steel, sx, sy, 1.4, boltG);
      s.rotation.x = Math.PI / 2;
      s.scale.y = 0.45;
      add(new THREE.BoxGeometry(4.6, 0.9, 0.8), m.slot, sx, sy, 2.6, boltG, false).rotation.z = 0.5;
    }
    const ring = add(new THREE.CylinderGeometry(13.5, 13.5, 2.2, 36), m.steel, 23, -22, 2.4, boltG);
    ring.rotation.x = Math.PI / 2;
    const plug = add(new THREE.CylinderGeometry(11, 11, 2.6, 36), m.brass, 23, -22, 2.8, boltG);
    plug.rotation.x = Math.PI / 2;
    // the key standing in the plug, its bow towards you; it turns a quarter to open the door
    bow = new THREE.Group();
    bow.position.set(23, -22, 4);
    boltG.add(bow);
    const b = new THREE.Shape();
    b.moveTo(-3, 0);
    b.lineTo(3, 0);
    b.lineTo(3, 6);
    b.absarc(0, 13, 7, -0.45, Math.PI + 0.45, false);
    b.lineTo(-3, 0);
    const bh = new THREE.Path();
    bh.absarc(0, 14, 2.6, 0, TAU, true);
    b.holes.push(bh);
    const bg = new THREE.ExtrudeGeometry(b, { depth: 2, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelSegments: 1 });
    bg.translate(0, 0, -1);
    const bm = add(bg, m.brass, 0, 0, 0, bow);
    // the bow stands out of the plate towards you, seen edge on: its length along z, its width up the plate
    bm.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
    add(rbox(38, 18, 6, 3), m.dark, 63, -22, 2.2, boltG);
    bolt = add(rbox(50, 11, 4, 2), m.steel, 75, -22, 4.6, boltG);
    add(new THREE.SphereGeometry(2.2, 12, 8), m.lamp, 49, -22, 6.2, boltG, false);
  }

  /* ---------- layout from the page ---------- */
  let W = 100;
  let H = 60;
  let hasCyl = false;
  let canvasLeft = 0;
  let boltLeft = 0; // canvas px where the deadbolt starts: the menu's door never covers it
  let keyStart = 0; // where the key's tip is at the top of the page: the keyway's mouth, room allowing
  function layout() {
    const nr = nav.getBoundingClientRect();
    const cr = cylEl.getBoundingClientRect();
    const kr = keyEl.getBoundingClientRect();
    hasCyl = cr.width > 0 && getComputedStyle(cylEl).display !== 'none';
    const left = hasCyl ? cr.left - LEFT : kr.left - PAD;
    const right = kr.right + PAD;
    W = Math.round(right - left);
    H = Math.round(kr.height + PAD * 2);
    canvasLeft = left;
    canvas.style.left = `${left - nr.left}px`;
    canvas.style.top = `${kr.top - nr.top - PAD}px`;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    renderer.setSize(W, H, false);
    Object.assign(cam, { left: -W / 2, right: W / 2, top: H / 2, bottom: -H / 2 });
    cam.updateProjectionMatrix();
    Object.assign(key.shadow.camera, { left: -W, right: W, top: H, bottom: -H, near: 1, far: 2000 });
    key.shadow.camera.updateProjectionMatrix();
    const at = (x, y) => [x - left - W / 2, H / 2 - (y - (kr.top - PAD))];
    const [bx, by] = at(kr.left, kr.top);
    world.position.set(bx + 43, by - 22, 0);
    boltG.position.set(-43, 22, 0);
    cylG.visible = hasCyl;
    boltLeft = kr.left - 4 - left;
    if (hasCyl) {
      const [cx, cy] = at(cr.left, cr.top);
      cylG.position.set(cx - (bx + 43), cy - (by - 22), 0);
      const xs = pinButtons().map((p) => {
        p.style.transform = '';
        const r = p.getBoundingClientRect();
        return r.left + r.width / 2 - cr.left;
      });
      if (xs.length && (pins.length !== xs.length || pins.some((p, i) => Math.abs(p.x - xs[i]) > 0.5))) buildCylinder(xs);
      // at the top of the page the whole key waits outside the keyway; where the page's wordmark leaves less room
      // (a narrow tablet), it waits already partly in
      let clear = 8;
      const wm = document.querySelector('.wordmark');
      if (wm && wm.getBoundingClientRect().top + scrollY < kr.bottom) {
        const rg = document.createRange();
        const tw = document.createTreeWalker(wm, NodeFilter.SHOW_TEXT);
        while (tw.nextNode()) {
          rg.selectNodeContents(tw.currentNode);
          const b = rg.getBoundingClientRect();
          if (b.width) clear = Math.max(clear, b.right + 16);
        }
      }
      keyStart = clamp(CYL_W + 40 - (cr.left - clear), 0, pins[0] ? pins[0].x - 1 : 0); // never so far in that it lifts a pin
      knotsAt = -1;
      // the lock is turned a little to show its depth, so each pin's button goes where its pin is drawn
      scene.updateMatrixWorld(true);
      pinButtons().forEach((b, i) => {
        if (!pins[i]) return;
        const v = cylG.localToWorld(new THREE.Vector3(pins[i].x, SHEAR, 0));
        b.style.transform = `translateX(${(left + W / 2 + v.x - (cr.left + xs[i])).toFixed(1)}px)`;
      });
    }
    shadeG.clear();
    add(new THREE.PlaneGeometry(W * 2, H * 3), new THREE.ShadowMaterial({ opacity: 0.2 }), 0, 0, -14, shadeG, false).castShadow = false;
    dirty = 3;
  }

  /* ---------- the key's travel: each stack sets as its section arrives ---------- */
  let knots = [];
  let knotsAt = -1;
  function keyX(y, now) {
    if (now - knotsAt > 500) {
      knotsAt = now;
      const vh = innerHeight;
      const max = Math.max(1, document.documentElement.scrollHeight - vh);
      knots = [[0, keyStart]]; // at the top of the page the key's tip is at the keyway's mouth
      ids.forEach((id, i) => {
        const el = document.getElementById(id);
        if (!el || !pins[i]) return;
        // the last stack sets as its band comes up the screen, before the lock steps aside over it
        const at = clamp(el.getBoundingClientRect().top + scrollY - vh * (i === ids.length - 1 ? 1 : 0.2), 1, max);
        if (at > knots[knots.length - 1][0]) knots.push([at, pins[i].x + RAMP]);
      });
      knots.push([max + 1, pins[pins.length - 1].x + RAMP + 3]);
    }
    for (let i = 1; i < knots.length; i++) {
      const [y0, x0] = knots[i - 1];
      const [y1, x1] = knots[i];
      if (y <= y1) return x0 + ((x1 - x0) * clamp((y - y0) / (y1 - y0), 0, 1));
    }
    return knots[knots.length - 1][1];
  }
  const keyTopAt = (s) => (s < 0 ? FLOOR : s < RAMP ? FLOOR + 1 + (5 * s) / RAMP : FLOOR + 6);
  function activeSection() {
    const vh = innerHeight;
    let a = -1;
    ids.forEach((id, i) => {
      const el = document.getElementById(id);
      if (!el) return;
      const raw = (vh * 0.6 - el.getBoundingClientRect().top) / (vh * 0.4);
      if (raw >= 1 || (raw > 0 && i === ids.length - 1)) a = i;
    });
    return a;
  }

  /* hovering a pin's button lifts its stack a touch */
  function wireHover() {
    pinButtons().forEach((b, i) => {
      b.addEventListener('pointerenter', () => {
        if (pins[i]) pins[i].hoverT = 1;
        dirty = 2;
      });
      b.addEventListener('pointerleave', () => {
        if (pins[i]) pins[i].hoverT = 0;
        dirty = 2;
      });
    });
  }

  /* ---------- every frame ---------- */
  const open = { k: 0, v: 0, bolt: 0, lamp: 0, since: 0, was: false };
  let lastY = -1;
  let lastActive = -2;
  let doorMask = '';
  const turn = { p: 0, on: false, until: 0 };
  layout();
  wireHover();
  addEventListener('resize', () => {
    layout();
    knotsAt = -1;
  });
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (document.hidden) return;
    // the key and the stacks
    if (hasCyl && pins.length && keyG) {
      const y = scrollY;
      const act = activeSection();
      if (Math.abs(y - lastY) > 0.2 || act !== lastActive) dirty = 2;
      lastY = y;
      if (act !== lastActive) {
        pins.forEach((p, i) => (p.kp.material = i === act ? m.here : m.keyPin));
        lastActive = act;
      }
      const xt = keyX(y, now);
      keyG.position.x = xt;
      for (const p of pins) {
        p.hover += (p.hoverT - p.hover) * Math.min(1, dt * 14);
        if (Math.abs(p.hover - p.hoverT) > 0.01) dirty = 2;
        const bottom = keyTopAt(xt - p.x) + p.hover * 1.6;
        p.kp.position.y = bottom - PLUG_Y;
        p.drv.position.y = bottom + 9;
        const sb = bottom + 16;
        p.spring.position.y = sb;
        p.spring.scale.y = Math.max(0.2, (TOPC - sb) / 18);
      }
      // the last stack set: every key pin is at the shear line, so the plug and the key turn a quarter and the lock
      // opens; the lock stays in view for the turn even where it would step aside over the band
      const setAll = xt >= pins[pins.length - 1].x + RAMP - 0.01;
      if (setAll !== turn.on) {
        turn.on = setAll;
        turn.until = setAll ? now + 1700 : 0;
      }
      const tp = clamp(turn.p + ((turn.on ? 1 : -1) * dt) / 0.55, 0, 1);
      if (tp !== turn.p) dirty = 2;
      turn.p = tp;
      plugG.rotation.x = (-Math.PI / 2) * tp * tp * (3 - 2 * tp);
      nav.classList.toggle('is-unlocking', turn.on && now < turn.until);
    }
    // the deadbolt: the key turns a quarter, the bolt draws back, the lamp lights
    const isOpen = nav.classList.contains('is-open');
    if (isOpen !== open.was) {
      open.was = isOpen;
      open.since = now;
    }
    const t = (now - open.since) / 1000;
    const kt = isOpen ? 1 : 0;
    open.v += ((kt - open.k) * 260 - open.v * 22) * dt;
    open.k += open.v * dt;
    const bt = isOpen ? (t > 0.2 ? 1 : 0) : 0;
    open.bolt += (bt - open.bolt) * Math.min(1, dt * 18);
    const lt = isOpen && t > 0.3 ? 1 : 0;
    if (lt !== open.lamp) {
      open.lamp = lt;
      m.lamp.color.set(lt ? 0xff3b2e : 0x3a3b3f);
      dirty = 2;
    }
    if (Math.abs(open.v) > 0.01 || Math.abs(open.k - kt) > 0.002 || Math.abs(open.bolt - bt) > 0.002) dirty = 2;
    bow.rotation.z = (-Math.PI / 2) * open.k;
    bolt.position.x = 75 - 24 * open.bolt;
    // the door slides over the cylinder: everything from its edge to the deadbolt is masked, where the door is now
    if (hasCyl && (isOpen || doorMask)) {
      const a = Math.round(list.getBoundingClientRect().left - canvasLeft);
      const mk = a < boltLeft ? `linear-gradient(to right, #000 ${a}px, transparent ${a}px, transparent ${boltLeft}px, #000 ${boltLeft}px)` : '';
      if (mk !== doorMask) {
        doorMask = mk;
        canvas.style.webkitMaskImage = canvas.style.maskImage = mk;
      }
      // the key's end outside the lock fades as the door crosses the cylinder, and is gone once it covers it
      const ko = mk ? clamp((a - LEFT) / (boltLeft - LEFT), 0, 1) : 1;
      if (ko !== m.key.opacity) {
        m.key.opacity = m.groove.opacity = ko;
        if (keyG) keyG.visible = ko > 0.01;
        dirty = 2;
      }
    }
    if (dirty > 0) {
      renderer.render(scene, cam);
      dirty--;
    }
  }
  requestAnimationFrame(frame);
  window.__lockLook = { state: () => ({ key: keyG?.position.x, active: lastActive, pins: pins.map((p) => +(p.kp.position.y + PLUG_Y).toFixed(1)), turn: +turn.p.toFixed(2), mask: doorMask }) };
  return { canvas };
}

/* a driver pin: plain, a spool (a waist that catches at the shear line) or serrated (grooves that do the same) */
function driverGeo(kind) {
  const r = PIN_R;
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(r - 0.4, 0), new THREE.Vector2(r, 0.5)];
  if (kind === 1) pts.push(new THREE.Vector2(r, 1.8), new THREE.Vector2(r * 0.62, 2.8), new THREE.Vector2(r * 0.62, 4.2), new THREE.Vector2(r, 5.2));
  if (kind === 2) for (let y = 1.2; y < 6.2; y += 1.2) pts.push(new THREE.Vector2(r, y), new THREE.Vector2(r * 0.8, y + 0.45), new THREE.Vector2(r, y + 0.9));
  pts.push(new THREE.Vector2(r, 6.5), new THREE.Vector2(r - 0.4, 7), new THREE.Vector2(0, 7));
  return new THREE.LatheGeometry(pts, 20);
}

/* a compression spring, 18 px long at rest; it is scaled down its length as the stack rises */
function springGeo() {
  class Helix extends THREE.Curve {
    getPoint(t, out = new THREE.Vector3()) {
      const a = t * 6.5 * TAU;
      return out.set(Math.cos(a) * 2.5, t * 18, Math.sin(a) * 2.5);
    }
  }
  return new THREE.TubeGeometry(new Helix(), 160, 0.5, 6, false);
}
