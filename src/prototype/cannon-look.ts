// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The Fire cartridge in the C3 look: a blank-powered ball cannon on its own stand beside the button,
 * built like a mortar so it can lob. Holding the button turns a six-chamber load cylinder on the
 * breech from the weakest powder load to the strongest (grey, brown, green, yellow, red, purple: the
 * powder-actuated tool colour code), the barrel re-aims for each load and a dashed arc shows where
 * the ball will go. Letting go fires the load next to the barrel: a flash and smoke at the muzzle and
 * the breech, the tube recoils into its block, the spent case flies out and lands on the floor, the
 * cylinder springs back to the first load and a fresh ball rises into the muzzle. A tap fires the first
 * load. While you hold, a breech camera shows the cylinder close up, and the hoop waits on the far side
 * of the landing (never where the ball rises) so every shot is a real save. When nobody throws, the
 * cannon is the pitching machine: it picks a load and fires by itself. Loose balls bounce off it. */
import { axis, stepAxis, clamp } from '../lib/motor';
import { cue } from '../lib/sound';
import { capture } from '../lib/pointer';

const G = 9.81;
const TAU = Math.PI * 2;
const STEP = TAU / 6;
const MUZZLE = 0.905; // pin to muzzle, m
const REST = 0.83; // the loaded ball's centre on the barrel axis: its top shows above the muzzle
const BORE = 0.124;
const CYL_R = 0.14;
const CH_R = 0.088; // chamber pitch radius
const FACE_Z = 0.15 + 0.055; // the cylinder's face, in front of the breech block
const LOADS = [
  { name: 'GREY', c: 0x8b8f94 },
  { name: 'BROWN', c: 0x7b4a2b },
  { name: 'GREEN', c: 0x2f8a3c },
  { name: 'YELLOW', c: 0xe2bd26 },
  { name: 'RED', c: 0xc5302a },
  { name: 'PURPLE', c: 0x6a3d9e },
];
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const CASE_K = 2; // the spent cases are drawn this much larger than the chambers they come from, so they read where they land

export function mountCannon(o) {
  const { THREE, scene, L, M, rbox, part, toWorld, rest } = o;
  const button = o.button;
  const gauge = button.querySelector('.cartridge__gauge');
  // a phone's short words are set by main.ts at once, under the section's still
  if (o.hint && !matchMedia('(max-width: 47.99em)').matches) o.hint.textContent = 'Or hold the button: the cannon steps up through six powder loads and re-aims while you hold. Let go to fire. The ball goes in.';

  /* ---------- materials ---------- */
  const mat = {
    tube: new THREE.MeshStandardMaterial({ color: 0xaab0b7, metalness: 1, roughness: 1, roughnessMap: o.brushedMap(), side: THREE.DoubleSide }), // turned steel
    bore: new THREE.MeshStandardMaterial({ color: 0x1d1c1b, metalness: 0.4, roughness: 0.85, side: THREE.BackSide }),
    blued: new THREE.MeshStandardMaterial({ color: 0x3e4655, metalness: 1, roughness: 0.3 }),
    face: new THREE.MeshStandardMaterial({ map: faceTexture(THREE), metalness: 1, roughness: 0.34 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xcaa148, metalness: 1, roughness: 0.26 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xeef0f2, metalness: 1, roughness: 0.07 }),
  };
  const cyl = (r, l, s = 32, open = false) => new THREE.CylinderGeometry(r, r, l, s, 1, open);

  /* ---------- the cannon: a stand, a back plate, the barrel on a pin through the breech block ---------- */
  const mountG = new THREE.Group(); // at the pin, fixed
  scene.add(mountG);
  const standG = new THREE.Group(); // the beam and the post, rebuilt for the layout
  mountG.add(standG);
  {
    const s = new THREE.Shape();
    s.moveTo(-0.17, -0.37);
    s.lineTo(0.17, -0.37);
    s.lineTo(0.17, 0);
    s.absarc(0, 0, 0.17, 0, Math.PI, false);
    s.lineTo(-0.17, -0.37);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 24 });
    part(g, M.alu, 0, 0, -0.19, mountG);
    part(rbox(0.06, 0.05, 0.07, 0.006), M.black, -0.42, -0.34, 0, mountG); // the actuator's clevis
  }
  const barrelG = new THREE.Group(); // turns on the pin
  mountG.add(barrelG);
  part(rbox(0.3, 0.34, 0.3, 0.022), M.alu, 0, 0, 0, barrelG); // the breech block
  for (const [sx, sy] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const b = part(cyl(0.011, 0.012, 12), M.bolt, sx * 0.128, sy * 0.148, 0.152, barrelG);
    b.rotation.x = Math.PI / 2;
  }
  part(rbox(0.085, 0.05, 0.07, 0.006), M.black, 0.47, 0.172, 0, barrelG); // the actuator's lug
  const recoilG = new THREE.Group(); // the tube slides back into the block when it fires
  barrelG.add(recoilG);
  const tubeG = new THREE.Group(); // built along +y, turned onto the barrel's +x
  tubeG.rotation.z = -Math.PI / 2;
  recoilG.add(tubeG);
  {
    const prof = [new THREE.Vector2(BORE, MUZZLE), new THREE.Vector2(0.151, MUZZLE), new THREE.Vector2(0.158, MUZZLE - 0.007), new THREE.Vector2(0.158, 0.835), new THREE.Vector2(0.149, 0.826)];
    for (let y = 0.8; y >= 0.1; y -= 0.025) prof.push(new THREE.Vector2(0.148, y));
    part(new THREE.LatheGeometry(prof, 56), mat.tube, 0, 0, 0, tubeG);
    const bore = new THREE.Mesh(cyl(BORE, 0.8, 40, true), mat.bore);
    bore.position.y = MUZZLE - 0.4;
    tubeG.add(bore);
    part(cyl(0.168, 0.05, 40), M.black, 0, 0.215, 0, tubeG); // a split clamp collar
    part(rbox(0.026, 0.03, 0.03, 0.004), M.bolt, 0, 0.215, 0.168, tubeG);
  }
  // the load cylinder on the block's face, coaxial with the pin
  const cylG = new THREE.Group();
  cylG.position.z = 0.15;
  barrelG.add(cylG);
  {
    const body = part(cyl(CYL_R, 0.055, 64), mat.blued, 0, 0, 0.0275, cylG);
    body.rotation.x = Math.PI / 2;
    const face = new THREE.Mesh(new THREE.CircleGeometry(CYL_R - 0.003, 64), mat.face);
    face.position.z = 0.0556;
    face.receiveShadow = true;
    cylG.add(face);
  }
  const loads = LOADS.map((l, i) => {
    const a = i * STEP;
    const g = new THREE.Group();
    g.position.set(Math.cos(a) * CH_R, Math.sin(a) * CH_R, 0.055);
    cylG.add(g);
    const rim = part(cyl(0.027, 0.012, 28), mat.brass, 0, 0, 0.002, g);
    rim.rotation.x = Math.PI / 2;
    const paint = new THREE.MeshStandardMaterial({ color: l.c, metalness: 0.15, roughness: 0.48 });
    const tip = part(new THREE.SphereGeometry(0.021, 24, 10, 0, TAU, 0, Math.PI / 2), paint, 0, 0, 0.008, g);
    tip.rotation.x = Math.PI / 2;
    tip.scale.y = 0.5;
    return { g, paint, colour: new THREE.Color(l.c), anim: -1 };
  });
  {
    const nut = part(cyl(0.03, 0.022, 6), M.steel, 0, 0, FACE_Z + 0.011, barrelG); // the pin's nut
    nut.rotation.x = Math.PI / 2;
  }
  // the elevation actuator: from the clevis on the beam to the lug on the barrel
  const actG = new THREE.Group();
  actG.position.set(-0.42, -0.33, 0);
  mountG.add(actG);
  part(cyl(0.03, 0.34, 24), M.black, 0, 0.17, 0, actG);
  part(cyl(0.033, 0.03, 24), M.alu, 0, 0.32, 0, actG);
  const rod = part(cyl(0.012, 1, 14), mat.chrome, 0, 0.5, 0, actG);
  const LUG = new THREE.Vector2(0.47, 0.19);

  // the ball waiting in the barrel
  const ballMat = new THREE.MeshStandardMaterial({ map: o.ballMap, roughness: 0.62, metalness: 0 });
  const restBall = part(o.ballGeo, ballMat, REST, 0, 0, barrelG);

  /* ---------- the shot: flash, light, smoke, the spent case ---------- */
  const flashTex = glowTexture(THREE);
  const flashMat = new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const plume = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flashMat);
  plume.position.set(MUZZLE + 0.3, 0, -0.16); // behind the ball, so the ball comes out of the flash
  barrelG.add(plume);
  const core = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flashMat);
  core.position.set(MUZZLE + 0.06, 0, -0.13);
  barrelG.add(core);
  const blastLight = new THREE.PointLight(0xffb070, 0, 4, 2);
  blastLight.position.set(MUZZLE - 0.05, 0, 0.45); // off the ball's path, or it burns the ball white
  barrelG.add(blastLight);
  const smokeTex = smokeTexture(THREE);
  const puffs = Array.from({ length: 30 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xd6d1c8, transparent: true, depthWrite: false, fog: false, opacity: 0 }));
    s.visible = false;
    scene.add(s);
    return { s, v: new THREE.Vector3(), age: 0, life: 1, s0: 0.1, s1: 0.5, a0: 0.5, spin: 0 };
  });
  let nextPuff = 0;
  function puff(p, v, s0, s1, life, a0) {
    const q = puffs[nextPuff++ % puffs.length];
    q.s.position.copy(p);
    q.v.copy(v);
    Object.assign(q, { age: 0, life, s0, s1, a0, spin: (Math.random() - 0.5) * 1.5 });
    q.s.material.rotation = Math.random() * TAU;
    q.s.visible = true;
  }
  // spent cases: they fly, bounce and stay on the floor, the oldest picked up when a ninth lands
  const soot = new THREE.MeshStandardMaterial({ color: 0x2b2724, roughness: 0.7 });
  const cases = Array.from({ length: 8 }, () => {
    const g = new THREE.Group();
    const c = part(cyl(0.025, 0.07, 20), mat.brass, 0, 0, -0.035, g);
    c.rotation.x = Math.PI / 2;
    const t = part(new THREE.SphereGeometry(0.02, 18, 8, 0, TAU, 0, Math.PI / 2), soot, 0, 0, 0, g);
    t.rotation.x = Math.PI / 2;
    t.scale.y = 0.5;
    g.scale.setScalar(CASE_K);
    g.visible = false;
    scene.add(g);
    return { g, v: new THREE.Vector3(), w: new THREE.Vector3(), down: false, rest: new THREE.Quaternion(), live: false, floor: 0 };
  });
  let nextCase = 0;

  /* ---------- state ---------- */
  const pivot = { x: 2, y: 0.66 };
  const elev = axis(1.4, 1.6, 12); // rad above the horizon, the barrel leans left
  const turn = axis(0, 14, 220); // the cylinder
  const rec = { p: 0, v: 0 };
  const jolt = { p: 0, v: 0 };
  let level = 1;
  let holding = false;
  let holdT = 0;
  let loaded = true;
  let tShot = -1;
  let fired = 0; // the chamber that fired
  let ballAnim = -1;
  let arcA = 0;
  let lastDt = 0.016;
  let auto = false; // a shot the cannon takes by itself, as the pitching machine
  let demoHold = 0;
  let insetA = 0;
  let insetRect = null;
  const insetCam = new THREE.PerspectiveCamera(24, 1, 0.05, 80);

  /** where the ball must go for a load: higher and further each step, under the rail and inside the room */
  function solve(k) {
    const f = (k - 1) / 5;
    const yP = (L.ymin + L.ymax) / 2;
    let eps = elev.p;
    let out = null;
    for (let i = 0; i < 3; i++) {
      const x = pivot.x + Math.cos(Math.PI - eps) * REST;
      const y = pivot.y + Math.sin(Math.PI - eps) * REST;
      const lo = Math.max(yP + 0.45, y + 0.7);
      const hi = Math.max(lo + 0.15, L.railY - 0.05);
      const apex = lo + (hi - lo) * f;
      const dHi = Math.max(0.9, x - (L.xmin + 0.15));
      const dLo = Math.min(0.8, dHi * 0.45);
      const d = dLo + (dHi - dLo) * f;
      const vy = Math.sqrt(2 * G * (apex - y));
      const T = vy / G + Math.sqrt((2 * Math.max(0.05, apex - yP)) / G);
      const vx = -d / T;
      eps = clamp(Math.atan2(vy, -vx), 0.95, 1.5);
      out = { x, y, vx, vy, eps, xc: x - d, T };
    }
    return out;
  }

  function place() {
    rest();
    const sr = o.section.getBoundingClientRect();
    if (L.phone) {
      // beside the heading, on a beam from the right-hand wall; the beam's left end (0.5 m left of the pivot) stays
      // well clear of the heading's last letter, as far right as the breech can go and still be on the screen
      const hr = o.head.getBoundingClientRect();
      // the beam (0.405 m below the pivot) level with the heading's last line, so it stays off the words under it
      const p = toWorld({ clientX: sr.left + sr.width / 2, clientY: hr.bottom - 10 });
      const e = toWorld({ clientX: hr.right + 56, clientY: hr.bottom });
      pivot.x = clamp((e ? e.x : 0) + 0.5, L.W / 2 - 0.4, L.W / 2 - 0.2);
      pivot.y = p ? p.y + 0.405 : L.H * 0.4;
    } else {
      // on a post on the floor, just left of the button and its note
      const fr = o.fireBox.getBoundingClientRect();
      const p = toWorld({ clientX: fr.left - 12, clientY: fr.bottom });
      pivot.x = (p ? p.x : L.W / 2 - 1) - 0.3;
      pivot.y = 0.66;
    }
    mountG.position.set(pivot.x, pivot.y, 0);
    standG.clear();
    const x0 = -0.5;
    const x1 = L.phone ? L.W / 2 + 0.6 - pivot.x : 0.22;
    part(rbox(x1 - x0, 0.07, 0.1, 0.008), M.alu, (x0 + x1) / 2, -0.405, 0, standG);
    part(rbox(x1 - x0 - 0.02, 0.012, 0.004, 0.001), M.slot, (x0 + x1) / 2, -0.405, 0.051, standG);
    if (!L.phone) {
      const h = pivot.y - 0.44;
      part(rbox(0.08, h, 0.08, 0.008), M.alu, -0.06, -0.44 - h / 2, 0, standG);
      part(rbox(0.004, h - 0.06, 0.012, 0.001), M.slot, -0.06 + 0.041, -0.44 - h / 2, 0, standG);
      part(rbox(0.28, 0.02, 0.26, 0.004), M.black, -0.06, -pivot.y + 0.01, 0, standG);
    }
    elev.p = solve(level).eps;
    elev.v = 0;
  }

  /* ---------- the button ---------- */
  function setLevel(k, quiet = false) {
    if (k === level) return;
    level = k;
    if (!quiet) cue.index();
    if (gauge && !auto) gauge.style.transform = `scaleX(${holding ? (k - 1) / 5 : 0})`;
    if (holding) aimHoop(k);
  }
  // the rig re-solves with every load: the hoop waits as far from the landing as it can still reach in
  // time, high, and never where the rising ball would pass through it
  function aimHoop(k) {
    const s = solve(k);
    const yW = L.ymax;
    const disc = s.vy * s.vy - 2 * G * (yW - 0.4 - s.y);
    const xUp = disc > 0 ? s.x + s.vx * ((s.vy - Math.sqrt(disc)) / G) : null;
    const budget = 0.85 * o.reach(s.T);
    // the cannon's side first, so the hoop does not swap sides as the loads click up
    let best = s.xc;
    for (const side of [1, -1]) {
      let far = -1;
      for (let x = L.xmin; x <= L.xmax + 1e-6; x += 0.05) {
        if (xUp != null && Math.abs(x - xUp) < 0.7) continue;
        if (xUp != null && Math.sign(x - xUp) !== side) continue;
        const d = Math.abs(x - s.xc);
        if (d <= budget && d > far) {
          best = x;
          far = d;
        }
      }
      if (far >= 0) break;
    }
    o.aim({ x: best, y: yW });
  }
  function finishReload() {
    if (tShot < 0) return;
    tShot = -1;
    const l = loads[fired];
    l.g.visible = true;
    l.g.position.z = 0.055;
    l.paint.color.copy(l.colour);
    l.anim = -1;
    ballAnim = -1;
    restBall.position.x = REST;
    restBall.visible = true;
    loaded = true;
    level = 1;
  }
  function press() {
    if (auto) {
      auto = false;
      level = 1;
    }
    finishReload();
    holding = true;
    holdT = 0;
    button.classList.remove('is-fired');
    button.classList.add('is-holding');
    aimHoop(level);
  }
  function letGo() {
    if (!holding) return;
    holding = false;
    if (!auto) {
      button.classList.remove('is-holding');
      if (gauge) gauge.style.transform = 'scaleX(0)';
    }
    o.aim(null);
    fire();
  }
  /** the pitching machine: a load picked at random, held as long as a visitor would, then fired */
  function demo() {
    if (holding || tShot >= 0) return;
    auto = true;
    holding = true;
    holdT = 0;
    const k = 2 + Math.floor(Math.random() * 5);
    demoHold = 0.22 + (k - 2) * 0.2 + 0.1;
    aimHoop(level);
  }
  function cancel() {
    holding = false;
    button.classList.remove('is-holding');
    if (gauge) gauge.style.transform = 'scaleX(0)';
    o.aim(null);
    setLevel(1, true);
  }
  button.addEventListener('contextmenu', (e) => e.preventDefault());
  button.addEventListener('dragstart', (e) => e.preventDefault());
  button.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (e.pointerType === 'touch') e.preventDefault();
    capture(button, e);
    press();
  });
  button.addEventListener('pointerup', letGo);
  button.addEventListener('pointercancel', cancel);
  button.addEventListener('click', (e) => {
    e.preventDefault();
    if (e.detail === 0) {
      // the keyboard: no pointer events happened
      press();
      letGo();
    }
  });

  const _p = new THREE.Vector3();
  const _d = new THREE.Vector3();
  function fire() {
    const f = (level - 1) / 5;
    const s = solve(level);
    const a = Math.PI - elev.p;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const sp = Math.hypot(s.vx, s.vy);
    // the ball leaves along the barrel as it stands
    o.launch(pivot.x + dx * REST, pivot.y + dy * REST, dx * sp, dy * sp, auto);
    loaded = false;
    restBall.visible = false;
    fired = level - 1;
    loads[fired].paint.color.set(0x2b2724); // the fired load's crimp, sooty
    tShot = 0;
    rec.v += 1.2 + f * 0.8;
    jolt.v += 0.3 + f * 0.2;
    // smoke from the muzzle, along the barrel, and a little from the breech
    _d.set(dx, dy, 0);
    _p.set(pivot.x + dx * (MUZZLE + 0.04), pivot.y + dy * (MUZZLE + 0.04), 0);
    for (let i = 0; i < 18; i++) {
      const v = _d.clone().multiplyScalar(0.6 + Math.random() * (2.6 + f * 1.8));
      v.x += (Math.random() - 0.5) * 1.1;
      v.y += (Math.random() - 0.5) * 0.7;
      v.z += (Math.random() - 0.3) * 0.6;
      puff(_p, v, 0.14, 0.55 + Math.random() * 0.4 + f * 0.25, 1.6 + Math.random() * 1.2, 0.75 + f * 0.2);
    }
    loads[fired].g.getWorldPosition(_p);
    for (let i = 0; i < 4; i++) puff(_p, new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.3 + Math.random() * 0.3, 0.3 + Math.random() * 0.3), 0.06, 0.28, 1.3, 0.6);
    cue.bang((0.5 + f * 0.5) * (auto ? 0.5 : 1));
    if (auto) return;
    button.classList.add('is-fired');
    o.section.classList.add('is-recoil');
    window.setTimeout(() => button.classList.remove('is-fired'), 150);
    window.setTimeout(() => o.section.classList.remove('is-recoil'), 320);
    if (navigator.vibrate) navigator.vibrate(Math.round(15 + f * 45));
  }
  function eject() {
    const l = loads[fired];
    const c = cases[nextCase++ % cases.length];
    l.g.getWorldPosition(c.g.position);
    c.g.position.z += 0.02;
    l.g.visible = false;
    c.g.quaternion.identity();
    c.g.visible = true;
    // where you can see it land: on a wide screen out to the left and back, onto the open floor between the heading and
    // the cannon; on a phone the floor is under the text, so it drops on the cannon's beam, right of the breech
    if (L.phone) c.v.set(0.25 + Math.random() * 0.13, 1.6 + Math.random() * 0.3, -0.4 - Math.random() * 0.12);
    else c.v.set(-0.6 - Math.random() * 0.4, 3 + Math.random() * 0.4, -2.6 - Math.random() * 0.6);
    c.floor = (L.phone ? pivot.y - 0.37 : 0) + 0.025 * CASE_K;
    c.w.set((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 10);
    c.rest.setFromEuler(new THREE.Euler(0, Math.random() * TAU, 0)); // lying on its side
    c.down = false;
    c.live = true;
  }

  /* ---------- every frame ---------- */
  const _e = new THREE.Euler();
  const _q = new THREE.Quaternion();
  function update(dt) {
    lastDt = dt;
    if (holding) {
      holdT += dt;
      setLevel(holdT < 0.22 ? 1 : Math.min(6, 2 + Math.floor((holdT - 0.22) / 0.2)));
      if (auto && holdT >= demoHold) letGo();
    }
    if (tShot >= 0) {
      const p = tShot;
      tShot += dt;
      if (p < 0.16 && tShot >= 0.16) eject();
      if (p < 0.4 && tShot >= 0.4 && !holding && level !== 1) {
        setLevel(1, true); // the return spring spins the cylinder back to the first load
        cue.pawl();
      }
      if (p < 0.62 && tShot >= 0.62) {
        ballAnim = 0;
        restBall.position.x = 0.28;
        restBall.visible = true;
      }
      if (p < 0.85 && tShot >= 0.85) {
        const l = loads[fired];
        l.paint.color.copy(l.colour);
        l.g.visible = true;
        l.anim = 0;
      }
      if (tShot > 1.3) {
        tShot = -1;
        loaded = true;
        auto = false;
      }
    }
    if (ballAnim >= 0) {
      ballAnim = Math.min(1, ballAnim + dt / 0.45);
      restBall.position.x = 0.28 + (REST - 0.28) * easeOut(ballAnim);
      if (ballAnim >= 1) ballAnim = -1;
    }
    for (const l of loads) {
      if (l.anim < 0) continue;
      l.anim = Math.min(1, l.anim + dt / 0.25);
      l.g.position.z = 0.055 + 0.07 * (1 - easeOut(l.anim)); // a fresh load pushed home
      if (l.anim >= 1) l.anim = -1;
    }
    // the cylinder, the barrel's aim, the recoil and the stand's jolt
    stepAxis(turn, -(level - 1) * STEP, dt);
    cylG.rotation.z = turn.p;
    stepAxis(elev, solve(level).eps, dt);
    for (let i = 0; i < 4; i++) {
      const h = dt / 4;
      rec.v += (-700 * rec.p - 18 * rec.v) * h;
      rec.p += rec.v * h;
      jolt.v += (-1600 * jolt.p - 30 * jolt.v) * h;
      jolt.p += jolt.v * h;
    }
    recoilG.position.x = -clamp(rec.p, -0.015, 0.075);
    const a = Math.PI - elev.p;
    barrelG.rotation.z = a;
    mountG.position.set(pivot.x - Math.cos(a) * jolt.p, pivot.y - Math.sin(a) * jolt.p * 0.3, 0);
    // the actuator follows the lug
    const bx = Math.cos(a) * LUG.x - Math.sin(a) * LUG.y + 0.42;
    const by = Math.sin(a) * LUG.x + Math.cos(a) * LUG.y + 0.33;
    const len = Math.hypot(bx, by);
    actG.rotation.z = Math.atan2(by, bx) - Math.PI / 2;
    rod.scale.y = Math.max(0.01, len - 0.3);
    rod.position.y = (len + 0.3) / 2;
    // the flash
    const t = tShot;
    const fl = t >= 0 && t < 0.08 ? 1 - t / 0.08 : 0;
    flashMat.opacity = fl;
    const g = 1 + (1 - fl) * 0.6;
    plume.scale.set(0.62 * g, 0.3 * g, 1);
    core.scale.set(0.36 * g, 0.36 * g, 1);
    blastLight.intensity = t >= 0 && t < 0.25 ? 7 * Math.exp(-t * 30) : 0;
    // smoke
    for (const q of puffs) {
      if (!q.s.visible) continue;
      q.age += dt;
      if (q.age >= q.life) {
        q.s.visible = false;
        continue;
      }
      q.v.multiplyScalar(Math.exp(-3.2 * dt));
      q.v.y += 0.22 * dt;
      q.s.position.addScaledVector(q.v, dt);
      const k = q.age / q.life;
      const sc = q.s0 + (q.s1 - q.s0) * (1 - Math.exp(-q.age * 2.4));
      q.s.scale.set(sc, sc, 1);
      q.s.material.opacity = q.a0 * Math.pow(1 - k, 1.6) * Math.min(1, q.age * 25);
      q.s.material.rotation += q.spin * dt;
    }
    // the spent cases: a bounce or two on the floor, then they lie on their side
    for (const c of cases) {
      if (!c.live) continue;
      c.v.y -= G * dt;
      c.g.position.addScaledVector(c.v, dt);
      if (c.g.position.y < c.floor) {
        c.g.position.y = c.floor;
        if (c.v.y < -0.7) {
          c.v.y = -c.v.y * 0.35;
          c.v.x *= 0.6;
          c.v.z *= 0.6;
          c.w.multiplyScalar(0.5);
          c.down = true;
          cue.flap();
        } else {
          c.v.set(c.v.x * Math.exp(-5 * dt), 0, c.v.z * Math.exp(-5 * dt));
          c.down = true;
          if (Math.hypot(c.v.x, c.v.z) < 0.02) c.live = false;
        }
      }
      if (c.down && c.v.y === 0) c.g.quaternion.slerp(c.rest, Math.min(1, dt * 14));
      else {
        _q.setFromEuler(_e.set(c.w.x * dt, c.w.y * dt, c.w.z * dt));
        c.g.quaternion.multiply(_q);
      }
      if (!c.live) c.g.quaternion.copy(c.rest);
    }
  }

  /* ---------- the drawing on top: where this load will put the ball ---------- */
  const _c = new THREE.Vector3();
  function draw(g2, scr, label, col, cw) {
    arcA += ((holding ? 1 : 0) - arcA) * Math.min(1, lastDt * (holding ? 14 : 6));
    if (arcA < 0.02) return;
    const s = solve(level);
    const pts = o.pathOf({ x: s.x, y: s.y, vx: s.vx, vy: s.vy });
    g2.save();
    g2.lineWidth = 1.5;
    g2.strokeStyle = `rgba(${col},${0.6 * arcA})`;
    g2.setLineDash([5, 6]);
    g2.beginPath();
    pts.forEach((q, i) => {
      const [x, y] = scr(q.x, q.y);
      i ? g2.lineTo(x, y) : g2.moveTo(x, y);
    });
    g2.stroke();
    g2.setLineDash([]);
    g2.restore();
  }
  // the breech camera's frame, a leader to the cylinder, a ring on the chamber that fires, the caption
  function drawInset(g2, scr, label, col, cw) {
    const r = insetRect;
    if (!r) return;
    const a = insetA;
    g2.save();
    cylG.getWorldPosition(_c);
    const [cx, cy] = scr(_c.x, _c.y, _c.z + 0.055);
    const ex = L.phone ? r.x + r.w / 2 : r.x + r.w;
    const ey = r.y + r.h;
    g2.strokeStyle = `rgba(${col},${0.55 * a})`;
    g2.lineWidth = 1;
    g2.beginPath();
    g2.moveTo(ex, ey);
    g2.lineTo(cx, cy);
    g2.stroke();
    g2.strokeStyle = `rgba(${col},${0.9 * a})`;
    g2.lineWidth = 2;
    g2.beginPath();
    g2.roundRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2, 6);
    g2.stroke();
    // the chamber at the barrel, as the breech camera sees it
    const fireAt = loads[clamp(Math.round(-turn.p / STEP), 0, 5)];
    fireAt.g.getWorldPosition(_c);
    _c.project(insetCam);
    const rx = r.x + ((_c.x + 1) / 2) * r.w;
    const ry = r.y + ((1 - _c.y) / 2) * r.full;
    if (ry < r.y + r.h - 4) {
      g2.strokeStyle = `rgba(255,255,255,${0.9 * a})`;
      g2.lineWidth = 2;
      g2.beginPath();
      g2.arc(rx, ry, r.w * (L.phone ? 0.11 : 0.1), 0, TAU);
      g2.stroke();
    }
    g2.font = '600 12px Chivo, sans-serif';
    g2.letterSpacing = '0.06em';
    g2.textAlign = 'center';
    g2.textBaseline = 'alphabetic';
    const t = L.phone ? `LOAD ${level} · ${LOADS[level - 1].name}` : `LOAD ${level} OF 6 · ${LOADS[level - 1].name}`;
    const w = g2.measureText(t).width + 16;
    label(t, clamp(r.x + r.w / 2, w / 2 + 6, cw - w / 2 - 6), L.phone ? r.y - 9 : r.y + r.full + 22, a, col);
    g2.restore();
  }

  /** the breech camera: a second view, straight at the cylinder, while you hold and just after the shot */
  function inset(cw, ch) {
    const want = (holding && !auto) || (tShot >= 0 && tShot < 1.15 && !auto) ? 1 : 0;
    insetA += (want - insetA) * Math.min(1, lastDt * (want ? 12 : 8));
    if (insetA < 0.03) {
      insetRect = null;
      return null;
    }
    cylG.getWorldPosition(_c);
    _c.z += 0.055;
    insetCam.position.set(_c.x + 0.08, _c.y + 0.1, _c.z + 0.85);
    insetCam.lookAt(_c.x - 0.02, _c.y + 0.02, _c.z);
    const s = solve(level);
    const [mx, my] = o.scr(s.x, s.y);
    let x;
    let y;
    let size;
    if (L.phone) {
      // up by the muzzle, against the right-hand edge
      size = Math.max(64, Math.min(96, cw - 6 - (mx + 8)));
      x = cw - 6 - size;
      y = my - 22 - size;
    } else {
      // left of the cannon, under the arc
      cylG.getWorldPosition(_c);
      const [cx, cy] = o.scr(_c.x, _c.y, _c.z);
      size = 168;
      x = Math.min(mx, cx) - 48 - size;
      y = (my + cy) / 2 - size / 2;
    }
    x = Math.round(clamp(x, 6, cw - size - 6));
    y = Math.round(clamp(y, 6, ch - size - 40));
    insetCam.aspect = 1;
    insetCam.updateProjectionMatrix();
    insetRect = { x, y, w: size, full: size, h: Math.max(1, Math.round(size * easeOut(clamp(insetA, 0, 1)))) };
    return { cam: insetCam, ...insetRect };
  }

  /** loose balls bounce off the cannon: the barrel, the block, the beam, the post and the actuator, in the ball's plane */
  const segs = [];
  function shape() {
    const a = Math.PI - elev.p;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const px = mountG.position.x;
    const py = mountG.position.y;
    segs.length = 0;
    segs.push([px, py, px + dx * MUZZLE, py + dy * MUZZLE, 0.158]);
    segs.push([px, py, px, py, 0.2]);
    const x1 = L.phone ? L.W / 2 + 0.6 - pivot.x : 0.22;
    segs.push([px - 0.5, py - 0.405, px + x1, py - 0.405, 0.04]);
    if (!L.phone) segs.push([px - 0.06, 0, px - 0.06, py - 0.44, 0.045]);
    const bx = Math.cos(a) * LUG.x - Math.sin(a) * LUG.y;
    const by = Math.sin(a) * LUG.x + Math.cos(a) * LUG.y;
    segs.push([px - 0.42, py - 0.33, px + bx, py + by, 0.032]);
    return segs;
  }
  // the nearest point of a part to x, y (one array reused: the planner asks thousands of times a frame)
  const near = [0, 0];
  function onSeg([x0, y0, x1s, y1s], x, y) {
    const ux = x1s - x0;
    const uy = y1s - y0;
    const ll = ux * ux + uy * uy;
    const t = ll > 0 ? clamp(((x - x0) * ux + (y - y0) * uy) / ll, 0, 1) : 0;
    near[0] = x0 + ux * t;
    near[1] = y0 + uy * t;
    return near;
  }
  /** for paths not flown yet (hoop-looks' planner): whether a ball at x, y would touch the cannon as it stands now */
  function touches(R) {
    const s = shape().map((g) => g.slice());
    return (x, y) => s.some((g) => { const [qx, qy] = onSeg(g, x, y); return Math.hypot(x - qx, y - qy) < g[4] + R; });
  }
  function collide(b, R) {
    if (b.cannon && b.age < 0.45) return; // still leaving the barrel
    for (const g of shape()) {
      const r = g[4];
      const [qx, qy] = onSeg(g, b.x, b.y);
      let nx = b.x - qx;
      let ny = b.y - qy;
      const d = Math.hypot(nx, ny);
      if (d >= r + R || d < 1e-6) continue;
      nx /= d;
      ny /= d;
      b.x = qx + nx * (r + R);
      b.y = qy + ny * (r + R);
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        b.vx -= 1.45 * vn * nx;
        b.vy -= 1.45 * vn * ny;
        b.vx *= 0.92;
        if (vn < -1.2) cue.pawl();
      }
      if (b.state === 'fly') b.state = 'loose';
    }
  }

  const drawAll = (g2, scr, label, col, cw) => {
    draw(g2, scr, label, col, cw);
    drawInset(g2, scr, label, col, cw);
  };
  const handle = { place, update, draw: drawAll, inset, collide, touches, demo, press, letGo, solve, state: () => ({ level, holding, auto, loaded, tShot: +tShot.toFixed(2), elev: +((elev.p * 180) / Math.PI).toFixed(1), pivot: { ...pivot } }) };
  window.__cannon = handle;
  return handle;
}

/* the cylinder's face: turned rings, six chambers with a bright chamfer */
function faceTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#9aa2ae';
  x.fillRect(0, 0, 512, 512);
  for (let r = 256; r > 0; r -= 2) {
    const v = 132 + Math.random() * 46;
    x.strokeStyle = `rgb(${v},${v + 5},${v + 14})`;
    x.lineWidth = 2;
    x.beginPath();
    x.arc(256, 256, r, 0, TAU);
    x.stroke();
  }
  x.strokeStyle = '#dde2e8';
  x.lineWidth = 7;
  x.beginPath();
  x.arc(256, 256, 250, 0, TAU);
  x.stroke();
  for (let i = 0; i < 6; i++) {
    const a = i * STEP;
    const px = 256 + Math.cos(a) * ((CH_R / CYL_R) * 256);
    const py = 256 - Math.sin(a) * ((CH_R / CYL_R) * 256);
    x.fillStyle = '#111214';
    x.beginPath();
    x.arc(px, py, 54, 0, TAU);
    x.fill();
    x.strokeStyle = '#e6e9ed';
    x.lineWidth = 5;
    x.beginPath();
    x.arc(px, py, 56, 0, TAU);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* the muzzle flash: a hot white core going orange at the edge */
function glowTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,252,236,1)');
  g.addColorStop(0.2, 'rgba(255,222,150,0.95)');
  g.addColorStop(0.5, 'rgba(255,140,50,0.45)');
  g.addColorStop(1, 'rgba(255,90,20,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* a soft, lumpy puff */
function smokeTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  for (let i = 0; i < 9; i++) {
    const cx = 64 + (Math.random() - 0.5) * 40;
    const cy = 64 + (Math.random() - 0.5) * 40;
    const r = 26 + Math.random() * 22;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(255,255,255,0.32)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
