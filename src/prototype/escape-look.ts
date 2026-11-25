// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The escapement clock in the C3 look: a real movement on a red painted steel backplate, the section's red
 * moved onto the machine. The backplate stands off a steel column on hex standoffs, held by cap screws; the
 * column stands on a base on the shop floor. A brass thirty-tooth escape wheel with five crossings turns in
 * a flanged bearing; above it a steel anchor rocks on its own arbor, its two pallets reaching into the teeth;
 * a crutch on the anchor's arbor holds the pendulum rod, and the rod carries a brass bob and its rating nut.
 * On desktop the pendulum is a true seconds pendulum, 994 mm, so the clock stands about as tall as a person's
 * chest; stacked on phones and tablets it is shortened to fit the short box, still beating once a second.
 *
 * The timing is today's (src/mechanisms/escapement.ts): the count is true to the second, kept by its own
 * timer so it runs off screen and with reduced motion too; the pendulum swings once a second each way and the
 * wheel snaps one tooth as it passes the middle. The geometry makes the pallets really engage: the anchor
 * spans seven teeth, so whichever pallet goes in meets a tooth at the same phase, and its sloped flank pushes
 * the locked tooth back a little as it goes deeper (the recoil) and lets it creep forward as it comes out. */
import { mountBay } from './bay';

const TAU = Math.PI * 2;
const TEETH = 30;
const P = TAU / TEETH; // one tooth
const RW = 0.15; // the wheel's tip radius, m
const ROOT = RW * 0.8;
const SPAN = 7; // teeth between the pallets: a whole number, so both lock at the same phase
const HALF = (SPAN * P) / 2;
const D = RW / Math.cos(HALF); // the anchor's arbor above the wheel's, so its arms run tangent to the wheel
const DA = RW * Math.tan(HALF); // the anchor's arbor to each pallet's tip
const A = 0.12; // rad: the pendulum's swing each way, and the anchor's with it
const HW0 = 0.0025; // the pallet's tip, half its width
const SLOPE = 0.23; // how much the pallet widens per metre of its length: the recoil
const LOCK = HW0 / RW; // the locked tooth's tip sits just past the pallet's flank
const SECONDS = 0.994; // a seconds pendulum, pivot to bob
const SHORT = D + RW + 0.03; // stacked: the bob just below the wheel
const BOB = 0.06;
const ZROD = 0.024; // the pendulum hangs in front of the wheel, the crutch between them

export function mountEscapeLook({ section, canvas: cv, since, out }) {
  /* ---------- the count: today's, on its own timer ---------- */
  let shownSecond = -1;
  const tell = (now) => {
    const total = Math.max(0, Math.floor((now - since.getTime()) / 1000));
    if (total === shownSecond) return;
    shownSecond = total;
    const d = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (out.days) out.days.textContent = String(d);
    if (out.clock) out.clock.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };
  tell(Date.now());
  window.setInterval(() => tell(Date.now()), 200); // runs off screen and with reduced motion; the frames only redraw

  const wide = () => matchMedia('(min-width: 64em)').matches;
  // stacked, the room is scaled so the short clock fills its box: backplate top to rating nut, about half a metre
  const tallShort = 0.085 + SHORT + BOB + 0.02;
  const bay = mountBay(section, {
    viewH: (w, h) => (wide() ? 1.5 : h / Math.min((0.9 * (cv.offsetHeight || 200)) / tallShort, (0.9 * (cv.offsetWidth || 300)) / 0.4)),
    skyTurn: 5.0,
  });
  const { THREE, M, part, cyl, rbox, X, Y } = bay;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- materials ---------- */
  const brass = new THREE.MeshPhysicalMaterial({ color: 0xd2a24a, metalness: 1, roughness: 0.26, clearcoat: 0.3 });
  const paint = new THREE.MeshStandardMaterial({ color: 0x9e160e, metalness: 0.05, roughness: 0.62 }); // satin, so the bright room does not wash it pink
  const powder = new THREE.MeshStandardMaterial({ color: 0x1d1e21, metalness: 0.2, roughness: 0.72 }); // the stand, powder coated
  const rodSteel = new THREE.MeshStandardMaterial({ color: 0x8a9098, metalness: 1, roughness: 0.38 });
  const hard = new THREE.MeshStandardMaterial({ color: 0x9aa3ae, metalness: 1, roughness: 0.16 }); // the pallets, polished
  const oxide = new THREE.MeshStandardMaterial({ color: 0x1c1d20, metalness: 0.7, roughness: 0.35 }); // black-oxide screws

  /* ---------- the escape wheel: thirty recoil teeth, a rim, five crossings ---------- */
  const wheelGeo = (() => {
    const s = new THREE.Shape();
    const at = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
    for (let k = 0; k < TEETH; k++) {
      const a = k * P;
      // the locking face leads (the wheel turns clockwise), leaning forward at the tip; the back slopes away
      if (k === 0) s.moveTo(...at(ROOT, a + 0.07 * P));
      else s.lineTo(...at(ROOT, a + 0.07 * P));
      s.lineTo(...at(RW, a));
      s.quadraticCurveTo(...at(RW * 0.95, a + 0.3 * P), ...at(ROOT, a + 0.64 * P));
      s.absarc(0, 0, ROOT, a + 0.64 * P, a + 1.07 * P, false);
    }
    const ro = RW * 0.66;
    const ri = RW * 0.22;
    const w = RW * 0.05;
    for (let j = 0; j < 5; j++) {
      const a0 = Math.PI / 2 + (j * TAU) / 5;
      const a1 = a0 + TAU / 5;
      const h = new THREE.Path();
      h.absarc(0, 0, ro, a0 + Math.asin(w / ro), a1 - Math.asin(w / ro), false);
      h.absarc(0, 0, ri, a1 - Math.asin(w / ri), a0 + Math.asin(w / ri), true);
      h.closePath();
      s.holes.push(h);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0004, bevelSegments: 1, curveSegments: 6 });
    g.translate(0, 0, -0.002);
    return g;
  })();

  /* ---------- the anchor: a hub, two arms tangent to the wheel, a tapered pallet at each end ---------- */
  const flat = (pts, depth) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: true, bevelThickness: 0.0005, bevelSize: 0.0004, bevelSegments: 1 });
    g.translate(0, 0, -depth / 2);
    return g;
  };
  const E = 0.016; // the pallet stands this far proud of its arm
  const AW = 0.012; // the arm's width
  const anchorParts = [-1, 1].map((sx) => {
    // the pallet's tip on the wheel's tip circle, in the anchor's frame (origin on its arbor, y up)
    const ang = Math.PI / 2 - sx * HALF;
    const tip = [Math.cos(ang) * RW, Math.sin(ang) * RW - D];
    const u = [tip[0] / DA, tip[1] / DA]; // along the arm
    const n = [Math.cos(ang), Math.sin(ang)]; // away from the wheel
    const pt = (along, out) => [u[0] * along + n[0] * out, u[1] * along + n[1] * out];
    const LP = E + AW * 0.6;
    const hw1 = HW0 + SLOPE * LP;
    const pallet = [pt(DA - HW0, 0), pt(DA + HW0, 0), pt(DA + hw1, LP), pt(DA - hw1, LP)];
    const arm = [pt(0, E), pt(DA + hw1 + 0.002, E), pt(DA + hw1 + 0.002, E + AW), pt(0, E + AW + 0.004)];
    return { pallet: flat(pallet, 0.007), arm: flat(arm, 0.006) };
  });

  // the bob: a turned brass disc with a chamfered rim, so it reads as a bob and not a ball
  const bobGeo = new THREE.LatheGeometry([[0, -0.011], [BOB - 0.009, -0.011], [BOB, -0.004], [BOB, 0.004], [BOB - 0.009, 0.011], [0, 0.011]].map(([x, y]) => new THREE.Vector2(x, y)), 48).rotateX(Math.PI / 2);

  /* ---------- layout ---------- */
  const rig = new THREE.Group(); // origin on the anchor's arbor: the pivot
  bay.scene.add(rig);
  const wheel = new THREE.Group();
  const anchor = new THREE.Group();
  const pend = new THREE.Group();
  let L = SECONDS;
  let mode = 'wide';
  function build() {
    const r = bay.rect(cv);
    mode = wide() ? 'wide' : 'stacked';
    let py;
    if (mode === 'wide') {
      // a true seconds pendulum; the pivot a little below the box's top, the bob clear of the base
      L = SECONDS;
      py = Math.min(bay.VIEW_H - 0.12, Math.max(L + 0.115, Y(r.y) - 0.13));
    } else {
      L = SHORT;
      py = Y(r.y + r.h) + 0.016 + 0.074 + L;
    }
    rig.position.set(X(r.x + r.w / 2), py, 0);
    rig.clear();
    const floor = -py;
    const bw = RW * 2 + 0.12;
    const top = 0.085;
    const bot = -D - RW - 0.05;
    const bh = top - bot;
    const bc = (top + bot) / 2;
    // the backplate, its screws, the bearings the arbors run in
    part(rbox(bw, bh, 0.006, 0.006), paint, 0, bc, -0.05, rig);
    const screws = [];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) screws.push([sx * (bw / 2 - 0.022), bc + sy * (bh / 2 - 0.022)]);
    for (const [x, y] of screws) {
      part(cyl(0.0052, 0.005, 20), oxide, x, y, -0.0445, rig).rotation.x = Math.PI / 2;
      part(cyl(0.0022, 0.002, 6), M.slot, x, y, -0.0415, rig, false).rotation.x = Math.PI / 2; // the hex socket
      part(cyl(0.0065, 0.042, 6), M.steel, x, y, -0.074, rig).rotation.x = Math.PI / 2; // the standoff behind
    }
    for (const y of [0, -D]) {
      part(cyl(0.015, 0.003, 32), M.steel, 0, y, -0.0455, rig).rotation.x = Math.PI / 2; // the bearing's flange
      part(cyl(0.011, 0.0045, 32), M.black, 0, y, -0.045, rig).rotation.x = Math.PI / 2; // its seal
      part(cyl(0.0055, 0.005, 24), M.steel, 0, y, -0.0445, rig).rotation.x = Math.PI / 2; // the inner race
    }
    part(cyl(0.004, 0.06, 16), M.steel, 0, -D, -0.02, rig).rotation.x = Math.PI / 2; // the wheel's arbor
    part(cyl(0.004, 0.08, 16), M.steel, 0, 0, -0.01, rig).rotation.x = Math.PI / 2; // the anchor's
    part(cyl(0.007, 0.004, 6), M.bolt, 0, 0, 0.031, rig).rotation.x = Math.PI / 2; // the nut that keeps the pendulum on
    // the stand: two flats across the column for the standoffs, the column, a base on rubber feet
    for (const sy of [-1, 1]) part(rbox(bw - 0.01, 0.03, 0.01, 0.002), M.steel, 0, bc + sy * (bh / 2 - 0.022), -0.1, rig);
    part(rbox(0.04, top - 0.03 - floor - 0.03, 0.04, 0.003), powder, 0, (top - 0.03 + floor + 0.03) / 2, -0.125, rig);
    part(rbox(0.36, 0.016, 0.28, 0.004), powder, 0, floor + 0.022, -0.06, rig);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      part(cyl(0.014, 0.014, 20), M.rubber, sx * 0.15, floor + 0.007, -0.06 + sz * 0.11, rig);
      part(cyl(0.006, 0.004, 6), M.bolt, sx * 0.03, floor + 0.032, -0.125 + sz * 0.03, rig);
    }
    // the wheel, with a brass collar and its set screw (it shows the wheel turning even between teeth)
    wheel.clear();
    wheel.position.set(0, -D, 0);
    rig.add(wheel);
    part(wheelGeo, brass, 0, 0, 0, wheel);
    part(cyl(0.016, 0.006, 32), brass, 0, 0, 0.005, wheel).rotation.x = Math.PI / 2;
    part(cyl(0.0024, 0.006, 6), oxide, 0, 0.016, 0.005, wheel, false);
    // the anchor: hub, arms, pallets, and the crutch down to the pendulum's rod
    anchor.clear();
    rig.add(anchor);
    part(cyl(0.02, 0.007, 32), M.steel, 0, 0, 0, anchor).rotation.x = Math.PI / 2;
    for (const a of anchorParts) {
      part(a.arm, M.steel, 0, 0, 0, anchor);
      part(a.pallet, hard, 0, 0, 0, anchor);
    }
    part(cyl(0.009, 0.012, 24), M.steel, 0, 0, 0.008, anchor).rotation.x = Math.PI / 2; // the crutch's boss
    part(rbox(0.009, 0.1, 0.004, 0.0015), M.steel, 0, -0.05, 0.014, anchor);
    for (const sx of [-1, 1]) part(rbox(0.004, 0.014, 0.014, 0.001), M.steel, sx * 0.0058, -0.098, 0.02, anchor); // the fork round the rod
    // the pendulum: a hanger on the arbor, the rod, the bob, the rating nut
    pend.clear();
    rig.add(pend);
    part(rbox(0.024, 0.034, 0.008, 0.003), brass, 0, -0.004, ZROD, pend);
    part(cyl(0.0035, L + 0.058, 12), rodSteel, 0, -(L + 0.058) / 2 - 0.01, ZROD, pend);
    part(bobGeo, brass, 0, -L, ZROD, pend);
    part(cyl(0.009, 0.014, 18), M.steel, 0, -L - BOB - 0.007, ZROD, pend);
    bay.dirty();
  }

  /* ---------- the beat: today's timing ---------- */
  function pose(now) {
    const t = now / 1000;
    const sec = Math.floor(t);
    const frac = t - sec;
    // the pendulum swings once a second each way; the wheel snaps a tooth as it passes the middle
    const swing = Math.sin(Math.PI * (t % 2)) * A;
    const snap = Math.min(1, frac / 0.12);
    const ease = 1 - (1 - snap) * (1 - snap);
    // as the locking pallet goes deeper (DA per radian of swing) its sloped flank pushes the tooth back
    const recoil = ((SLOPE * DA) / RW) * A * Math.sin(Math.PI * frac);
    wheel.rotation.z = LOCK - P * ((((sec - 1) % TEETH) + TEETH) % TEETH + ease) + recoil;
    anchor.rotation.z = swing;
    pend.rotation.z = swing;
  }

  bay.onResize(() => {
    build();
    pose(Date.now());
  });
  const handle = {
    setSince(d) {
      since = d;
      shownSecond = -1;
      tell(Date.now());
    },
  };
  window.__escapeLook = {
    state: () => ({ mode, L, days: out.days?.textContent, clock: out.clock?.textContent, wheel: +wheel.rotation.z.toFixed(4), anchor: +anchor.rotation.z.toFixed(4), S: Math.round(bay.S) }),
    setSince: handle.setSince,
  };
  if (!still) {
    bay.tick(() => {
      const now = Date.now();
      tell(now);
      pose(now);
      return true;
    });
  }
  return handle;
}
