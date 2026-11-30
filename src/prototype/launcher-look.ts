// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The auto-aim launcher in the C3 look: a bay on the right of "All 42 videos" with the softened
 * workshop, the clean floor and C1's shadows. A flywheel launcher on a post: a machined head with two
 * exposed wheels on top pinches an upright card and fires it onto a card shelf on a second post.
 * Realism pass: a three-quarter camera, ambient occlusion (GTAO), crisp contact shadows, a rim light,
 * brushed aluminium with directional highlights, hex bolts, bearings and a motor cable.
 * The first shot of a visit calibrates: the note says so before it fires, the card hits the shelf's lip
 * and drops to the floor, the miss is measured and the second shot lands. Pointing at a row puts its
 * thumbnail on the shelf, so the preview and the landing are one object. */
import * as THREE from 'three';
import { GroundedSkybox } from 'three/examples/jsm/objects/GroundedSkybox.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { axis, stepAxis, clamp } from '../lib/motor';
import { cue } from '../lib/sound';
import { rbox, brushedMap, grain, loadHDR, ready3d, changed, idleCalm, mergeStatic, PANO, SHOP_ROT, PHONE, GPU_DPR, SHADOW } from './hoop-looks';

const G = 9.81;
const CW0 = 0.36; // card, m (16:9), upright, facing the viewer
const CH0 = 0.2025;
const CT = 0.003;
const PZ = -0.45; // the plane the card flies in
const SLOT_X = -0.3; // shelf centre
const LEDGE = 0.92; // top of the shelf's floor
const LIP = 0.03;
const LX = 0.5; // launcher
const PIVOT_Y = 1.22;

export function mountLauncherLook(o) {
  const section = o.section;
  const button = o.button;
  const note = o.note;
  // a phone's bay is small, so its cards are made larger (the shelf still holds one): the thumbnail has to read
  const CARD_K = matchMedia('(max-width: 47.99em)').matches ? 1.4 : 1;
  const CW = CW0 * CARD_K;
  const CH = CH0 * CARD_K;
  // a phone gives the note a narrow column of four lines, so it gets the short version
  note.textContent = matchMedia('(max-width: 47.99em)').matches
    ? 'It aims itself. The first shot of a visit calibrates: miss, measure, correct.'
    : 'The launcher solves its own aim. The first shot of each visit calibrates it: it misses, measures the miss and corrects.';
  const rows = [...section.querySelectorAll('.ledger .row')].map((r) => ({ id: r.dataset.id, title: r.querySelector('.row__title').textContent, href: r.href }));

  const canvas = document.createElement('canvas');
  canvas.className = 'bay';
  canvas.setAttribute('aria-hidden', 'true');
  section.prepend(canvas);
  const cap = document.createElement('a');
  cap.className = 'bay__cap';
  cap.target = '_blank';
  cap.rel = 'noopener';
  section.append(cap);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !PHONE, alpha: true });
  renderer.setPixelRatio(GPU_DPR);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  /* ---------- the room: the hoop's C3 ---------- */
  const scene = new THREE.Scene();
  loadHDR('workshop').then((tex) => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(tex).texture;
    scene.environmentRotation.y = -SHOP_ROT;
    tex.dispose();
    pm.dispose();
  });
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
    sky.rotation.y = SHOP_ROT + 0.1;
    sky.material.fog = false;
    sky.layers.set(1); // the room is seen by the camera but not by the occlusion pass, which would darken it
    sky.renderOrder = -10;
    scene.add(sky);
  };
  img.src = PANO('workshop');
  scene.fog = new THREE.Fog(0xd6d2c6, 7, 20);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.86, map: grain(0.03) }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.38, fog: false }));
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.002;
  shade.receiveShadow = true;
  scene.add(shade);

  // key from the upper left and in front; a rim from behind on the right so edges separate from the room
  const key = new THREE.DirectionalLight(0xfff4e6, 2.0);
  key.castShadow = true;
  key.shadow.mapSize.set(SHADOW, SHADOW);
  key.shadow.bias = -0.0002;
  key.shadow.normalBias = 0.015;
  key.shadow.radius = 2.5;
  key.position.set(-1.4, 4.2, 2.4);
  key.target.position.set(0.05, 0.8, PZ);
  Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.8, bottom: -1.8, near: 0.5, far: 12 });
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xffffff, 1.1);
  rim.position.set(2.2, 2.6, -2.6);
  rim.target.position.set(0.1, 1.0, PZ);
  scene.add(rim, rim.target);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8d8c88, 0.12));

  const brushed = brushedMap();
  const M = {
    alu: new THREE.MeshPhysicalMaterial({ color: 0xcdd0d4, metalness: 1, roughness: 1, roughnessMap: brushed, anisotropy: 0.65 }),
    steel: new THREE.MeshPhysicalMaterial({ color: 0x8e9399, metalness: 1, roughness: 0.7, roughnessMap: brushed, anisotropy: 0.4 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1b1c1f, metalness: 0.65, roughness: 0.4 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x1d6fc4, metalness: 0.75, roughness: 0.32 }), // blue anodised
    rubber: new THREE.MeshStandardMaterial({ color: 0x141517, metalness: 0, roughness: 0.72 }),
    slot: new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.2, roughness: 0.8 }),
    bolt: new THREE.MeshStandardMaterial({ color: 0xb4b8bd, metalness: 1, roughness: 0.3 }),
    paper: new THREE.MeshStandardMaterial({ color: 0xf1f0ec, roughness: 0.6 }),
    mark: new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.5 }),
    cable: new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.55 }),
  };
  const part = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const box = (w, h, d, r = 0.004) => rbox(w, h, d, r);
  const cyl = (r, l, s = 32) => new THREE.CylinderGeometry(r, r, l, s);
  // a hex bolt head on a face; ax is the face normal
  const hex = (x, y, z, parent, ax = 'z', r = 0.009) => {
    const h = part(cyl(r, 0.006, 6), M.bolt, x, y, z, parent);
    if (ax === 'z') h.rotation.x = Math.PI / 2;
    if (ax === 'x') h.rotation.z = Math.PI / 2;
    return h;
  };

  /* ---------- the card shelf on its post ---------- */
  const shelf = new THREE.Group();
  scene.add(shelf);
  const postX = SLOT_X - 0.34;
  const postZ = PZ - 0.06;
  // the post: a slotted extrusion on a bolted foot, with an end cap
  part(box(0.36, 0.022, 0.32, 0.006), M.black, postX, 0.011, postZ, shelf);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    part(cyl(0.016, 0.01, 14), M.rubber, postX + sx * 0.14, 0.005, postZ + sz * 0.12, shelf);
    hex(postX + sx * 0.12, 0.023, postZ + sz * 0.1, shelf, 'y');
  }
  part(box(0.11, 0.03, 0.11, 0.006), M.black, postX, 0.037, postZ, shelf); // post foot
  part(box(0.06, 1.4, 0.06, 0.006), M.alu, postX, 0.72, postZ, shelf);
  part(box(0.004, 1.24, 0.012, 0.001), M.slot, postX + 0.031, 0.72, postZ, shelf);
  part(box(0.012, 1.24, 0.004, 0.001), M.slot, postX, 0.72, postZ + 0.031, shelf);
  part(box(0.066, 0.012, 0.066, 0.004), M.black, postX, 1.426, postZ, shelf); // end cap
  // the mount: a clamp block on the post and two blue anodised arms out to the back plate
  part(box(0.09, 0.1, 0.09, 0.008), M.black, postX, LEDGE + 0.17, postZ, shelf);
  for (const sy of [-1, 1]) hex(postX, LEDGE + 0.17 + sy * 0.028, postZ + 0.047, shelf, 'z', 0.007);
  for (const sy of [-1, 1]) {
    part(box(0.16, 0.034, 0.012, 0.004), M.blue, postX + 0.1, LEDGE + 0.17 + sy * 0.11, PZ - 0.05, shelf);
    hex(postX + 0.06, LEDGE + 0.17 + sy * 0.11, PZ - 0.043, shelf, 'z', 0.006);
  }
  // the back plate: bevelled, two machined grooves, bolted at the corners
  part(box(0.52, 0.36, 0.012, 0.006), M.alu, SLOT_X, LEDGE + 0.17, PZ - 0.035, shelf);
  for (const gy of [0.3, 0.315]) part(box(0.44, 0.003, 0.002, 0.0005), M.slot, SLOT_X, LEDGE + gy, PZ - 0.0285, shelf);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) hex(SLOT_X + sx * 0.23, LEDGE + 0.17 + sy * 0.15, PZ - 0.026, shelf);
  // the shelf: a floor with a rubber pad, a lip bolted at both ends, the orange index tab
  part(box(0.52, 0.012, 0.07, 0.003), M.alu, SLOT_X, LEDGE - 0.006, PZ, shelf);
  part(box(0.44, 0.004, 0.05, 0.001), M.rubber, SLOT_X, LEDGE + 0.001, PZ - 0.002, shelf);
  part(box(0.52, LIP, 0.01, 0.003), M.alu, SLOT_X, LEDGE + LIP / 2 - 0.006, PZ + 0.03, shelf);
  for (const sx of [-1, 1]) hex(SLOT_X + sx * 0.21, LEDGE + 0.009, PZ + 0.0355, shelf, 'z', 0.005);
  part(box(0.07, 0.04, 0.006, 0.002), M.mark, SLOT_X, LEDGE - 0.035, PZ + 0.03, shelf);
  // a photo-gate pair at the ends of the shelf: dim red when empty, a red flash on a miss, green on a landing
  const leds = [];
  for (const sx of [-1, 1]) {
    part(box(0.03, 0.04, 0.05, 0.004), M.black, SLOT_X + sx * 0.235, LEDGE + 0.02, PZ - 0.002, shelf);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 12, 8), new THREE.MeshBasicMaterial({ color: 0x5a1410, toneMapped: false }));
    led.position.set(SLOT_X + sx * 0.235, LEDGE + 0.03, PZ + 0.024);
    shelf.add(led);
    leds.push(led);
  }
  const gate = { state: 'idle', t: 0 };
  const setGate = (state) => {
    gate.state = state;
    gate.t = 0;
  };

  /* ---------- the launcher: a flywheel head on a post, 1.3x ---------- */
  const SC = 1.3;
  const pv = PIVOT_Y / SC;
  const base = new THREE.Group();
  base.position.set(LX, 0, PZ);
  base.scale.setScalar(SC);
  scene.add(base);
  part(box(0.36, 0.022, 0.32, 0.006), M.black, 0, 0.011, 0, base);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    part(cyl(0.016, 0.01, 14), M.rubber, sx * 0.14, 0.005, sz * 0.12, base);
    hex(sx * 0.12, 0.023, sz * 0.1, base, 'y');
  }
  part(box(0.11, 0.03, 0.11, 0.006), M.black, 0, 0.037, 0, base); // post foot
  part(box(0.05, pv - 0.2, 0.05, 0.005), M.alu, 0, 0.022 + (pv - 0.2) / 2, 0, base);
  for (const sx of [-1, 1]) part(box(0.004, pv - 0.3, 0.012, 0.001), M.slot, sx * 0.026, 0.022 + (pv - 0.2) / 2, 0, base);
  part(cyl(0.07, 0.028), M.black, 0, pv - 0.165, 0, base); // turntable
  const bearing = part(new THREE.TorusGeometry(0.066, 0.006, 10, 48), M.steel, 0, pv - 0.15, 0, base);
  bearing.rotation.x = Math.PI / 2;
  for (const sz of [-1, 1]) {
    part(box(0.06, 0.13, 0.012, 0.004), M.blue, 0, pv - 0.05, sz * 0.172, base); // yoke cheeks, blue anodised
    hex(0, pv - 0.1, sz * 0.179, base, 'z', 0.007);
  }
  const pin = part(cyl(0.014, 0.37, 16), M.steel, 0, pv, 0, base);
  pin.rotation.x = Math.PI / 2;
  for (const sz of [-1, 1]) {
    const c = part(cyl(0.02, 0.008, 6), M.bolt, 0, pv, sz * 0.186, base); // pin nuts
    c.rotation.x = Math.PI / 2;
  }
  // control box with the readout, and the cable from it up to the head
  part(box(0.13, 0.09, 0.06, 0.006), M.black, 0, pv * 0.55, 0.05, base);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) hex(sx * 0.052, pv * 0.55 + sy * 0.033, 0.081, base, 'z', 0.004);
  {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.05, pv * 0.55 + 0.045, 0.06),
      new THREE.Vector3(0.08, pv * 0.7, 0.07),
      new THREE.Vector3(0.06, pv - 0.22, 0.05),
      new THREE.Vector3(0.03, pv - 0.14, 0.03),
    ]);
    part(new THREE.TubeGeometry(curve, 40, 0.006, 8), M.cable, 0, 0, 0, base);
  }

  // the head pitches about the pin and points along -x, toward the shelf
  const body = new THREE.Group();
  body.position.set(LX, PIVOT_Y, PZ);
  body.scale.setScalar(SC);
  scene.add(body);
  const bodyIn = new THREE.Group(); // recoil slides this one
  body.add(bodyIn);
  part(box(0.34, 0.1, 0.3, 0.018), M.alu, 0, -0.165, 0, bodyIn); // the head block
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) hex(sx * 0.13, -0.165 + sy * 0.03, 0.151, bodyIn, 'z', 0.007);
  part(box(0.3, 0.012, 0.26, 0.004), M.black, 0, -0.11, 0, bodyIn); // top plate
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) hex(sx * 0.13, -0.103, sz * 0.11, bodyIn, 'y', 0.006);
  part(box(0.05, 0.05, 0.12, 0.01), M.black, -0.19, -0.14, 0, bodyIn); // nose
  part(box(0.006, 0.02, 0.1, 0.002), M.mark, -0.216, -0.14, 0, bodyIn); // orange line on the nose
  const R = 0.09;
  const rollers = [];
  for (const sz of [-1, 1]) {
    const z = sz * (R + CT / 2);
    part(cyl(0.007, 0.1, 12), M.steel, -0.06, -0.06, z, bodyIn);
    const flange = part(cyl(0.03, 0.01, 6), M.bolt, -0.06, -0.1, z, bodyIn); // bearing flange on the top plate
    flange.rotation.y = 0.3;
    const w = new THREE.Group();
    w.position.set(-0.06, 0, z);
    bodyIn.add(w);
    part(cyl(R, 0.045, 48), M.rubber, 0, 0, 0, w); // tyre
    part(cyl(R * 0.72, 0.047, 40), M.alu, 0, 0, 0, w); // hub
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      part(cyl(0.011, 0.048, 14), M.slot, Math.cos(a) * R * 0.45, 0, Math.sin(a) * R * 0.45, w);
    }
    const ring = part(new THREE.TorusGeometry(0.016, 0.003, 8, 24), M.steel, 0, 0.0245, 0, w); // bearing ring
    ring.rotation.x = Math.PI / 2;
    part(cyl(0.012, 0.05, 6), M.bolt, 0, 0, 0, w);
    part(box(0.012, 0.004, 0.02, 0.001), M.mark, R - 0.004, 0.0235, 0, w);
    rollers.push({ g: w, dir: -sz });
  }
  for (const sz of [-1, 1]) part(box(0.11, 0.13, 0.006, 0.002), M.alu, 0.1, -0.04, sz * 0.026, bodyIn); // hopper
  for (let i = 0; i < 5; i++) part(box(0.1, 0.12, CT, 0.0008), M.paper, 0.105, -0.035, -0.016 + i * 0.008, bodyIn);
  const pusher = part(box(0.03, 0.08, 0.05, 0.004), M.black, 0.19, -0.05, 0, bodyIn);
  // speed: the shelf, the stand and the head block's own plates and bolts are drawn as one mesh per material each
  mergeStatic(shelf);
  mergeStatic(base);
  mergeStatic(bodyIn, [pusher]);

  // the readout on the control box
  const dc = document.createElement('canvas');
  dc.width = 256;
  dc.height = 96;
  const dtex = new THREE.CanvasTexture(dc);
  dtex.colorSpace = THREE.SRGBColorSpace;
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.041), new THREE.MeshBasicMaterial({ map: dtex, toneMapped: false }));
  disp.position.set(0, pv * 0.55, 0.0805);
  base.add(disp);
  let dispText = '';
  const readout = (t) => {
    if (t === dispText) return;
    dispText = t;
    const x = dc.getContext('2d');
    x.fillStyle = '#0c0d0f';
    x.fillRect(0, 0, 256, 96);
    x.font = '700 56px Chivo, sans-serif';
    x.textBaseline = 'middle';
    x.fillStyle = 'rgba(255,70,50,.13)';
    x.fillText('8888', 18, 52);
    x.fillStyle = '#ff4b36';
    x.shadowColor = 'rgba(255,60,40,.8)';
    x.shadowBlur = 10;
    x.fillText(t, 18, 52);
    x.shadowBlur = 0;
    dtex.needsUpdate = true;
  };
  readout('100');

  /* ---------- cards ---------- */
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');
  const texCache = new Map();
  const thumb = (id) => {
    if (!texCache.has(id)) {
      const t = loader.load(`https://i.ytimg.com/vi/${id}/mqdefault.jpg`);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      texCache.set(id, t);
    }
    return texCache.get(id);
  };
  const cardGeo = new THREE.BoxGeometry(CW, CH, CT);
  const makeCard = (id) => {
    const face = new THREE.MeshStandardMaterial({ map: thumb(id), roughness: 0.38, transparent: true });
    const edge = M.paper.clone();
    edge.transparent = true;
    const m = new THREE.Mesh(cardGeo, [edge, edge, edge, edge, face, edge]);
    m.rotation.order = 'YXZ';
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const restOnShelf = (m) => {
    m.position.set(SLOT_X, LEDGE + CH / 2, PZ);
    m.rotation.set(-0.07, 0, 0);
  };
  let shelfCard = null;
  let shelfVideo = null;
  let landed = null;
  const fallen = [];

  /* ---------- camera, layout and the ambient-occlusion pass ---------- */
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  cam.layers.enable(1);
  const aoCam = new THREE.PerspectiveCamera(); // the same view without the room
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, cam));
  const gtao = new GTAOPass(scene, aoCam, 512, 512);
  gtao.updateGtaoMaterial({ radius: 0.12, distanceExponent: 1.5, thickness: 1.2, scale: 1.0, samples: 16 });
  gtao.blendIntensity = 0.9;
  composer.addPass(gtao);
  gtao.enabled = !PHONE; // phone tier: at phone size the contact shading barely shows, and it draws the scene twice
  composer.addPass(new OutputPass());
  let cw = 1;
  let ch = 1;
  let offX = 0;
  let offY = 0;
  let small = false;
  const lookAt = new THREE.Vector3(0.06, 0.95, PZ);
  function layout() {
    const sr = section.getBoundingClientRect();
    const side = section.querySelector('.all__side').getBoundingClientRect();
    small = sr.width < 1024;
    if (small) {
      // phone and tablet: the bay is its own block under the button and the note (the room is made in CSS)
      const row = section.querySelector('.launcher').getBoundingClientRect();
      offX = 0;
      offY = Math.max(0, row.bottom - sr.top + 2);
      cw = Math.max(1, sr.width);
      ch = Math.max(1, side.bottom - sr.top + 8 - offY);
    } else {
      offX = Math.max(0, side.left - sr.left - 110);
      offY = 0;
      cw = Math.max(1, sr.width - offX);
      ch = Math.max(1, sr.height - offY);
    }
    Object.assign(canvas.style, { left: `${offX}px`, top: `${offY}px`, width: `${cw}px`, height: `${ch}px` });
    renderer.setSize(cw, ch, false);
    composer.setPixelRatio(GPU_DPR);
    composer.setSize(cw, ch);
    cam.aspect = cw / ch;
    // a three-quarter view from the right and a little above, close enough for real perspective
    const t = Math.tan(THREE.MathUtils.degToRad(16));
    // on a phone the bay is short and wide: frame just the two machines
    const dist = small ? Math.max(1.6 / 2 / t, 1.5 / 2 / (t * cam.aspect)) : Math.max(2.35 / 2 / t, 1.85 / 2 / (t * cam.aspect));
    lookAt.set(small ? 0.1 : 0.06, small ? 0.74 : 0.95, PZ);
    const yaw = THREE.MathUtils.degToRad(24);
    cam.position.set(lookAt.x + Math.sin(yaw) * dist, small ? 1.3 : 1.62, PZ + Math.cos(yaw) * dist);
    cam.lookAt(lookAt);
    cam.updateProjectionMatrix();
    aoCam.copy(cam);
    aoCam.layers.set(0);
    aoCam.updateMatrixWorld();
  }
  new ResizeObserver(layout).observe(section);
  layout();

  /* ---------- the shot ---------- */
  const pitch = axis(0.35, 2.6, 10);
  const S = { phase: 'idle', t: 0, rpm: 0, spin: 0, kick: 0, card: null, vid: null, k: 1, shot: 0, vx: 0, vy: 0, T: 0, x0: 0, y0: 0, miss: 0 };
  let firstOfVisit = true;
  const _m = new THREE.Vector3();
  const muzzleWorld = () => {
    body.updateMatrixWorld(true);
    return body.localToWorld(_m.set(-0.2, 0, 0));
  };
  function solve(k) {
    const m = muzzleWorld();
    const ty = LEDGE + CH / 2 + 0.04;
    const apex = Math.max(m.y, ty) + 0.06;
    const vy = Math.sqrt(2 * G * (apex - m.y));
    const T = vy / G + Math.sqrt((2 * (apex - ty)) / G);
    const vx = (SLOT_X - m.x) / T;
    return { vx: vx * k, vy: vy * k, angle: Math.atan2(vy, -vx) };
  }

  function fire(again) {
    if (!again) {
      S.vid = rows[Math.floor(Math.random() * rows.length)];
      if (firstOfVisit) {
        const s1 = solve(1);
        const T0 = (SLOT_X - muzzleWorld().x) / s1.vx;
        S.k = 1 / Math.sqrt(1 + 0.12 / (0.5 * G * T0 * T0));
      } else S.k = 1;
      S.shot = 1;
      if (shelfCard) {
        fallen.push({ m: shelfCard, fade: 1, done: true });
        shelfCard = null;
        cap.classList.remove('is-on');
      }
    } else {
      S.k = 1;
      S.shot = 2;
    }
    S.target = solve(S.k).angle;
    S.phase = 'aim';
    S.t = 0;
    button.disabled = true;
    note.textContent = again ? 'Shot 2: charge corrected.' : firstOfVisit ? 'Shot 1 calibrates. Watch where it lands.' : 'Aiming.';
    readout(`${(S.k * 100).toFixed(S.k === 1 ? 0 : 1)}`);
  }
  section.addEventListener(
    'click',
    (e) => {
      if (!e.target.closest('#fireRandom')) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      if (S.phase === 'idle') fire(false);
    },
    true,
  );

  // pointing at a row puts its thumbnail on the shelf; leaving the list puts the landed card back
  const pimg = section.querySelector('#preview img');
  const pcap = section.querySelector('#preview figcaption');
  const ledgerEl = section.querySelector('.ledger');
  let pointing = false;
  ledgerEl.addEventListener('pointerenter', () => { pointing = true; });
  ledgerEl.addEventListener('pointerleave', () => {
    pointing = false;
    if (S.phase !== 'idle' || !shelfCard || !landed) return;
    shelfCard.material[4].map = thumb(landed.id);
    shelfVideo = landed;
    showCap(landed);
  });
  new MutationObserver(() => {
    if (!pointing || S.phase !== 'idle' || !pimg.src) return;
    const id = (pimg.src.match(/vi\/([^/]+)\//) || [])[1];
    if (!id || id === shelfVideo?.id) return;
    if (!shelfCard) {
      shelfCard = makeCard(id);
      restOnShelf(shelfCard);
    } else shelfCard.material[4].map = thumb(id);
    shelfVideo = { id, title: pcap?.textContent || '', href: `https://www.youtube.com/watch?v=${id}` };
    showCap(shelfVideo);
  }).observe(pimg, { attributes: true, attributeFilter: ['src'] });
  function showCap(v) {
    cap.textContent = v.title;
    cap.href = v.href;
    cap.classList.toggle('is-on', !!v.title);
  }

  function step(dt) {
    S.t += dt;
    S.kick = Math.max(0, S.kick - dt * 5);
    if (S.phase === 'aim') {
      stepAxis(pitch, S.target, dt);
      if (pitch.p === S.target && S.t > 0.25) {
        S.phase = 'spin';
        S.t = 0;
      }
    } else if (S.phase === 'spin') {
      S.rpm = Math.min(1, S.t / 0.6);
      readout(String(Math.round(S.rpm * 3400 * S.k)));
      if (S.t > 0.7) {
        const s = solve(S.k);
        const m = muzzleWorld();
        Object.assign(S, { phase: 'fly', t: 0, kick: 1, x0: m.x, y0: m.y, vx: s.vx, vy: s.vy });
        S.T = (SLOT_X - m.x) / s.vx;
        S.card = makeCard(S.vid.id);
        S.card.position.set(m.x, m.y, PZ);
        cue.pawl();
      }
    } else if (S.phase === 'fly') {
      const t = S.t;
      const vy = S.vy - G * t;
      let roll = Math.atan2(vy, S.vx) - Math.PI;
      if (roll < -Math.PI) roll += Math.PI * 2;
      S.card.position.set(S.x0 + S.vx * t, S.y0 + S.vy * t - 0.5 * G * t * t, PZ);
      S.card.rotation.set(0, 0, roll * 0.55 * clamp((S.T - t) / 0.25, 0, 1));
      if (t >= S.T) {
        const yAt = S.y0 + S.vy * S.T - 0.5 * G * S.T * S.T;
        const rest = LEDGE + CH / 2;
        if (yAt < rest + 0.01) {
          S.miss = rest + 0.04 - yAt;
          setGate('miss');
          Object.assign(S, { phase: 'fall', t: 0, fv: { vx: 0.25, vy: 0.6, vz: 0.55, w: 5 + Math.random() * 3 }, fy0: yAt });
          cue.pawl();
        } else {
          S.phase = 'drop';
          S.t = 0;
          S.dropFrom = { x: S.card.position.x, y: S.card.position.y };
        }
      }
    } else if (S.phase === 'drop') {
      const f = clamp(S.t / 0.16, 0, 1);
      const e = 1 - (1 - f) * (1 - f);
      S.card.position.set(S.dropFrom.x + (SLOT_X - S.dropFrom.x) * e, S.dropFrom.y + (LEDGE + CH / 2 - S.dropFrom.y) * e, PZ);
      S.card.rotation.set(-0.07 * e, 0, 0);
      if (f >= 1) {
        cue.index();
        setGate('hit');
        restOnShelf(S.card);
        shelfCard = S.card;
        shelfVideo = landed = S.vid;
        S.card = null;
        S.phase = 'idle';
        firstOfVisit = false;
        button.disabled = false;
        readout('100');
        note.textContent = S.shot === 2 ? 'Shot 2: on the shelf.' : 'On the shelf.';
        window.setTimeout(() => {
          if (S.phase === 'idle') note.textContent = 'The launcher solves its own aim. You only choose when.';
        }, 4000);
        showCap(S.vid);
        for (const c of fallen) c.done = true;
      }
    } else if (S.phase === 'fall') {
      const c = S.card;
      const p = c.position;
      S.fv.vy -= G * dt;
      p.x += S.fv.vx * dt;
      p.y += S.fv.vy * dt;
      p.z += S.fv.vz * dt;
      c.rotation.z += S.fv.w * dt;
      const f = clamp(1 - (p.y - CT) / Math.max(0.01, S.fy0), 0, 1);
      c.rotation.x = (-Math.PI / 2) * f;
      if (p.y <= CT / 2 + 0.001 && S.fv.vy < 0) {
        p.y = CT / 2 + 0.001;
        c.rotation.x = -Math.PI / 2;
        fallen.push({ m: c, fade: 1, done: false });
        S.card = null;
        const cm = Math.round(S.miss * 100);
        const pct = ((1 / S.k - 1) * 100).toFixed(1);
        note.textContent = `Shot 1: ${cm} cm low. Charge +${pct}%.`;
        readout(`+${pct}`);
        S.phase = 'wait';
        S.t = 0;
      }
    } else if (S.phase === 'wait') {
      if (S.t > 1.0) fire(true);
    }
    for (const c of fallen.slice()) {
      if (!c.done) continue;
      c.fade -= dt / 1.2;
      c.m.material[4].opacity = c.m.material[0].opacity = Math.max(0, c.fade);
      c.m.visible = c.fade > 0;
      if (c.fade <= 0) {
        scene.remove(c.m);
        c.m.material[4].dispose();
        c.m.material[0].dispose();
        fallen.splice(fallen.indexOf(c), 1);
      }
    }
    gate.t += dt;
    for (const led of leds) {
      const c = led.material.color;
      if (gate.state === 'hit') c.setHex(0x2bd65a);
      else if (gate.state === 'miss' && gate.t < 1.2) c.setHex(Math.floor(gate.t * 8) % 2 ? 0x5a1410 : 0xff3b2a);
      else c.setHex(0x5a1410);
    }
    if (S.phase === 'aim' && S.shot === 1 && gate.state === 'hit') setGate('idle');
    body.rotation.z = -pitch.p;
    bodyIn.position.x = S.kick * 0.012;
    pusher.position.x = 0.19 - S.kick * 0.06;
    if (S.phase !== 'spin' && S.phase !== 'fly' && S.phase !== 'aim') S.rpm = Math.max(0, S.rpm - dt * 0.8);
    S.spin += dt * (S.rpm * 70 + 0.2 * calmK); // the idle roll stops when nobody is near (idleCalm)
    for (const r of rollers) r.g.rotation.y = S.spin * r.dir;
  }

  const _v = new THREE.Vector3();
  const toPx = (x, y, z) => {
    _v.set(x, y, z).project(cam);
    return [offX + ((_v.x + 1) / 2) * cw, offY + ((1 - _v.y) / 2) * ch];
  };
  function placeCap() {
    const [x, y] = toPx(SLOT_X, LEDGE - 0.07, PZ + 0.03);
    cap.style.top = `${y}px`;
    if (!small) {
      Object.assign(cap.style, { left: `${x}px`, transform: '', textAlign: '', maxWidth: '' });
      return;
    }
    // phone and tablet: centred under the shelf it ran over the shelf's post, so it starts right of the post and
    // stops short of the launcher's control box
    const [pr] = toPx(SLOT_X - 0.34 + 0.04, LEDGE - 0.07, PZ - 0.02);
    const [lb] = toPx(LX - 0.1, LEDGE - 0.07, PZ + 0.1);
    Object.assign(cap.style, { left: `${pr + 10}px`, transform: 'none', textAlign: 'left', maxWidth: `${Math.max(120, lb - pr - 20)}px` });
  }

  let visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.2 }).observe(section);
  const calm = idleCalm(section);
  let calmK = 1;
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (!visible || !ready3d(renderer, scene, cam, composer.readBuffer)) return;
    calmK = calm(now, dt);
    step(dt);
    if (changed(renderer, scene, cam)) composer.render(); // a still launcher is not redrawn
    placeCap();
  }
  requestAnimationFrame(frame);
  window.__launcher = { fire: () => S.phase === 'idle' && fire(false), state: () => ({ phase: S.phase, shot: S.shot }), sky: (r) => { if (sky) sky.rotation.y = r; }, ao: (on) => { gtao.enabled = on; } };
}
