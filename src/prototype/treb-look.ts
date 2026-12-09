// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The trebuchet that learns, in the C3 look: a real one on the shop floor, seen from the side. Two A-frames of
 * aluminium extrusion with black gusset plates stand on a base of rails; a steel axle runs through pillow-block
 * bearings at their tops and carries the throwing arm. The counterweight is a stack of steel plates on a carriage
 * that a stepper motor drives along the short arm on a lead screw: the weight the learner sets is how far out the
 * carriage sits (its moment, less the arm's own imbalance), so moving it out throws further, as on a real one, and
 * you watch it move after every miss. A sling with a leather pouch hangs from the tip and rests in a trough; at the
 * top of the swing it lets go. The ball flies with a faint strobe of itself; the shot is measured where it comes
 * down through the pail's rim height, and the ball drops in or bounces off the rim, the pail or the floor. A tape
 * on the floor reads the range and a numbered tent marks each landing. The logic is today's
 * (src/mechanisms/trebuchet.ts), in the 2D canvas's px drawn in the workshop: the same beam axis and timings, the
 * same launch speed and scatter, the same correction (ratio, then the secant, damped), the same log lines, and the
 * pail drags along the floor and starts the run over. */
import './treb-look.css';
import { mountBay } from './bay';
import { axis, stepAxis, clamp } from '../lib/motor';
import { localPoint, capture } from '../lib/pointer';
import { reducedMotion } from '../lib/visible';

const G = 1500;
const D2R = Math.PI / 180;
const P0 = -1.05; // today's beam: cocked
const PREL = 0.74; // and where it lets go
const PHI_REL = 100 * D2R; // the arm's angle at release here: just short of upright
const A_REL = -215 * D2R; // the sling's angle at release, from the tip to the pouch: back and up, over the top
const RB = 9; // the ball's radius, px
const PR = 22; // the pail's mouth: today's hit tolerance, so a shot measured in is in
const PB = 17; // the pail's base
const PH = 36; // and its height
const MMAX = 400; // today's clamp on the weight

export function mountTrebLook({ section, canvas: cv, log }) {
  const bay = mountBay(section, { skyTurn: 0.6 });
  const { THREE, scene, cam, M, part, cyl, rbox, key } = bay;
  const still = reducedMotion();
  cv.parentElement.classList.add('treb3d');

  /* ---------- materials ---------- */
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.42 });
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0xffb08a, transparent: true, opacity: 0.3, depthWrite: false });
  const leather = new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.8, side: THREE.DoubleSide });
  const cord = new THREE.MeshStandardMaterial({ color: 0xd8cfb8, roughness: 0.85 });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x2c2e33, metalness: 0.55, roughness: 0.5 });
  const nutMat = new THREE.MeshStandardMaterial({ color: 0xb3843f, metalness: 1, roughness: 0.32 });
  const galv = new THREE.MeshStandardMaterial({ color: 0xc3c8cd, metalness: 0.85, roughness: 0.36, side: THREE.DoubleSide });
  const tentMat = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.6 });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xd9281e, toneMapped: false });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xffa11a, toneMapped: false });
  const screwTex = (() => {
    // a thread, as stripes round the rod: turning the rod runs them along it
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = '#c9ced4';
    x.fillRect(0, 0, 64, 64);
    x.strokeStyle = '#5d636b';
    x.lineWidth = 9;
    for (let i = -64; i < 128; i += 21) {
      x.beginPath();
      x.moveTo(i, 0);
      x.lineTo(i + 20, 64);
      x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const screwMat = new THREE.MeshStandardMaterial({ map: screwTex, metalness: 0.9, roughness: 0.3 });

  /* ---------- today's state, in the canvas's px (y down) ---------- */
  let W = 10;
  let H = 10;
  let ground = 10;
  const base = { x: 80, y: 0 }; // the axle
  let targetX = 500;
  let dragging = false;
  const beam = axis(P0, 9, 60); // today's beam angle; drawn here as the real arm's swing
  let mass = 60; // the weight the learner sets: the carriage's place on the short arm
  let shots = [];
  let shotNo = 0;
  let phase = 'idle';
  let wait = 1.2;
  const ball = { x: 0, y: 0, vx: 0, vy: 0, show: false, inBucket: false, free: false, still: 0 };
  let measured = true;
  let prev = null;
  let rel = null; // where the sling let go last time: the same every shot, the swing does not depend on the weight
  // the first guess, worked out rather than guessed: launched at 45° from the release point at v = 34·√weight, the ball
  // comes down through the rim's height dx further on when v² = G·dx² / (dx + drop), drop = rimY − release height
  const aimed = () => {
    const dx = targetX - rel.x;
    const d = dx + rimY - rel.y;
    if (dx <= 0 || d <= 0) return 60;
    return clamp((G * dx * dx) / d / (34 * 34), 8, 400);
  };
  // the machine's own sizes, from the box
  let Ha = 100;
  let hA = 40;
  let L = 50;
  let LC = 20;
  let LS = 25;
  let ta = 6;
  let F = 12;
  let PHI0 = 220 * D2R;
  let K = 1;
  let R0 = 10;
  let R1 = 20;
  let rimY = 0;
  let troughY = 0;
  let reachX = 1e9;
  const phi = (p) => PHI0 - (p - P0) * K;
  const tipL = (p) => [L * Math.cos(phi(p)), hA + L * Math.sin(phi(p))]; // rig-local: px from the axle's foot, y up
  // the pail's run: today's was base + 160 px to the box's edge; here it starts clear of the frame's front foot
  // (a real machine is bigger than today's sketch) and ends where the heaviest setting can still reach
  const minT = () => base.x + 0.52 * hA + 0.9 * ta + PR + 8;
  const maxT = () => Math.max(minT(), Math.min(W - 36, base.x + (reachX - base.x) * 0.95));
  const rFor = (m) => R0 + (R1 - R0) * clamp(m / MMAX, 0, 1);
  const carriage = axis(rFor(mass), 1, 1);

  const say = (line, strong = false) => {
    if (!log) return;
    const li = document.createElement('li');
    li.textContent = line;
    if (strong) li.classList.add('is-hit');
    log.appendChild(li);
    while (log.children.length > 6) log.removeChild(log.firstChild);
  };

  /* ---------- the sling: a pendulum from the tip, pulled through to its release angle on the swing ---------- */
  const sl = { a: -0.1, w: 0, px: 0, py: 0 };
  let aStart = -0.1;
  const tipPrev = { x: 0, y: 0, vx: 0, vy: 0, ok: false };
  function stepSling(dt, scripted) {
    const [tx, ty] = tipL(beam.p);
    let ax = 0;
    let ay = 0;
    if (tipPrev.ok && dt > 0) {
      const vx = (tx - tipPrev.x) / dt;
      const vy = (ty - tipPrev.y) / dt;
      ax = clamp((vx - tipPrev.vx) / dt, -30000, 30000);
      ay = clamp((vy - tipPrev.vy) / dt, -30000, 30000);
      tipPrev.vx = vx;
      tipPrev.vy = vy;
    }
    tipPrev.x = tx;
    tipPrev.y = ty;
    tipPrev.ok = true;
    const n = 4;
    for (let i = 0; i < n; i++) {
      const acc = (-(G + ay * 0.6) * Math.cos(sl.a) + ax * 0.6 * Math.sin(sl.a)) / LS - 2.6 * sl.w;
      sl.w += acc * (dt / n);
      sl.a += sl.w * (dt / n);
    }
    if (scripted) {
      // late in the swing the sling whips round to where it lets go
      const s = clamp((beam.p - P0) / (PREL - P0), 0, 1);
      const b = s < 0.5 ? 0 : ((s - 0.5) / 0.5) ** 1.5;
      sl.a = sl.a + (aStart + (A_REL - aStart) * s ** 1.7 - sl.a) * b;
    }
    sl.px = tx + LS * Math.cos(sl.a);
    sl.py = ty + LS * Math.sin(sl.a);
    if (sl.py < troughY) {
      // the pouch lies in the trough and slides along it
      const dy = troughY - ty;
      // out of flight it is laid in the trough under the frame, as when the machine is cocked
      const side = phase === 'fly' && Math.cos(sl.a) < 0 ? -1 : 1;
      sl.px = tx + side * Math.sqrt(Math.max(0, LS * LS - dy * dy));
      sl.py = troughY;
      sl.a = Math.atan2(sl.py - ty, sl.px - tx);
      sl.w = 0;
    }
  }

  /* ---------- today's loop ---------- */
  function fire() {
    phase = 'wind';
    wait = 0.5;
    beam.p = P0;
    beam.v = 0;
    shotNo++;
  }
  function release() {
    // the launch speed grows with the counterweight; the sling adds a little scatter: ±1% of the speed, ±2% of the
    // range, inside the pail's mouth even on the longest throw (±3% made a correct weight miss a far pail)
    const scatter = 1 + (Math.random() - 0.5) * 0.02;
    const v = 34 * Math.sqrt(mass) * scatter;
    const a = -Math.PI / 4;
    ball.x = base.x + sl.px;
    ball.y = ground - sl.py;
    ball.vx = Math.cos(a) * v;
    ball.vy = Math.sin(a) * v;
    rel = { x: ball.x, y: ball.y };
    ball.show = true;
    ball.inBucket = false;
    ball.free = false;
    measured = false;
    sl.w = -8; // the free loop slips off the pin and the empty sling swings on round
    for (const g of ghosts) g.visible = false;
    phase = 'fly';
  }
  function landed(x) {
    const err = x - targetX;
    shots.push({ x, n: shotNo });
    addTent(x, shotNo);
    const hit = Math.abs(err) < 22;
    if (hit) {
      ball.inBucket = true;
      say(`Shot ${shotNo}: in. ${shotNo === 1 ? 'First try.' : `${shotNo} shots.`}`, true);
      phase = 'done';
      return;
    }
    // range is proportional to the counterweight in this model, so correct by the ratio, damped;
    // with the previous shot in hand, use the secant through both
    const range = x - base.x;
    const want = targetX - base.x;
    let next = mass * (want / Math.max(40, range));
    if (prev && Math.abs(prev.range - range) > 8) {
      const slope = (range - prev.range) / (mass - prev.mass);
      if (slope > 0) next = mass + (want - range) / slope;
    }
    prev = { mass, range };
    next = Math.max(8, Math.min(400, mass + (next - mass) * 0.85));
    say(`Shot ${shotNo}: ${Math.round(Math.abs(err))} px ${err < 0 ? 'short' : 'long'}. Weight ${Math.round(mass)} → ${Math.round(next)}.`);
    mass = next;
    phase = 'settle';
    wait = 0.9;
  }
  function step(dt) {
    if (dragging) return;
    if (phase === 'idle') {
      wait -= dt;
      if (wait <= 0) fire();
    } else if (phase === 'wind') {
      wait -= dt;
      if (wait <= 0) {
        phase = 'swing';
        aStart = Math.atan2(Math.sin(sl.a), Math.cos(sl.a));
      }
    } else if (phase === 'swing') {
      stepAxis(beam, 0.75, dt);
      if (beam.p >= PREL) {
        stepSling(dt, true);
        release();
        return;
      }
    } else if (phase === 'fly') {
      stepAxis(beam, 0.95, dt);
      ball.vy += G * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      // measured where it comes down through the pail's rim height; then it falls on (see stepBall)
      if (!measured && ball.vy > 0 && ball.y >= rimY) {
        measured = true;
        ball.free = true;
        ball.still = 0;
        landed(ball.x);
      }
    } else if (phase === 'settle') {
      stepAxis(beam, P0, dt);
      wait -= dt;
      if (wait <= 0) fire();
    } else {
      stepAxis(beam, P0, dt);
    }
    stepSling(dt, phase === 'swing');
  }

  /* ---------- after the measurement: the ball against the floor and the pail (canvas px, y down) ---------- */
  function hitSeg(ax, ay, bx, by) {
    const ex = bx - ax;
    const ey = by - ay;
    const t = clamp(((ball.x - ax) * ex + (ball.y - ay) * ey) / (ex * ex + ey * ey), 0, 1);
    const cx = ax + ex * t;
    const cy = ay + ey * t;
    let nx = ball.x - cx;
    let ny = ball.y - cy;
    const d = Math.hypot(nx, ny);
    if (d >= RB || d < 1e-6) return;
    nx /= d;
    ny /= d;
    ball.x = cx + nx * RB;
    ball.y = cy + ny * RB;
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      const e = -vn > 80 ? 0.35 : 0;
      ball.vx -= (1 + e) * vn * nx;
      ball.vy -= (1 + e) * vn * ny;
      ball.vx *= 0.9;
    }
  }
  function stepBall(dt) {
    const n = 5;
    const h = dt / n;
    const bot = ground - 1.5;
    for (let i = 0; i < n; i++) {
      ball.vy += G * h;
      ball.x += ball.vx * h;
      ball.y += ball.vy * h;
      hitSeg(targetX - PR, rimY, targetX - PB, bot);
      hitSeg(targetX + PR, rimY, targetX + PB, bot);
      hitSeg(targetX - PB, bot, targetX + PB, bot);
      if (ball.y > ground - RB) {
        ball.y = ground - RB;
        if (ball.vy > 0) ball.vy = ball.vy > 90 ? -ball.vy * 0.3 : 0;
        ball.vx *= Math.exp(-3 * h);
      }
    }
    ball.still = Math.hypot(ball.vx, ball.vy) < 14 ? ball.still + dt : 0;
    if (ball.still > 0.3) ball.free = false;
  }

  /* ---------- the 3D machine: a rig in px units (y up from the floor, x from the axle), scaled into the room ---------- */
  const rig = new THREE.Group();
  scene.add(rig);
  const fixed = new THREE.Group(); // the frame, rebuilt with the box
  rig.add(fixed);
  const armG = new THREE.Group();
  rig.add(armG);
  const carG = new THREE.Group(); // the counterweight carriage, on the arm
  armG.add(carG);
  const screwG = new THREE.Group();
  armG.add(screwG);
  const pail = new THREE.Group();
  rig.add(pail);
  const tents = new THREE.Group();
  rig.add(tents);
  // a hidden stand-in for a tent's painted face: its shader is built with the rest (hoop-looks.ts ready3d), not as the
  // first ball lands (a 50-90 ms hitch)
  part(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: screwTex, side: THREE.DoubleSide }), 0, 0, 0, rig).visible = false;
  const flyBall = part(new THREE.SphereGeometry(RB, 24, 16), ballMat, 0, 0, 0, rig);
  const loadBall = part(new THREE.SphereGeometry(RB, 24, 16), ballMat, 0, 0, 0, rig);
  const pouch = part(new THREE.SphereGeometry(RB * 1.18, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), leather, 0, 0, 0, rig);
  const cords = [0, 1].map(() => part(new THREE.CylinderGeometry(0.8, 0.8, 1, 6), cord, 0, 0, 0, rig));
  const ghosts = Array.from({ length: 26 }, () => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(RB, 12, 8), ghostMat.clone());
    m.visible = false;
    rig.add(m);
    return m;
  });
  let nextGhost = 0;
  let ghostClock = 0;
  let led = null;
  let ring = null;
  // the weight, painted on the outer plate: today's number on the block
  const labelC = document.createElement('canvas');
  labelC.width = 160;
  labelC.height = 96;
  const labelTex = new THREE.CanvasTexture(labelC);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const labelMat = new THREE.MeshStandardMaterial({ map: labelTex, transparent: true, roughness: 0.6 });
  let labelShown = -1;
  function paintLabel() {
    const m = Math.round(mass);
    if (m === labelShown) return;
    labelShown = m;
    const x = labelC.getContext('2d');
    x.clearRect(0, 0, 160, 96);
    x.fillStyle = '#f4f1ea';
    x.font = '800 64px Chivo, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(String(m), 80, 52);
    labelTex.needsUpdate = true;
  }

  const bar = (x1, y1, x2, y2, z, t, mat, parent = fixed) => {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const m = part(rbox(len, t, t, t * 0.12), mat, (x1 + x2) / 2, (y1 + y2) / 2, z, parent);
    m.rotation.z = Math.atan2(y2 - y1, x2 - x1);
    return m;
  };
  const boltZ = (x, y, z, r, parent = fixed) => (part(cyl(r, r * 0.7, 14), M.bolt, x, y, z, parent).rotation.x = Math.PI / 2);

  function build() {
    fixed.clear();
    armG.clear();
    armG.add(carG, screwG);
    carG.clear();
    screwG.clear();
    pail.clear();
    const t = ta;
    const legT = 0.8 * t;
    const railY = 0.6 * t;
    const railTop = railY + 0.45 * t;
    const x0 = -0.86 * L;
    const x1 = 0.52 * hA + 0.9 * t;
    /* base: two rails on rubber feet, cross members at the ends and the middle, the trough on the floor between */
    for (const sz of [-1, 1]) {
      part(rbox(x1 - x0, 0.9 * t, 0.9 * t, 0.1 * t), M.alu, (x0 + x1) / 2, railY, sz * F, fixed);
      part(rbox(x1 - x0, 0.2 * t, 0.02 * t, 0.01 * t), M.slot, (x0 + x1) / 2, railY, sz * (F + 0.46 * t), fixed, false);
      for (const fx of [x0 + 0.5 * t, x1 - 0.5 * t]) part(cyl(0.38 * t, 0.15 * t, 16), M.rubber, fx, 0.075 * t, sz * F, fixed);
    }
    for (const cx of [x0 + 0.45 * t, x1 - 0.45 * t, -0.42 * L]) part(rbox(0.9 * t, 0.9 * t, 2 * F - 0.9 * t, 0.1 * t), M.alu, cx, railY, 0, fixed);
    const tx0 = x0 + 1.1 * t;
    const tx1 = -0.06 * L;
    part(rbox(tx1 - tx0, 0.12 * t, 1.35 * t, 0.03 * t), M.steel, (tx0 + tx1) / 2, 0.06 * t, 0, fixed);
    for (const sz of [-1, 1]) part(rbox(tx1 - tx0, 0.42 * t, 0.08 * t, 0.02 * t), M.steel, (tx0 + tx1) / 2, 0.21 * t, sz * 0.66 * t, fixed);
    /* the A-frames: two legs and a brace each, gussets bolted at the apex and the feet, a pillow block on top */
    const apexY = hA - 0.8 * t;
    for (const sz of [-1, 1]) {
      const z = sz * F;
      const fx = 0.52 * hA;
      bar(-fx, railTop, -0.3 * t, apexY, z, legT, M.alu);
      bar(fx, railTop, 0.3 * t, apexY, z, legT, M.alu);
      const by = railTop + (apexY - railTop) * 0.42;
      const bx = fx - (fx - 0.3 * t) * 0.42;
      bar(-bx, by, bx, by, z, legT * 0.85, M.alu);
      const gz = z + sz * (legT / 2 + 0.06 * t);
      part(rbox(2.4 * t, 1.5 * t, 0.12 * t, 0.04 * t), M.black, 0, apexY - 0.35 * t, gz, fixed);
      for (const [bx2, by2] of [[-0.75, -0.75], [0.75, -0.75], [-0.35, 0.05], [0.35, 0.05]]) boltZ(bx2 * t, apexY - 0.35 * t + by2 * t, gz + sz * 0.1 * t, 0.14 * t);
      for (const s2 of [-1, 1]) {
        part(rbox(1.6 * t, 1.0 * t, 0.12 * t, 0.04 * t), M.black, s2 * (fx - 0.3 * t), railTop + 0.2 * t, gz, fixed);
        boltZ(s2 * (fx - 0.75 * t), railTop + 0.25 * t, gz + sz * 0.1 * t, 0.13 * t);
        boltZ(s2 * (fx + 0.15 * t), railTop + 0.25 * t, gz + sz * 0.1 * t, 0.13 * t);
      }
      // the pillow block: a base on the apex, the housing round the axle, two cap screws
      part(rbox(2.3 * t, 0.36 * t, 0.95 * t, 0.06 * t), M.black, 0, hA - 0.62 * t, z, fixed);
      part(cyl(0.56 * t, 0.95 * t, 28), M.black, 0, hA, z, fixed).rotation.x = Math.PI / 2;
      part(cyl(0.33 * t, 0.97 * t, 24), M.steel, 0, hA, z, fixed).rotation.x = Math.PI / 2;
      for (const s2 of [-1, 1]) part(cyl(0.15 * t, 0.14 * t, 14), M.bolt, s2 * 0.85 * t, hA - 0.38 * t, z, fixed);
    }
    // the axle and its collars
    part(cyl(0.22 * t, 2 * F + 1.6 * t, 20), M.steel, 0, hA, 0, fixed).rotation.x = Math.PI / 2;
    for (const sz of [-1, 1]) part(cyl(0.36 * t, 0.25 * t, 20), M.steel, 0, hA, sz * (F + 0.62 * t), fixed).rotation.x = Math.PI / 2;
    /* the controller that does the learning, on the floor at the back of the base: its lamp says how it went */
    part(rbox(2.6 * t, 1.5 * t, 1.6 * t, 0.15 * t), M.black, x0 + 1.6 * t, 0.75 * t, F + 2.1 * t, fixed);
    led = part(new THREE.SphereGeometry(0.17 * t, 10, 8), ledMat, x0 + 2.4 * t, 1.1 * t, F + 2.92 * t, fixed, false);
    part(rbox(1.2 * t, 0.5 * t, 0.05 * t, 0.02 * t), new THREE.MeshStandardMaterial({ color: 0x2f4a3a, roughness: 0.3 }), x0 + 1.3 * t, 0.95 * t, F + 2.91 * t, fixed, false); // its little screen
    /* the range scale: an aluminium angle lying on the floor behind the flight line, its upright face printed like
       a tape, zero under the axle, a tick every 10 px and a number every 100. A tape flat on the floor all but
       vanishes from the side; this face looks at you, so the numbers read. */
    const tl = Math.max(100, W - base.x + 30);
    const th = Math.max(15, 1.2 * t);
    const tz = -(F + 3.4 * t);
    const tc = document.createElement('canvas');
    tc.width = Math.min(4096, Math.round(tl * 3));
    tc.height = Math.round(th * 3);
    const tx = tc.getContext('2d');
    const sx = tc.width / tl;
    tx.fillStyle = '#f2c230';
    tx.fillRect(0, 0, tc.width, tc.height);
    tx.fillStyle = '#1b1c1f';
    tx.font = `800 ${Math.round(tc.height * 0.5)}px Chivo, sans-serif`;
    for (let v = 0; v <= tl; v += 10) {
      const major = v % 100 === 0;
      const mid = v % 50 === 0;
      tx.fillRect(v * sx - 1.5, 0, major ? 4 : 2.5, tc.height * (major ? 0.42 : mid ? 0.3 : 0.16));
      if (major && v > 0) tx.fillText(String(v), v * sx + 5, tc.height * 0.9);
    }
    const tt = new THREE.CanvasTexture(tc);
    tt.colorSpace = THREE.SRGBColorSpace;
    tt.anisotropy = 8;
    part(rbox(tl + 0.6 * t, th, 0.12 * t, 0.03 * t), M.alu, tl / 2, th / 2, tz - 0.07 * t, fixed);
    part(rbox(tl + 0.6 * t, 0.12 * t, th * 0.8, 0.03 * t), M.alu, tl / 2, 0.06 * t, tz - 0.07 * t - th * 0.4, fixed);
    part(new THREE.PlaneGeometry(tl, th * 0.92), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.5 }), tl / 2, th * 0.5, tz + 0.001 * t, fixed, false).receiveShadow = true;

    /* the arm: one extrusion through the hub, long side to the sling, short side carrying the weight */
    part(rbox(L + LC + 0.4 * t, t, t, 0.12 * t), M.alu, (L - LC) / 2, 0, 0, armG);
    for (const sz of [-1, 1]) part(rbox(L + LC, 0.22 * t, 0.02 * t, 0.01 * t), M.slot, (L - LC) / 2, 0, sz * 0.51 * t, armG, false);
    for (const ex of [L + 0.25 * t, -LC - 0.25 * t]) part(rbox(0.14 * t, 1.04 * t, 1.04 * t, 0.04 * t), M.black, ex, 0, 0, armG); // end caps
    part(rbox(1.5 * t, 1.6 * t, 1.3 * t, 0.15 * t), M.alu, 0, 0, 0, armG); // the hub
    for (const sz of [-1, 1]) for (const bx2 of [-0.45, 0.45]) boltZ(bx2 * t, 0.5 * t, sz * 0.68 * t, 0.13 * t, armG);
    // the release pin at the tip, angled ahead; the fixed loop's eye beside it
    const pin = part(cyl(0.11 * t, 1.0 * t, 10), M.steel, L + 0.35 * t, -0.25 * t, 0, armG);
    pin.rotation.z = Math.PI / 2 - 0.45;
    part(new THREE.TorusGeometry(0.28 * t, 0.07 * t, 8, 16), M.steel, L - 0.2 * t, 0.55 * t, 0, armG);
    // the lead screw along the short arm's upper side, a bearing at the hub end, the motor on a bracket at the end
    const sy = -0.95 * t;
    part(rbox(0.5 * t, 0.9 * t, 0.8 * t, 0.06 * t), M.black, -0.95 * t, -0.75 * t, 0, armG);
    part(rbox(0.16 * t, 2.0 * t, 1.1 * t, 0.04 * t), M.black, -LC, -0.5 * t, 0, armG);
    part(rbox(1.15 * t, 1.1 * t, 1.1 * t, 0.12 * t), M.black, -LC - 0.66 * t, sy, 0, armG);
    for (const ex of [-LC - 0.12 * t, -LC - 1.2 * t]) part(rbox(0.12 * t, 1.12 * t, 1.12 * t, 0.04 * t), M.alu, ex, sy, 0, armG);
    screwG.position.set(0, sy, 0);
    const sl0 = 1.2 * t;
    const sl1 = LC;
    const scr = part(cyl(0.13 * t, sl1 - sl0, 14), screwMat, -(sl0 + sl1) / 2, 0, 0, screwG);
    scr.rotation.z = Math.PI / 2;
    screwTex.repeat.set(1, (sl1 - sl0) / (0.5 * t));
    part(cyl(0.22 * t, 0.4 * t, 14), M.alu, -sl1 + 0.25 * t, 0, 0, screwG).rotation.z = Math.PI / 2; // the coupler
    // the carriage: a block round the arm, a bronze nut on the screw, three plates a side, two through-bolts
    part(rbox(1.5 * t, 1.3 * t, 1.25 * t, 0.12 * t), M.black, 0, 0, 0, carG);
    part(rbox(0.6 * t, 0.55 * t, 0.6 * t, 0.08 * t), nutMat, 0, sy, 0, carG);
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 3; i++) part(rbox(1.5 * t, 2.1 * t, 0.27 * t, 0.05 * t), plateMat, 0, 0, sz * (0.8 * t + i * 0.29 * t), carG);
      for (const bx2 of [-0.48, 0.48]) boltZ(bx2 * t, 0.62 * t, sz * 1.55 * t, 0.14 * t, carG);
    }
    const lab = part(new THREE.PlaneGeometry(1.4 * t, 0.84 * t), labelMat, 0, -0.2 * t, 1.53 * t, carG, false);
    lab.rotation.z = -PHI0; // painted to read level when the machine is cocked
    labelShown = -1;
    paintLabel();

    /* the pail: galvanised, tapered, a rolled rim, two ribs, the bail folded down behind */
    const prof = [[0, 1.5], [PB - 0.8, 1.5], [PR - 0.6, PH - 0.4], [PR + 0.9, PH], [PB + 0.9, 0.6], [PB, 0], [0, 0]].map(([r, y]) => new THREE.Vector2(r, y));
    part(new THREE.LatheGeometry(prof, 40), galv, 0, 0, 0, pail);
    part(new THREE.TorusGeometry(PR + 0.6, 1.3, 8, 40).rotateX(Math.PI / 2), galv, 0, PH, 0, pail);
    for (const f of [0.3, 0.66]) part(new THREE.TorusGeometry(PB + (PR - PB) * f + 1.2, 0.7, 6, 40).rotateX(Math.PI / 2), galv, 0, PH * f, 0, pail);
    for (const s2 of [-1, 1]) part(new THREE.BoxGeometry(2, 5, 3), galv, s2 * (PR + 1.2), PH - 4, 0, pail);
    const bail = part(new THREE.TorusGeometry(PR + 2, 0.55, 6, 24, Math.PI), M.steel, 0, PH - 4, 0, pail);
    bail.rotation.x = -1.25;
    ring = part(new THREE.TorusGeometry(PR + 12, 1.6, 8, 48).rotateX(Math.PI / 2), ringMat, 0, 0.8, 0, pail, false);
    ring.visible = false;
  }

  function addTent(x, n) {
    const t = Math.max(13, 1.35 * ta);
    const g = new THREE.Group();
    g.position.set(x - base.x, 0, -(F + 1.3 * ta)); // between the flight line and the scale
    tents.add(g);
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 72;
    const cx = c.getContext('2d');
    cx.fillStyle = '#1b1c1f'; // black tents, so they stand out from the yellow scale behind them
    cx.fillRect(0, 0, 64, 72);
    cx.fillStyle = '#f4f1ea';
    cx.font = '800 46px Chivo, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(String(n), 32, 40);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const face = (front) => {
      const m = part(new THREE.PlaneGeometry(t, t * 1.15), front ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, side: THREE.DoubleSide }) : tentMat, 0, 0, 0, g);
      m.geometry.translate(0, t * 0.575, 0);
      m.position.z = front ? t * 0.22 : -t * 0.22;
      m.rotation.x = front ? -0.38 : 0.38;
      return m;
    };
    face(true);
    face(false);
  }
  function clearTents() {
    for (const g of [...tents.children]) {
      g.traverse((m) => {
        m.geometry?.dispose();
        if (m.material?.map) m.material.map.dispose();
      });
      tents.remove(g);
    }
  }

  /* ---------- layout: the canvas box's px onto a plane in the room whose floor line is the box's ground ---------- */
  let zM = 0;
  let Sp = 600;
  let sig = '';
  function layout() {
    const r = bay.rect(cv);
    const { cw, ch, S, VIEW_H } = bay;
    W = r.w;
    H = r.h;
    // the floor line leaves room under it for the placard, so it never covers the pail or the scale
    const tag = cv.parentElement.querySelector('.idea__tag');
    const tagRoom = tag ? tag.offsetHeight + parseFloat(getComputedStyle(tag).bottom || '0') + 6 : 0;
    ground = H - Math.max(26, H * 0.1, tagRoom);
    Ha = ground - H * 0.03;
    // side by side there is room above the box for the top of the swing, so the machine is a little bigger there;
    // stacked, the shot log sits just above the box, so a little smaller
    const big = matchMedia('(min-width: 64em)').matches ? 1.16 : 0.9;
    ta = clamp(Ha * 0.036 * big, 6, 24);
    hA = 0.38 * Ha * big;
    L = 0.52 * Ha * big;
    LC = 0.42 * L;
    LS = 0.5 * L;
    F = 2.05 * ta;
    PHI0 = Math.PI + Math.asin(clamp((hA - 1.35 * ta) / L, 0, 0.95));
    K = (PHI0 - PHI_REL) / (PREL - P0);
    R0 = 2.0 * ta; // the carriage's inner stop, clear of the screw's bearing at the hub
    R1 = LC - 0.9 * ta;
    base.x = Math.max(0.86 * L + 0.05 * W, W * 0.1);
    base.y = ground - hA;
    rimY = ground - PH;
    troughY = 0.12 * ta + RB;
    // the farthest the heaviest setting can throw, from where the sling lets go: the pail stays inside it
    const [qx, qy] = [L * Math.cos(PHI_REL) + LS * Math.cos(A_REL), hA + L * Math.sin(PHI_REL) + LS * Math.sin(A_REL)];
    const v = 34 * Math.sqrt(MMAX) * 0.97;
    const vy = -v / Math.SQRT2;
    const tFlight = (-vy + Math.sqrt(vy * vy + 2 * G * (rimY - (ground - qy)))) / G;
    reachX = base.x + qx + (v / Math.SQRT2) * tFlight;
    rel = { x: base.x + qx, y: ground - qy }; // where the sling should let go, until a shot at this size shows where it does
    if (targetX === 500 || targetX > W - 40) targetX = W * 0.7;
    targetX = clamp(targetX, minT(), maxT());
    carriage.vmax = (R1 - R0) / 0.7;
    carriage.amax = carriage.vmax * 8;
    carriage.p = clamp(carriage.p, R0, R1);
    // the plane z = zM, where px on screen are px in the room: the floor (y = 0) lands on the box's ground
    const gy = r.y + ground;
    const kd = clamp((2 * gy - ch) / ch, 0.3, 1.25);
    const dist = VIEW_H / 2 / Math.tan(14 * D2R);
    zM = dist * (1 - 1 / kd);
    Sp = S * kd;
    const camX = cw / S / 2;
    rig.position.set(camX + (r.x + base.x - cw / 2) / Sp, 0, zM);
    rig.scale.setScalar(1 / Sp);
    const s2 = [W, H].map(Math.round).join(',');
    if (s2 !== sig) {
      sig = s2;
      build();
      carriage.p = rFor(mass);
      clearTents();
      for (const s of shots) addTent(s.x, s.n);
    }
    // the key light over the machine, its shadow box round the box
    const tgt = new THREE.Vector3(camX + (r.x + W / 2 - cw / 2) / Sp, (0.3 * Ha) / Sp, zM);
    key.target.position.copy(tgt);
    key.position.set(tgt.x - 1.6, tgt.y + 3.2, tgt.z + 2.4);
    const ext = Math.max(1.0, W / Sp / 2 + 0.5);
    Object.assign(key.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 0.5, far: 12 });
    key.shadow.camera.updateProjectionMatrix();
    tipPrev.ok = false;
    stepSling(0, phase === 'swing');
    pose();
  }

  /* ---------- every frame ---------- */
  const up = new THREE.Vector3(0, 1, 0);
  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const rope = (m, a, b) => {
    va.subVectors(b, a);
    const len = va.length();
    m.position.copy(a).addScaledVector(va, 0.5);
    m.scale.set(1, Math.max(0.01, len), 1);
    m.quaternion.setFromUnitVectors(up, va.normalize());
  };
  function pose() {
    armG.position.set(0, hA, 0);
    armG.rotation.z = phi(beam.p);
    carG.position.x = -carriage.p;
    screwG.rotation.x = (carriage.p / (0.5 * ta)) * Math.PI * 2; // the screw turns as the nut travels
    paintLabel();
    // the sling: two cords from the tip to the pouch's rim, the pouch's cup round the far side of the ball
    const [tx, ty] = tipL(beam.p);
    const tip = new THREE.Vector3(tx, ty, 0);
    const bc = new THREE.Vector3(sl.px, sl.py, 0);
    const d = new THREE.Vector3().subVectors(bc, tip).normalize();
    pouch.position.copy(bc);
    pouch.quaternion.setFromUnitVectors(up, d);
    for (const [i, c] of cords.entries()) rope(c, tip, vb.copy(bc).add(new THREE.Vector3(0, 0, (i ? 1 : -1) * RB * 1.1)));
    loadBall.visible = phase === 'wind' || phase === 'swing' || phase === 'idle' || phase === 'settle';
    loadBall.position.copy(bc);
    flyBall.visible = ball.show;
    flyBall.position.set(ball.x - base.x, ground - ball.y, 0);
    pail.position.set(targetX - base.x, 0, 0);
    if (ring) ring.visible = dragging;
    if (led) ledMat.color.set(phase === 'done' ? 0x3bd46c : 0xffa11a);
  }

  window.__trebLook = {
    state: () => ({ phase, mass: +mass.toFixed(1), shotNo, targetX: +targetX.toFixed(1), base: base.x, ground, W, H, reachX: +reachX.toFixed(0), carriage: +carriage.p.toFixed(1), r0: R0, r1: R1, beam: +beam.p.toFixed(2), ball: { ...ball }, shots: shots.map((s) => [Math.round(s.x), s.n]) }),
    /** where the pail stands, in client px, for tests */
    pailScreen() {
      const r = cv.getBoundingClientRect();
      return [r.left + targetX, r.top + ground - PH / 2];
    },
  };

  bay.onResize(layout);
  if (still) {
    pose();
    say('Reduced motion: the trebuchet sits still.');
    bay.dirty();
    return { reset: () => undefined };
  }

  // keyboard: arrows move the bucket; the machine starts learning again when the key is released
  cv.tabIndex = 0;
  cv.setAttribute('aria-label', 'A trebuchet learning the range to a bucket. Left and right arrow keys move the bucket.');
  let keyTimer = 0;
  cv.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    targetX = Math.max(minT(), Math.min(maxT(), targetX + (e.key === 'ArrowRight' ? 24 : -24)));
    dragging = true;
    window.clearTimeout(keyTimer);
    keyTimer = window.setTimeout(() => {
      dragging = false;
      restart('Bucket moved. Learning again.');
    }, 450);
  });

  // drag the bucket along the floor (the pointer cast onto the floor) and the machine starts learning again
  const ray = new THREE.Raycaster();
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const wall = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hit = new THREE.Vector3();
  function floorX(e) {
    const r = bay.canvas.getBoundingClientRect();
    ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, cam);
    let ok = ray.ray.intersectPlane(floor, hit);
    // above the floor line, or far off the pail's line: the plane through the machine instead
    if (!ok || Math.abs(hit.z - zM) > 0.6) {
      wall.constant = -zM;
      ok = ray.ray.intersectPlane(wall, hit);
    }
    return ok ? (hit.x - rig.position.x) * Sp + base.x : null;
  }
  const onPail = (e) => {
    const p = localPoint(cv, e, W, H);
    return !(Math.abs(p.x - targetX) > 50 || p.y < ground - 90);
  };
  cv.addEventListener('pointerdown', (e) => {
    if (!onPail(e)) return;
    capture(cv, e);
    e.preventDefault();
    dragging = true;
    cv.style.cursor = 'grabbing';
  });
  cv.addEventListener('pointermove', (e) => {
    if (!dragging) {
      cv.style.cursor = onPail(e) ? 'grab' : '';
      return;
    }
    const x = floorX(e);
    if (x != null) targetX = Math.max(minT(), Math.min(maxT(), x));
  });
  const drop = () => {
    if (!dragging) return;
    dragging = false;
    cv.style.cursor = '';
    restart('Bucket moved. Learning again.');
  };
  cv.addEventListener('pointerup', drop);
  cv.addEventListener('pointercancel', drop);

  function restart(note) {
    shots = [];
    shotNo = 0;
    prev = null;
    ball.show = false;
    ball.inBucket = false;
    ball.free = false;
    measured = true;
    for (const g of ghosts) g.visible = false;
    clearTents();
    phase = 'idle';
    wait = 0.6;
    if (log) log.textContent = '';
    say(note);
  }

  bay.tick((dt) => {
    step(dt);
    if (!dragging) {
      if (ball.free) stepBall(dt);
      stepAxis(carriage, rFor(mass), dt);
    }
    // the strobe: a ghost of the ball every few hundredths while it is in the air
    if (ball.show && (phase === 'fly' || ball.free) && !dragging) {
      ghostClock += dt;
      if (ghostClock > 0.03) {
        ghostClock = 0;
        const g = ghosts[nextGhost++ % ghosts.length];
        g.position.set(ball.x - base.x, ground - ball.y, 0);
        g.visible = true;
        g.material.opacity = 0.32;
      }
    }
    for (const g of ghosts) if (g.visible) g.material.opacity = Math.max(0, g.material.opacity - dt * 0.22);
    pose();
    return true;
  });
  say('Finding the range.');

  return {
    reset() {
      mass = aimed();
      restart('Starting from the first guess again.');
    },
  };
}
