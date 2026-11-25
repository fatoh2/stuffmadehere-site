// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The C3 workshop bay, shared by the About page's machines: a canvas behind a section's text with the
 * softened workshop panorama, the clean concrete floor and C1's shadows, lit like the home page's bays.
 * The camera is set so a point on z = 0 lands on its own section px (S px per metre): X(px), Y(py) map a
 * layout position to the world, and rect(el) gives an element's layout box (offsets, so reveal transforms
 * do not move it). A machine adds its parts to `scene`, registers a step with `tick` (return true when
 * something moved) and the bay renders only when something changed. */
import * as THREE from 'https://esm.sh/three@0.170.0';
import { RGBELoader } from 'https://esm.sh/three@0.170.0/examples/jsm/loaders/RGBELoader.js';
import { GroundedSkybox } from 'https://esm.sh/three@0.170.0/examples/jsm/objects/GroundedSkybox.js';
import { rbox, brushedMap, grain, HDRI, PANO, SHOP_ROT } from './hoop-looks';
import { addTicker } from '../lib/loop';
import { onVisible } from '../lib/visible';

const D2R = Math.PI / 180;

export function mountBay(section, opt = {}) {
  // the room's height in metres; a function of the section's size picks a framing per screen shape
  const viewH = (w, h) => (typeof opt.viewH === 'function' ? opt.viewH(w, h) : (opt.viewH ?? 1.5));
  let VIEW_H = viewH(section.offsetWidth || 1, section.offsetHeight || 1);
  const FOV = opt.fov ?? 28;
  section.classList.add('proto-bay');
  const canvas = document.createElement('canvas');
  canvas.className = 'bay bay--back';
  canvas.setAttribute('aria-hidden', 'true');
  section.prepend(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(FOV, 1, 0.05, 200);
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

  /* ---------- the room: C3 ---------- */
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
    sky.rotation.y = SHOP_ROT + (opt.skyTurn ?? 0.35);
    sky.material.fog = false;
    sky.renderOrder = -10;
    scene.add(sky);
    dirty = 3;
  };
  img.src = PANO('workshop');
  scene.fog = new THREE.Fog(0xd6d2c6, 8, 22);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.86, map: grain(0.03) }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  // C1's shadows: the same catcher over the floor, not fogged, so long shadows reach the back
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.34, fog: false }));
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.001;
  shade.receiveShadow = true;
  scene.add(shade);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8d8c88, 0.25));
  const key = new THREE.DirectionalLight(0xfff4e6, 2.0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0002;
  key.shadow.normalBias = 0.004;
  key.shadow.radius = 4;
  const rim = new THREE.DirectionalLight(0xffffff, 0.5);
  scene.add(key, key.target, rim, rim.target);

  /* ---------- materials and a part maker ---------- */
  const brushed = brushedMap();
  const M = {
    alu: new THREE.MeshPhysicalMaterial({ color: 0xcdd0d4, metalness: 1, roughness: 1, roughnessMap: brushed, anisotropy: 0.65 }),
    steel: new THREE.MeshPhysicalMaterial({ color: 0xb7bcc2, metalness: 1, roughness: 0.28, roughnessMap: brushed, anisotropy: 0.4 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1b1c1f, metalness: 0.65, roughness: 0.4 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x1d6fc4, metalness: 0.75, roughness: 0.32 }),
    red: new THREE.MeshStandardMaterial({ color: 0xd9281e, metalness: 0.4, roughness: 0.4 }),
    slot: new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.2, roughness: 0.8 }),
    bolt: new THREE.MeshStandardMaterial({ color: 0xb4b8bd, metalness: 1, roughness: 0.3 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x232427, roughness: 0.85 }),
  };
  const part = (geo, mat, x = 0, y = 0, z = 0, parent = scene, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    parent.add(m);
    return m;
  };
  const cyl = (r, l, s = 24) => new THREE.CylinderGeometry(r, r, l, s);

  /* ---------- layout: section px to metres ---------- */
  let cw = 1;
  let ch = 1;
  let S = 600;
  const listeners = [];
  const bay = {
    THREE, scene, cam, renderer, canvas, M, part, cyl, rbox, key, rim,
    get VIEW_H() { return VIEW_H; },
    get cw() { return cw; },
    get ch() { return ch; },
    get S() { return S; },
    X: (px) => px / S,
    Y: (py) => VIEW_H - py / S,
    /** an element's layout box in section px, ignoring transforms */
    rect(el) {
      let x = 0;
      let y = 0;
      for (let e = el; e && e !== section; e = e.offsetParent) {
        x += e.offsetLeft;
        y += e.offsetTop;
      }
      return { x, y, w: el.offsetWidth, h: el.offsetHeight };
    },
    onResize(fn) {
      listeners.push(fn);
      fn();
    },
    dirty() {
      dirty = Math.max(dirty, 2);
    },
    visible: false,
  };
  function measure() {
    cw = Math.max(1, section.offsetWidth);
    ch = Math.max(1, section.offsetHeight);
    VIEW_H = viewH(cw, ch);
    S = ch / VIEW_H;
    renderer.setSize(cw, ch, false);
    canvas.style.width = `${cw}px`;
    canvas.style.height = `${ch}px`;
    const camX = cw / S / 2;
    const dist = VIEW_H / 2 / Math.tan((FOV / 2) * D2R);
    cam.aspect = cw / ch;
    cam.position.set(camX, VIEW_H / 2, dist);
    cam.lookAt(camX, VIEW_H / 2, 0);
    cam.updateProjectionMatrix();
    if (sky) sky.position.x = camX;
    const ext = Math.max(cw, ch) / S / 2 + 0.4;
    key.position.set(camX - 1.6, VIEW_H / 2 + 3.2, 2.4);
    key.target.position.set(camX, VIEW_H / 2, 0);
    Object.assign(key.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 0.5, far: 10 });
    key.shadow.camera.updateProjectionMatrix();
    rim.position.set(camX + 2.5, 2.2, -2);
    rim.target.position.set(camX, 0.6, 0);
    for (const fn of listeners) fn();
    dirty = 3;
  }
  new ResizeObserver(measure).observe(section);
  measure();

  const steps = [];
  bay.tick = (fn) => steps.push(fn);
  onVisible(section, (v) => {
    bay.visible = v;
    if (v) dirty = Math.max(dirty, 2);
  }, 0.05);
  addTicker((dt) => {
    if (!bay.visible) return;
    for (const fn of steps) if (fn(dt)) dirty = Math.max(dirty, 1);
    if (dirty > 0) {
      renderer.render(scene, cam);
      dirty--;
    }
  });
  return bay;
}
