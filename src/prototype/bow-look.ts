// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The camera-aimed bow in the C3 look. Two motion-capture cameras hang from brackets at the top corners
 * and turn to the bearing each one reads (noise and all; on the first target camera 2 is 2.5° out); their
 * rays cross at the fix, the tracker's lead point is a red reticle, and a compound bow on a pan servo at
 * the bottom turns to it and looses an arrow. As today, a ghost hand first shows how to flick a clay across;
 * after that a trap machine on the right throws them, or you flick one. A hit splits the clay in two. The logic is today's, in the 2D canvas's pixels,
 * drawn in the workshop. */
import { mountBay } from './bay';
import { axis, stepAxis } from '../lib/motor';
import { cue } from '../lib/sound';
import { VelocityTracker, localPoint, capture } from '../lib/pointer';
import { startGhost, stepGhost, drawGhost } from '../lib/ghost';

const G = 1500;
const ARROW_V = 1900;
const BOW_H = 112;
const ARROW_L = 96;
const NOISE = 0.5 * (Math.PI / 180);
const BIAS0 = 2.5 * (Math.PI / 180);
const DEG = 180 / Math.PI;
const CLAY_R = 15; // px
// the bow and its arrows are drawn up to 1.6x the 2D canvas's sizes (a real bow's size beside the 30 px clays),
// less in a short phone canvas, where that bow would fill it
const drawScale = (h) => Math.min(1.6, Math.max(0.8, h / 350));

export function mountBowLook({ section, canvas: cv, stat }) {
  const bay = mountBay(section, { skyTurn: 5.0 }); // a light stretch of the shop behind the text
  const { THREE, scene, M, part, cyl, rbox, X, Y } = bay;
  const ctx = cv.getContext('2d'); // the canvas still takes the flicks, and draws the ghost hand
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tell = (t) => stat && (stat.textContent = t);
  const readout = document.createElement('p');
  readout.className = 'tag jig3d__read bow3d__read';
  cv.parentElement.append(readout);

  const ledOn = new THREE.MeshBasicMaterial({ color: 0xff2a1c, toneMapped: false });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0c0d10, roughness: 0.05, clearcoat: 1 });
  const rayMat = new THREE.MeshBasicMaterial({ color: 0xff2a1c, transparent: true, opacity: 0.45, depthWrite: false });
  const reticleMat = new THREE.MeshBasicMaterial({ color: 0xd9281e, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  const fixMat = new THREE.MeshBasicMaterial({ color: 0x15161a, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  const clayMat = new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.55 });
  const carbon = new THREE.MeshStandardMaterial({ color: 0x18191c, roughness: 0.35, metalness: 0.3 });
  const stringMat = new THREE.MeshStandardMaterial({ color: 0xe9e5da, roughness: 0.6 });

  /* ---------- layout: the 2D canvas's px in the workshop ---------- */
  let W = 10;
  let H = 10;
  let ox = 0;
  let oy = 0;
  const wx = (x) => X(ox + x);
  const wy = (y) => Y(oy + y);
  const m = (px) => px / bay.S;
  const cams = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  const bow = { x: 0, y: 0, pan: axis(-Math.PI / 2, 6, 60) };
  const camG = [];
  const rays = [];
  let bowG = null;
  let nocked = null;
  let arrowM = null;
  let trapArm = null;
  let trapSwing = 0;
  const reticle = new THREE.Mesh(new THREE.RingGeometry(0.012, 0.016, 32), reticleMat);
  scene.add(reticle);
  const fixRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40), fixMat);
  scene.add(fixRing);
  const rigG = new THREE.Group();
  scene.add(rigG);

  function arrowGeo() {
    const g = new THREE.Group();
    const L = m(ARROW_L);
    part(cyl(0.0022, L, 10), carbon, L / 2, 0, 0, g).rotation.z = Math.PI / 2;
    part(new THREE.ConeGeometry(0.004, 0.016, 12), M.steel, L + 0.008, 0, 0, g).rotation.z = -Math.PI / 2;
    for (let k = 0; k < 3; k++) {
      const v = part(new THREE.BoxGeometry(0.03, 0.009, 0.0008), new THREE.MeshStandardMaterial({ color: k === 0 ? 0xd9281e : 0xf2f0ea, roughness: 0.6 }), 0.02, 0, 0, g, false);
      v.rotation.x = (k * Math.PI * 2) / 3;
      v.geometry.translate(0, 0.0045, 0);
    }
    return g;
  }

  function build() {
    const r = bay.rect(cv);
    ox = r.x;
    oy = r.y;
    W = r.w;
    H = r.h;
    cams[0] = { x: 28, y: 30 };
    cams[1] = { x: W - 28, y: 30 };
    bow.x = W * 0.5;
    bow.y = H - 62;
    rigG.clear();
    camG.length = 0;
    rays.length = 0;
    // the cameras, on brackets from above
    for (const c of cams) {
      const x = wx(c.x);
      const y = wy(c.y);
      part(cyl(0.008, bay.VIEW_H - y + 0.3, 10), M.steel, x, (bay.VIEW_H + y + 0.3) / 2, -0.06, rigG);
      part(rbox(0.04, 0.03, 0.06, 0.004), M.black, x, y + 0.03, -0.04, rigG);
      const head = new THREE.Group();
      head.position.set(x, y, 0);
      rigG.add(head);
      part(rbox(0.085, 0.06, 0.065, 0.008), M.black, 0, 0, 0, head);
      part(cyl(0.017, 0.022, 24), M.black, 0.052, 0, 0, head).rotation.z = Math.PI / 2;
      const lens = part(new THREE.CircleGeometry(0.012, 24), glass, 0.0635, 0, 0, head, false);
      lens.rotation.y = Math.PI / 2;
      const ring = part(new THREE.TorusGeometry(0.021, 0.0028, 8, 32), ledOn, 0.06, 0, 0, head, false);
      ring.rotation.y = Math.PI / 2;
      camG.push(head);
      const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 1, 6), rayMat);
      ray.geometry.translate(0, 0.5, 0);
      ray.geometry.rotateZ(-Math.PI / 2); // along +x
      ray.visible = false;
      rigG.add(ray);
      rays.push(ray);
    }
    // on phones the machine sits above the text: the rig stands on a beam across the bay at the foot of the
    // machine area, so no post runs down through the heading; on desktop it stands on the floor
    // (the beam sits inside the machine area, above its foot, so it never runs behind the heading)
    const foot = wy(H) > 0.3 ? wy(H - 4) + 0.022 : 0;
    if (foot) part(rbox(bay.cw / bay.S + 0.4, 0.022, 0.12, 0.004), M.steel, bay.cw / bay.S / 2, foot - 0.011, -0.08, rigG);
    // the bow on its pan servo, on a post
    const bx = wx(bow.x);
    const by = wy(bow.y);
    part(cyl(0.02, by - 0.06 - foot, 16), M.steel, bx, (by - 0.06 + foot) / 2, -0.05, rigG);
    part(rbox(0.2, 0.012, 0.2, 0.003), M.black, bx, foot + 0.006, -0.05, rigG);
    part(rbox(0.07, 0.05, 0.05, 0.006), M.black, bx, by - 0.045, -0.05, rigG); // the servo
    part(cyl(0.02, 0.008, 20), M.alu, bx, by - 0.02, -0.03, rigG).rotation.x = Math.PI / 2;
    bowG = new THREE.Group();
    bowG.position.set(bx, by, 0);
    draw = drawScale(H);
    bowG.scale.setScalar(draw);
    rigG.add(bowG);
    const h = m(BOW_H);
    // riser and grip along the bow's local y, limbs out to the cams, the string behind
    part(rbox(0.014, h * 0.46, 0.014, 0.004), M.alu, 0, 0, 0, bowG);
    part(rbox(0.02, h * 0.12, 0.02, 0.006), M.black, -0.006, 0, 0, bowG);
    const limbs = [];
    for (const sy of [-1, 1]) {
      const l = part(rbox(0.008, h * 0.34, 0.018, 0.003), carbon, -0.006, sy * h * 0.36, 0, bowG);
      l.rotation.z = sy * 0.32;
      const cam = part(cyl(0.011, 0.008, 18), M.steel, -0.03, sy * h * 0.5, 0, bowG);
      cam.rotation.x = Math.PI / 2;
      limbs.push(cam);
    }
    const brace = m(ARROW_L / 2 - 21) * 0 + 0.045;
    for (const sy of [-1, 1]) {
      const a = new THREE.Vector3(-0.03, sy * h * 0.5, 0);
      const b = new THREE.Vector3(-brace, 0, 0);
      const len = a.distanceTo(b);
      const s = part(cyl(0.0012, len, 6), stringMat, (a.x + b.x) / 2, (a.y + b.y) / 2, 0, bowG, false);
      s.rotation.z = Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2;
    }
    nocked = arrowGeo();
    nocked.position.set(-brace, 0, 0.004);
    bowG.add(nocked);
    if (!arrowM) {
      arrowM = arrowGeo();
      arrowM.visible = false;
      scene.add(arrowM);
    }
    arrowM.scale.setScalar(draw);
    // the trap machine on the right: a base and a throwing arm
    const tx = wx(W - 50);
    const ty = wy(H * 0.75);
    part(cyl(0.012, ty - 0.03 - foot, 10), M.black, tx + 0.03, (ty - 0.03 + foot) / 2, -0.05, rigG);
    part(rbox(0.12, 0.05, 0.08, 0.006), M.blue, tx + 0.03, ty - 0.03, -0.05, rigG);
    trapArm = new THREE.Group();
    trapArm.position.set(tx + 0.03, ty, -0.02);
    rigG.add(trapArm);
    part(rbox(0.12, 0.008, 0.01, 0.002), M.steel, -0.06, 0, 0, trapArm);
    readout.style.maxWidth = `${W - 24}px`;
    const dpr = Math.min(devicePixelRatio, 2);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // where the nocked arrow's tip sits ahead of the pivot, in canvas px: the shot starts there
    tipOff = (ARROW_L - 0.029 * bay.S) * draw;
    bay.dirty();
  }

  /* ---------- today's logic ---------- */
  let target = null;
  const fixes = [];
  let fix = null;
  let lead = null;
  let arrow = null;
  let bias = BIAS0;
  let shots = 0;
  let hits = 0;
  let lastMiss = null;
  let idleAt = performance.now() + 2000;
  let drag = null;
  let ghost = null;
  let demos = 0;
  let interacted = false;
  let tipOff = 0;
  let draw = 1.6;
  const bearings = [0, 0];
  function throwTarget(x, y, vx, vy) {
    target = { x, y, vx, vy, hit: false, t: 0, mesh: null };
    fixes.length = 0;
    fix = null;
    lead = null;
    arrow = null;
    lastMiss = null;
    shots++;
    tell(shots === 1 ? 'first target: camera 2 is 2.5° out of calibration' : `${hits} of ${shots - 1} hit so far`);
  }
  function launch() {
    // high enough to clear the band the bow fires into, even in a short phone canvas (today's throw is not)
    throwTarget(W - 50, H * 0.75, -(W * 0.55 + Math.random() * W * 0.25), -Math.max(H * 1.2, Math.sqrt(G * H)) * (1 + Math.random() * 0.25));
    trapSwing = 1;
  }
  cv.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    capture(cv, e);
    interacted = true;
    const p = localPoint(cv, e, W, H);
    const tr = new VelocityTracker(110);
    tr.push(p.x, p.y);
    drag = { tracker: tr, x: p.x, y: p.y };
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const p = localPoint(cv, e, W, H);
    drag.x = p.x;
    drag.y = p.y;
    drag.tracker.push(p.x, p.y);
  });
  const release = () => {
    if (!drag) return;
    const v = drag.tracker.velocity();
    const sp = Math.hypot(v.vx, v.vy);
    const { x, y } = drag;
    drag = null;
    if (sp < 160) return;
    const k = sp > 2200 ? 2200 / sp : 1;
    throwTarget(x, y, v.vx * k, v.vy * k);
    idleAt = performance.now() + 7000;
  };
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', () => (drag = null));
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.tabIndex = 0;
  cv.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      interacted = true;
      launch();
      idleAt = performance.now() + 7000;
    }
  });
  function observe(tg) {
    const b0 = Math.atan2(tg.y - cams[0].y, tg.x - cams[0].x) + (Math.random() - 0.5) * NOISE;
    const b1 = Math.atan2(tg.y - cams[1].y, tg.x - cams[1].x) + (Math.random() - 0.5) * NOISE + bias;
    bearings[0] = b0;
    bearings[1] = b1;
    const d0x = Math.cos(b0);
    const d0y = Math.sin(b0);
    const d1x = Math.cos(b1);
    const d1y = Math.sin(b1);
    const den = d0x * d1y - d0y * d1x;
    if (Math.abs(den) < 1e-4) return;
    const rx = cams[1].x - cams[0].x;
    const ry = cams[1].y - cams[0].y;
    const t0 = (rx * d1y - ry * d1x) / den;
    const x = cams[0].x + d0x * t0;
    const y = cams[0].y + d0y * t0;
    const range = Math.hypot(x - cams[0].x, y - cams[0].y);
    const err = (range * NOISE) / Math.max(0.2, Math.abs(Math.sin(b1 - b0)));
    fix = { x, y, err };
    fixes.push({ x, y, t: tg.t });
    if (fixes.length > 8) fixes.shift();
  }
  function solve() {
    if (fixes.length < 3) {
      lead = null;
      return;
    }
    const n = fixes.length;
    const mt = fixes.reduce((a, f) => a + f.t, 0) / n;
    const mx = fixes.reduce((a, f) => a + f.x, 0) / n;
    const my = fixes.reduce((a, f) => a + (f.y - 0.5 * G * f.t * f.t), 0) / n;
    let sxx = 0;
    let sxy = 0;
    let syy = 0;
    for (const f of fixes) {
      const dt = f.t - mt;
      sxx += dt * dt;
      sxy += dt * (f.x - mx);
      syy += dt * (f.y - 0.5 * G * f.t * f.t - my);
    }
    const vx = sxy / Math.max(1e-6, sxx);
    const vy0 = syy / Math.max(1e-6, sxx);
    const tnow = fixes[n - 1].t;
    const yAt = (tau) => my + vy0 * (tnow + tau - mt) + 0.5 * G * (tnow + tau) * (tnow + tau);
    const xAt = (tau) => mx + vx * (tnow + tau - mt);
    let tau = 0.3;
    for (let i = 0; i < 8; i++) tau = Math.min(1.5, Math.max(0, Math.hypot(xAt(tau) - bow.x, yAt(tau) - bow.y) - tipOff) / ARROW_V);
    if (tau >= 1.5) {
      lead = null;
      return;
    }
    const px = xAt(tau);
    const py = yAt(tau);
    lead = { tau, aim: Math.atan2(py - bow.y, px - bow.x), px, py };
  }
  function fire() {
    const a = bow.pan.p;
    arrow = { x: bow.x + Math.cos(a) * tipOff, y: bow.y + Math.sin(a) * tipOff, vx: Math.cos(a) * ARROW_V, vy: Math.sin(a) * ARROW_V, live: true, t: 0 };
    cue.flap();
  }
  function step(dt, now) {
    if (!target && !ghost && now > idleAt) {
      if (!interacted && demos < 2) {
        // as today: the ghost hand throws a target from the right, the way a visitor would
        demos++;
        const x0 = W - 70;
        const y0 = H * 0.7;
        ghost = startGhost(x0, y0, x0 - 120, y0 - Math.min(200, H * 0.5), 0.3, (g) => throwTarget(g.x, g.y, g.vx * 0.9, g.vy * 0.9));
      } else launch();
      idleAt = now + 7000;
    }
    if (ghost) {
      stepGhost(ghost, dt);
      if (ghost.done) ghost = null;
    }
    trapSwing = Math.max(0, trapSwing - dt * 3);
    if (!target) return !!ghost;
    const tg = target;
    tg.t += dt;
    if (!tg.hit) {
      tg.vy += G * dt;
      tg.x += tg.vx * dt;
      tg.y += tg.vy * dt;
      if (Math.floor(tg.t * 120) !== Math.floor((tg.t - dt) * 120)) {
        observe(tg);
        solve();
      }
      if (lead) {
        stepAxis(bow.pan, lead.aim, dt);
        const settled = Math.abs(bow.pan.p - lead.aim) < 0.6 / DEG && fixes.length >= 5;
        if (settled && !arrow && lead.py > 20 && lead.py < bow.y - 40) fire();
      }
    } else if (tg.halves) {
      for (const h of tg.halves) {
        h.vy += G * dt;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.a += 4 * dt;
      }
    }
    if (arrow && arrow.live) {
      arrow.t += dt;
      arrow.vy += G * 0.25 * dt;
      arrow.x += arrow.vx * dt;
      arrow.y += arrow.vy * dt;
      if (!tg.hit && Math.hypot(arrow.x - tg.x, arrow.y - tg.y) < 16) {
        tg.hit = true;
        hits++;
        arrow.live = false;
        cue.index();
        tg.halves = [
          { x: tg.x, y: tg.y, vx: tg.vx * 0.6 - 120, vy: tg.vy * 0.5 - 100, a: 0 },
          { x: tg.x, y: tg.y, vx: tg.vx * 0.6 + 120, vy: tg.vy * 0.5 - 60, a: Math.PI },
        ];
        tell(`hit · fix error ±${fix ? Math.round(fix.err) : 0} px · lead ${lead ? lead.tau.toFixed(2) : '–'} s · ${hits} of ${shots} hit`);
      } else if (arrow.y < -40 || arrow.x < -40 || arrow.x > W + 40 || arrow.y > H + 40) {
        arrow.live = false;
        const miss = Math.round(Math.hypot(arrow.x - tg.x, arrow.y - tg.y));
        lastMiss = miss;
        if (bias !== 0) {
          tell(`missed by ${miss} px: camera 2 read ${(bias * DEG).toFixed(1)}° high. Calibrated.`);
          bias = 0;
        } else tell(`missed by ${miss} px · ${hits} of ${shots} hit`);
      }
    }
    if (tg.y > H + 60 || tg.x < -80 || tg.t > 6) {
      target = null;
      arrow = null;
      idleAt = Math.min(idleAt, now + 1800);
    }
    return true;
  }

  /* ---------- drawing ---------- */
  const clayGeo = new THREE.LatheGeometry([new THREE.Vector2(0, 0.006), new THREE.Vector2(m(CLAY_R) * 0.55, 0.0055), new THREE.Vector2(m(CLAY_R), 0.002), new THREE.Vector2(m(CLAY_R) * 0.97, 0), new THREE.Vector2(0, 0)], 32);
  const halfGeo = new THREE.LatheGeometry([new THREE.Vector2(0, 0.006), new THREE.Vector2(m(CLAY_R) * 0.55, 0.0055), new THREE.Vector2(m(CLAY_R), 0.002), new THREE.Vector2(m(CLAY_R) * 0.97, 0), new THREE.Vector2(0, 0)], 16, 0, Math.PI);
  const clay = new THREE.Mesh(clayGeo, clayMat);
  clay.castShadow = true;
  clay.visible = false;
  scene.add(clay);
  const halves = [0, 1].map(() => {
    const h = new THREE.Mesh(halfGeo, clayMat);
    h.castShadow = true;
    h.visible = false;
    scene.add(h);
    return h;
  });
  function pose() {
    const tg = target;
    clay.visible = !!tg && !tg.hit;
    halves.forEach((h) => (h.visible = !!tg && tg.hit));
    if (tg && !tg.hit) {
      clay.position.set(wx(tg.x), wy(tg.y), 0.02);
      clay.rotation.set(1.2, 0, tg.t * 2);
    }
    if (tg && tg.hit && tg.halves) tg.halves.forEach((h, i) => {
      halves[i].position.set(wx(h.x), wy(h.y), 0.02);
      halves[i].rotation.set(1.2 + h.a * 0.4, h.a, 0);
    });
    // the cameras turn to what they read; the rays run to the fix
    const tracking = !!(tg && !tg.hit && fix);
    camG.forEach((c, i) => {
      if (tg && !tg.hit) c.rotation.z = -bearings[i];
      const r = rays[i];
      r.visible = tracking;
      if (tracking) {
        const cx = wx(cams[i].x);
        const cy = wy(cams[i].y);
        const fx = wx(fix.x);
        const fy = wy(fix.y);
        r.position.set(cx, cy, 0);
        r.rotation.z = Math.atan2(fy - cy, fx - cx);
        r.scale.set(Math.hypot(fx - cx, fy - cy), 1, 1);
      }
    });
    fixRing.visible = tracking;
    if (tracking) {
      fixRing.position.set(wx(fix.x), wy(fix.y), 0.01);
      fixRing.scale.setScalar(m(Math.max(4, fix.err)));
    }
    reticle.visible = !!(lead && tg && !tg.hit);
    if (reticle.visible) reticle.position.set(wx(lead.px), wy(lead.py), 0.012);
    // the bow: pan is the 2D angle (y down), so the world turns the other way
    if (bowG) bowG.rotation.z = -bow.pan.p;
    if (nocked) nocked.visible = !(arrow && arrow.live) && !(tg && tg.hit && arrow);
    if (arrowM) {
      arrowM.visible = !!(arrow && arrow.live);
      if (arrowM.visible) {
        arrowM.position.set(wx(arrow.x), wy(arrow.y), 0.004);
        arrowM.rotation.z = -Math.atan2(arrow.vy, arrow.vx);
        arrowM.position.x -= Math.cos(arrowM.rotation.z) * m(ARROW_L) * draw;
        arrowM.position.y -= Math.sin(arrowM.rotation.z) * m(ARROW_L) * draw;
      }
    }
    if (trapArm) trapArm.rotation.z = -trapSwing * 1.6;
    const l1 = `cameras at 120 Hz, noise ±${(NOISE * DEG).toFixed(1)}° · arrow ${ARROW_V} px/s · pan ${bow.pan.vmax} rad/s`;
    const l2 = lead && tg && !tg.hit ? ` · fix ±${fix ? Math.round(fix.err) : 0} px · lead ${lead.tau.toFixed(2)} s · pan ${(bow.pan.p * DEG).toFixed(0)}° → ${(lead.aim * DEG).toFixed(0)}°` : lastMiss != null ? ` · last miss ${lastMiss} px` : '';
    readout.textContent = l1 + l2;
  }

  bay.onResize(build);
  bay.tick((dt) => {
    if (still) {
      pose();
      return false;
    }
    const moving = step(Math.min(dt, 0.034), performance.now());
    pose();
    ctx.clearRect(0, 0, W, H);
    if (ghost) drawGhost(ctx, ghost, '#15161a');
    return moving || trapSwing > 0;
  });
  window.__bowLook = { state: () => ({ target: !!target, hit: target?.hit, shots, hits, lead: !!lead, arrow: !!(arrow && arrow.live), ghost: !!ghost }), launch: () => launch() };
  return { launch: () => launch() };
}
