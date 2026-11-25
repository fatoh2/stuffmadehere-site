// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The Log page's projector in the C3 look: a hand-cranked cinematograph on a stand in the shop, throwing the build
 * log onto a tripod screen. The body is black anodised with an aluminium side plate; on the plate the same four-slot
 * Geneva drive as the method section's (its geometry is copied from method-look.ts), driven 1:1 by a toothed belt
 * from the hand crank. A single-blade shutter in front of the lens is geared to the driver: it covers the lens for the
 * quarter turn the pin is in a slot, so the screen goes dark while the film moves and the next frame comes up in the
 * light. The feed reel empties and the take-up reel fills as the sixteen frames go through; the lamp house glows.
 *
 * Input is today's (src/mechanisms/projector.ts): drag the crank's knob round (the pointer is put on the crank's own
 * plane, so the angle is true even though the plate is seen at a slant), drag anywhere else to wind the film, the
 * wheel, the arrow keys, Back and Next. The crank's motion and the frame-settling rule are today's too. */
import { mountBay } from './bay';
import { axis, stepAxis } from '../lib/motor';
import { cue } from '../lib/sound';

const TAU = Math.PI * 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Geneva wheel angle for a crank angle (4 slots): the pin is in a slot for a quarter turn centred on 0 (mod 2π) */
function genevaAngle(alpha) {
  const turn = Math.floor((alpha + Math.PI / 4) / TAU);
  const a = alpha - turn * TAU;
  const index = (turn * TAU) / 4;
  if (a > Math.PI / 4) return index + TAU / 4;
  const r = Math.SQRT1_2;
  return index + Math.atan2(r * Math.sin(a), 1 - r * Math.cos(a)) + Math.PI / 4;
}
/** the film's position in frames for the crank's angle: today's mapping, a whole turn per frame, resting at whole turns */
const filmPos = (th) => genevaAngle(th - Math.PI) / (Math.PI / 2);
/** how much light the shutter lets through: none while the pin is in a slot, all in the dwell, a soft edge as the blade passes */
function light(th) {
  const a = Math.abs(wrap(th - Math.PI)); // 0 = the middle of the pull-down
  const t = Math.min(1, Math.max(0, (a - 0.84) / 0.94)); // the blade spans 150°, the lens 50° of it: shut to 48°, open from 102°
  return t * t * (3 - 2 * t);
}

/* ---------- Geneva parts, in units of the centre distance c (method-look.ts) ---------- */
function wheelPts(c) {
  const R = c * Math.SQRT1_2;
  const w = 0.085 * c;
  const ri = c - R;
  const rl = 0.56 * c;
  const phi = Math.acos((R * R + c * c - rl * rl) / (2 * R * c));
  const aEdge = Math.asin(w / R);
  const rimL = Math.sqrt(R * R - w * w);
  const pts = [];
  const arc = (cx, cy, r, a0, a1, n) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  for (let k = 0; k < 4; k++) {
    const th = (k * Math.PI) / 2;
    const ux = Math.cos(th);
    const uy = Math.sin(th);
    const vx = -uy;
    const vy = ux;
    arc(0, 0, R, th - Math.PI / 4 + phi, th - aEdge, 3);
    pts.push([ux * rimL - vx * w, uy * rimL - vy * w]);
    arc(ux * ri, uy * ri, w, th - Math.PI / 2, th - (3 * Math.PI) / 2, 10);
    pts.push([ux * rimL + vx * w, uy * rimL + vy * w]);
    arc(0, 0, R, th + aEdge, th + Math.PI / 4 - phi, 3);
    const ca = th + Math.PI / 4;
    const Cx = c * Math.cos(ca);
    const Cy = c * Math.sin(ca);
    const p1 = [R * Math.cos(ca - phi), R * Math.sin(ca - phi)];
    const p2 = [R * Math.cos(ca + phi), R * Math.sin(ca + phi)];
    const mid = ca + Math.PI;
    arc(Cx, Cy, rl, mid + wrap(Math.atan2(p1[1] - Cy, p1[0] - Cx) - mid), mid + wrap(Math.atan2(p2[1] - Cy, p2[0] - Cx) - mid), 14);
  }
  return pts;
}
function lockPts(c) {
  const R = c * Math.SQRT1_2;
  const rd = 0.55 * c;
  const Rc = R * 1.04;
  const pts = [];
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * TAU;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const dc = -c * dx;
    const disc = dc * dc - (c * c - Rc * Rc);
    let t = rd;
    if (disc >= 0) {
      const t1 = dc - Math.sqrt(disc);
      if (t1 > 0 && t1 < rd) t = t1;
    }
    pts.push([dx * t, dy * t]);
  }
  return pts;
}

/* ---------- the projector's dimensions, metres, in its own frame: lens along -x, side plate facing +z ---------- */
const LENS_Y = 0.1; // the lens's axis above the body's bottom
const LENS_X = -0.205; // the lens's front
const Z = 0.32; // the projector stands this far in front of the screen
const PLATE_Z = 0.066; // the side plate's face
const C = 0.046; // the Geneva's centre distance
const WHEEL = [-0.066, 0.104];
const DRIVER = [WHEEL[0] + C, WHEEL[1]];
const CRANK = [0.075, 0.09]; // the hand crank's shaft, belted 1:1 to the driver
const ARM = 0.06; // the crank's arm, centre to knob
const CRANK_Z = PLATE_Z + 0.03; // in front of the Geneva's nuts
const FEED = [-0.105, 0.345];
const TAKE = [0.105, 0.315];
const HUB = 0.021;
const PACK = 0.078; // a full reel's pack radius
const FRAME_LEN = 0.045; // film wound per frame, as drawn (a real frame is 7.6 mm; this lets the reels be seen to turn)

export function mountProjectorLook({ section, canvas: cv, frames, onFrame, tag }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = () => matchMedia('(min-width: 64em)').matches;
  // px per metre: the projector (0.45 m across with its reels) takes about a third of the box's width
  const scale = () => Math.min((0.32 * (cv.offsetWidth || 300)) / 0.45, (0.45 * (cv.offsetHeight || 300)) / 0.44);
  const bay = mountBay(section, { viewH: (w, h) => h / scale() });
  const { THREE, M, part, cyl, rbox, X, Y } = bay;

  /* ---------- materials ---------- */
  const anod = new THREE.MeshPhysicalMaterial({ color: 0x1b1c20, metalness: 0.55, roughness: 0.36, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  const ground = new THREE.MeshPhysicalMaterial({ color: 0xb4bac1, metalness: 0.8, roughness: 0.34 }); // the Geneva parts, ground tool steel
  const red = new THREE.MeshPhysicalMaterial({ color: 0x8f1a14, metalness: 0.05, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.3 });
  const powder = new THREE.MeshStandardMaterial({ color: 0x1d1e21, metalness: 0.2, roughness: 0.72 });
  const fabric = new THREE.MeshStandardMaterial({ color: 0xe6e5e0, roughness: 0.96 });
  const masking = new THREE.MeshStandardMaterial({ color: 0x121214, roughness: 0.92 });
  const filmMat = new THREE.MeshPhysicalMaterial({ color: 0x2b2018, metalness: 0.1, roughness: 0.3, clearcoat: 0.6, side: THREE.DoubleSide }); // wound acetate
  const strandMat = new THREE.MeshLambertMaterial({ color: 0x1c1611, side: THREE.DoubleSide }); // the film between reel and body is seen edge on: any sheen and it reads as a second arm
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x1d2a36, metalness: 0, roughness: 0.04, clearcoat: 1 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xffc27a, toneMapped: false });
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blank.needsUpdate = true;
  const pic = new THREE.MeshBasicMaterial({ map: blank, transparent: true, opacity: 0, toneMapped: false });
  const beamMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });

  /* ---------- part makers ---------- */
  const zcyl = (r, l, mat, x, y, z, parent, s = 32, shadow = true) => {
    const m = part(cyl(r, l, s), mat, x, y, z, parent, shadow);
    m.rotation.x = Math.PI / 2;
    return m;
  };
  const xcyl = (r, l, mat, x, y, z, parent, s = 32) => {
    const m = part(cyl(r, l, s), mat, x, y, z, parent);
    m.rotation.z = Math.PI / 2;
    return m;
  };
  const hex = (x, y, z, parent, r = 0.0042) => zcyl(r, 0.003, M.bolt, x, y, z, parent, 6, false);
  const extrude = (shape, t, bevel = 0.0005) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 1, curveSegments: 24 });
    g.translate(0, 0, -t / 2);
    return g;
  };
  const poly = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  /** a stadium from (0,0) to (L,0), r wide each side; with a hole of radius ri, a belt */
  const stadium = (L, r, ri = 0) => {
    const s = new THREE.Shape();
    s.absarc(0, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
    s.absarc(L, 0, r, -Math.PI / 2, Math.PI / 2, false);
    s.closePath();
    if (ri) {
      const h = new THREE.Path();
      h.absarc(0, 0, ri, Math.PI / 2, (3 * Math.PI) / 2, false);
      h.absarc(L, 0, ri, -Math.PI / 2, Math.PI / 2, false);
      h.closePath();
      s.holes.push(h);
    }
    return s;
  };
  /** a reel's flange: a disc with three windows */
  const flangeGeo = (() => {
    const s = new THREE.Shape();
    s.absarc(0, 0, PACK + 0.012, 0, TAU, false);
    const ro = PACK - 0.004;
    const ri = HUB + 0.012;
    for (let k = 0; k < 3; k++) {
      const a0 = (k * TAU) / 3 + 0.22;
      const a1 = a0 + TAU / 3 - 0.44;
      const h = new THREE.Path();
      h.absarc(0, 0, ro, a0, a1, false);
      h.absarc(0, 0, ri, a1, a0, true);
      h.closePath();
      s.holes.push(h);
    }
    return extrude(s, 0.0016, 0.0004);
  })();
  const packGeo = new THREE.CylinderGeometry(1, 1, 0.016, 48).rotateX(Math.PI / 2); // scaled in x and y to the pack's radius
  const strandGeo = new THREE.BoxGeometry(0.0006, 1, 0.016); // scaled in y to its length

  /* ---------- the scene ---------- */
  const rig = new THREE.Group();
  bay.scene.add(rig);
  const proj = new THREE.Group();
  proj.rotation.order = 'YZX'; // aimed: turned towards the screen, then tilted up about the side plate's normal
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(15), 3));
  const beamCol = new Float32Array(20);
  for (let i = 0; i < 5; i++) beamCol.set(i === 0 ? [1, 0.88, 0.68, 1] : [1, 0.94, 0.84, 0.3], i * 4);
  beamGeo.setAttribute('color', new THREE.BufferAttribute(beamCol, 4));
  beamGeo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.renderOrder = 5;
  let g = null; // the moving parts
  let mode = 'wide';

  function buildScreen(cx, cy, w, h) {
    const B = 0.028; // the black border
    const top = cy + h / 2 + B;
    const bot = cy - h / 2 - B;
    part(new THREE.PlaneGeometry(w, h), pic, cx, cy, 0.0022, rig, false).renderOrder = 2;
    part(new THREE.PlaneGeometry(w, h), fabric, cx, cy, 0.0012, rig, false).receiveShadow = true;
    part(rbox(w + 2 * B, h + 2 * B, 0.002, 0.001), masking, cx, cy, 0, rig);
    // the top bar the fabric hangs from, hooked over the column; the case it rolls into, on a bracket
    part(rbox(w + 2 * B + 0.03, 0.014, 0.014, 0.003), M.alu, cx, top + 0.007, 0, rig);
    const caseY = bot - 0.03;
    const tube = xcyl(0.03, w + 2 * B + 0.07, M.alu, cx, caseY, 0.004, rig, 40);
    tube.receiveShadow = true;
    for (const s of [-1, 1]) xcyl(0.031, 0.014, masking, cx + s * ((w + 2 * B) / 2 + 0.042), caseY, 0.004, rig, 40);
    part(new THREE.BoxGeometry(w + 2 * B, 0.004, 0.002), masking, cx, bot + 0.001, 0.003, rig); // the fabric's slot in the case
    const colTop = top + 0.06;
    const colZ = -0.045;
    part(cyl(0.013, colTop, 20), M.steel, cx, colTop / 2, colZ, rig);
    part(rbox(0.03, 0.026, 0.05, 0.003), powder, cx, top + 0.02, colZ * 0.5, rig); // the hook
    part(rbox(0.05, 0.05, 0.05, 0.004), powder, cx, caseY, colZ * 0.6, rig); // the case's clamp
    part(cyl(0.017, 0.05, 20), powder, cx, colTop, colZ, rig); // the column's cap
    // the tripod: three legs from a collar to the floor
    const joint = Math.min(0.34, caseY - 0.1);
    part(cyl(0.022, 0.05, 20), powder, cx, joint, colZ, rig);
    for (let k = 0; k < 3; k++) {
      const a = -Math.PI / 2 + (k * TAU) / 3;
      const fx = cx + Math.cos(a) * 0.3;
      const fz = colZ + Math.sin(a) * 0.3;
      const from = new THREE.Vector3(cx, joint, colZ);
      const to = new THREE.Vector3(fx, 0.012, fz);
      const len = from.distanceTo(to);
      const leg = part(cyl(0.009, len, 12), M.steel, (cx + fx) / 2, (joint + 0.012) / 2, (colZ + fz) / 2, rig);
      leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
      part(cyl(0.016, 0.012, 16), M.rubber, fx, 0.006, fz, rig);
    }
  }

  function buildProjector() {
    proj.clear();
    const P = proj;
    // base plate, body, the side plate and its screws
    part(rbox(0.25, 0.012, 0.132, 0.003), powder, 0.01, 0.006, 0, P);
    part(rbox(0.26, 0.15, 0.12, 0.009), anod, 0, 0.087, 0, P);
    part(rbox(0.22, 0.124, 0.006, 0.003), M.alu, -0.004, 0.088, PLATE_Z - 0.003, P);
    for (const x of [-0.106, 0.098]) for (const y of [0.034, 0.142]) hex(x, y, PLATE_Z + 0.0015, P, 0.0034);
    // the slots the film runs through on top
    for (const x of [-0.064, 0.062]) part(new THREE.BoxGeometry(0.032, 0.003, 0.026), M.slot, x, 0.1625, 0, P, false);
    // the lens: a flange on the front, the barrel, a knurled focus ring, the glass
    xcyl(0.036, 0.008, M.alu, -0.134, LENS_Y, 0, P);
    xcyl(0.026, 0.07, anod, -0.17, LENS_Y, 0, P);
    xcyl(0.0295, 0.022, M.steel, -0.158, LENS_Y, 0, P, 48);
    xcyl(0.021, 0.004, glass, LENS_X + 0.002, LENS_Y, 0, P);
    // the shutter's shaft above the lens, and the blade on it: a 150° sector that covers the lens in the pull-down
    const shY = LENS_Y + 0.05;
    xcyl(0.004, 0.09, M.steel, -0.17, shY, 0, P, 12);
    xcyl(0.009, 0.01, M.alu, -0.134, shY, 0, P, 24);
    const shutter = new THREE.Group();
    shutter.position.set(LENS_X - 0.012, shY, 0);
    P.add(shutter);
    const sector = new THREE.Shape();
    sector.moveTo(0, 0);
    sector.absarc(0, 0, 0.086, -Math.PI / 2 - (75 * Math.PI) / 180, -Math.PI / 2 + (75 * Math.PI) / 180, false);
    sector.closePath();
    const blade = part(extrude(sector, 0.0016, 0.0004).rotateY(Math.PI / 2), anod, 0, 0, 0, shutter);
    blade.castShadow = true;
    xcyl(0.011, 0.01, M.alu, 0, 0, 0, shutter, 24);
    xcyl(0.005, 0.004, M.bolt, -0.006, 0, 0, shutter, 6);
    // the lamp house behind: finned, a chimney, its warm vent
    const lx = 0.176;
    const lampH = 0.16;
    part(cyl(0.05, lampH, 40), anod, lx, 0.012 + lampH / 2, 0, P);
    for (let i = 0; i < 5; i++) part(cyl(0.056, 0.004, 40), anod, lx, 0.05 + i * 0.024, 0, P);
    part(cyl(0.026, 0.03, 24), anod, lx, 0.012 + lampH + 0.015, 0, P);
    part(cyl(0.04, 0.005, 32), anod, lx, 0.012 + lampH + 0.038, 0, P);
    part(rbox(0.026, 0.05, 0.004, 0.0015), lamp, lx, 0.07, 0.049, P, false);
    for (let i = 0; i < 4; i++) part(new THREE.BoxGeometry(0.028, 0.003, 0.004), anod, lx, 0.053 + i * 0.012, 0.0515, P, false); // the louvres over it
    // the belt and its pulleys, under the Geneva
    const bz = PLATE_Z + 0.004;
    const [dx, dy] = DRIVER;
    const [kx, ky] = CRANK;
    const L = Math.hypot(kx - dx, ky - dy);
    const belt = part(extrude(stadium(L, 0.0165, 0.0142), 0.006, 0.0003), M.rubber, dx, dy, bz, P);
    belt.rotation.z = Math.atan2(ky - dy, kx - dx);
    const pulleys = [];
    for (const [x, y] of [DRIVER, CRANK]) {
      const pg = new THREE.Group();
      pg.position.set(x, y, bz);
      P.add(pg);
      zcyl(0.0142, 0.008, M.alu, 0, 0, 0, pg, 40);
      for (let i = 0; i < 6; i++) part(new THREE.BoxGeometry(0.004, 0.002, 0.0082), M.slot, Math.cos((i * TAU) / 6) * 0.0105, Math.sin((i * TAU) / 6) * 0.0105, 0, pg, false);
      pulleys.push(pg);
    }
    zcyl(0.005, CRANK_Z - bz, M.steel, kx, ky, (CRANK_Z + bz) / 2, P, 16); // the crank's shaft out to its hub
    // the Geneva: the wheel, and the driver's locking disc with the pin arm in front of it
    const t = 0.005;
    const gz = PLATE_Z + 0.011;
    const wheel = new THREE.Group();
    wheel.position.set(WHEEL[0], WHEEL[1], gz);
    P.add(wheel);
    part(extrude(poly(wheelPts(C)), t), ground, 0, 0, 0, wheel);
    zcyl(0.15 * C, t + 0.006, M.steel, 0, 0, 0.003, wheel);
    zcyl(0.08 * C, 0.004, M.bolt, 0, 0, t / 2 + 0.008, wheel, 6, false);
    const driver = new THREE.Group();
    driver.position.set(dx, dy, gz);
    P.add(driver);
    const R = C * Math.SQRT1_2;
    part(extrude(poly(lockPts(C)), t), ground, 0, 0, 0, driver);
    const arm = part(extrude(stadium(R, 0.1 * C), 0.005, 0.0006), M.alu, 0, 0, t / 2 + 0.0055, driver);
    arm.rotation.z = Math.PI;
    zcyl(0.12 * C, 0.012, M.steel, 0, 0, t / 2 + 0.004, driver);
    zcyl(0.075 * C, t + 0.012, M.steel, -R, 0, 0.004, driver, 24);
    zcyl(0.1 * C, 0.003, M.bolt, -R, 0, t / 2 + 0.0095, driver, 6, false);
    // the hand crank: an arm on the crank's shaft, a red knob to turn it by
    const crank = new THREE.Group();
    crank.position.set(kx, ky, CRANK_Z);
    P.add(crank);
    part(extrude(stadium(ARM, 0.011), 0.006, 0.0008), M.alu, 0, 0, 0, crank);
    zcyl(0.014, 0.014, M.steel, 0, 0, -0.004, crank, 32);
    zcyl(0.006, 0.004, M.bolt, 0, 0, 0.0045, crank, 6, false);
    zcyl(0.0045, 0.012, M.steel, ARM, 0, 0.008, crank, 16);
    zcyl(0.0085, 0.036, red, ARM, 0, 0.03, crank, 32);
    zcyl(0.0092, 0.004, red, ARM, 0, 0.048, crank, 32);
    // the reel arms, the spindles and the reels: flanges, a hub, the wound pack
    const reels = [];
    for (const [rx, ry, fromX] of [[...FEED, -0.07], [...TAKE, 0.07]]) {
      const from = new THREE.Vector3(fromX, 0.158, -0.03);
      const to = new THREE.Vector3(rx, ry, -0.03);
      const len = from.distanceTo(to);
      const a = part(rbox(0.016, len, 0.01, 0.003), anod, (fromX + rx) / 2, (0.158 + ry) / 2, -0.03, P);
      a.rotation.z = Math.atan2(-(rx - fromX), ry - 0.158);
      zcyl(0.006, 0.034, M.steel, rx, ry, -0.012, P, 16);
      const reel = new THREE.Group();
      reel.position.set(rx, ry, 0);
      P.add(reel);
      for (const z of [-0.0098, 0.0098]) part(flangeGeo, M.alu, 0, 0, z, reel);
      zcyl(HUB, 0.018, M.alu, 0, 0, 0, reel, 32);
      zcyl(0.007, 0.024, M.bolt, 0, 0, 0.004, reel, 6, false);
      const pack = part(packGeo, filmMat, 0, 0, 0, reel);
      const strand = part(strandGeo, strandMat, 0, 0, 0, P, false);
      reels.push({ reel, pack, strand, x: rx, y: ry, slot: fromX < 0 ? -0.064 : 0.062 });
    }
    return { wheel, driver, crank, shutter, pulleys, reels };
  }

  /** the world point at depth z that lands on section px (px, py) */
  function at(px, py, z) {
    const camX = bay.cw / bay.S / 2;
    const camY = bay.VIEW_H / 2;
    const k = (bay.cam.position.z - z) / bay.cam.position.z;
    return new THREE.Vector3(camX + (X(px) - camX) * k, camY + (Y(py) - camY) * k, z);
  }

  let picBox = null;
  function build() {
    const r = bay.rect(cv);
    mode = wide() ? 'wide' : 'stacked';
    rig.clear();
    // the picture: 16:9 at the left of the box
    const iw = r.w * (mode === 'wide' ? 0.6 : 0.62);
    const ih = (iw * 9) / 16;
    const icx = Math.max(r.x + r.w * 0.02, 0.075 * bay.S) + iw / 2; // the roller case reaches 7 cm past the picture
    const icy = r.y + r.h * (mode === 'wide' ? 0.44 : 0.46);
    const cx = X(icx);
    const cy = Y(icy);
    const w = iw / bay.S;
    const h = ih / bay.S;
    picBox = { cx, cy, w, h, right: icx + iw / 2, bottom: icy + ih / 2 + (0.028 + 0.06) * bay.S };
    buildScreen(cx, cy, w, h);
    // the projector: right of the picture, in front of it, its lens a little below the picture's centre
    g = buildProjector();
    rig.add(proj);
    const base = at(r.x + r.w * 0.83, icy + ih * 0.14, Z);
    proj.position.set(base.x, base.y - LENS_Y, Z);
    proj.rotation.set(0, 0, 0);
    proj.updateMatrixWorld(true);
    const lens0 = proj.localToWorld(new THREE.Vector3(LENS_X, LENS_Y, 0));
    const dxz = Math.hypot(cx - lens0.x, -lens0.z);
    proj.rotation.y = Math.atan2(-lens0.z, -(cx - lens0.x));
    proj.rotation.z = -Math.max(-0.1, Math.min(0.2, Math.atan2(cy - lens0.y, dxz)));
    proj.updateMatrixWorld(true);
    // its stand: a column on a cast base, a tilting head under the base plate
    const foot = proj.localToWorld(new THREE.Vector3(0.01, 0, 0));
    const colH = foot.y - 0.03;
    part(cyl(0.017, colH, 20), M.steel, foot.x, colH / 2, foot.z, rig);
    part(rbox(0.05, 0.03, 0.06, 0.004), powder, foot.x, foot.y - 0.018, foot.z, rig);
    part(cyl(0.026, 0.06, 24), powder, foot.x, foot.y - 0.06, foot.z, rig); // the clamp collar
    part(cyl(0.13, 0.016, 48), powder, foot.x, 0.012, foot.z, rig);
    part(cyl(0.05, 0.02, 32), powder, foot.x, 0.028, foot.z, rig);
    for (let k = 0; k < 3; k++) part(cyl(0.016, 0.006, 16), M.rubber, foot.x + Math.cos((k * TAU) / 3) * 0.1, 0.003, foot.z + Math.sin((k * TAU) / 3) * 0.1, rig);
    // the beam: from the lens to the picture's corners
    const p = beamGeo.attributes.position.array;
    const lens = proj.localToWorld(new THREE.Vector3(LENS_X - 0.004, LENS_Y, 0));
    p.set([lens.x, lens.y, lens.z, cx - w / 2, cy - h / 2, 0.003, cx + w / 2, cy - h / 2, 0.003, cx + w / 2, cy + h / 2, 0.003, cx - w / 2, cy + h / 2, 0.003]);
    beamGeo.attributes.position.needsUpdate = true;
    beamGeo.computeBoundingSphere();
    rig.add(beam);
    placeTag();
    lastPos = filmPos(crank.p);
    pose();
    bay.dirty();
  }

  /** the placard sits under the crank, clear of the projector's base, inside the box */
  function placeTag() {
    if (!tag) return;
    const box = cv.parentElement.getBoundingClientRect();
    const k = client(new THREE.Vector3(...CRANK, CRANK_Z));
    const tw = tag.offsetWidth;
    const base = Math.max(...[-0.12, 0.12].map((x) => client(new THREE.Vector3(x, 0, PLATE_Z)).y));
    const left = Math.max(0, Math.min(box.width - tw, k.x - box.left - tw / 2));
    tag.style.left = `${left}px`;
    // where it would cross the screen's roller case (narrow boxes), it goes below the case
    const sec = section.getBoundingClientRect();
    const overCase = box.left + left < sec.left + picBox.right + 0.07 * bay.S;
    const top = Math.max(base + 16, overCase ? sec.top + picBox.bottom + 10 : 0);
    tag.style.top = `${Math.min(box.height - tag.offsetHeight, top - box.top)}px`;
    tag.style.bottom = 'auto';
    tag.style.right = 'auto';
  }
  /** a point in the projector's frame, in client px */
  function client(v) {
    const w = proj.localToWorld(v.clone()).project(bay.cam);
    const b = bay.canvas.getBoundingClientRect();
    return { x: b.left + ((w.x + 1) / 2) * b.width, y: b.top + ((1 - w.y) / 2) * b.height };
  }

  /* ---------- the film: textures as the reel reaches them ---------- */
  const loader = new THREE.TextureLoader();
  const tex = frames.map(() => null);
  const ready = frames.map(() => false);
  const want = (i) => {
    for (let j = Math.max(0, i - 2); j <= Math.min(frames.length - 1, i + 2); j++) {
      if (tex[j]) continue;
      tex[j] = loader.load(frames[j].src, () => {
        ready[j] = true;
        bay.dirty();
        needPose = true;
      });
      tex[j].colorSpace = THREE.SRGBColorSpace;
      tex[j].anisotropy = 4;
    }
  };
  want(0);

  /* ---------- the crank: today's motion ---------- */
  const crank = axis(0, 11, 70);
  let target = 0;
  const maxTheta = (frames.length - 1) * TAU;
  const setTarget = (t) => (target = Math.max(0, Math.min(maxTheta, t)));
  function step(n) {
    setTarget(Math.round(target / TAU) * TAU + n * TAU);
  }
  let lastPos = 0;
  let shownFrame = -1;
  let picFrame = -1;
  let needPose = true;

  function pose() {
    const th = crank.p;
    const pos = filmPos(th);
    if (g) {
      g.driver.rotation.z = th - Math.PI;
      g.wheel.rotation.z = Math.PI / 4 - genevaAngle(th - Math.PI);
      g.crank.rotation.z = th - Math.PI / 2; // the knob hangs down at rest
      for (const pg of g.pulleys) pg.rotation.z = th;
      g.shutter.rotation.x = th - Math.PI;
      // the feed reel empties as the take-up reel fills; each turns by the film it pays out or takes in
      const prog = Math.max(0, Math.min(1, pos / (frames.length - 1)));
      const ds = (pos - lastPos) * FRAME_LEN;
      g.reels.forEach((rl, i) => {
        const fill = i === 0 ? 1 - prog * 0.85 : 0.15 + prog * 0.85;
        const rp = Math.sqrt(HUB * HUB + fill * (PACK * PACK - HUB * HUB));
        rl.pack.scale.set(rp, rp, 1);
        rl.reel.rotation.z -= ds / rp;
        // the strand: from the pack's edge on the body's side down into its slot
        const ex = rl.x + (i === 0 ? rp : -rp);
        const sx = rl.slot;
        const sy = 0.162;
        const len = Math.hypot(ex - sx, rl.y - sy);
        rl.strand.position.set((ex + sx) / 2, (rl.y + sy) / 2, 0);
        rl.strand.scale.y = len;
        rl.strand.rotation.z = Math.atan2(-(ex - sx), rl.y - sy);
      });
    }
    lastPos = pos;
    // the picture: the frame in the gate, lit by however much the shutter lets through
    const idx = Math.max(0, Math.min(frames.length - 1, Math.round(pos)));
    want(idx);
    if (idx !== picFrame) {
      picFrame = idx;
      // keep the textures near the gate on the card; the rest are let go
      tex.forEach((t, j) => {
        if (t && ready[j] && Math.abs(j - idx) > 3) {
          t.dispose();
          tex[j] = null;
          ready[j] = false;
        }
      });
    }
    pic.map = ready[idx] ? tex[idx] : blank;
    const b = light(th);
    pic.opacity = ready[idx] ? b : 0;
    beamMat.opacity = 0.05 * b; // a lit shop: the beam is only a haze
    if (idx !== shownFrame && Math.abs(pos - idx) < 0.08) {
      shownFrame = idx;
      cue.index();
      onFrame(idx);
    }
  }

  /* ---------- input: the knob, the film, the wheel, the keys ---------- */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane();
  /** the pointer put on the crank's plane, in the projector's frame */
  function onCrankPlane(e) {
    const b = bay.canvas.getBoundingClientRect();
    ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ndc, bay.cam);
    const n = new THREE.Vector3(0, 0, 1).transformDirection(proj.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(n, proj.localToWorld(new THREE.Vector3(CRANK[0], CRANK[1], CRANK_Z)));
    const v = new THREE.Vector3();
    if (!ray.ray.intersectPlane(plane, v)) return null;
    const l = proj.worldToLocal(v);
    return { x: l.x - CRANK[0], y: l.y - CRANK[1] };
  }
  let drag = null;
  const onKnob = (p) => p && Math.hypot(p.x, p.y) < ARM * 1.7;
  cv.addEventListener('pointerdown', (e) => {
    const p = onCrankPlane(e);
    cv.setPointerCapture?.(e.pointerId);
    e.preventDefault();
    if (onKnob(p)) drag = { kind: 'crank', a: Math.atan2(p.y, p.x), y: e.clientY, t: performance.now(), v: 0 };
    else drag = { kind: 'film', a: 0, y: e.clientY, t: performance.now(), v: 0 };
    cv.style.cursor = drag.kind === 'crank' ? 'grabbing' : 'ns-resize';
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) {
      cv.style.cursor = onKnob(onCrankPlane(e)) ? 'grab' : 'ns-resize';
      return;
    }
    const now = performance.now();
    const dt = Math.max(1, now - drag.t) / 1000;
    let d = 0;
    if (drag.kind === 'crank') {
      const p = onCrankPlane(e);
      if (!p) return;
      const a = Math.atan2(p.y, p.x);
      d = wrap(a - drag.a);
      drag.a = a;
    } else {
      d = (drag.y - e.clientY) * 0.022; // winding the film up brings the next frame
      drag.y = e.clientY;
    }
    setTarget(target + d);
    drag.v = drag.v * 0.6 + (d / dt) * 0.4;
    drag.t = now;
  });
  const release = () => {
    if (!drag) return;
    const carry = Math.max(-TAU * 3, Math.min(TAU * 3, drag.v * 0.25)); // a flick carries on, settled on a whole frame
    setTarget(Math.round((target + carry) / TAU) * TAU);
    drag = null;
    cv.style.cursor = '';
  };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', release);
  let settle = 0;
  cv.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      setTarget(target + e.deltaY * 0.012);
      window.clearTimeout(settle);
      settle = window.setTimeout(() => setTarget(Math.round(target / TAU) * TAU), 180);
    },
    { passive: false },
  );
  cv.tabIndex = 0;
  cv.setAttribute('aria-label', 'A film projector showing the build of this site. Left and right arrow keys move one frame.');
  cv.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      step(1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      step(-1);
    }
  });

  bay.onResize(build);
  bay.tick((dt) => {
    const before = crank.p;
    if (still) {
      crank.p = target;
      crank.v = 0;
    } else stepAxis(crank, target, dt);
    if (crank.p === before && !needPose) return false;
    needPose = false;
    pose();
    return true;
  });
  onFrame(0);
  shownFrame = 0;

  window.__projLook = {
    state: () => ({ mode, theta: +crank.p.toFixed(3), target: +target.toFixed(3), pos: +filmPos(crank.p).toFixed(3), frame: shownFrame, light: +light(crank.p).toFixed(3), S: Math.round(bay.S), knob: g ? client(new THREE.Vector3(CRANK[0] + Math.cos(crank.p - Math.PI / 2) * ARM, CRANK[1] + Math.sin(crank.p - Math.PI / 2) * ARM, CRANK_Z + 0.03)) : null, hub: g ? client(new THREE.Vector3(...CRANK, CRANK_Z)) : null, ready: ready.map((r) => (r ? 1 : 0)).join('') }),
    /** put the crank at an angle and draw it (for stills) */
    set(th) {
      crank.p = target = th;
      crank.v = 0;
      pose();
      bay.renderer.render(bay.scene, bay.cam);
    },
  };
  return { step };
}
