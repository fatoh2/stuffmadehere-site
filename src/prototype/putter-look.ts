// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The self-correcting putter in the C3 look: a bay on the right of "Bad aim, good putt" with the
 * softened workshop and the clean floor. A putting platform with a real cup cut into the turf, and a
 * pendulum putting robot in the launcher's style: a fixed aluminium post beside the tee, a blue arm
 * reaching over the ball, a turntable that turns the swing to the visitor's line, the swing motor, and
 * a putter whose head carries a small servo that turns the face up to 40 degrees. A clear magazine on
 * the post feeds each new ball down a trough onto the tee.
 * The visitor drags back from the ball to set a (bad) line and the pace. The camera moves in, the rig
 * turns to that line and swings; in the last of the downswing the face turns toward the cup (a red line
 * on the turf shows where it points) and a governor sets the pace, so the ball drops. Past 40 degrees
 * even this club misses. Each make lifts the pin out and cuts the cup further away. */
import * as THREE from 'three';
import { GroundedSkybox } from 'three/examples/jsm/objects/GroundedSkybox.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { axis, stepAxis, clamp } from '../lib/motor';
import { cue } from '../lib/sound';
import { rbox, brushedMap, grain, loadHDR, ready3d, changed, idleCalm, mergeStatic, PANO, SHOP_ROT, PHONE, GPU_DPR, SHADOW } from './hoop-looks';

const DEG = 180 / Math.PI;
const FACE_MAX = 40 / DEG;
const MU = 0.55; // rolling deceleration on the turf, m/s^2
const BR = 0.0214 * 1.3; // golf ball, drawn 1.3x so it reads at this distance
const CUP = 0.054 * 1.25; // cup radius, in proportion
const TOP = 0.1; // the platform's turf surface
const MAT = { x0: -0.55, x1: 0.55, z0: -2.75, z1: 0.35 }; // turf, m
const TEE = { x: 0, z: MAT.z1 - 0.32 }; // the ball always starts here; only the cup moves
const HP = 0.9; // pivot height above the turf
const HEAD_OFF = BR + 0.022; // the head's centre sits this far behind the ball at impact
const PX = -0.4; // the post, left of the tee (rig coordinates, the rig sits at the tee)
const MX = PX + 0.068; // the ball magazine, on the post's tee side
const SLOT0 = TOP + 0.075 + BR; // centre of the ball waiting at the bottom of the magazine
const TROUGH_END = { x: -0.15, z: -0.045 }; // where the trough meets the turf

export function mountPutterLook(o) {
  const section = o.section;
  const read = o.read;
  const stat = o.stat;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvas = document.createElement('canvas');
  canvas.className = 'bay';
  canvas.setAttribute('aria-label', 'A putting green in a workshop. Drag back from the ball and let go; the robot turns its face toward the cup.');
  section.prepend(canvas);
  // what the controller knows, drawn over the scene when "Show the controller" is on
  const over = document.createElement('canvas');
  over.className = 'bay bay--over';
  over.setAttribute('aria-hidden', 'true');
  canvas.after(over);
  const g2 = over.getContext('2d');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !PHONE, alpha: true });
  renderer.setPixelRatio(GPU_DPR);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  /* ---------- the room: C3 ---------- */
  const scene = new THREE.Scene();
  loadHDR('workshop').then((tex) => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(tex).texture;
    scene.environmentRotation.y = -SHOP_ROT;
    tex.dispose();
    pm.dispose();
  });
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
    const sky = new GroundedSkybox(t, 2.7, 60);
    sky.position.y = 2.7 - 0.01;
    sky.rotation.y = SHOP_ROT + 0.2;
    sky.material.fog = false;
    sky.layers.set(1);
    sky.renderOrder = -10;
    scene.add(sky);
  };
  img.src = PANO('workshop');
  scene.fog = new THREE.Fog(0xd6d2c6, 8, 22);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.86, map: grain(0.03) }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const key = new THREE.DirectionalLight(0xfff4e6, 2.0);
  key.castShadow = true;
  key.shadow.mapSize.set(SHADOW, SHADOW);
  key.shadow.bias = -0.0002;
  key.shadow.normalBias = 0.015;
  key.shadow.radius = 2.5;
  key.position.set(-1.8, 4.5, 1.6);
  key.target.position.set(0, 0, -1.2);
  Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 2.4, bottom: -2.4, near: 0.5, far: 14 });
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9);
  rim.position.set(2.4, 2.4, -4.0);
  rim.target.position.set(0, 0.3, -1.0);
  scene.add(rim, rim.target);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8d8c88, 0.15));

  const brushed = brushedMap();
  const M = {
    alu: new THREE.MeshPhysicalMaterial({ color: 0xcdd0d4, metalness: 1, roughness: 1, roughnessMap: brushed, anisotropy: 0.65 }),
    steel: new THREE.MeshPhysicalMaterial({ color: 0x9aa0a6, metalness: 1, roughness: 0.55, roughnessMap: brushed, anisotropy: 0.4 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1b1c1f, metalness: 0.65, roughness: 0.4 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x1d6fc4, metalness: 0.75, roughness: 0.32 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.75 }),
    slot: new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.2, roughness: 0.8 }),
    bolt: new THREE.MeshStandardMaterial({ color: 0xb4b8bd, metalness: 1, roughness: 0.3 }),
    ply: new THREE.MeshStandardMaterial({ color: 0xd9bf93, roughness: 0.72, map: grain(0.05) }),
    cupLiner: new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.5, side: THREE.BackSide }),
    cupDark: new THREE.MeshStandardMaterial({ color: 0x2a2b2c, roughness: 0.9, side: THREE.BackSide }),
    pin: new THREE.MeshStandardMaterial({ color: 0xf0f0ec, roughness: 0.4 }),
    flag: new THREE.MeshStandardMaterial({ color: 0xd9281e, roughness: 0.6, side: THREE.DoubleSide }),
    grip: new THREE.MeshStandardMaterial({ color: 0x1d1e20, roughness: 0.85 }),
    mark: new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.5 }),
    clear: new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.06, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }),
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
  const hex = (x, y, z, parent, ax = 'y', r = 0.008) => {
    const h = part(cyl(r, 0.006, 6), M.bolt, x, y, z, parent);
    if (ax === 'z') h.rotation.x = Math.PI / 2;
    if (ax === 'x') h.rotation.z = Math.PI / 2;
    return h;
  };

  /* ---------- the platform: plywood sides, aluminium edging, turf with the cup cut through it ---------- */
  const turfTex = (() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 1536;
    const x = c.getContext('2d');
    x.fillStyle = '#386540';
    x.fillRect(0, 0, 512, 1536);
    // mown bands down the length, as a green is cut
    for (let i = 0; i < 12; i++) {
      x.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
      x.fillRect(0, i * 128, 512, 128);
    }
    for (let i = 0; i < 60000; i++) {
      const l = Math.random();
      x.fillStyle = l < 0.5 ? `rgba(18,42,22,${0.25 + Math.random() * 0.3})` : `rgba(150,180,130,${0.08 + Math.random() * 0.14})`;
      x.fillRect(Math.random() * 512, Math.random() * 1536, 1.4, 2.2);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  })();
  const turfMat = new THREE.MeshStandardMaterial({ map: turfTex, roughness: 0.95, bumpMap: turfTex, bumpScale: 0.6 });
  const platform = new THREE.Group();
  scene.add(platform);
  const PW = MAT.x1 - MAT.x0;
  const PL = MAT.z1 - MAT.z0;
  const PC = new THREE.Vector3((MAT.x0 + MAT.x1) / 2, 0, (MAT.z0 + MAT.z1) / 2);
  part(box(PW + 0.04, TOP - 0.004, PL + 0.04, 0.006), M.ply, PC.x, (TOP - 0.004) / 2, PC.z, platform);
  for (const sx of [-1, 1]) part(box(0.022, 0.02, PL + 0.06, 0.003), M.alu, PC.x + sx * (PW / 2 + 0.014), TOP + 0.002, PC.z, platform);
  for (const sz of [-1, 1]) part(box(PW + 0.06, 0.02, 0.022, 0.003), M.alu, PC.x, TOP + 0.002, PC.z + sz * (PL / 2 + 0.014), platform);
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) hex(PC.x + sx * (PW / 2 + 0.014), TOP + 0.0125, MAT.z0 + 0.15 + i * ((PL - 0.3) / 4), platform, 'y', 0.006);
  let turf = null;
  const cupG = new THREE.Group();
  scene.add(cupG);
  part(new THREE.CylinderGeometry(CUP, CUP, 0.025, 40, 1, true), M.cupLiner, 0, TOP - 0.0125, 0, cupG);
  part(new THREE.CylinderGeometry(CUP, CUP, 0.06, 40, 1, true), M.cupDark, 0, TOP - 0.055, 0, cupG);
  const cupBottom = part(new THREE.CircleGeometry(CUP, 40), M.cupDark, 0, TOP - 0.084, 0, cupG);
  cupBottom.rotation.x = -Math.PI / 2;
  cupBottom.material = new THREE.MeshStandardMaterial({ color: 0x1e1f20, roughness: 0.9 });
  // the pin is its own group: it lifts out of one cup and drops into the next
  const pinG = new THREE.Group();
  scene.add(pinG);
  part(cyl(0.006, 0.9, 12), M.pin, 0, TOP + 0.36, 0, pinG);
  const flagGeo = new THREE.PlaneGeometry(0.2, 0.13, 10, 4);
  part(flagGeo, M.flag, 0.1, TOP + 0.74, 0, pinG);
  const flagBase = flagGeo.attributes.position.array.slice();
  function cutCup(x, z) {
    // the turf is a flat shape with a round hole where the cup is
    if (turf) {
      platform.remove(turf);
      turf.geometry.dispose();
    }
    const s = new THREE.Shape();
    s.moveTo(MAT.x0, -MAT.z0);
    s.lineTo(MAT.x1, -MAT.z0);
    s.lineTo(MAT.x1, -MAT.z1);
    s.lineTo(MAT.x0, -MAT.z1);
    s.lineTo(MAT.x0, -MAT.z0);
    const h = new THREE.Path();
    h.absarc(x, -z, CUP, 0, Math.PI * 2, true);
    s.holes.push(h);
    const geo = new THREE.ShapeGeometry(s, 48);
    // map the texture over the turf: u across, v along
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - MAT.x0) / PW, (pos.getY(i) + MAT.z1) / PL);
    turf = new THREE.Mesh(geo, turfMat);
    turf.rotation.x = -Math.PI / 2;
    turf.position.y = TOP;
    turf.receiveShadow = true;
    platform.add(turf);
    cupG.position.set(x, 0, z);
  }

  /* ---------- the balls ---------- */
  const dimples = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, 256, 128);
    x.fillStyle = '#c8c8c8';
    for (let j = 0; j < 14; j++) for (let i = 0; i < 28; i++) {
      x.beginPath();
      x.arc(i * 9.2 + (j % 2) * 4.6, j * 9.2 + 4, 2.6, 0, Math.PI * 2);
      x.fill();
    }
    return new THREE.CanvasTexture(c);
  })();
  const ballGeo = new THREE.SphereGeometry(BR, 40, 28);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: 0.32, bumpMap: dimples, bumpScale: 0.8 });
  const ballMesh = new THREE.Mesh(ballGeo, ballMat);
  ballMesh.castShadow = true;
  scene.add(ballMesh);
  // the last ball: left in the old cup, or where a miss stopped, while the next one is fed
  const spent = new THREE.Mesh(ballGeo, ballMat.clone());
  spent.material.transparent = true;
  spent.castShadow = true;
  spent.visible = false;
  scene.add(spent);

  /* ---------- the robot: a fixed post and arm, a turntable over the ball, the swing motor, the putter ---------- */
  const rig = new THREE.Group(); // sits at the tee, square to the platform
  rig.position.set(TEE.x, 0, TEE.z);
  scene.add(rig);
  part(cyl(0.1, 0.018, 40), M.black, PX, TOP + 0.009, 0, rig); // foot plate on the turf
  for (let i = 0; i < 6; i++) hex(PX + Math.cos(i + 0.3) * 0.082, TOP + 0.02, Math.sin(i + 0.3) * 0.082, rig, 'y', 0.006);
  part(box(0.05, HP + 0.12, 0.05, 0.005), M.alu, PX, TOP + (HP + 0.12) / 2, 0, rig);
  part(box(0.012, HP - 0.05, 0.004, 0.001), M.slot, PX, TOP + (HP + 0.2) / 2, 0.026, rig);
  part(box(0.054, 0.012, 0.054, 0.003), M.black, PX, TOP + HP + 0.126, 0, rig); // end cap
  part(box(0.5, 0.045, 0.06, 0.006), M.blue, PX + 0.225, TOP + HP + 0.095, 0, rig); // the arm, blue anodised
  for (const x of [PX + 0.06, -0.06]) hex(x, TOP + HP + 0.1185, 0, rig, 'y', 0.007);
  // the turntable housing under the end of the arm, right over the ball: it turns the swing to the line
  part(cyl(0.042, 0.035, 36), M.black, 0, TOP + HP + 0.055, 0, rig);
  const ring = part(new THREE.TorusGeometry(0.04, 0.004, 8, 40), M.steel, 0, TOP + HP + 0.037, 0, rig);
  ring.rotation.x = Math.PI / 2;
  // a readout on the post, facing the camera side
  part(box(0.13, 0.08, 0.05, 0.006), M.black, PX, TOP + HP * 0.62, 0.05, rig);
  const dc = document.createElement('canvas');
  dc.width = 256;
  dc.height = 96;
  const dtex = new THREE.CanvasTexture(dc);
  dtex.colorSpace = THREE.SRGBColorSpace;
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.041), new THREE.MeshBasicMaterial({ map: dtex, toneMapped: false }));
  disp.position.set(PX, TOP + HP * 0.62, 0.0755);
  rig.add(disp);
  let dispText = '';
  const readout = (t) => {
    if (t === dispText) return;
    dispText = t;
    const x = dc.getContext('2d');
    x.fillStyle = '#0c0d0f';
    x.fillRect(0, 0, 256, 96);
    x.font = '700 52px Chivo, sans-serif';
    x.textBaseline = 'middle';
    x.fillStyle = 'rgba(255,70,50,.13)';
    x.fillText('-88°', 18, 52);
    x.fillStyle = '#ff4b36';
    x.shadowColor = 'rgba(255,60,40,.8)';
    x.shadowBlur = 10;
    x.fillText(t, 18, 52);
    x.shadowBlur = 0;
    dtex.needsUpdate = true;
  };
  readout('0°');

  // the ball magazine: a clear tube on the post, a gate at the bottom and a trough down to the tee
  const tubeH = 8 * BR + 0.004;
  part(box(0.07, 0.057, 0.07, 0.005), M.black, MX, TOP + 0.0465, 0, rig); // gate block on the foot
  const tube = part(new THREE.CylinderGeometry(BR + 0.005, BR + 0.005, tubeH, 32, 1, true), M.clear, MX, TOP + 0.075 + tubeH / 2, 0, rig);
  tube.castShadow = false;
  part(box(0.07, 0.05, 0.07, 0.006), M.black, MX, TOP + 0.075 + tubeH + 0.025, 0, rig); // hopper cap
  for (const y of [TOP + 0.13, TOP + 0.26]) {
    const band = part(new THREE.TorusGeometry(BR + 0.007, 0.0028, 8, 32), M.black, MX, y, 0, rig);
    band.rotation.x = Math.PI / 2;
    part(box(0.03, 0.01, 0.012, 0.002), M.black, PX + 0.035, y, 0, rig);
  }
  const mag = new THREE.Group(); // five balls; the top one waits under the cap
  rig.add(mag);
  const magBalls = [];
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(ballGeo, ballMat);
    b.position.set(MX, SLOT0 + i * 2 * BR, 0);
    b.rotation.set(i * 1.3, i * 0.7, 0);
    b.castShadow = true;
    mag.add(b);
    magBalls.push(b);
  }
  const gate = new THREE.Group(); // a flap on the tube's tee side, hinged at the top
  gate.position.set(MX + BR + 0.008, SLOT0 + BR, 0);
  rig.add(gate);
  part(box(0.004, 2 * BR, 0.04, 0.001), M.blue, 0, -BR, 0, gate);
  const A0 = new THREE.Vector3(MX, SLOT0, 0);
  const A1 = new THREE.Vector3(TROUGH_END.x, TOP + BR, TROUGH_END.z);
  const A2 = new THREE.Vector3(0, TOP + BR, 0);
  {
    const d = A1.clone().sub(A0);
    const len = d.length() + 0.03;
    const tr = new THREE.Group();
    tr.position.copy(A0).add(A1).multiplyScalar(0.5);
    tr.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
    rig.add(tr);
    part(box(len, 0.003, 0.046, 0.001), M.alu, 0, -BR - 0.0015, 0, tr);
    for (const s of [-1, 1]) part(box(len, 0.016, 0.003, 0.001), M.alu, 0, -BR + 0.006, s * 0.0235, tr);
  }
  const teeRing = part(new THREE.TorusGeometry(BR * 0.72, 0.0032, 8, 32), M.rubber, 0, TOP + 0.002, 0, rig); // a rubber ring the ball settles in
  teeRing.rotation.x = Math.PI / 2;
  const dA = A1.distanceTo(A0);
  const dB = A2.distanceTo(A1);
  const accA = 9.8 * ((A0.y - A1.y) / dA) * (5 / 7); // a ball rolling down an incline
  const tA = Math.sqrt((2 * dA) / accA);
  const vA = accA * tA;
  const tB = (2 * dB) / vA; // the ring stops it, evenly
  const GATE_T = 0.22;
  const FEED_T = GATE_T + tA + tB;

  // the swing: under the turntable, turned to the visitor's line
  const yawG = new THREE.Group();
  yawG.position.set(0, TOP + HP, 0);
  rig.add(yawG);
  part(box(0.1, 0.008, 0.17, 0.002), M.blue, -HEAD_OFF / 2, 0.032, 0.05, yawG); // an L-bracket off the turntable
  part(box(0.07, 0.075, 0.008, 0.002), M.blue, -HEAD_OFF, 0, 0.132, yawG);
  const motor = part(cyl(0.04, 0.1, 32), M.black, -HEAD_OFF, 0, 0.078, yawG);
  motor.rotation.x = Math.PI / 2;
  const motorCap = part(cyl(0.041, 0.012, 32), M.steel, -HEAD_OFF, 0, 0.026, yawG);
  motorCap.rotation.x = Math.PI / 2;
  const pend = new THREE.Group();
  pend.position.set(-HEAD_OFF, 0, 0);
  yawG.add(pend);
  const L = HP - 0.016;
  part(box(0.05, 0.07, 0.05, 0.006), M.black, 0, -0.02, 0, pend); // clamp on the motor shaft
  part(cyl(0.007, L - 0.03, 14), M.steel, 0, -L / 2 - 0.02, 0, pend);
  part(cyl(0.012, 0.22, 16), M.grip, 0, -0.17, 0, pend); // grip
  const head = new THREE.Group();
  head.position.set(0, -L, 0);
  pend.add(head);
  part(box(0.032, 0.024, 0.11, 0.005), M.alu, -0.004, 0, 0, head); // head body
  part(box(0.018, 0.022, 0.03, 0.004), M.black, -0.004, 0.024, -0.025, head); // servo on top
  const facePlate = new THREE.Group(); // turns about y
  facePlate.position.set(0.014, 0, 0);
  head.add(facePlate);
  part(box(0.006, 0.026, 0.1, 0.002), M.black, 0.003, 0, 0, facePlate);
  part(box(0.002, 0.01, 0.03, 0.0005), M.mark, 0.0065, 0.004, 0, facePlate); // sight line on the face
  const horn = part(box(0.004, 0.003, 0.03, 0.001), M.blue, -0.004, 0.037, -0.025, head);
  {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.01, -0.05, 0), new THREE.Vector3(0.015, -L * 0.5, 0.004), new THREE.Vector3(0.006, -L + 0.06, -0.02), new THREE.Vector3(-0.002, -L + 0.03, -0.025)]);
    part(new THREE.TubeGeometry(curve, 30, 0.0035, 8), M.grip, 0, 0, 0, pend); // the servo lead down the shaft
  }

  /* ---------- lines on the turf: the visitor's line (white) and where the face points (red) ---------- */
  const flat = (color, opacity, w) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, w), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    return m;
  };
  const aimLine = flat(0xffffff, 0.85, 0.008);
  const faceLine = flat(0xff3b2a, 0.95, 0.007);
  faceLine.renderOrder = 2;
  const wedge = new THREE.Mesh(new THREE.CircleGeometry(1, 32, -FACE_MAX, FACE_MAX * 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.14, depthWrite: false }));
  wedge.rotation.x = -Math.PI / 2;
  wedge.visible = false;
  scene.add(wedge);
  const lay = (m, ang, len, y) => {
    m.visible = true;
    m.scale.set(len, 1, 1);
    m.position.set(TEE.x + (Math.cos(ang) * len) / 2, y, TEE.z + (Math.sin(ang) * len) / 2);
    m.rotation.set(-Math.PI / 2, 0, -ang);
  };

  /* ---------- camera: wide on the green, in close on the robot for the stroke ---------- */
  const cam = new THREE.PerspectiveCamera(34, 1, 0.05, 200);
  cam.layers.enable(1);
  const aoCam = new THREE.PerspectiveCamera();
  // speed: the platform, the robot's post and arm, and each moving assembly's own plates and bolts, one mesh per material
  for (const g of [platform, rig, yawG, pend, facePlate, gate]) mergeStatic(g);
  mergeStatic(head, [horn]);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, cam));
  const gtao = new GTAOPass(scene, aoCam, 512, 512);
  gtao.updateGtaoMaterial({ radius: 0.1, distanceExponent: 1.5, thickness: 1.0, scale: 1.0, samples: 16 });
  gtao.blendIntensity = 0.85;
  composer.addPass(gtao);
  gtao.enabled = !PHONE; // phone tier: at phone size the contact shading barely shows, and it draws the scene twice
  composer.addPass(new OutputPass());
  let cw = 1;
  let ch = 1;
  let phone = false;
  const figBox = { x: 0, y: 0, w: 0, h: 0 };
  const wide = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  const close = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  const zoom = { p: 0, v: 0 };
  function layout() {
    const sr = section.getBoundingClientRect();
    const fig = section.querySelector('.putt__green').getBoundingClientRect();
    phone = sr.width < 1024;
    // desktop: the right of the section, behind the green's column; phone: from the green down
    const offX = phone ? 0 : Math.max(0, fig.left - sr.left - 90);
    const offY = phone ? Math.max(0, fig.top - sr.top - 12) : 0;
    cw = Math.max(1, sr.width - offX);
    // phone: the section runs past the screen, so stop the bay just under the green's figure
    ch = Math.max(1, phone ? fig.bottom - sr.top - offY + 12 : sr.height - offY);
    for (const c of [canvas, over]) Object.assign(c.style, { left: `${offX}px`, top: `${offY}px`, width: `${cw}px`, height: `${ch}px` });
    const dpr = Math.min(devicePixelRatio, 2);
    over.width = Math.round(cw * dpr);
    over.height = Math.round(ch * dpr);
    Object.assign(figBox, { x: fig.left - sr.left - offX, y: fig.top - sr.top - offY, w: fig.width, h: fig.height });
    renderer.setSize(cw, ch, false);
    composer.setPixelRatio(GPU_DPR);
    composer.setSize(cw, ch);
    cam.aspect = cw / ch;
    cam.updateProjectionMatrix();
    // wide: high behind the tee and to the right, looking down the green
    const fit = Math.max(1, 0.95 / cam.aspect);
    wide.look.set(-0.05, 0.3, -0.95);
    wide.pos.set(1.15 * fit, 2.35 * fit, 2.55 * fit);
    // close: the whole robot and the first of the green, from the right and a little behind
    const fitC = Math.max(1, 1.05 / cam.aspect);
    close.look.set(TEE.x - 0.12, TOP + 0.47, TEE.z - 0.22);
    close.pos.copy(close.look).add(new THREE.Vector3(0.78, 0.52, 0.6).normalize().multiplyScalar(2.55 * fitC));
  }
  new ResizeObserver(layout).observe(section);
  layout();

  /* ---------- state ---------- */
  const ball = { x: TEE.x, z: TEE.z, y: TOP + BR, vx: 0, vz: 0, sink: 0, rot: new THREE.Quaternion() };
  const hole = { x: 0, z: 0 };
  const face = axis(0, 7, 140);
  const yaw = axis(0, 2.2, 8);
  const swing = { a: 0, v: 0 };
  let phase = 'idle';
  let st = null; // the stroke under way
  let rs = null; // the reset: the next ball fed, the cup moved
  let last = null; // the last stroke's figures, for the controller
  let made = 0;
  let shots = 0;
  let level = 0;
  let wait = 0;
  let touched = false; // once the visitor has putted, the robot stops putting by itself
  let idleWait = 3.5; // seconds the ball sits on the tee, on screen, before the robot shows a putt itself
  let demos = 0; // three putts by itself, then it waits for the visitor (an idle putter is not redrawn)
  let drag = null;
  let flagShake = 0;
  const calm = idleCalm(section);
  let flagAmp = -1;
  let lineA = 0; // how much the lines on the turf show
  let showMaths = false;
  const faceTrace = [];

  const say = (t) => { if (read) read.textContent = t; };
  const tell = () => { if (stat) stat.textContent = `${made} of ${shots} dropped${level ? ` · hole ${level + 1}` : ''}`; };
  tell();
  const holeYaw = () => Math.atan2(-(hole.z - TEE.z), hole.x - TEE.x);

  function pickHole() {
    const want = Math.min(2.3, 0.95 + level * 0.32);
    for (let i = 0; i < 80; i++) {
      const a = -0.35 + Math.random() * 0.7;
      const hx = TEE.x + Math.sin(a) * want;
      const hz = TEE.z - Math.cos(a) * want;
      if (hx > MAT.x0 + 0.15 && hx < MAT.x1 - 0.15 && hz > MAT.z0 + 0.15) return { x: hx, z: hz };
    }
    return { x: TEE.x, z: TEE.z - want };
  }
  Object.assign(hole, pickHole());
  cutCup(hole.x, hole.z);
  pinG.position.set(hole.x, 0, hole.z);
  yaw.p = holeYaw();

  const offAngle = (ux, uz) => {
    let a = Math.atan2(hole.z - TEE.z, hole.x - TEE.x) - Math.atan2(uz, ux);
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  };
  function begin(ux, uz, power) {
    const off = offAngle(ux, uz);
    st = { ux, uz, power, off, corr: clamp(off, -FACE_MAX, FACE_MAX), back: 0.18 + 0.42 * power, user: 0.6 + 2.2 * power, t: 0, rollT: 0, after: 0 };
    last = { off, corr: st.corr, user: st.user, set: 0, roll: 0, cup: Math.hypot(hole.x - TEE.x, hole.z - TEE.z), face: 0 };
    face.p = 0;
    face.v = 0;
    phase = 'turn';
    shots++;
    tell();
    say(`aim ${Math.abs(off * DEG).toFixed(0)}° off`);
    readout('0°');
  }
  function impact() {
    // the ball leaves along the face, wherever the servo got it to; the governor sets the pace
    const a = Math.atan2(st.uz, st.ux) + face.p;
    const d = Math.hypot(hole.x - ball.x, hole.z - ball.z);
    const speed = clamp(Math.sqrt(2 * MU * (d + 0.04)), 0.3, 3.2);
    ball.vx = Math.cos(a) * speed;
    ball.vz = Math.sin(a) * speed;
    phase = 'roll';
    cue.pawl();
    Object.assign(last, { set: speed, face: face.p });
    const left = Math.abs(st.off) - Math.abs(face.p);
    if (left > 0.02) say(`aim ${Math.abs(st.off * DEG).toFixed(0)}° off, the face only turns ${(FACE_MAX * DEG).toFixed(0)}°`);
    else say(`face ${face.p >= 0 ? '+' : '−'}${Math.abs(face.p * DEG).toFixed(0)}°, pace ×${(speed / st.user).toFixed(1)}`);
  }

  /* ---------- after each putt: the next ball comes out of the magazine; a make moves the cup ---------- */
  function startReset(moved) {
    spent.position.copy(ballMesh.position);
    spent.quaternion.copy(ballMesh.quaternion);
    spent.material.opacity = 1;
    spent.visible = true;
    rs = { t: 0, moved, from: { x: hole.x, z: hole.z }, cut: !moved, gate: false };
    if (moved) Object.assign(hole, pickHole());
    Object.assign(ball, { x: TEE.x + A0.x, y: A0.y, z: TEE.z + A0.z, vx: 0, vz: 0, sink: 0 });
    magBalls[0].visible = false; // the bottom ball is now the one being fed
    st = null;
    phase = 'reset';
  }
  function finishReset() {
    if (!rs.cut) cutCup(hole.x, hole.z);
    rs = null;
    spent.visible = false;
    Object.assign(ball, { x: TEE.x, y: TOP + BR, z: TEE.z, vx: 0, vz: 0, sink: 0 });
    mag.position.y = 0;
    magBalls[0].visible = true;
    gate.rotation.z = 0;
    pinG.position.set(hole.x, 0, hole.z);
    yaw.p = holeYaw();
    yaw.v = 0;
    face.p = 0;
    face.v = 0;
    phase = 'idle';
    readout('0°');
  }
  function skipAhead() {
    if (phase === 'drop') startReset(true);
    else if (phase === 'miss') startReset(false);
    if (phase === 'reset') finishReset();
  }
  const ease = (t) => t * t * (3 - 2 * t);
  const _prev = new THREE.Vector3();
  const _axis = new THREE.Vector3();
  function stepReset(dt) {
    rs.t += dt;
    const t = rs.t;
    // the gate flips, the ball rolls down the trough and settles in the rubber ring
    const ft = t - GATE_T;
    if (!rs.gate && t > 0.04) {
      rs.gate = true;
      cue.index();
    }
    gate.rotation.z = t < GATE_T ? 1.1 * ease(clamp(t / GATE_T, 0, 1)) : 1.1 * (1 - ease(clamp((t - GATE_T - 0.35) / 0.2, 0, 1)));
    _prev.set(ball.x, ball.y, ball.z);
    let p;
    if (ft <= 0) p = A0;
    else if (ft < tA) p = A0.clone().lerp(A1, (0.5 * accA * ft * ft) / dA);
    else if (ft < tA + tB) {
      const u = ft - tA;
      p = A1.clone().lerp(A2, (vA * u - (vA / tB) * u * u * 0.5) / dB);
    } else p = A2;
    Object.assign(ball, { x: TEE.x + p.x, y: p.y, z: TEE.z + p.z });
    const dx = ball.x - _prev.x;
    const dz = ball.z - _prev.z;
    const dd = Math.hypot(dx, dz);
    if (dd > 1e-6) ball.rot.premultiply(new THREE.Quaternion().setFromAxisAngle(_axis.set(dz, 0, -dx).normalize(), dd / BR));
    // the stack in the magazine drops one place
    const sd = ease(clamp((t - GATE_T - 0.05) / 0.25, 0, 1));
    mag.position.y = -2 * BR * sd;
    if (sd >= 1) {
      mag.position.y = 0;
      magBalls[0].visible = true;
    }
    // the turntable squares up to the cup again
    stepAxis(yaw, holeYaw(), dt);
    // a miss fades where it stopped; a make: the pin lifts out, the cup is cut further on, the pin drops in
    if (!rs.moved) spent.material.opacity = 1 - ease(clamp((t - 0.3) / 0.5, 0, 1));
    else {
      const lift = 0.26;
      if (t < 0.35) pinG.position.set(rs.from.x, lift * ease(t / 0.35), rs.from.z);
      else {
        if (!rs.cut) {
          rs.cut = true;
          cutCup(hole.x, hole.z);
          spent.visible = false; // under the turf now
        }
        const m = ease(clamp((t - 0.35) / 0.45, 0, 1));
        const fall = clamp((t - 0.8) / 0.22, 0, 1);
        pinG.position.set(rs.from.x + (hole.x - rs.from.x) * m, lift * (1 - fall * fall), rs.from.z + (hole.z - rs.from.z) * m);
        if (fall >= 1 && !rs.landed) {
          rs.landed = true;
          flagShake = 0.5;
        }
      }
    }
    if (t >= Math.max(FEED_T, rs.moved ? 1.1 : 0.85) + 0.1) finishReset();
  }

  // the visitor's press wins: the robot's own putt stops, a finished putt's reset jumps to its end, the ball is on the tee
  function takeOver() {
    touched = true;
    if (st?.demo && ['turn', 'back', 'down', 'roll'].includes(phase)) {
      shots--; // the cancelled demo putt does not count
      tell();
      st = null;
      swing.v = 0;
      rs = { cut: true }; // the cup stays where it is
      finishReset();
      return;
    }
    skipAhead();
    if (phase === 'reset') finishReset();
  }
  function badPutt() {
    skipAhead();
    if (phase !== 'idle') return;
    const want = Math.atan2(hole.z - TEE.z, hole.x - TEE.x);
    const a = want + (Math.random() < 0.5 ? -1 : 1) * ((12 + Math.random() * 22) / DEG);
    begin(Math.cos(a), Math.sin(a), 0.25 + Math.random() * 0.7);
  }

  /* ---------- pointer: drag back from the ball on the turf ---------- */
  const ray = new THREE.Raycaster();
  const turfPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP);
  const _p = new THREE.Vector3();
  const onTurf = (e) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, cam);
    return ray.ray.intersectPlane(turfPlane, _p) ? { x: _p.x, z: _p.z } : null;
  };
  const aimFrom = (p) => {
    const dx = TEE.x - p.x;
    const dz = TEE.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.03) return null;
    return { ux: dx / d, uz: dz / d, power: clamp((d - 0.04) / 0.6, 0.12, 1) };
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    takeOver();
    if (phase !== 'idle') return;
    const p = onTurf(e);
    if (!p) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    drag = p;
    phase = 'aim';
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || phase !== 'aim') return;
    const p = onTurf(e);
    if (!p) return;
    drag = p;
    const a = aimFrom(p);
    if (a) {
      say(`aim ${Math.abs(offAngle(a.ux, a.uz) * DEG).toFixed(0)}° off`);
      yaw.p = Math.atan2(-a.uz, a.ux);
    }
  });
  const release = () => {
    if (!drag) return;
    const a = aimFrom(drag);
    drag = null;
    if (!a) {
      phase = 'idle';
      say('');
      return;
    }
    begin(a.ux, a.uz, a.power);
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', () => {
    drag = null;
    if (phase === 'aim') phase = 'idle';
  });
  section.addEventListener(
    'click',
    (e) => {
      if (!e.target.closest('#puttBad')) return;
      e.stopImmediatePropagation();
      takeOver();
      badPutt();
    },
    true,
  );

  /* ---------- the loop ---------- */
  function step(dt, now) {
    // ball physics
    if (phase === 'roll') {
      st.rollT += dt;
      const sp = Math.hypot(ball.vx, ball.vz);
      if (sp > 0) {
        const ns = Math.max(0, sp - MU * dt);
        ball.vx *= ns / sp;
        ball.vz *= ns / sp;
      }
      ball.x += ball.vx * dt;
      ball.z += ball.vz * dt;
      last.roll += Math.hypot(ball.vx, ball.vz) * dt;
      if (ball.x < MAT.x0 + BR) { ball.x = MAT.x0 + BR; ball.vx = -ball.vx * 0.5; }
      if (ball.x > MAT.x1 - BR) { ball.x = MAT.x1 - BR; ball.vx = -ball.vx * 0.5; }
      if (ball.z < MAT.z0 + BR) { ball.z = MAT.z0 + BR; ball.vz = -ball.vz * 0.5; }
      if (ball.z > MAT.z1 - BR) { ball.z = MAT.z1 - BR; ball.vz = -ball.vz * 0.5; }
      // rolling: turn the ball about the axis across its motion
      const axisV = new THREE.Vector3(ball.vz, 0, -ball.vx);
      const w = axisV.length() / BR;
      if (w > 0) ball.rot.premultiply(new THREE.Quaternion().setFromAxisAngle(axisV.normalize(), w * dt));
      const dh = Math.hypot(ball.x - hole.x, ball.z - hole.z);
      const v = Math.hypot(ball.vx, ball.vz);
      if (dh < CUP - BR * 0.3 && v < 1.4) {
        phase = 'drop';
        wait = 1.3;
        made++;
        level++;
        flagShake = 1;
        cue.index();
        window.setTimeout(() => cue.pawl(), 120);
        say('in the cup');
        readout('IN');
        tell();
      } else if (v < 0.01) {
        ball.vx = ball.vz = 0;
        phase = 'miss';
        wait = 1.2;
        level = 0;
        readout('MISS');
        tell();
      }
    } else if (phase === 'drop') {
      // down into the cup with a rattle off the liner
      ball.sink = Math.min(1, ball.sink + dt * 3.2);
      const r = (1 - ball.sink) * 0.012 * Math.sin(ball.sink * 40);
      ball.x += (hole.x - ball.x) * Math.min(1, dt * 12) + r * 0.2;
      ball.z += (hole.z - ball.z) * Math.min(1, dt * 12);
      wait -= dt;
      if (wait <= 0) startReset(true);
    } else if (phase === 'miss') {
      wait -= dt;
      if (wait <= 0) startReset(false);
    } else if (phase === 'reset') {
      stepReset(dt);
    } else if (phase === 'idle' && !drag && !touched && demos < 3 && (idleWait -= dt) <= 0) {
      demos++;
      // counted only while the ball waits on the tee on screen, so a visitor always gets a turn between the robot's putts
      badPutt();
      if (st) st.demo = true;
      idleWait = 6.5 + Math.random() * 2;
    }

    // the stroke: the turntable turns to the visitor's line, the pendulum swings back, then down while the face servo turns
    if (st) {
      if (phase === 'turn') {
        stepAxis(yaw, Math.atan2(-st.uz, st.ux), dt);
        if (Math.abs(yaw.p - Math.atan2(-st.uz, st.ux)) < 0.002) {
          phase = 'back';
          st.t = 0;
        }
      } else if (phase === 'back') {
        st.t += dt;
        const f = clamp(st.t / 0.6, 0, 1);
        swing.a = -st.back * (1 - Math.pow(1 - f, 2));
        if (f >= 1) {
          phase = 'down';
          swing.v = 0;
        }
      } else if (phase === 'down') {
        // the head speed asked for at the bottom is the visitor's pace; the servo turns meanwhile
        const vBottom = st.user / L;
        const acc = (vBottom * vBottom) / (2 * st.back);
        swing.v += acc * dt;
        swing.a += swing.v * dt;
        stepAxis(face, st.corr, dt);
        readout(`${face.p >= 0 ? '+' : '-'}${Math.abs(face.p * DEG).toFixed(0)}°`);
        if (swing.a >= 0) {
          swing.a = 0;
          impact();
          swing.v = vBottom;
        }
      } else if (phase === 'roll' || phase === 'drop' || phase === 'miss') {
        // follow-through, then back to rest
        swing.v -= 9 * dt;
        swing.a = Math.max(0, swing.a + swing.v * dt);
        if (swing.v < 0 && swing.a <= 0) {
          swing.a = 0;
          swing.v = 0;
        }
      }
    } else if (phase === 'aim' && drag) {
      stepAxis(yaw, yaw.p, dt);
    }
    if (!st && phase !== 'aim') {
      face.p += (0 - face.p) * Math.min(1, dt * 3);
      swing.a *= 1 - Math.min(1, dt * 4);
    }
    if (flagShake > 0) flagShake = Math.max(0, flagShake - dt * 0.8);
    faceTrace.push({ t: now, a: face.p });
    while (faceTrace.length && now - faceTrace[0].t > 700) faceTrace.shift();

    // the camera moves in for the stroke and back out to watch the roll (critically damped spring)
    const inClose = !reduce && st && (phase === 'turn' || phase === 'back' || phase === 'down' || (phase === 'roll' && st.rollT < 0.3));
    const w0 = 2 * Math.PI / 0.75;
    zoom.v += (w0 * w0 * ((inClose ? 1 : 0) - zoom.p) - 2 * w0 * zoom.v) * dt;
    zoom.p += zoom.v * dt;
    const z = clamp(zoom.p, 0, 1);
    cam.position.lerpVectors(wide.pos, close.pos, z);
    _look.lerpVectors(wide.look, close.look, z);
    cam.lookAt(_look);
    aoCam.copy(cam);
    aoCam.layers.set(0);
    aoCam.updateMatrixWorld();

    // pose everything
    ballMesh.position.set(ball.x, ball.y - ball.sink * 0.06, ball.z);
    ballMesh.quaternion.copy(ball.rot);
    yawG.rotation.y = yaw.p;
    pend.rotation.z = swing.a;
    // face.p is measured from +x toward +z; a turn about +y runs the other way
    facePlate.rotation.y = -face.p;
    horn.rotation.y = -face.p;
    pinG.rotation.z = Math.sin(now / 1000 * 30) * 0.06 * flagShake;
    // the flag waves while someone is around (idleCalm); a flag at rest is not rewritten, so changed() can skip the frame
    const amp = calm(now, dt);
    if (amp > 0 || flagAmp !== 0) {
      const fp = flagGeo.attributes.position;
      for (let i = 0; i < fp.count; i++) {
        const x0 = flagBase[i * 3];
        fp.setZ(i, Math.sin(x0 * 22 + now / 1000 * 4) * 0.012 * (x0 + 0.1) * 5 * amp);
      }
      fp.needsUpdate = true;
    }
    flagAmp = amp;

    // the lines on the turf
    if (phase === 'aim' && drag) {
      const a = aimFrom(drag);
      aimLine.visible = wedge.visible = !!a;
      faceLine.visible = false;
      if (a) {
        const Lg = 0.25 + 0.6 * a.power;
        lay(aimLine, Math.atan2(a.uz, a.ux), Lg, TOP + 0.002);
        aimLine.material.opacity = 0.85;
        wedge.scale.setScalar(Lg);
        wedge.position.set(TEE.x, TOP + 0.0015, TEE.z);
        wedge.rotation.set(-Math.PI / 2, 0, Math.atan2(-a.uz, a.ux));
      }
    } else {
      wedge.visible = false;
      if (st && (phase === 'roll' || phase === 'drop' || phase === 'miss')) st.after += dt;
      const keep = st && (showMaths || st.after < 0.9);
      lineA += ((keep ? 1 : 0) - lineA) * Math.min(1, dt * 6);
      if (st && lineA > 0.01) {
        const base = Math.atan2(st.uz, st.ux);
        const len = 0.3 + 0.55 * st.power;
        lay(aimLine, base, len, TOP + 0.002);
        aimLine.material.opacity = 0.75 * lineA;
        if (phase === 'turn') faceLine.visible = false;
        else {
          lay(faceLine, base + face.p, Math.max(len, last.cup * 0.55), TOP + 0.0025);
          faceLine.material.opacity = 0.95 * lineA;
        }
      } else aimLine.visible = faceLine.visible = false;
    }
  }
  const _look = new THREE.Vector3();

  /* ---------- the controller, drawn over the scene ---------- */
  const _v = new THREE.Vector3();
  const scr = (x, y, z) => {
    _v.set(x, y, z).project(cam);
    return [((_v.x + 1) / 2) * cw, ((1 - _v.y) / 2) * ch];
  };
  let overDirty = false;
  function overlay(now) {
    const dpr = over.width / cw;
    g2.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!showMaths) {
      if (overDirty) g2.clearRect(0, 0, cw, ch);
      overDirty = false;
      return;
    }
    overDirty = true;
    g2.clearRect(0, 0, cw, ch);
    // the line to the cup, which the controller steers toward
    const [ax, ay] = scr(TEE.x, TOP, TEE.z);
    const [bx, by] = scr(hole.x, TOP, hole.z);
    g2.strokeStyle = 'rgba(255,255,255,.9)';
    g2.lineWidth = 1.5;
    g2.setLineDash([5, 6]);
    g2.beginPath();
    g2.moveTo(ax, ay);
    g2.lineTo(bx, by);
    g2.stroke();
    g2.setLineDash([]);
    // the panel: the face over the last 0.7 s against its travel, then the figures;
    // bottom right of the green's column, on open floor beside the platform (smaller on a phone)
    const sgn = (a) => `${a >= 0 ? '+' : '−'}${Math.abs(a * DEG).toFixed(0)}°`;
    // on a phone the scene is small: a compact panel (short lines, a low trace) that covers under a fifth of it
    const tiny = figBox.w < 480;
    const lines = [`face ${sgn(face.p)} of ±${(FACE_MAX * DEG).toFixed(0)}°`];
    if (last && tiny) {
      lines.push(`line ${Math.abs(last.off * DEG).toFixed(0)}° off the cup`);
      lines.push(last.set ? `pace ${last.user.toFixed(2)} → ${last.set.toFixed(2)} m/s` : `pace ${last.user.toFixed(2)} m/s`);
      if (last.set) lines.push(`rolled ${last.roll.toFixed(2)} of ${last.cup.toFixed(2)} m`);
    } else if (last) {
      lines.push(`your line ${Math.abs(last.off * DEG).toFixed(0)}° off the cup`);
      lines.push(last.set ? `pace asked ${last.user.toFixed(2)} m/s, set ${last.set.toFixed(2)}` : `pace asked ${last.user.toFixed(2)} m/s`);
      if (last.set) lines.push(`rolled ${last.roll.toFixed(2)} m to a cup ${last.cup.toFixed(2)} m off`);
    } else lines.push('waiting for a putt');
    const fs = tiny ? 10 : phone ? 10.5 : 12;
    const lh = tiny ? 12 : phone ? 13 : 15;
    const gh = tiny ? 18 : phone ? 34 : 54;
    const pw = tiny ? 142 : phone ? 190 : 236;
    const pad = tiny ? 7 : phone ? 9 : 12;
    const ph = pad + (tiny ? 14 : 18) + gh + (tiny ? 5 : 8) + 4 * lh + pad - 4;
    const px = Math.max(8, figBox.x + figBox.w - pw - (phone ? 4 : 12));
    const py = figBox.y + figBox.h - ph - (phone ? 4 : 12);
    g2.fillStyle = 'rgba(21,22,26,.86)';
    g2.beginPath();
    g2.roundRect(px, py, pw, ph, 8);
    g2.fill();
    g2.font = `700 ${tiny ? 9 : phone ? 10 : 11}px Chivo, sans-serif`;
    g2.textBaseline = 'top';
    g2.fillStyle = '#9da0a6';
    g2.fillText(tiny ? 'FACE SERVO, 0.7 S' : 'FACE SERVO, LAST 0.7 S', px + pad, py + pad);
    const gx = px + pad;
    const gy = py + pad + (tiny ? 14 : 18);
    const gw = pw - 2 * pad;
    g2.strokeStyle = 'rgba(232,233,230,.22)';
    g2.lineWidth = 1;
    for (const k of [-1, 0, 1]) {
      g2.setLineDash(k ? [3, 4] : []);
      g2.beginPath();
      g2.moveTo(gx, gy + gh / 2 - (k * gh) / 2);
      g2.lineTo(gx + gw, gy + gh / 2 - (k * gh) / 2);
      g2.stroke();
    }
    g2.setLineDash([]);
    if (st || last) {
      // where the face has to get to
      const need = (st ?? last).corr;
      g2.strokeStyle = 'rgba(232,233,230,.6)';
      g2.setLineDash([2, 3]);
      g2.beginPath();
      g2.moveTo(gx, gy + gh / 2 - (need / FACE_MAX) * (gh / 2));
      g2.lineTo(gx + gw, gy + gh / 2 - (need / FACE_MAX) * (gh / 2));
      g2.stroke();
      g2.setLineDash([]);
    }
    g2.strokeStyle = '#ff4b36';
    g2.lineWidth = 2;
    g2.beginPath();
    faceTrace.forEach((p, i) => {
      const x = gx + gw - ((now - p.t) / 700) * gw;
      const y = gy + gh / 2 - (p.a / FACE_MAX) * (gh / 2);
      if (i === 0) g2.moveTo(x, y);
      else g2.lineTo(x, y);
    });
    g2.stroke();
    g2.font = `600 ${fs}px Chivo, sans-serif`;
    g2.fillStyle = '#e8e9e6';
    lines.forEach((t, i) => g2.fillText(t, px + pad, gy + gh + (tiny ? 5 : 8) + i * lh));
  }

  let visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.2 }).observe(section);
  let lastT = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.033, (now - lastT) / 1000);
    lastT = now;
    if (!visible || !ready3d(renderer, scene, cam, composer.readBuffer)) return;
    step(dt, now);
    if (changed(renderer, scene, cam)) composer.render(); // a still putter is not redrawn
    overlay(now);
  }
  requestAnimationFrame(frame);
  const handle = {
    maths(on) { showMaths = on; },
  };
  window.__putter = { putt: () => badPutt(), ao: (on) => { gtao.enabled = on; }, state: () => ({ phase, made, shots, level, zoom: zoom.p }), quiet: () => { touched = true; }, maths: handle.maths,
    // the tee in page coordinates, for scripted drags
    tee: () => { const [x, y] = scr(TEE.x, TOP + BR, TEE.z); const r = canvas.getBoundingClientRect(); return [r.left + x, r.top + y]; } };
  return handle;
}
