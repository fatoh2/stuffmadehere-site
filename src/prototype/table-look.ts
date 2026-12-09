// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The ball-balancing table in the C3 look, seen from above at 40° so the plate reads as a plate. A round
 * machined aluminium plate sits on a universal joint on a steel post; two black hobby servos on the base
 * plate, 90° apart, push its underside through horns and ball-link rods, each servo on one axis of the joint.
 * A small camera on an aluminium arm looks straight down at the plate: that is how the controller reads where
 * the ball is, and its cable runs down the post to the controller board, which the servo leads run to as well.
 * The logic is today's (src/mechanisms/balance.ts), in its own px on the plate: the same PD controller, the
 * same servo speed and acceleration limits, the same flick, self-shove, ghost hand, phone tilt and tally.
 * The only change is the two axes: today's x and y run along the two servos here (the physics is the same
 * in any direction), so each servo really does drive one axis. A dropped ball falls to the floor, bounces and
 * rolls; a new one is dropped onto the plate, and the old one is cleared away. */
import { mountBay } from './bay';
import { axis, stepAxis } from '../lib/motor';
import { VelocityTracker, capture } from '../lib/pointer';
import { startGhost, stepGhost, drawGhost } from '../lib/ghost';
import './table-look.css';

const G = 2000; // px/s² per radian of tilt, as today
const BALL = 13; // px, as today
const TAU = Math.PI * 2;
const D2R = Math.PI / 180;
const PITCH = 40 * D2R; // the camera looks down this far
// today's gravity is gentle (about 2 m/s² per radian at this size): drawn at the full angle the plate
// would look steep for how slowly the ball rolls, so it is drawn at half
const VIS = 0.5;
// the machine, in metres; y up from the floor
const PLATE_R = 0.15;
const BASE = 0.32;
const BASE_TOP = 0.02;
const PIV = 0.19; // the universal joint's centre
const TOP = 0.026; // the plate's top face above the joint
const ATT = 0.006; // the plate's ball studs below the joint
const R_ATT = 0.095; // and how far out
const HORN = 0.028;
const SHAFT_Y = BASE_TOP + 0.033;
const ROD = PIV + ATT - SHAFT_Y;
const Y_CAM = PIV + TOP + 0.2; // a wide lens, so it sits low
const Y_ARM = Y_CAM + 0.036;
const POST = -0.15; // the camera post stands at the base's back-left corner

export function mountTableLook({ section, canvas: cv, stat }) {
  const bay = mountBay(section, { skyTurn: 0.35 });
  const { THREE, scene, cam, M, part, cyl, rbox, key } = bay;
  const ctx = cv.getContext('2d'); // the canvas still takes the flicks, and draws the ghost hand
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const UP = V(0, 1, 0);
  // the two servo axes, at 45° either side of the front
  const D1 = V(Math.SQRT1_2, 0, Math.SQRT1_2);
  const D2 = V(-Math.SQRT1_2, 0, Math.SQRT1_2);

  /* ---------- materials ---------- */
  const ballMat = new THREE.MeshStandardMaterial({ roughness: 0.42, map: canvasTex(256, 128, (x) => {
    x.fillStyle = '#ff5a1f';
    x.fillRect(0, 0, 256, 128);
    x.fillStyle = '#d8461a'; // two printed great circles, so the roll shows
    x.fillRect(0, 62, 256, 4);
    x.fillRect(0, 0, 3, 128);
    x.fillRect(127, 0, 3, 128);
  }) });
  const rough = canvasTex(1024, 1024, (x) => {
    // the facing marks of a lathe: fine concentric rings
    x.fillStyle = '#8a8a8a';
    x.fillRect(0, 0, 1024, 1024);
    x.lineWidth = 1.6;
    for (let r = 3; r < 520; r += 1.6) {
      const v = 128 + Math.random() * 20; // faint: tilted away from the light, strong rings read as a record
      x.strokeStyle = `rgb(${v},${v},${v})`;
      x.beginPath();
      x.arc(512, 512, r, 0, TAU);
      x.stroke();
    }
  }, false);
  const marks = canvasTex(1024, 1024, (x) => {
    // engraved: the centre target along the two servo axes, and a ring near the edge
    x.fillStyle = '#fff';
    x.fillRect(0, 0, 1024, 1024);
    x.strokeStyle = '#4a4c50';
    x.lineWidth = 3;
    x.beginPath();
    x.arc(512, 512, 46, 0, TAU);
    x.moveTo(512 - 70, 512);
    x.lineTo(512 + 70, 512);
    x.moveTo(512, 512 - 70);
    x.lineTo(512, 512 + 70);
    x.stroke();
    x.lineWidth = 2;
    x.beginPath();
    x.arc(512, 512, 470, 0, TAU);
    x.stroke();
  });
  const face = new THREE.MeshPhysicalMaterial({ color: 0xbcc0c6, metalness: 1, roughness: 0.95, roughnessMap: rough, map: marks }); // rough enough that tilting into the light never blows it white
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0c0d10, roughness: 0.05, clearcoat: 1 });
  const led = new THREE.MeshBasicMaterial({ color: 0x3ee07a, toneMapped: false });
  const lead = new THREE.MeshStandardMaterial({ color: 0x1d1e21, roughness: 0.65 });
  const pcb = new THREE.MeshStandardMaterial({ color: 0x1e5a3c, roughness: 0.55 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 1, roughness: 0.35 });
  const anod = new THREE.MeshStandardMaterial({ color: 0x55585e, metalness: 0.6, roughness: 0.42 }); // grey anodised
  const sticker = new THREE.MeshStandardMaterial({ color: 0x34363b, roughness: 0.3 });
  const mark = new THREE.MeshBasicMaterial({ color: 0x15161a, transparent: true, opacity: 0.42, depthWrite: false });

  function canvasTex(w, h, paint, srgb = true) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    paint(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  const yAlong = (m, dir) => m.quaternion.setFromUnitVectors(UP, dir.clone().normalize());

  /* ---------- the machine, around the base's centre on the floor ---------- */
  const rig = new THREE.Group();
  scene.add(rig);
  part(rbox(BASE, 0.012, BASE, 0.004), anod, 0, BASE_TOP - 0.006, 0, rig);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    part(cyl(0.012, 0.008, 20), M.rubber, sx * 0.13, 0.004, sz * 0.13, rig);
    if (sx > 0 || sz > 0) part(cyl(0.004, 0.003, 12), M.bolt, sx * 0.142, BASE_TOP + 0.0015, sz * 0.142, rig);
  }
  part(cyl(0.012, PIV - 0.02 - BASE_TOP, 24), M.steel, 0, (PIV - 0.02 + BASE_TOP) / 2, 0, rig);
  part(cyl(0.02, 0.006, 24), M.steel, 0, BASE_TOP + 0.003, 0, rig); // the post's flange
  // the joint: a fixed yoke on the post, a cross, a yoke under the plate; the axes group turns it 45° onto the servos
  const axes = new THREE.Group();
  axes.position.y = PIV;
  axes.rotation.y = -Math.PI / 4; // local x along servo 1, local z along servo 2
  rig.add(axes);
  part(rbox(0.032, 0.01, 0.032, 0.002), M.steel, 0, -0.02, 0, axes);
  for (const s of [-1, 1]) part(rbox(0.022, 0.026, 0.005, 0.0015), M.steel, 0, -0.007, s * 0.0125, axes);
  const outer = new THREE.Group(); // tilts about servo 2's axis: servo 1 lifts and drops its side
  axes.add(outer);
  part(rbox(0.011, 0.011, 0.011, 0.002), M.black, 0, 0, 0, outer);
  part(cyl(0.003, 0.03, 12), M.bolt, 0, 0, 0, outer).rotation.x = Math.PI / 2;
  part(cyl(0.003, 0.03, 12), M.bolt, 0, 0, 0, outer).rotation.z = Math.PI / 2;
  const inner = new THREE.Group(); // tilts about servo 1's axis; carries the plate
  outer.add(inner);
  part(rbox(0.032, 0.008, 0.032, 0.002), M.steel, 0, 0.014, 0, inner);
  for (const s of [-1, 1]) part(rbox(0.005, 0.024, 0.022, 0.0015), M.steel, s * 0.0125, 0.005, 0, inner);
  const plate = part(new THREE.CylinderGeometry(PLATE_R, PLATE_R, 0.008, 96), [M.alu, face, M.alu], 0, TOP - 0.004, 0, inner);
  plate.rotation.y = Math.PI / 4; // the engraved cross square to the screen
  const attach = [V(R_ATT, ATT, 0), V(0, ATT, R_ATT)];
  for (const a of attach) {
    part(rbox(0.012, 0.01, 0.014, 0.002), M.alu, a.x, 0.013, a.z, inner);
    part(new THREE.SphereGeometry(0.0034, 14, 10), M.bolt, a.x, a.y, a.z, inner);
  }

  // the servos: each stands on an aluminium bracket, its shaft level with the plate's side, the horn swinging
  // in the plane of its own axis; the body hangs off to the back so the horns face the camera
  const servos = [D1, D2].map((d, i) => {
    const sgn = i ? 1 : -1;
    const f = new THREE.Group();
    const t = V().crossVectors(d, UP);
    f.position.copy(d).multiplyScalar(R_ATT - HORN).setY(SHAFT_Y);
    f.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, UP, t));
    rig.add(f);
    // frame: x out along the axis, y up, z along the shaft; the body runs along z on the sgn side
    part(rbox(0.02, 0.04, 0.037, 0.0025), M.black, 0, -0.01, sgn * 0.0195, f);
    part(rbox(0.0204, 0.054, 0.0025, 0.001), M.black, 0, -0.01, sgn * 0.0072, f); // the mounting ears
    part(rbox(0.0006, 0.022, 0.024, 0.0002), sticker, 0.0101, -0.012, sgn * 0.024, f, false);
    for (const ey of [-0.034, 0.014]) for (const ex of [-0.005, 0.005]) part(cyl(0.0017, 0.002, 10), M.bolt, ex, ey, sgn * 0.0052, f, false).rotation.x = Math.PI / 2;
    part(rbox(0.032, SHAFT_Y + 0.018 - BASE_TOP, 0.003, 0.001), M.alu, 0, (BASE_TOP + SHAFT_Y + 0.018) / 2 - SHAFT_Y, sgn * 0.0102, f); // the bracket
    part(rbox(0.032, 0.003, 0.026, 0.001), M.alu, 0, BASE_TOP + 0.0015 - SHAFT_Y, sgn * 0.024, f); // its foot
    for (const ex of [-0.01, 0.01]) part(cyl(0.0025, 0.0025, 10), M.bolt, ex, BASE_TOP + 0.004 - SHAFT_Y, sgn * 0.03, f, false);
    part(cyl(0.0034, 0.004, 16), M.steel, 0, 0, -sgn * 0.001, f).rotation.x = Math.PI / 2; // the output spline
    const horn = new THREE.Group();
    horn.position.z = -sgn * 0.0045;
    f.add(horn);
    part(rbox(HORN + 0.012, 0.0085, 0.003, 0.0025), M.alu, HORN / 2, 0, 0, horn);
    part(cyl(0.0058, 0.0042, 20), M.alu, 0, 0, 0, horn).rotation.x = Math.PI / 2;
    part(cyl(0.0022, 0.005, 6), M.black, 0, 0, -sgn * 0.0006, horn, false).rotation.x = Math.PI / 2;
    const tip = V(HORN, 0, -sgn * 0.004);
    part(new THREE.SphereGeometry(0.0032, 14, 10), M.bolt, tip.x, tip.y, tip.z, horn);
    // the rod: a threaded steel rod with a black ball-link socket at each end
    const rod = part(cyl(0.0014, 1, 8), M.steel, 0, 0, 0, rig);
    const ends = [0, 1].map(() => part(cyl(0.0038, 0.013, 14), M.black, 0, 0, 0, rig));
    return { f, horn, tip, att: attach[i], rod, ends, sgn };
  });

  // the camera: a 20 mm extrusion post and arm, the camera module hanging over the plate's centre
  const ext = (len, horiz, parent) => {
    const g = new THREE.Group();
    parent.add(g);
    part(rbox(horiz ? len : 0.02, horiz ? 0.02 : len, 0.02, 0.0015), M.alu, 0, 0, 0, g);
    // the T-slots on the faces the camera sees
    if (horiz) part(new THREE.BoxGeometry(len - 0.004, 0.0012, 0.006), M.slot, 0, 0.0099, 0, g, false);
    else for (const [x, z, w, d] of [[0, 0.0099, 0.006, 0.0012], [0.0099, 0, 0.0012, 0.006]]) part(new THREE.BoxGeometry(w, len - 0.004, d), M.slot, x, 0, z, g, false);
    return g;
  };
  ext(Y_ARM + 0.01 - BASE_TOP, false, rig).position.set(POST, (Y_ARM + 0.01 + BASE_TOP) / 2, POST);
  const armLen = -POST * Math.SQRT2 + 0.03;
  const arm = ext(armLen, true, rig);
  arm.position.set(POST / 2 + 0.0106, Y_ARM, POST / 2 + 0.0106);
  arm.rotation.y = -Math.PI / 4;
  part(rbox(0.024, 0.024, 0.024, 0.002), M.alu, POST, Y_ARM, POST, rig); // the corner cube
  part(rbox(0.012, Y_ARM - Y_CAM - 0.03, 0.012, 0.002), M.black, 0, (Y_ARM + Y_CAM + 0.03) / 2 - 0.01, 0, rig);
  const camG = new THREE.Group();
  camG.position.set(0, Y_CAM, 0);
  camG.rotation.y = -Math.PI / 4;
  rig.add(camG);
  part(rbox(0.034, 0.022, 0.034, 0.003), M.black, 0, 0.013, 0, camG);
  part(cyl(0.008, 0.012, 24), M.black, 0, -0.003, 0, camG);
  part(new THREE.CircleGeometry(0.0062, 24), glass, 0, -0.0092, 0, camG, false).rotation.x = Math.PI / 2;
  part(new THREE.SphereGeometry(0.0019, 10, 8), led, 0.0105, 0.016, 0.017, camG, false);
  // the controller board at the front-left corner, on brass standoffs
  const board = V(-0.118, BASE_TOP + 0.009, 0.112);
  part(rbox(0.052, 0.0016, 0.04, 0.001), pcb, board.x, board.y, board.z, rig);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) part(cyl(0.002, 0.008, 6), brass, board.x + sx * 0.021, BASE_TOP + 0.004, board.z + sz * 0.015, rig, false);
  part(rbox(0.013, 0.002, 0.013, 0.0005), M.black, board.x + 0.006, board.y + 0.0016, board.z, rig);
  part(rbox(0.009, 0.004, 0.011, 0.0008), M.bolt, board.x - 0.022, board.y + 0.002, board.z - 0.006, rig);
  part(new THREE.SphereGeometry(0.0016, 10, 8), led, board.x + 0.018, board.y + 0.0014, board.z + 0.012, rig, false);
  // leads: the camera's down its post to the board, each servo's to the board
  const cable = (pts, r = 0.0021) => {
    const c = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => V(x, y, z)));
    part(new THREE.TubeGeometry(c, 80, r, 8), lead, 0, 0, 0, rig);
  };
  const B = BASE_TOP + 0.003;
  cable([[0.0, Y_CAM + 0.025, -0.008], [-0.02, Y_ARM + 0.016, -0.03], [-0.09, Y_ARM + 0.013, -0.1], [POST + 0.014, Y_ARM - 0.01, POST + 0.014], [POST + 0.013, 0.2, POST + 0.013], [POST + 0.013, B + 0.01, POST + 0.016], [-0.155, B, -0.05], [-0.152, B, 0.06], [board.x - 0.012, board.y + 0.003, board.z - 0.012]]);
  cable([[-0.074, 0.03, 0.022], [-0.088, B, 0.05], [-0.105, B, 0.085], [board.x + 0.008, board.y + 0.003, board.z - 0.016]], 0.0018);
  cable([[0.074, 0.03, 0.022], [0.09, B, 0.06], [0.06, B, 0.15], [-0.05, B, 0.158], [board.x + 0.02, board.y + 0.003, board.z + 0.014]], 0.0018);

  // what the camera reads: a ring round the ball and a line to where it is going
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), mark);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = TOP + 0.0006;
  inner.add(ring);
  const vline = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mark);
  vline.geometry.rotateX(-Math.PI / 2).translate(0.5, 0, 0);
  vline.position.y = TOP + 0.0006;
  inner.add(vline);

  // balls: the one in play, the dropped ones still falling or rolling, and spares to reuse
  const ballGeo = new THREE.SphereGeometry(1, 32, 20);
  const newBall = () => {
    const m = new THREE.Mesh(ballGeo, ballMat);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  let active = newBall();
  inner.add(active);
  const fallen = [];
  const spare = [];
  let spawn = null;

  /* ---------- framing: the camera looks down at the plate, placed in the canvas's box ---------- */
  const O = V(); // the base's centre on the floor
  const pivotW = V();
  const fwd = V(0, -Math.sin(PITCH), -Math.cos(PITCH));
  const upv = V(0, Math.cos(PITCH), -Math.sin(PITCH));
  const fit = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) fit.push(V(sx * BASE / 2, 0, sz * BASE / 2));
  for (let i = 0; i < 16; i++) for (const dy of [-0.03, 0.03]) fit.push(V(Math.cos((i / 16) * TAU) * PLATE_R, PIV + TOP + dy, Math.sin((i / 16) * TAU) * PLATE_R));
  fit.push(V(0, Y_CAM - 0.012, 0), V(0, Y_ARM + 0.012, 0), V(POST, Y_ARM + 0.012, POST));
  let box = { x: 0, y: 0, w: 10, h: 10 };
  let k = 0.001; // metres per px of today's plate
  let R = 150; // the plate's radius in today's px
  let rb = BALL * k;
  function frame() {
    box = bay.rect(cv);
    const { cw, ch } = bay;
    O.set(cw / bay.S / 2, 0, 0);
    rig.position.copy(O);
    pivotW.set(O.x, PIV, O.z);
    const aim = V(0, PIV + TOP, 0);
    const fpx = ch / 2 / Math.tan(14 * D2R); // the bay's 28° field
    // the camera on its arm may rise above the canvas's box, into the section's top margin
    const up = Math.max(0, Math.min(box.y - 24, box.h * 0.22));
    const fb = { x: box.x + 6, y: box.y - up, w: box.w - 12, h: box.h + up - 6 };
    let d = 1;
    let bx = 0;
    let by = 0;
    for (let it = 0; it < 4; it++) {
      let x0 = Infinity;
      let x1 = -Infinity;
      let y0 = Infinity;
      let y1 = -Infinity;
      for (const p of fit) {
        const rel = p.clone().sub(aim);
        const s = fpx / (d + rel.dot(fwd));
        const sx = rel.x * s;
        const sy = -rel.dot(upv) * s;
        x0 = Math.min(x0, sx);
        x1 = Math.max(x1, sx);
        y0 = Math.min(y0, sy);
        y1 = Math.max(y1, sy);
      }
      bx = (x0 + x1) / 2;
      by = (y0 + y1) / 2;
      if (it < 3) d /= Math.min(fb.w / (x1 - x0), fb.h / (y1 - y0));
    }
    const T = aim.clone().add(O);
    cam.position.copy(T).addScaledVector(fwd, -d);
    cam.lookAt(T);
    const fx = fb.x + fb.w / 2 - bx;
    const fy = fb.y + fb.h / 2 - by;
    cam.setViewOffset(cw, ch, cw / 2 - fx, ch / 2 - fy, cw, ch);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    // today's plate radius in its own px (0.36 of the canvas's short side), so the physics is today's at every size
    R = 0.36 * Math.min(box.w, box.h);
    k = PLATE_R / R;
    rb = BALL * k;
    active.scale.setScalar(rb);
    for (const f of fallen) f.m.scale.setScalar(rb);
    ring.scale.setScalar(rb * 1.7);
    // the key light's shadow, drawn tight round the machine so it stays crisp
    key.target.position.copy(T);
    key.position.copy(T).add(V(-1.6, 3.2, 2.4));
    Object.assign(key.shadow.camera, { left: -0.7, right: 0.7, top: 0.7, bottom: -0.7, near: 1, far: 8 });
    key.shadow.camera.updateProjectionMatrix();
    const dpr = Math.min(devicePixelRatio, 2);
    cv.width = Math.round(box.w * dpr);
    cv.height = Math.round(box.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pose();
  }

  /* ---------- today's logic, in today's px on the plate (x along servo 1, y along servo 2) ---------- */
  const tilt = { x: axis(0, 2.2, 16), y: axis(0, 2.2, 16) };
  const ball = { x: 0, y: 0, vx: 0, vy: 0, off: false, drop: 0 };
  let tilting = false;
  let saves = 0;
  let falls = 0;
  let disturbed = false;
  let lastShove = performance.now() + 1500;
  let drag = null;
  let ghost = null;
  let interacted = false;
  let demos = 0;
  let demoAt = 0;
  const user = { x: 0, y: 0 }; // the visitor's own tilt, from the phone's orientation

  const tell = () => {
    if (stat) stat.textContent = `${saves} caught, ${falls} dropped`;
  };
  const kick = (vx, vy) => {
    if (ball.off) return;
    ball.vx = vx;
    ball.vy = vy;
    disturbed = true;
    lastShove = performance.now();
  };
  const shove = () => {
    const a = Math.random() * Math.PI * 2;
    send(Math.cos(a), Math.sin(a), top() * (0.55 + 0.4 * Math.random()));
  };

  // keyboard: space or enter shoves the ball
  cv.tabIndex = 0;
  cv.setAttribute('aria-label', 'A table balancing a ball. Press space to shove the ball; the table catches it.');
  cv.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      shove();
    }
  });

  // flick: press anywhere, move, release; the pointer is read on the plate's plane, so the ball takes the
  // release velocity the hand had on the plate
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(UP, 0);
  const hit = V();
  const onPlate = (e) => {
    const sr = section.getBoundingClientRect();
    ndc.set(((e.clientX - sr.left) / bay.cw) * 2 - 1, 1 - ((e.clientY - sr.top) / bay.ch) * 2);
    ray.setFromCamera(ndc, cam);
    plane.constant = -(PIV + TOP);
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    hit.sub(pivotW);
    return { x: hit.dot(D1) / k, y: hit.dot(D2) / k };
  };
  cv.addEventListener('pointerdown', (e) => {
    interacted = true;
    ghost = null;
    capture(cv, e);
    drag = new VelocityTracker(110);
    const p = onPlate(e);
    if (p) drag.push(p.x, p.y);
    lastShove = performance.now();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const p = onPlate(e);
    if (p) drag.push(p.x, p.y);
  });
  const release = () => {
    if (!drag) return;
    const v = drag.velocity();
    drag = null;
    const s = Math.hypot(v.vx, v.vy);
    if (s < 40) return;
    // a soft flick is a nudge, a hard one sends the ball nearly as fast as the table can still stop it
    send(v.vx / s, v.vy / s, top() * (1 - Math.exp(-s / 900)));
  };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', () => (drag = null));

  // today's gains (0.012, 0.009) asked for full tilt from 50 px/s; the servos take 0.4 s to swing it the other way, so
  // the ball circled the middle at 150 px/s for ever and the next shove put it over. These settle it in 1.5 s at any
  // frame rate, and catch the same top speed (that is set by the full tilt, not the gains)
  const want = (p, v) => Math.max(-0.45, Math.min(0.45, -(0.006 * p + 0.003 * v)));
  // the ball is sent (unit direction ux, uy) at speed sp, or as near it as the table, tilted as it is now, can still stop:
  // its own controller is run 3 s ahead from here with 15% to spare. A plate still leaning from the last catch speeds a
  // ball the same way up for a quarter of a second before the servos turn it round, so that is where flicks were lost
  function stops(vx, vy) {
    const ax = { ...tilt.x };
    const ay = { ...tilt.y };
    let x = ball.x;
    let y = ball.y;
    for (let i = 0; i < 360; i++) {
      stepAxis(ax, want(x, vx), 1 / 120);
      stepAxis(ay, want(y, vy), 1 / 120);
      vx = (vx + (G * (ax.p + user.x)) / 120) * (1 - 0.25 / 120);
      vy = (vy + (G * (ay.p + user.y)) / 120) * (1 - 0.25 / 120);
      x += vx / 120;
      y += vy / 120;
      if (Math.hypot(x, y) > R - BALL * 0.5) return false;
    }
    return true;
  }
  function send(ux, uy, sp) {
    const ok = (v) => stops(ux * v * 1.15, uy * v * 1.15);
    if (!ok(0)) return; // already beyond saving whatever the hand does: leave it to fall
    let v = sp;
    if (!ok(v)) {
      let lo = 0;
      for (let i = 0; i < 14; i++) {
        const m = (lo + v) / 2;
        if (ok(m)) lo = m;
        else v = m;
      }
      v = lo;
    }
    kick(ux * v, uy * v);
  }
  // the fastest ball the controller stops on a level plate at rest (px/s), found by running it on one axis (a diagonal
  // ball is easier), less 15%: the scale a flick's strength is measured against. Flicks used to go out at 620 px/s,
  // which no plate this size can stop, so the ball always fell
  let topFor = 0;
  let topV = 0;
  function top() {
    if (topFor === R) return topV;
    const fits = (v0) => {
      const a = axis(0, 2.2, 16); // tilt.x's limits
      let x = 0;
      let v = v0;
      for (let i = 0; i < 360; i++) {
        stepAxis(a, want(x, v), 1 / 120);
        v += (G * a.p) / 120;
        v *= 1 - 0.25 / 120;
        x += v / 120;
        if (Math.abs(x) > R - BALL * 0.5) return false;
      }
      return true;
    };
    let lo = 0;
    let hi = 2000;
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2;
      if (fits(m)) lo = m;
      else hi = m;
    }
    topFor = R;
    topV = 0.85 * lo;
    return topV;
  }
  function step(dt, now) {
    if (ball.off) {
      // over the edge: the servos level the plate while it falls, then a fresh ball is dropped on the middle
      stepAxis(tilt.x, 0, dt);
      stepAxis(tilt.y, 0, dt);
      ball.drop += dt;
      if (ball.drop > 1.1 && !spawn) {
        spawn = { h: 0.16, v: 0 };
        inner.add(active);
        active.visible = true;
        active.position.set(0, TOP + rb + spawn.h, 0);
      }
      if (spawn && spawn.landed) {
        spawn = null;
        ball.off = false;
        ball.x = 0;
        ball.y = 0;
        ball.vx = 0;
        ball.vy = 0;
        tilt.x.p = tilt.y.p = 0;
        tilt.x.v = tilt.y.v = 0;
        lastShove = now + 800;
      }
      return;
    }
    // the controller: a tilt that opposes where the ball is and where it is going
    stepAxis(tilt.x, want(ball.x, ball.vx), dt);
    stepAxis(tilt.y, want(ball.y, ball.vy), dt);
    ball.vx += G * (tilt.x.p + user.x) * dt;
    ball.vy += G * (tilt.y.p + user.y) * dt;
    ball.vx *= 1 - 0.25 * dt; // rolling resistance
    ball.vy *= 1 - 0.25 * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const r = Math.hypot(ball.x, ball.y);
    if (r > R - BALL * 0.5) {
      ball.off = true;
      ball.drop = 0;
      falls++;
      disturbed = false;
      tell();
      dropBall();
    } else if (disturbed && r < 18 && Math.hypot(ball.vx, ball.vy) < 25) {
      disturbed = false;
      saves++;
      tell();
    }
    if (!drag && now - lastShove > 4200 && !disturbed && !tilting) shove();
  }

  /* ---------- the dropped ball, in metres: off the rim, onto the floor, bouncing and rolling ---------- */
  function dropBall() {
    scene.attach(active); // keeps where it is in the room
    const v = V().addScaledVector(D1, ball.vx * k).addScaledVector(D2, ball.vy * k);
    fallen.push({ m: active, v, rest: false, age: 0 });
    active = spare.pop() ?? newBall();
    active.scale.setScalar(rb);
    scene.add(active);
    active.visible = false;
  }
  const q = new THREE.Quaternion();
  const roll = (m, dx, dz) => {
    const s = Math.hypot(dx, dz);
    if (s < 1e-7) return;
    q.setFromAxisAngle(V(dz / s, 0, -dx / s), s / rb);
    m.quaternion.premultiply(q);
  };
  function fall(dt) {
    for (let i = fallen.length - 1; i >= 0; i--) {
      const f = fallen[i];
      // once the new ball is on the plate the old one is cleared away: on phones the floor in front of
      // the machine is under the heading, and a ball left behind the plate looks as if it sits on the rim
      f.age += dt;
      if (f.age > 2.2) {
        const left = 1 - (f.age - 2.2) / 0.3;
        f.m.scale.setScalar(rb * Math.max(0, left));
        if (left <= 0) {
          f.m.visible = false;
          spare.push(f.m);
          fallen.splice(i, 1);
          continue;
        }
      }
      if (f.rest) continue;
      const p = f.m.position;
      f.v.y -= 9.81 * dt;
      const dx = f.v.x * dt;
      const dz = f.v.z * dt;
      p.x += dx;
      p.y += f.v.y * dt;
      p.z += dz;
      roll(f.m, dx, dz);
      // until it clears the rim it is still on the plate
      if (Math.hypot(p.x - pivotW.x, p.z - pivotW.z) < PLATE_R && p.y < PIV + TOP + rb) {
        p.y = PIV + TOP + rb;
        f.v.y = Math.max(0, f.v.y);
      }
      if (p.y < rb) {
        p.y = rb;
        f.v.y = f.v.y < -0.35 ? -f.v.y * 0.35 : 0;
        const c = 1 - Math.min(1, 4 * dt); // rolling on concrete, which soon stops it
        f.v.x *= c;
        f.v.z *= c;
        if (!f.v.y && Math.hypot(f.v.x, f.v.z) < 0.004) f.rest = true;
      }
    }
    if (spawn && !spawn.landed) {
      spawn.v -= 9.81 * dt;
      spawn.h += spawn.v * dt;
      if (spawn.h < 0) {
        spawn.h = 0;
        if (spawn.v < -0.3) spawn.v *= -0.35;
        else spawn.landed = true;
      }
      active.position.y = TOP + rb + spawn.h;
    }
  }

  /* ---------- every frame ---------- */
  const last = V();
  const A = V();
  const T0 = V();
  function pose() {
    outer.rotation.z = -(tilt.x.p + user.x) * VIS; // servo 1's side down when tilt x is positive
    inner.rotation.x = (tilt.y.p + user.y) * VIS;
    if (!ball.off) {
      active.position.set(ball.x * k, TOP + rb, ball.y * k);
      roll(active, active.position.x - last.x, active.position.z - last.z);
      last.copy(active.position);
    } else last.set(0, 0, 0);
    ring.visible = vline.visible = !ball.off;
    if (!ball.off) {
      ring.position.x = active.position.x;
      ring.position.z = active.position.z;
      // where the camera says the ball will be in a quarter second
      const vx = ball.vx * k * 0.25;
      const vz = ball.vy * k * 0.25;
      const len = Math.hypot(vx, vz);
      vline.visible = len > rb * 2;
      vline.position.set(active.position.x, TOP + 0.0006, active.position.z);
      vline.rotation.y = -Math.atan2(vz, vx);
      vline.scale.set(len, 1, rb * 0.25);
    }
    rig.updateMatrixWorld(true);
    // each servo turns its horn to where its rod must be to hold the plate there (the rod's length is fixed)
    for (const s of servos) {
      inner.localToWorld(A.copy(s.att));
      const a = s.f.worldToLocal(A.clone());
      const ad = a.x;
      const au = a.y;
      const at = a.z - s.horn.position.z - s.tip.z;
      const qd = Math.hypot(ad, au);
      const c = (HORN * HORN + qd * qd - ROD * ROD + at * at) / (2 * HORN * qd);
      s.horn.rotation.z = Math.atan2(au, ad) - Math.acos(Math.max(-1, Math.min(1, c)));
      s.horn.updateMatrixWorld(true);
      s.horn.localToWorld(T0.copy(s.tip));
      const dir = A.clone().sub(T0);
      const len = dir.length();
      rig.worldToLocal(T0);
      rig.worldToLocal(A);
      s.rod.position.copy(T0).add(A).multiplyScalar(0.5);
      yAlong(s.rod, dir);
      s.rod.scale.y = len;
      s.ends.forEach((e, i) => {
        e.position.copy(i ? A : T0).addScaledVector(dir.clone().normalize(), i ? -0.0055 : 0.0055);
        e.quaternion.copy(s.rod.quaternion);
      });
    }
    inner.updateMatrixWorld(true);
  }
  const toBox = (x, y) => {
    const p = V(x * k, TOP + rb, y * k);
    inner.localToWorld(p).project(cam);
    return { x: ((p.x + 1) / 2) * bay.cw - box.x, y: ((1 - p.y) / 2) * bay.ch - box.y };
  };
  function drawHand() {
    ctx.clearRect(0, 0, box.w, box.h);
    if (!ghost) return;
    const g = toBox(ghost.x, ghost.y);
    drawGhost(ctx, { ...ghost, x: g.x, y: g.y, trail: ghost.trail.map((p) => toBox(p.x, p.y)) }, '#15161a');
  }

  bay.onResize(frame);
  tell();
  window.__tableLook = {
    state: () => ({ x: +ball.x.toFixed(1), y: +ball.y.toFixed(1), vx: +ball.vx.toFixed(1), vy: +ball.vy.toFixed(1), off: ball.off, saves, falls, tilt: [+tilt.x.p.toFixed(3), +tilt.y.p.toFixed(3)], horns: servos.map((s) => +s.horn.rotation.z.toFixed(3)), ghost: !!ghost, R: Math.round(R), fallen: fallen.length }),
    shove,
    kick: (vx, vy) => kick(vx, vy),
    toBox,
    top: () => top(),
  };
  if (still) {
    // a still: the ball a little off centre and the plate leaning the way the controller would lean it
    ball.x = R * 0.12;
    ball.y = -R * 0.08;
    tilt.x.p = want(ball.x, 0);
    tilt.y.p = want(ball.y, 0);
    pose();
    bay.dirty();
    return { shove() {}, tilt: async () => false };
  }
  bay.tick((dt) => {
    const now = performance.now();
    if (!demoAt) demoAt = now + 1500;
    if (ghost) {
      stepGhost(ghost, dt);
      if (ghost.done) ghost = null;
    } else if (!interacted && demos < 2 && !drag && !ball.off && !tilting && now > demoAt) {
      // a ghost hand flicks the ball once or twice until the visitor does it themselves
      demos++;
      demoAt = now + 16000;
      lastShove = now + 3000;
      const a = Math.random() * Math.PI * 2;
      ghost = startGhost(ball.x, ball.y, ball.x + Math.cos(a) * 70, ball.y + Math.sin(a) * 70, 0.22, (gh) => {
        const sp = Math.hypot(gh.vx, gh.vy); // a flick like the visitor's, so caught like theirs
        if (sp > 1) send(gh.vx / sp, gh.vy / sp, top() * (1 - Math.exp(-sp / 900)));
      });
    }
    const n = 2;
    for (let i = 0; i < n; i++) step(dt / n, now);
    fall(dt);
    pose();
    drawHand();
    return true;
  });
  const onOrient = (e) => {
    // gamma: left/right, beta: front/back, in degrees; a few degrees is a lot of tilt for a ball
    const gx = Math.max(-0.35, Math.min(0.35, ((e.gamma ?? 0) / 90) * 0.35));
    const gy = Math.max(-0.35, Math.min(0.35, (((e.beta ?? 0) - 35) / 90) * 0.35)); // held at a comfortable angle counts as level
    // the screen's right and down, onto the two servo axes
    user.x = gx * D1.x + gy * D1.z;
    user.y = gx * D2.x + gy * D2.z;
    disturbed = true;
  };
  return {
    shove,
    async tilt() {
      if (tilting) return true;
      const DOE = window.DeviceOrientationEvent;
      if (!DOE) return false;
      try {
        if (DOE.requestPermission) {
          const r = await DOE.requestPermission();
          if (r !== 'granted') return false;
        }
      } catch {
        return false;
      }
      window.addEventListener('deviceorientation', onOrient);
      tilting = true;
      return true;
    },
  };
}
