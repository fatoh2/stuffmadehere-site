// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The all-white jigsaw in the C3 look. A bed tilted toward you like a drafting table stands on legs in
 * the workshop; a gantry runs over it: two rails, a beam, a carriage and a Z axis with a suction cup and a
 * ring light. The 24 pieces are cut with real tabs and blanks and lie in a loose pile on the left, turned
 * every which way. The head picks one, lifts it, the ring light comes on and a red line runs across it as
 * its four edges are read; if exactly one open slot fits what is already placed, the head turns it square
 * and sets it down in that slot, otherwise it goes back on the pile. When the last piece is in, the board
 * lifts, turns over, and the picture is on the other side. The logic is today's. */
import { mountBay } from './bay';
import { axis, stepAxis, clamp } from '../lib/motor';
import { cue } from '../lib/sound';

const COLS = 6;
const ROWS = 4;
const TILT = 0.95; // rad the bed leans toward you
const PT = 0.005; // piece thickness, m

export function mountJigsawLook({ section, canvas: cv, stat, pictureSrc }) {
  const bay = mountBay(section, { skyTurn: 1.3 });
  const { THREE, scene, M, part, cyl, rbox, X, Y } = bay;
  cv.style.visibility = 'hidden';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tell = (t) => stat && (stat.textContent = t);
  const readout = document.createElement('p');
  readout.className = 'tag jig3d__read';
  readout.hidden = true;
  cv.parentElement.append(readout);

  const white = new THREE.MeshStandardMaterial({ color: 0xf6f5f0, roughness: 0.55 });
  const whiteHi = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, emissive: 0x222222 });
  const bedMat = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.8, metalness: 0.2 });
  const laser = new THREE.MeshBasicMaterial({ color: 0xff2a1c, toneMapped: false, transparent: true, opacity: 0.9 });
  const ringOn = new THREE.MeshBasicMaterial({ color: 0xf4f6ff, toneMapped: false });
  const ringOff = new THREE.MeshStandardMaterial({ color: 0x55585e, roughness: 0.4 });

  /* ---------- the puzzle, cut as today ---------- */
  let pieces = [];
  let order = [];
  function cut() {
    const rnd = (a, b) => a + Math.random() * (b - a);
    const hs = [];
    const vs = [];
    for (let r = 0; r < ROWS - 1; r++) hs.push(Array.from({ length: COLS }, () => ({ sign: Math.random() < 0.5 ? 1 : -1, size: rnd(0.8, 1.2), at: rnd(-0.15, 0.15) })));
    for (let r = 0; r < ROWS; r++) vs.push(Array.from({ length: COLS - 1 }, () => ({ sign: Math.random() < 0.5 ? 1 : -1, size: rnd(0.8, 1.2), at: rnd(-0.15, 0.15) })));
    const flat = { sign: 0, size: 1, at: 0 };
    const mirror = (e) => ({ sign: -e.sign, size: e.size, at: -e.at });
    for (const p of pieces) p.mesh && pieceG.remove(p.mesh);
    pieces = [];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        pieces.push({ r, c, edges: [r === 0 ? flat : mirror(hs[r - 1][c]), c === COLS - 1 ? flat : vs[r][c], r === ROWS - 1 ? flat : hs[r][c], c === 0 ? flat : mirror(vs[r][c - 1])], x: 0, y: 0, rot: 0, h: 0, placed: false, tray: 0, mesh: null });
    order = [...pieces].sort(() => Math.random() - 0.5);
    order.forEach((p, i) => (p.tray = i));
  }
  function neighbour(r, c, side) {
    const n = pieces.find((q) => q.r === r && q.c === c);
    return n && n.placed ? n.edges[side] : null;
  }
  function candidates(p) {
    let compared = 0;
    let known = 0;
    const fits = [];
    const same = (a, b) => a.sign === b.sign && Math.abs(a.size - b.size) < 0.02 && Math.abs(a.at - b.at) < 0.02;
    for (const slot of pieces) {
      if (slot.placed) continue;
      const demands = [
        slot.r === 0 ? { sign: 0, size: 1, at: 0 } : neighbour(slot.r - 1, slot.c, 2),
        slot.c === COLS - 1 ? { sign: 0, size: 1, at: 0 } : neighbour(slot.r, slot.c + 1, 3),
        slot.r === ROWS - 1 ? { sign: 0, size: 1, at: 0 } : neighbour(slot.r + 1, slot.c, 0),
        slot.c === 0 ? { sign: 0, size: 1, at: 0 } : neighbour(slot.r, slot.c - 1, 1),
      ];
      const k = demands.filter((d) => d !== null).length;
      if (k === 0) continue;
      known = Math.max(known, k);
      let ok = true;
      const border = [slot.r === 0, slot.c === COLS - 1, slot.r === ROWS - 1, slot.c === 0];
      for (let i = 0; i < 4 && ok; i++) {
        compared++;
        if ((p.edges[i].sign === 0) !== border[i]) ok = false;
      }
      for (let i = 0; i < 4 && ok; i++) {
        const d = demands[i];
        if (!d) continue;
        compared++;
        if (!same(p.edges[i], { sign: -d.sign, size: d.size, at: -d.at })) ok = false;
      }
      if (ok) fits.push(slot);
    }
    return { fits, compared, known };
  }

  /** the 2D piece path, for the seams on the picture */
  function seam(ctx, cx, cy, size, e) {
    const h = size / 2;
    const tab = size * 0.22;
    ctx.beginPath();
    ctx.moveTo(cx - h, cy - h);
    const side = (x0, y0, x1, y1, ed) => {
      if (ed.sign === 0) return ctx.lineTo(x1, y1);
      const dx = x1 - x0;
      const dy = y1 - y0;
      const nx = dy / size;
      const ny = -dx / size;
      const mx = x0 + dx * (0.5 + ed.at);
      const my = y0 + dy * (0.5 + ed.at);
      const k = ed.sign * tab * ed.size;
      const w = size * 0.11;
      ctx.lineTo(mx - (dx / size) * w, my - (dy / size) * w);
      ctx.bezierCurveTo(mx - (dx / size) * w * 1.6 + nx * k, my - (dy / size) * w * 1.6 + ny * k, mx + (dx / size) * w * 1.6 + nx * k, my + (dy / size) * w * 1.6 + ny * k, mx + (dx / size) * w, my + (dy / size) * w);
      ctx.lineTo(x1, y1);
    };
    side(cx - h, cy - h, cx + h, cy - h, e[0]);
    side(cx + h, cy - h, cx + h, cy + h, e[1]);
    side(cx + h, cy + h, cx - h, cy + h, e[2]);
    side(cx - h, cy + h, cx - h, cy - h, e[3]);
    ctx.closePath();
  }

  /** a piece's outline as a shape, size m, centred, y up (the 2D path with its y flipped) */
  function pieceShape(size, e) {
    const sh = new THREE.Shape();
    const h = size / 2;
    const tab = size * 0.22;
    const P = (x, y) => [x, -y];
    sh.moveTo(...P(-h, -h));
    const side = (x0, y0, x1, y1, ed) => {
      if (ed.sign === 0) {
        sh.lineTo(...P(x1, y1));
        return;
      }
      const dx = x1 - x0;
      const dy = y1 - y0;
      const nx = dy / size;
      const ny = -dx / size;
      const mx = x0 + dx * (0.5 + ed.at);
      const my = y0 + dy * (0.5 + ed.at);
      const k = ed.sign * tab * ed.size;
      const w = size * 0.11;
      sh.lineTo(...P(mx - (dx / size) * w, my - (dy / size) * w));
      sh.bezierCurveTo(...P(mx - (dx / size) * w * 1.6 + nx * k, my - (dy / size) * w * 1.6 + ny * k), ...P(mx + (dx / size) * w * 1.6 + nx * k, my + (dy / size) * w * 1.6 + ny * k), ...P(mx + (dx / size) * w, my + (dy / size) * w));
      sh.lineTo(...P(x1, y1));
    };
    side(-h, -h, h, -h, e[0]);
    side(h, -h, h, h, e[1]);
    side(h, h, -h, h, e[2]);
    side(-h, h, -h, -h, e[3]);
    return sh;
  }

  /* ---------- layout: the 2D canvas's px on the tilted bed ---------- */
  let W = 10;
  let H = 10;
  let s = 60;
  let board = { x: 0, y: 0 };
  let trayBox = { x: 0, y: 0, w: 1, h: 1 };
  const bed = new THREE.Group();
  bed.rotation.x = TILT;
  scene.add(bed);
  const pieceG = new THREE.Group();
  bed.add(pieceG);
  const flipG = new THREE.Group(); // the placed pieces, so the board can turn over
  bed.add(flipG);
  const standG = new THREE.Group();
  scene.add(standG);
  let picturePlane = null;
  const sinT = Math.sin(TILT);
  const lx = (u) => (u - W / 2) / bay.S;
  const lz = (v) => (v - H / 2) / bay.S; // the bed's own metres both ways, so the pieces interlock; the tilt shortens it on screen
  const gantry = { beam: null, car: null, z: null, cup: null, ring: null, laser: null };
  const top = 70;

  function build() {
    const r = bay.rect(cv);
    W = r.w;
    H = r.h;
    s = Math.floor(0.9 * Math.min((W - 32 - 48) / (COLS + 2.6), (H - top - 16) / ROWS)); // the bed's near edge is closer, so a little smaller
    board = { x: W - 16 - s * COLS, y: Math.max(top, (H + top - s * ROWS) / 2) };
    trayBox = { x: 44, y: top, w: board.x - 76, h: H - top - 40 };
    bed.position.set(X(r.x + W / 2), Y(r.y + H / 2), 0);
    bed.updateMatrixWorld();
    // the bed, its fence, and the gantry's rails
    for (const m of [...bed.children]) if (m !== pieceG && m !== flipG) bed.remove(m);
    const bw = W / bay.S + 0.06;
    const bd = H / bay.S + 0.06;
    part(rbox(bw, 0.02, bd, 0.003), bedMat, 0, -0.01, 0, bed);
    part(rbox(lx(board.x + s * COLS + 6) - lx(board.x - 6), 0.004, lz(board.y + s * ROWS + 6) - lz(board.y - 6), 0.001), M.slot, (lx(board.x - 6) + lx(board.x + s * COLS + 6)) / 2, 0.001, (lz(board.y - 6) + lz(board.y + s * ROWS + 6)) / 2, bed, false);
    for (const sx of [-1, 1]) {
      part(rbox(0.03, 0.03, bd, 0.003), M.alu, sx * (bw / 2 + 0.02), 0.04, 0, bed);
      part(rbox(0.004, 0.012, bd - 0.02, 0.001), M.slot, sx * (bw / 2 + 0.02) + sx * 0.0155, 0.04, 0, bed, false);
    }
    gantry.beam = new THREE.Group();
    bed.add(gantry.beam);
    part(rbox(bw + 0.1, 0.035, 0.035, 0.003), M.alu, 0, 0.075, 0, gantry.beam);
    for (const sx of [-1, 1]) part(rbox(0.05, 0.05, 0.05, 0.004), M.black, sx * (bw / 2 + 0.02), 0.07, 0, gantry.beam);
    gantry.car = new THREE.Group();
    gantry.beam.add(gantry.car);
    part(rbox(0.06, 0.05, 0.05, 0.004), M.black, 0, 0.075, 0.03, gantry.car);
    gantry.z = new THREE.Group();
    gantry.car.add(gantry.z);
    part(rbox(0.02, 0.1, 0.02, 0.003), M.alu, 0, 0.09, 0.03, gantry.z);
    part(cyl(0.022, 0.012, 24), M.black, 0, 0.035, 0.03, gantry.z);
    gantry.ring = part(new THREE.TorusGeometry(0.02, 0.003, 8, 32), ringOff, 0, 0.028, 0.03, gantry.z, false);
    gantry.ring.rotation.x = Math.PI / 2;
    gantry.cup = part(cyl(0.008, 0.02, 16), M.rubber, 0, 0.018, 0.03, gantry.z);
    gantry.laser = part(new THREE.BoxGeometry(1, 0.0006, 0.0012), laser, 0, 0, 0, bed, false);
    gantry.laser.visible = false;
    // the stand: legs from the bed's corners to the floor
    standG.clear();
    const v = new THREE.Vector3();
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      v.set(sx * (bw / 2 - 0.02), -0.02, sz * (bd / 2 - 0.03));
      bed.localToWorld(v);
      if (v.y > 0.02) part(rbox(0.03, v.y, 0.03, 0.003), M.alu, v.x, v.y / 2, v.z, standG);
      part(rbox(0.1, 0.01, 0.1, 0.002), M.black, v.x, 0.005, v.z, standG);
    }
    for (const p of pieces) makeMesh(p);
    placeAll();
    bay.dirty();
  }
  function makeMesh(p) {
    if (p.mesh) p.mesh.parent?.remove(p.mesh);
    const g = new THREE.ExtrudeGeometry(pieceShape(s / bay.S, p.edges), { depth: PT, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 2, curveSegments: 8 });
    g.rotateX(-Math.PI / 2); // lying on the bed, thickness up
    g.translate(0, 0, 0);
    p.mesh = new THREE.Mesh(g, white);
    p.mesh.scale.set(0.985, 1, 0.985); // a hairline of bed between neighbours, so the seams read face down
    p.mesh.castShadow = p.mesh.receiveShadow = true;
    (p.placed ? flipG : pieceG).add(p.mesh);
  }
  // the pile: each piece a spot in the tray box, turned at random, a little above the one under it
  function trayPos(p) {
    const k = p.tray;
    const cols = Math.max(2, Math.floor(trayBox.w / (s * 0.85)));
    const cx = trayBox.x + s * 0.5 + (k % cols) * ((trayBox.w - s) / Math.max(1, cols - 1));
    const cy = trayBox.y + s * 0.5 + Math.floor(k / cols) * ((trayBox.h - s) / Math.max(1, Math.ceil(24 / cols) - 1));
    const j = Math.sin(k * 12.9898) * 43758.5453;
    const jx = (j - Math.floor(j) - 0.5) * s * 0.35;
    const jy = (Math.sin(k * 78.233) * 0.5) * s * 0.35;
    return { x: cx + jx, y: cy + jy, rot: (Math.floor((j - Math.floor(j)) * 4) * Math.PI) / 2 + (j % 1) * 0.6, h: (k % 3) * PT * 0.6 };
  }
  function placeAll() {
    for (const p of pieces) {
      if (p.placed) {
        p.x = board.x + p.c * s + s / 2;
        p.y = board.y + p.r * s + s / 2;
        p.rot = 0;
        p.h = 0;
      } else if (head.holding !== p) Object.assign(p, trayPos(p));
    }
  }

  /* ---------- the head and the phases, as today ---------- */
  const head = { x: axis(0, 3600, 24000), y: axis(0, 3600, 24000), down: 0, holding: null, rot: 0 };
  let phase = 'wait';
  let t = 0;
  let picks = 0;
  let scan = null;
  let target = null;
  let placedN = 0;
  let compares = 0;
  let returned = 0;
  let flip = 0;
  function start() {
    flipG.rotation.set(0, 0, 0);
    flipG.position.set(0, 0, 0);
    if (picturePlane) picturePlane.visible = false;
    cut();
    for (const p of pieces) makeMesh(p);
    placedN = picks = compares = returned = 0;
    flip = 0;
    head.holding = null;
    head.down = 0;
    phase = 'pick';
    t = 0;
    placeAll();
    tell('0 of 24 placed');
  }
  const read = (p) => p.edges.map((e, i) => `${['TOP', 'RIGHT', 'BOTTOM', 'LEFT'][i]} ${e.sign === 0 ? 'flat' : `${e.sign > 0 ? 'tab' : 'blank'} ${e.size.toFixed(2)}`}`).join(' · ');

  function step(dt) {
    t += dt;
    const next = order.find((p) => !p.placed);
    switch (phase) {
      case 'pick': {
        if (!next) {
          phase = 'flip';
          t = 0;
          readout.hidden = true;
          break;
        }
        const pick = picks === 0 ? next : (order.find((p) => !p.placed && candidates(p).fits.length === 1) ?? next);
        stepAxis(head.x, pick.x, dt);
        stepAxis(head.y, pick.y, dt);
        head.rot = pick.rot;
        if (head.x.p === pick.x && head.y.p === pick.y) {
          head.down = Math.min(1, head.down + dt * 12);
          if (head.down >= 1) {
            picks++;
            head.holding = pick;
            const c = candidates(pick);
            compares += c.compared;
            scan = { piece: pick, fits: c.fits, compared: c.compared, known: c.known };
            phase = 'scan';
            t = 0;
            cue.index();
          }
        }
        break;
      }
      case 'scan': {
        head.down = Math.max(0.35, head.down - dt * 10);
        readout.hidden = false;
        readout.textContent = `${read(scan.piece)} → ${scan.known ? `${scan.compared} edges compared, ${scan.fits.length} slot${scan.fits.length === 1 ? '' : 's'} fit` : 'nothing placed beside it yet: back on the pile'}`;
        if (t > 0.55) {
          if (scan.fits.length === 1) {
            target = scan.fits[0];
            phase = 'carry';
          } else {
            returned++;
            const p = scan.piece;
            order = [...order.filter((q) => q !== p), p];
            phase = 'back';
          }
          t = 0;
        }
        break;
      }
      case 'carry': {
        const tx = board.x + target.c * s + s / 2;
        const ty = board.y + target.r * s + s / 2;
        stepAxis(head.x, tx, dt);
        stepAxis(head.y, ty, dt);
        head.rot += (0 - head.rot) * Math.min(1, dt * 8); // turned square on the way
        if (head.x.p === tx && head.y.p === ty) {
          phase = 'place';
          t = 0;
        }
        break;
      }
      case 'place': {
        head.down = Math.min(1, head.down + dt * 12);
        if (head.down >= 1) {
          const p = head.holding;
          p.r = target.r;
          p.c = target.c;
          p.placed = true;
          placedN++;
          makeMesh(p);
          cue.pawl();
          tell(`${placedN} of ${COLS * ROWS} placed · ${compares} edges compared · ${returned} put back`);
          head.holding = null;
          target = null;
          scan = null;
          readout.hidden = true;
          phase = 'pick';
          t = 0;
          placeAll();
        }
        break;
      }
      case 'back': {
        head.down = Math.min(1, head.down + dt * 12);
        if (head.down >= 1) {
          head.holding = null;
          scan = null;
          readout.hidden = true;
          phase = 'pick';
          t = 0;
        }
        break;
      }
      case 'flip': {
        stepAxis(head.x, board.x + (s * COLS) / 2, dt);
        stepAxis(head.y, board.y - s * 1.2, dt);
        head.down = Math.max(0, head.down - dt * 4);
        flip = clamp((t - 0.5) / 1.4, 0, 1);
        if (flip >= 1) {
          phase = 'done';
          tell(`24 of 24 placed · ${compares} edges compared · ${returned} put back · face down the whole time`);
        }
        break;
      }
    }
  }

  /* ---------- the picture on the back, with the seams ---------- */
  const pic = new Image();
  pic.crossOrigin = 'anonymous';
  pic.src = pictureSrc;
  function makePicture() {
    if (picturePlane) flipG.remove(picturePlane);
    const bw = (s * COLS) / bay.S;
    const bh = (s * ROWS) / bay.S;
    const c = document.createElement('canvas');
    c.width = 1200;
    c.height = Math.round((1200 * ROWS) / COLS);
    const x = c.getContext('2d');
    if (pic.complete && pic.naturalWidth) {
      const ir = pic.naturalWidth / pic.naturalHeight;
      const br = c.width / c.height;
      const sw = ir > br ? pic.naturalHeight * br : pic.naturalWidth;
      const sh = ir > br ? pic.naturalHeight : pic.naturalWidth / br;
      x.drawImage(pic, (pic.naturalWidth - sw) / 2, (pic.naturalHeight - sh) / 2, sw, sh, 0, 0, c.width, c.height);
    } else {
      x.fillStyle = '#d9281e';
      x.fillRect(0, 0, c.width, c.height);
    }
    // the seams, as the 2D board draws them: turned over, the layout is mirrored
    const k = c.width / (s * COLS);
    x.strokeStyle = 'rgba(255,255,255,0.55)';
    x.lineWidth = 2;
    for (const p of pieces) {
      const cx = ((COLS - 1 - p.c) * s + s / 2) * k;
      const cy = (p.r * s + s / 2) * k;
      seam(x, cx, cy, s * k, [p.edges[0], { ...p.edges[3], at: -p.edges[3].at }, { ...p.edges[2], at: -p.edges[2].at }, { ...p.edges[1], at: -p.edges[1].at }]);
      x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    // it faces down under the board; turned over, it reads the right way round
    picturePlane = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }));
    picturePlane.rotation.x = Math.PI / 2;
    picturePlane.rotation.z = Math.PI; // turned in its own plane, so it reads the right way once the board is over
    picturePlane.position.set(lx(board.x + (s * COLS) / 2), -0.0015, lz(board.y + (s * ROWS) / 2));
    flipG.add(picturePlane);
  }

  /* ---------- drawing ---------- */
  function pose() {
    for (const p of pieces) {
      if (!p.mesh) continue;
      if (head.holding === p) continue;
      p.mesh.position.set(lx(p.x), p.h, lz(p.y));
      p.mesh.rotation.y = p.rot;
    }
    const hx = lx(head.x.p);
    const hz = lz(head.y.p);
    gantry.beam.position.z = hz;
    gantry.car.position.x = hx;
    const lift = 0.05 * (1 - head.down) + 0.0;
    gantry.z.position.y = lift - 0.005;
    gantry.z.position.z = -0.03;
    gantry.z.rotation.y = 0;
    if (head.holding) {
      const p = head.holding;
      p.mesh.position.set(hx, lift + PT * 0.2, hz);
      p.mesh.rotation.y = head.rot;
      p.mesh.material = phase === 'scan' ? whiteHi : white;
    }
    const scanning = phase === 'scan';
    gantry.ring.material = scanning ? ringOn : ringOff;
    gantry.laser.visible = scanning;
    if (scanning) {
      const k = (t / 0.55) % 1;
      const size = s / bay.S;
      gantry.laser.scale.x = size * 1.2;
      gantry.laser.position.set(hx, lift + PT * 1.3, hz - size * 0.6 + size * 1.2 * k);
    }
    // the flip: the finished board lifts, turns over about its long axis and settles picture up
    if (flip > 0) {
      if (!picturePlane) makePicture();
      picturePlane.visible = true;
      const cx = lx(board.x + (s * COLS) / 2);
      const cz = lz(board.y + (s * ROWS) / 2);
      const k = flip * flip * (3 - 2 * flip);
      const liftB = Math.sin(Math.PI * k) * 0.12 + k * (PT + 0.005); // turned over, it rests on the fence's top, picture up
      flipG.position.set(cx, liftB, cz);
      flipG.rotation.z = Math.PI * k;
      for (const p of pieces) if (p.placed) p.mesh.position.set(lx(p.x) - cx, PT * 0 + (k > 0.5 ? 0 : 0), lz(p.y) - cz);
      picturePlane.position.set(0, -0.0015, 0); // far enough under the pieces' faces not to fight them
    } else if (flipG.rotation.z !== 0 || flipG.position.x !== 0) {
      flipG.position.set(0, 0, 0);
      flipG.rotation.z = 0;
    }
  }

  bay.onResize(() => {
    if (!pieces.length) cut();
    build();
    if (picturePlane) makePicture();
  });
  let visibleT = 0;
  bay.tick((dt) => {
    if (still) {
      if (phase !== 'done') {
        pieces.forEach((p) => {
          p.placed = true;
          makeMesh(p);
        });
        placeAll();
        flip = 1;
        phase = 'done';
        pose();
        return true;
      }
      return false;
    }
    if (phase === 'wait') {
      visibleT += dt;
      if (visibleT > 0.6) start();
      pose();
      return true;
    }
    if (phase === 'done') return false;
    step(Math.min(dt, 0.034));
    pose();
    return true;
  });
  window.__jigsawLook = {
    state: () => ({ phase, placedN, returned, compares, flip: +flip.toFixed(2) }),
    finish: () => {
      // debug: every piece in its slot, then the flip
      for (const p of pieces) {
        p.placed = true;
        makeMesh(p);
      }
      head.holding = null;
      readout.hidden = true;
      placedN = 24;
      placeAll();
      phase = 'flip';
      t = 0;
    },
  };
  return { reset: () => start() };
}
