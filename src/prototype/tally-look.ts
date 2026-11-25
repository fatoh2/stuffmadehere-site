// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The vote in the C3 look: five ratchet counters on a riveted brushed-aluminium control panel, its enclosure
 * on a welded steel stand in the shop. Each row is a real counter. Press the red mushroom button and its
 * plunger shoves a pushrod along the row, under the idea's name; the drive pawl on the rod's end pushes a
 * ten-tooth steel ratchet wheel round by one tooth. Meanwhile the spring-loaded holding pawl rides up the
 * next tooth and drops behind it, so the wheel cannot turn back. The rod comes home, its pawl riding over
 * the next tooth. One tooth is one digit: the drums behind the window roll the count up, carries rippling
 * left. Reset throws the drums forward to zero (a ratchet counter never turns back, even to reset).
 * The page's rows stay the real buttons on top (names, focus, keyboard, the count for screen readers); the
 * 3D is laid out from their boxes. The counting is today's (src/mechanisms/ratchet.ts), ported: the same
 * localStorage key, the same /api/vote live mode, the same reset rule, the same sound. */
import './tally-look.css';
import { mountBay } from './bay';
import { grain } from './hoop-looks';
import { cue } from '../lib/sound';

const KEY = 'smh-votes';
const TEETH = 10; // one tooth is one digit on the units drum
const PITCH = (Math.PI * 2) / TEETH;
const TAU = Math.PI * 2;
const PUSH = 0.42; // the share of a stroke spent pushing; the rest is the rod coming home
const STROKE = 0.3; // s a tap; queued taps go twice as fast
const PRESS = 0.009; // m the mushroom head travels
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * x);

/** the drum a digit sits on: where it shows for a running value v, carries and all (as numbers-look) */
function drumPos(v, k) {
  if (k === 0) return v;
  const p = Math.pow(10, k);
  return Math.floor(v / p) + clamp((v % p) - (p - 1), 0, 1);
}

export function mountTallyLook({ section, buttons, resetBtn, onLive }) {
  const bay = mountBay(section, { skyTurn: 0.35 });
  const { THREE, M, part, cyl, rbox, X, Y, cam } = bay;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const panel = section.querySelector('.panel');
  const head = section.querySelector('.vote__head');
  const controls = section.querySelector('.idea__controls');

  /* ---------- the counting, ported from ratchet.ts ---------- */
  const load = () => {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? '{}');
    } catch {
      return {};
    }
  };
  const save = (counts) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(counts));
    } catch {
      /* private mode: the count still shows for this visit */
    }
  };
  const counts = load();
  const counters = buttons.map((b) => {
    const key = b.dataset.idea ?? b.id;
    const out = b.querySelector('.tally__n');
    const n = counts[key] ?? 0;
    out.textContent = String(n);
    // n is the count; val is what the drums show, teeth how far the wheel has turned; q taps wait for strokes
    return { key, b, out, cv: b.querySelector('canvas'), dot: b.querySelector('.panel__btn'), name: b.querySelector('.panel__name'), win: b.querySelector('.panel__win'), n, val: n, teeth: n, q: 0, ph: -1, t0: 0, v0: 0, mode: 'idle', roll: null, zero: null, nd: 3, drums: [], k: null };
  });
  let live = false;
  const applyTotals = (t) => {
    for (const c of counters) {
      if (typeof t[c.key] === 'number') {
        c.n = t[c.key];
        c.out.textContent = String(c.n);
      }
    }
    grow();
  };
  // the server's totals, if this deployment counts
  void fetch('/api/vote', { headers: { Accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      if (!j?.ok || !j.totals) return;
      live = true;
      applyTotals(j.totals);
      onLive?.(true);
    })
    .catch(() => undefined);
  const vote = (c) => {
    c.n++;
    cue.pawl();
    if (live) {
      void fetch('/api/vote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idea: c.key }) })
        .then((r) => r.json())
        .then((j) => {
          if (j?.totals) applyTotals(j.totals);
        })
        .catch(() => undefined);
    }
    counts[c.key] = c.n;
    save(counts);
    c.out.textContent = String(c.n);
    c.b.setAttribute('aria-label', `${c.name?.textContent ?? 'Vote'}: ${c.n} ${c.n === 1 ? 'vote' : 'votes'}`);
    c.q++; // one stroke of the plunger: the wheel turns one tooth (and the pawl lets it, one way only)
    grow();
    bay.dirty();
    if (navigator.vibrate) navigator.vibrate(8);
  };
  counters.forEach((c) => c.b.addEventListener('click', () => vote(c)));
  resetBtn?.addEventListener('click', () => {
    if (live) return; // the server's totals are not yours to reset
    counters.forEach((c) => {
      c.n = 0;
      c.q = 0;
      c.out.textContent = '0';
      delete counts[c.key];
    });
    save(counts);
    bay.dirty();
  });
  /** a count past what the drums can show gets another drum */
  function grow() {
    let more = false;
    for (const c of counters) {
      const nd = Math.max(3, String(Math.max(c.n, Math.round(c.val))).length);
      if (nd > c.nd) {
        c.nd = nd;
        more = true;
      }
    }
    if (more) rebuild();
  }

  /* ---------- materials and shapes ---------- */
  const red = new THREE.MeshPhysicalMaterial({ color: 0xc8201a, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 });
  const paint = new THREE.MeshStandardMaterial({ color: 0x3e4548, metalness: 0.35, roughness: 0.55, bumpMap: grain(0.35), bumpScale: 0.6 }); // hammertone, as the nameplate's cabinet
  const housing = new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.8 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, transparent: true, opacity: 0.1, envMapIntensity: 1.6, depthWrite: false });
  const wire = new THREE.MeshStandardMaterial({ color: 0x8d9298, metalness: 1, roughness: 0.3 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0xc4c8cd, metalness: 1, roughness: 0.3 }); // no brushing: it would turn its reflection blue or tan as the wheel turns
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a14e, metalness: 1, roughness: 0.32 }); // the pawls, so they read apart from the steel wheel
  const digits = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.05 });
  const plateMat = M.alu.clone();
  plateMat.roughnessMap = M.alu.roughnessMap.clone();
  plateMat.roughnessMap.repeat.set(1, 4); // the panel's brushing finer than the default parts'

  /** the digits round a drum: 0 at the top of the strip, each the right way up, squeezed to the drum's pitch */
  function strip() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 1280;
    const x = c.getContext('2d');
    x.fillStyle = '#141518';
    x.fillRect(0, 0, 128, 1280);
    x.font = `900 150px ${getComputedStyle(counters[0].win).fontFamily}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#efeee9';
    for (let d = -1; d <= 10; d++) {
      x.save();
      x.translate(64, d * 128 + 64);
      x.scale(1, 0.72);
      x.fillText(String(((d % 10) + 10) % 10), 0, 8);
      x.restore();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = bay.renderer.capabilities.getMaxAnisotropy();
    digits.map?.dispose();
    digits.map = t;
    digits.needsUpdate = true;
  }
  /** a drum along x, the digit at the front for rotation.x = -2π·pos/10 (as numbers-look) */
  function drumGeo(r, w) {
    const seg = 60;
    const pos = [];
    const nor = [];
    const uv = [];
    const idx = [];
    for (let i = 0; i <= seg; i++) {
      const th = (i / seg) * TAU;
      for (const s of [-0.5, 0.5]) {
        pos.push(s * w, r * Math.sin(th), r * Math.cos(th));
        nor.push(0, Math.sin(th), Math.cos(th));
        uv.push(s + 0.5, th / TAU + 0.95);
      }
    }
    for (let i = 0; i < seg; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }
  const rrect = (sh, x0, y0, x1, y1, r) => {
    sh.moveTo(x0 + r, y0);
    sh.lineTo(x1 - r, y0);
    sh.quadraticCurveTo(x1, y0, x1, y0 + r);
    sh.lineTo(x1, y1 - r);
    sh.quadraticCurveTo(x1, y1, x1 - r, y1);
    sh.lineTo(x0 + r, y1);
    sh.quadraticCurveTo(x0, y1, x0, y1 - r);
    sh.lineTo(x0, y0 + r);
    sh.quadraticCurveTo(x0, y0, x0 + r, y0);
    return sh;
  };
  /** a flat link from (x0,y0) to (x1,y1), w0 wide at the start and w1 at the end, centred on z = 0 */
  const bar = (x0, y0, x1, y1, w0, w1, depth) => {
    const L = Math.hypot(x1 - x0, y1 - y0);
    const nx = -(y1 - y0) / L;
    const ny = (x1 - x0) / L;
    const V = (x, y) => new THREE.Vector2(x, y);
    const s = new THREE.Shape([V(x0 + (nx * w0) / 2, y0 + (ny * w0) / 2), V(x1 + (nx * w1) / 2, y1 + (ny * w1) / 2), V(x1 - (nx * w1) / 2, y1 - (ny * w1) / 2), V(x0 - (nx * w0) / 2, y0 - (ny * w0) / 2)]);
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.15, bevelSize: Math.min(w0, w1) * 0.1, bevelSegments: 1 });
    g.translate(0, 0, -depth / 2);
    return g;
  };
  /** the ratchet wheel: each tooth a steep face then a ramp down to the next; the steep faces look clockwise */
  const wheelGeo = (R, d, th) => {
    const root = R - d;
    const s = new THREE.Shape();
    for (let k = 0; k < TEETH; k++) {
      const a = k * PITCH;
      k ? s.lineTo(Math.cos(a) * root, Math.sin(a) * root) : s.moveTo(Math.cos(a) * root, Math.sin(a) * root);
      for (let j = 0; j <= 6; j++) {
        const aa = a + PITCH * 0.96 * (j / 6);
        const r = R - d * (j / 6);
        s.lineTo(Math.cos(aa) * r, Math.sin(aa) * r);
      }
    }
    s.closePath();
    const bore = new THREE.Path();
    bore.absarc(0, 0, R * 0.12, 0, TAU, true);
    s.holes.push(bore);
    for (let i = 0; i < 4; i++) {
      // lightening holes, so it reads as a machined wheel and you can see it turn
      const h = new THREE.Path();
      const a = (i / 4) * TAU + 0.4;
      h.absarc(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, R * 0.12, 0, TAU, true);
      s.holes.push(h);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelThickness: th * 0.12, bevelSize: R * 0.012, bevelSegments: 1, curveSegments: 20 });
    g.translate(0, 0, -th / 2);
    return g;
  };
  const zcyl = (r, l, seg = 24) => cyl(r, l, seg).rotateX(Math.PI / 2); // a cylinder along z, facing the viewer

  /* ---------- build: the panel, its enclosure and stand, and a counter on every row ---------- */
  const world = new THREE.Group();
  bay.scene.add(world);
  const T = 0.006; // the panel's thickness
  function build() {
    world.clear(); // shortcut: the old geometries are not disposed; rebuilds happen only on a resize or a new drum
    const cp = cam.position;
    // a part at depth z drawn where the page has px, py: the camera is frontal but not at infinity
    const at = (px, py, z) => {
      const k = (cp.z - z) / cp.z;
      return [cp.x + (X(px) - cp.x) * k, cp.y + (Y(py) - cp.y) * k, z];
    };
    const pr = bay.rect(panel);
    const hr = bay.rect(head);
    const cr = bay.rect(controls);
    const rr = resetBtn && !resetBtn.hidden && resetBtn.offsetWidth ? bay.rect(resetBtn) : null;

    // the panel: a brushed plate with a window cut for every counter
    const sh = rrect(new THREE.Shape(), X(pr.x), Y(pr.y + pr.h), X(pr.x + pr.w), Y(pr.y), X(6));
    for (const c of counters) {
      c.wr = bay.rect(c.win);
      const p = new THREE.Path();
      rrect(p, X(c.wr.x), Y(c.wr.y + c.wr.h), X(c.wr.x + c.wr.w), Y(c.wr.y), X(4));
      sh.holes.push(p);
    }
    const pg = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 2, curveSegments: 6 });
    pg.translate(0, 0, -T - 0.001);
    part(pg, plateMat, 0, 0, 0, world);
    // domed rivets where the page puts them, and more along the top and bottom edges
    const rivet = (px, py, rpx) => {
      const m = part(new THREE.SphereGeometry(X(rpx), 20, 10, 0, TAU, 0, Math.PI / 2), M.bolt, X(px), Y(py), 0, world);
      m.rotation.x = Math.PI / 2;
      m.scale.y = 0.45;
    };
    const rv = [...panel.querySelectorAll('.rivet')].map((e) => bay.rect(e));
    for (const r of rv) rivet(r.x + r.w / 2, r.y + r.h / 2, r.w / 2.6);
    // more along the edges only where the panel has a margin for them, clear of the first and last rows' parts
    const r0 = bay.rect(counters[0].b);
    const r1 = bay.rect(counters[counters.length - 1].b);
    if (rv.length === 4 && Math.min(r0.y - pr.y, pr.y + pr.h - r1.y - r1.h) >= 26) {
      const [tl, tr] = rv;
      const n = Math.max(0, Math.round((tr.x - tl.x) / 170) - 1);
      for (let i = 1; i <= n; i++) {
        const x = tl.x + tl.w / 2 + ((tr.x - tl.x) * i) / (n + 1);
        rivet(x, tl.y + tl.h / 2, tl.w / 2.6);
        rivet(x, rv[2].y + rv[2].h / 2, tl.w / 2.6);
      }
    }

    // the enclosure the panel is screwed to: a hammertone box just bigger than the panel
    const gap = (px) => clamp(X(px - 8), X(3), 0.035);
    const ex0 = X(pr.x) - Math.min(0.035, X(pr.x) * 0.7);
    const ex1 = X(pr.x + pr.w) + Math.min(0.035, X(bay.cw - pr.x - pr.w) * 0.7);
    const ey1 = Y(pr.y) + gap(pr.y - (hr.y + hr.h));
    const ey0 = Y(pr.y + pr.h) - gap(cr.y - (pr.y + pr.h));
    const px0 = X(pr.x);
    const px1 = X(pr.x + pr.w);
    const py0 = Y(pr.y + pr.h);
    const py1 = Y(pr.y);
    const D = 0.17;
    const zf = -T - 0.0012;
    const box = (ax0, ay0, ax1, ay1) => ax1 - ax0 > 1e-4 && ay1 - ay0 > 1e-4 && part(new THREE.BoxGeometry(ax1 - ax0, ay1 - ay0, D), paint, (ax0 + ax1) / 2, (ay0 + ay1) / 2, zf - D / 2, world);
    box(ex0, py1, ex1, ey1);
    box(ex0, ey0, ex1, py0);
    box(ex0, py0, px0, py1);
    box(px1, py0, ex1, py1);
    part(new THREE.BoxGeometry(ex1 - ex0, ey1 - ey0, 0.004), paint, (ex0 + ex1) / 2, (ey0 + ey1) / 2, zf - D + 0.002, world);

    // the stand: two square-tube legs on foot plates, a cross tube, brackets under the box; clear of the reset link
    const zl = zf - D / 2;
    const w = ex1 - ex0;
    const lx = [ex0 + w * 0.12, Math.min(ex1 - w * 0.12, rr ? X(rr.x) - 0.05 : Infinity)];
    for (const x of lx) {
      part(rbox(0.036, ey0, 0.036, 0.004), paint, x, ey0 / 2, zl, world);
      part(rbox(0.12, 0.008, D * 0.95, 0.003), paint, x, ey0 - 0.004, zl, world); // the bracket under the box
      part(rbox(0.11, 0.008, 0.16, 0.003), M.black, x, 0.004, zl, world); // the foot plate
      for (const s of [-1, 1]) part(cyl(0.007, 0.006, 6), M.bolt, x + s * 0.035, 0.009, zl + 0.05, world);
    }
    if (ey0 > 0.12) part(rbox(lx[1] - lx[0], 0.026, 0.026, 0.004), paint, (lx[0] + lx[1]) / 2, Math.min(0.11, ey0 * 0.4), zl, world);

    for (const c of counters) buildRow(c, at);
    for (const c of counters) pose(c);
    bay.dirty();
  }

  function buildRow(c, at) {
    const row = bay.rect(c.b);
    const cell = bay.rect(c.cv);
    const dot = bay.rect(c.dot);
    const nm = bay.rect(c.name);
    const wr = c.wr;
    const cpx = Math.min(cell.w, cell.h);
    const Rpx = cpx * 0.44;
    const R = X(Rpx);
    const d = R * 0.22;
    const root = R - d;
    const rho = root + d * 0.12; // where the pawls' tips rest, just off the root
    const cx = cell.x + cell.w / 2 - Rpx * 0.12;
    const cy = cell.y + cell.h / 2;
    // the rod runs just under the name (and inside the row), so the name stays clear
    const rodPy = Math.min(row.y + row.h - 3.5, Math.max(nm.y + nm.h + 3, cy + Rpx * 1.12));
    const rodY = -X(rodPy - cy); // local to the wheel's centre, metres
    const z = 0.0065;

    /* the ratchet: a black anodised sub-plate, the wheel on its hub, the two pawls, the spring */
    const ra = new THREE.Group();
    ra.position.set(...at(cx, cy, z));
    world.add(ra);
    const top = Math.min(R * 1.45, X(cy - row.y - 2));
    const bot = Math.max(rodY - R * 0.22, -X(row.y + row.h - cy - 1.5));
    const left = -R * 1.25;
    const right = Math.min(R * 1.8, X(wr.x - 5 - cx)); // clear of the window's bezel
    part(rbox(right - left, top - bot, 0.003, X(3)), M.black, (left + right) / 2, (top + bot) / 2, -z + 0.0015, ra);
    for (const sx of [left + R * 0.12, right - R * 0.12]) part(zcyl(R * 0.07, 0.002, 6), M.bolt, sx, top - R * 0.14, -z + 0.004, ra);
    const wheel = new THREE.Group();
    ra.add(wheel);
    part(wheelGeo(R, d, 0.004), wheelMat, 0, 0, 0, wheel);
    part(zcyl(R * 0.27, 0.007, 28), M.steel, 0, 0, 0, ra); // the hub
    part(zcyl(R * 0.15, 0.003, 6), M.bolt, 0, 0, 0.004, ra); // the nut on the shaft
    // the holding pawl, pivoted up and to the right; its tail arm hangs down and a spring pulls it right,
    // which presses the tip down into the teeth
    const piv = [R * 0.95, R * 1.18];
    const tip = [R * 0.03, rho];
    const hp = new THREE.Group();
    hp.position.set(piv[0], piv[1], 0);
    ra.add(hp);
    part(bar(0, 0, tip[0] - piv[0], tip[1] - piv[1], R * 0.2, R * 0.09, 0.0035), brass, 0, 0, 0, hp);
    const tail = [R * 0.06, -R * 0.4];
    part(bar(0, 0, tail[0], tail[1], R * 0.17, R * 0.12, 0.0035), brass, 0, 0, 0, hp);
    part(zcyl(R * 0.15, 0.0045, 20), brass, 0, 0, 0, hp); // the boss round the pivot
    part(zcyl(R * 0.08, 0.003, 6), M.bolt, piv[0], piv[1], 0.003, ra); // the shoulder bolt
    const anchor = [Math.min(R * 1.55, right - R * 0.12), piv[1] + tail[1]];
    part(zcyl(R * 0.07, 0.007, 12), M.bolt, anchor[0], anchor[1], 0, ra); // the spring's pin
    const L0 = anchor[0] - (piv[0] + tail[0]);
    const coil = [];
    for (let i = 0; i <= 120; i++) {
      const t = i / 120;
      const a = t * TAU * 8;
      coil.push(new THREE.Vector3(t * L0, Math.cos(a) * R * 0.09, Math.sin(a) * R * 0.09));
    }
    const spr = part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 240, R * 0.025, 5), wire, 0, 0, 0, ra, false);

    // the drive: a pushrod from the button's actuator block along the row, the drive pawl on a clevis at its end
    const bx = dot.x + dot.w / 2;
    const by = dot.y + dot.h / 2;
    const pin = [-R * 1.0, Math.min(rodY, -R * 1.05)];
    const rodR = X(1.5);
    const rod = new THREE.Group();
    ra.add(rod);
    const blockX = X(bx + dot.w * 0.38) - X(cx);
    const len = pin[0] - blockX;
    part(cyl(rodR, len, 12), M.steel, blockX + len / 2, pin[1], 0, rod).rotation.z = Math.PI / 2;
    part(rbox(R * 0.42, R * 0.34, 0.006, 0.0008), M.black, pin[0], pin[1], -0.0015, rod); // the clevis
    const dp = new THREE.Group();
    dp.position.set(pin[0], pin[1], 0);
    rod.add(dp);
    part(bar(0, 0, -R * 0.03 - pin[0], -rho - pin[1], R * 0.17, R * 0.08, 0.0035), brass, 0, 0, 0.001, dp);
    part(zcyl(R * 0.07, 0.003, 6), M.bolt, 0, 0, 0.004, dp); // its pin
    // guides along the rod, black blocks with a cap screw, every 200 px or so
    const ng = Math.max(1, Math.round((pin[0] - blockX) / X(200)));
    for (let i = 1; i <= ng; i++) {
      const gx = blockX + ((pin[0] - R * 0.5 - blockX) * i) / (ng + 1);
      part(rbox(X(11), X(9), 0.011, X(1.5)), M.black, gx, pin[1], -0.001, ra);
      part(zcyl(X(1.8), 0.002, 6), M.bolt, gx, pin[1] + X(2.6), 0.0055, ra);
    }

    /* the button: a red mushroom head on a plunger, in a chrome collar, and the block that turns its push
       into the rod's (a bell crank inside) */
    const bR = X(dot.w / 2);
    const bg = new THREE.Group();
    bg.position.set(...at(bx, by, 0.01));
    world.add(bg);
    part(zcyl(bR * 1.14, 0.005, 40), M.steel, 0, 0, -0.0075, bg); // the collar nut
    part(zcyl(bR * 0.99, 0.008, 40), M.black, 0, 0, -0.004, bg); // the body
    const hd = new THREE.Group();
    bg.add(hd);
    part(zcyl(bR * 0.62, 0.012, 24), M.steel, 0, 0, -0.004, hd); // the plunger
    part(zcyl(bR * 0.95, 0.006, 40), red, 0, 0, 0.003, hd); // the skirt
    const a = bR * 0.95;
    const hc = bR * 0.38;
    const Rs = (a * a + hc * hc) / (2 * hc);
    const dome = part(new THREE.SphereGeometry(Rs, 40, 12, 0, TAU, 0, Math.asin(a / Rs)), red, 0, 0, 0.006 - (Rs - hc), hd);
    dome.rotation.x = Math.PI / 2;
    // the actuator block sits where the rod starts, at the rod's height below the button
    part(rbox(Math.max(X(10), bR * 0.95), Math.max(X(9), R * 0.4), 0.012, X(1.5)), M.black, X(dot.w * 0.38), Y(cy) + pin[1] - Y(by), -0.004, bg);

    /* the window: a black bezel on the panel, the drums set back in a dark housing, glass over them */
    const bez = rrect(new THREE.Shape(), X(wr.x - 3), Y(wr.y + wr.h + 3), X(wr.x + wr.w + 3), Y(wr.y - 3), X(6));
    const hole = new THREE.Path();
    rrect(hole, X(wr.x), Y(wr.y + wr.h), X(wr.x + wr.w), Y(wr.y), X(4));
    bez.holes.push(hole);
    const bg2 = new THREE.ExtrudeGeometry(bez, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0006, bevelSegments: 1, curveSegments: 6 });
    part(bg2, M.black, 0, 0, 0, world);
    const fpx = parseFloat(getComputedStyle(c.win).fontSize) || 24;
    const em = Math.min(fpx, (wr.w - 6) / (c.nd * 0.68 + 0.1), wr.h / 1.7);
    const r = X((10 * em * 0.86) / TAU);
    const zAxis = -T - 0.004 - r;
    const dg = new THREE.Group();
    dg.position.set(...at(wr.x + wr.w / 2, wr.y + wr.h / 2, zAxis + r)); // placed by the drums' fronts, which is what shows
    dg.position.z = zAxis;
    world.add(dg);
    part(new THREE.BoxGeometry(X(wr.w) + 0.02, 2.3 * r, 0.004), housing, 0, 0, -r - 0.008, dg, false);
    for (const s of [-1, 1]) part(new THREE.BoxGeometry(X(wr.w) + 0.02, 0.004, 2 * r + 0.016), housing, 0, s * (r + 0.006), 0, dg, false);
    // side walls, so a window seen from the side shows the housing and not the enclosure behind it
    for (const s of [-1, 1]) part(new THREE.BoxGeometry(0.004, 2.3 * r, 2 * r + 0.016), housing, s * (X(wr.w) / 2 + 0.004), 0, 0, dg, false);
    const geo = drumGeo(r, X(em * 0.62));
    const rimGeo = cyl(r * 1.012, X(em * 0.03), 40);
    c.drums = [];
    for (let i = 0; i < c.nd; i++) {
      const g = new THREE.Group();
      g.position.x = (i - (c.nd - 1) / 2) * X(em * 0.68);
      dg.add(g);
      part(geo, digits, 0, 0, 0, g, false).receiveShadow = true;
      for (const s of [-1, 1]) part(rimGeo, housing, (s * X(em * 0.65)) / 2, 0, 0, g, false).rotation.z = Math.PI / 2;
      c.drums.push({ g, k: c.nd - 1 - i });
    }
    const gl = part(new THREE.PlaneGeometry(X(wr.w), X(wr.h)), glass, ...at(wr.x + wr.w / 2, wr.y + wr.h / 2, -T * 0.5), world, false);
    gl.renderOrder = 2;

    c.parts = { wheel, rod, dp, hp, spr, hd };
    c.k = { R, d, root, rho, dpLx: -R * 0.03 - pin[0], hpLx: piv[0] - tip[0], piv, tail, anchor, L0, z: 0 };
  }

  /* ---------- the motion: a stroke is a push (the wheel turns with the pawl) and a return ---------- */
  function pose(c) {
    const k = c.k;
    if (!k) return;
    const P = c.parts;
    P.wheel.rotation.z = -Math.PI / 2 + c.teeth * PITCH; // at a whole tooth a steep face sits at the bottom and one at the top
    let dx = 0;
    let raise = 0;
    let press = 0;
    if (c.ph >= 0) {
      if (c.ph < PUSH) {
        // the pawl's tip stays on the tooth's face as it swings round
        const u = ease(c.ph / PUSH);
        dx = k.rho * Math.sin(u * PITCH);
        raise = k.rho * (1 - Math.cos(u * PITCH));
        press = u;
      } else {
        // back home, the tip riding up the next tooth's ramp and dropping off its crest at the end
        const v = ease((c.ph - PUSH) / (1 - PUSH));
        dx = k.rho * Math.sin((1 - v) * PITCH);
        const rad = Math.max(k.rho, k.R - k.d * (1 - v));
        raise = k.rho - rad * Math.cos((1 - v) * PITCH);
        press = 1 - v;
      }
    }
    P.rod.position.x = dx;
    P.dp.rotation.z = clamp(raise / k.dpLx, -0.6, 0.6);
    // the holding pawl rides the ramp under it and drops behind the face at every whole tooth
    const f = Math.max(0, c.teeth - Math.floor(c.teeth + 1e-6));
    const lift = Math.max(0, k.root + k.d * f - k.rho);
    const a = -lift / k.hpLx;
    P.hp.rotation.z = a;
    const tx = k.piv[0] + k.tail[0] * Math.cos(a) - k.tail[1] * Math.sin(a);
    const ty = k.piv[1] + k.tail[0] * Math.sin(a) + k.tail[1] * Math.cos(a);
    P.spr.position.set(tx, ty, 0);
    P.spr.scale.x = Math.hypot(k.anchor[0] - tx, k.anchor[1] - ty) / k.L0;
    P.spr.rotation.z = Math.atan2(k.anchor[1] - ty, k.anchor[0] - tx);
    P.hd.position.z = -press * PRESS;
    c.drums.forEach((d, i) => {
      let p;
      if (c.mode === 'zero') {
        const q = c.zero.from[i] ?? 0;
        p = q + (Math.ceil(q / 10 - 1e-6) * 10 - q) * c.zero.e;
      } else p = drumPos(c.val, d.k);
      d.g.rotation.x = (-TAU * (((p % 10) + 10) % 10)) / 10;
    });
  }
  let paused = false; // the debug probe can hold a stroke still for a picture
  function step(dt) {
    if (paused) return false;
    dt = Math.min(dt, 0.05);
    let moved = false;
    for (const c of counters) {
      if (still) {
        // reduced motion: the wheel and drums jump straight to where the taps put them
        if (c.q || c.val !== c.n) {
          c.teeth += c.q;
          c.q = 0;
          c.val = c.n;
          pose(c);
          moved = true;
        }
        continue;
      }
      if (c.ph < 0 && c.mode === 'idle') {
        const want = c.n - c.q; // the taps still to come will add the rest
        const now = Math.round(c.val);
        if (now !== want) {
          // the server's totals (or a reset): the drums are set without the ratchet
          if (want > now) {
            c.mode = 'roll';
            c.roll = { from: c.val, to: want, t: 0, dur: 0.5 + 0.35 * Math.log10(want - now + 1) };
          } else {
            c.mode = 'zero';
            c.zero = { t: 0, e: 0, from: c.drums.map((d) => drumPos(c.val, d.k)) };
            cue.pawl();
          }
        } else if (c.q > 0) {
          c.q--;
          c.ph = 0;
          c.t0 = Math.round(c.teeth);
          c.v0 = now;
        } else continue;
      }
      if (c.ph >= 0) {
        c.ph = Math.min(1, c.ph + dt / (c.q > 0 ? STROKE / 2 : STROKE));
        const u = c.ph < PUSH ? ease(c.ph / PUSH) : 1;
        c.teeth = c.t0 + u;
        c.val = c.v0 + u;
        if (c.ph >= 1) c.ph = -1;
      } else if (c.mode === 'roll') {
        c.roll.t += dt;
        const x = clamp(c.roll.t / c.roll.dur, 0, 1);
        c.val = c.roll.from + (c.roll.to - c.roll.from) * ease(x);
        if (x >= 1) {
          c.val = c.roll.to;
          c.mode = 'idle';
        }
      } else if (c.mode === 'zero') {
        c.zero.t += dt;
        const x = clamp(c.zero.t / 0.5, 0, 1);
        c.zero.e = 1 - Math.pow(1 - x, 4);
        if (x >= 1) {
          c.val = 0;
          c.mode = 'idle';
        }
      }
      pose(c);
      moved = true;
    }
    return moved;
  }

  let pend = 0;
  function rebuild() {
    if (!pend) pend = requestAnimationFrame(() => {
      pend = 0;
      build();
    });
  }
  strip();
  bay.onResize(rebuild);
  const ro = new ResizeObserver(rebuild);
  ro.observe(panel);
  ro.observe(head);
  document.fonts?.ready.then(() => {
    strip();
    rebuild();
  });
  bay.tick(step);

  window.__tallyLook = {
    state: () => counters.map((c) => ({ key: c.key, n: c.n, val: +c.val.toFixed(3), teeth: +c.teeth.toFixed(3), q: c.q, ph: +c.ph.toFixed(2), mode: c.mode, nd: c.nd })),
    vote: (i) => counters[i].b.click(),
    /** hold row i at phase ph (0..1) of its last stroke, for a still; freeze(-1) puts it back and lets it run */
    freeze(i, ph) {
      paused = ph >= 0;
      for (const c of counters) {
        if (paused || !c.fz) continue;
        c.ph = -1;
        c.teeth = c.fz[0] + 1;
        c.val = c.fz[1] + 1;
        delete c.fz;
        pose(c);
        bay.dirty();
      }
      if (!paused) return;
      const c = counters[i];
      c.fz ??= [Math.round(c.teeth) - 1, Math.round(c.val) - 1];
      c.ph = ph;
      [c.t0, c.v0] = c.fz;
      const u = ph < PUSH ? ease(ph / PUSH) : 1;
      c.teeth = c.t0 + u;
      c.val = c.v0 + u;
      pose(c);
      bay.dirty();
    },
  };
  return {};
}
