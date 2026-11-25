// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The Ideas page's title as a real split-flap board, hung on two steel cables in the C3 workshop. Every
 * letter is a module: a black housing, a hinge pin, and a wheel of 43 printed flaps driven by its own
 * stepper. A step lets the upper flap go: it falls forward over the hinge, showing the next letter's
 * lower half on its back, and lands on the lower stack with a small bounce, so a title arrives the way a
 * departures board does, each letter settling in its own time (today's timings: 62 to 86 ms a flap).
 * The board is a fixed grid, so the gaps between words and the end of a short line are blank modules,
 * and they spin too. The h1 stays in the page as the text and the click targets: tap a letter and its
 * wheel goes round once. */
import './flap-look.css';
import { mountBay } from './bay';
import { clamp } from '../lib/motor';
import { cue } from '../lib/sound';

const ALPHABET = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?’-';
const L = ALPHABET.length;
const COLS = 8;
const ROWS = 6;
const CW = 128;
const CH = 192;
let lastFlap = 0;

export function mountFlapLook({ section, host }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* ---------- the DOM: today's cells, laid out on the board's grid (a word gap is exactly one module) ---------- */
  const text = (host.textContent ?? '').replace(/\s+/g, ' ').trim().toUpperCase();
  host.setAttribute('aria-label', text);
  host.textContent = '';
  host.classList.add('flap3d');
  const letters = []; // one wheel per letter of the title
  text.split(' ').forEach((word, wi, words) => {
    const w = document.createElement('span');
    w.className = 'flap__word';
    for (const ch of word) {
      const cell = document.createElement('span');
      cell.className = 'flap';
      const face = document.createElement('span');
      face.className = 'flap__char';
      face.textContent = ch;
      cell.appendChild(face);
      w.appendChild(cell);
      const wheel = makeWheel(Math.max(0, ALPHABET.indexOf(ch)), 62 + (letters.length % 5) * 6);
      wheel.el = cell;
      cell.addEventListener('click', () => spin(wheel, L)); // once round, back to its own letter
      letters.push(wheel);
    }
    host.appendChild(w);
    if (wi < words.length - 1) {
      const gap = document.createElement('span');
      gap.className = 'flap__gap';
      gap.textContent = ' ';
      host.appendChild(gap);
    }
  });
  const tag = document.createElement('p');
  tag.className = 'tag flap3d__tag';
  tag.textContent = 'Tap a letter';
  section.append(tag);

  /* ---------- the room: framed so a module is about 20 cm wide on a desktop, 13 cm on a phone ---------- */
  const bay = mountBay(section, {
    viewH: (w, h) => {
      const cell = (parseFloat(getComputedStyle(host).fontSize) || 100) * 0.72;
      return clamp((h * (w >= 1024 ? 0.2 : 0.13)) / cell, 2.2, 4.6);
    },
  });
  const { THREE, scene, M, part, cyl, rbox, X, Y } = bay;

  /* ---------- the flaps: one atlas of 43 printed characters, each flap half a cell of it ---------- */
  const atlasCv = document.createElement('canvas');
  atlasCv.width = COLS * CW;
  atlasCv.height = ROWS * CH;
  const atlas = new THREE.CanvasTexture(atlasCv);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 4;
  const paintAtlas = () => {
    const x = atlasCv.getContext('2d');
    x.fillStyle = '#18191c';
    x.fillRect(0, 0, atlasCv.width, atlasCv.height);
    x.fillStyle = '#eeede8';
    x.textAlign = 'center';
    x.font = '400 176px "Saira Stencil One", "Chivo", sans-serif';
    for (let i = 0; i < L; i++) {
      const cx = (i % COLS) * CW + CW / 2;
      const cy = Math.floor(i / COLS) * CH + CH / 2;
      // a faint print line where the flaps part, as on a real board
      x.fillStyle = '#0d0e10';
      x.fillRect(cx - CW / 2, cy - 1, CW, 2);
      x.fillStyle = '#eeede8';
      const ch = ALPHABET[i];
      if (ch === ' ') continue;
      const m = x.measureText(ch);
      x.fillText(ch, cx, cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    }
    atlas.needsUpdate = true;
    bay.dirty();
  };
  paintAtlas();
  document.fonts?.load('400 100px "Saira Stencil One"').then(paintAtlas, () => {});
  // u0, u1 and the cell's top, middle and bottom in v (the canvas is flipped on upload)
  const cellUV = (i) => {
    const c = i % COLS;
    const r = Math.floor(i / COLS);
    const inset = 0.5;
    return {
      u0: (c * CW + inset) / atlasCv.width,
      u1: ((c + 1) * CW - inset) / atlasCv.width,
      vt: 1 - (r * CH + inset) / atlasCv.height,
      vm: 1 - (r * CH + CH / 2) / atlasCv.height,
      vb: 1 - ((r + 1) * CH - inset) / atlasCv.height,
    };
  };
  const show = (mesh, i, half) => {
    const q = cellUV(i);
    const [v1, v0] = half === 'top' ? [q.vt, q.vm] : [q.vm, q.vb];
    const uv = mesh.geometry.attributes.uv;
    uv.array.set([q.u0, v1, q.u1, v1, q.u0, v0, q.u1, v0]);
    uv.needsUpdate = true;
  };

  const flapMat = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.38, metalness: 0 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.6 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x2a2b2f, metalness: 0.55, roughness: 0.48 });
  const backMat = new THREE.MeshStandardMaterial({ color: 0x0f1012, roughness: 0.9 });
  const pinMat = new THREE.MeshStandardMaterial({ color: 0x55585e, metalness: 0.9, roughness: 0.35 });

  /* ---------- wheels: the steppers ---------- */
  function makeWheel(target, period) {
    return { target, at: target, period, left: 0, acc: 0, el: null, mod: null, fall: null };
  }
  const blanks = new Map(); // the blank modules, by row and column, kept across a rebuild
  const wheels = () => [...letters, ...blanks.values()];
  function spin(wheel, steps) {
    if (still) return;
    wheel.left = steps;
    wheel.acc = 0;
  }
  function run() {
    if (still) return;
    letters.forEach((wheel) => {
      // each wheel starts somewhere else and steps at its own rate, like a board with worn motors (today's rule)
      wheel.at = (wheel.target + 8 + Math.floor(Math.random() * (L - 10))) % L;
      rest(wheel);
      spin(wheel, (wheel.target - wheel.at + L) % L);
    });
    for (const wheel of blanks.values()) {
      // the blanks start a few flaps off, so they settle before the letters do
      wheel.at = L - 4 - Math.floor(Math.random() * 11);
      rest(wheel);
      spin(wheel, (wheel.target - wheel.at + L) % L);
    }
    bay.dirty();
  }
  // show a wheel's letter with nothing falling
  function rest(wheel) {
    const m = wheel.mod;
    wheel.fall = null;
    if (!m) return;
    show(m.up, wheel.at, 'top');
    show(m.down, wheel.at, 'bottom');
    show(m.front, wheel.at, 'top');
    m.leaf.rotation.x = 0;
  }
  function step(wheel) {
    const from = wheel.at;
    const to = (from + 1) % L;
    wheel.at = to;
    wheel.left--;
    const now = performance.now();
    if (now - lastFlap > 45) {
      lastFlap = now;
      cue.flap();
    }
    const m = wheel.mod;
    if (!m) return;
    if (wheel.fall) show(m.down, from, 'bottom'); // the last flap had not landed yet: it has now
    // the upper flap carrying the old letter's top falls; behind it the new top shows, on its back the new bottom
    show(m.up, to, 'top');
    show(m.front, from, 'top');
    show(m.back, to, 'bottom');
    wheel.fall = { t: 0, dur: wheel.period * 0.00078, to };
  }

  /* ---------- the board: built from the cells' layout boxes, rebuilt on resize ---------- */
  const board = new THREE.Group();
  scene.add(board);
  const own = [];
  function build() {
    for (const g of own) g.dispose();
    own.length = 0;
    board.clear();
    const S = bay.S;
    const rs = letters.map((wh) => ({ wh, r: bay.rect(wh.el) }));
    if (!rs.length || !rs[0].r.w) return;
    const cw = rs[0].r.w;
    const chh = rs[0].r.h;
    const pitch = (cw * 0.755) / 0.72;
    const left = Math.min(...rs.map((o) => o.r.x));
    const right = Math.max(...rs.map((o) => o.r.x + o.r.w));
    const cols = Math.round((right - left - cw) / pitch) + 1;
    const rowsY = [...new Set(rs.map((o) => Math.round(o.r.y)))].sort((a, b) => a - b);
    const mw = cw / S;
    const mh = chh / S;
    const dep = mw * 0.7;
    const lw = mw * 0.86;
    const g = mh * 0.028;
    const lh = (mh * 0.9 - g) / 2;
    const yc = g / 2 + lh / 2;
    const plane = () => {
      const p = new THREE.PlaneGeometry(lw, lh);
      own.push(p);
      return p;
    };
    const used = new Set();
    rowsY.forEach((ry, ri) => {
      for (let k = 0; k < cols; k++) {
        const sx = left + k * pitch;
        const hit = rs.find((o) => Math.abs(Math.round(o.r.y) - ry) < 2 && Math.abs(o.r.x - sx) < pitch / 2);
        let wheel = hit?.wh;
        if (!wheel) {
          const key = `${ri}:${k}`;
          used.add(key);
          wheel = blanks.get(key) ?? makeWheel(0, 64 + ((ri * cols + k) % 5) * 6);
          blanks.set(key, wheel);
        }
        const mod = new THREE.Group();
        mod.position.set(X(sx + cw / 2), Y(ry + chh / 2), 0);
        board.add(mod);
        // the housing, its face just behind the flaps
        const hg = rbox(mw * 0.97, mh * 0.97, dep, mw * 0.03);
        own.push(hg);
        part(hg, housingMat, 0, 0, -dep / 2, mod); // solid, so no light leaks through the hinge gaps into its shadow
        const up = part(plane(), flapMat, 0, yc, 0.002, mod);
        const down = part(plane(), flapMat, 0, -yc, 0.002, mod);
        up.castShadow = down.castShadow = false;
        // the falling flap turns on the hinge between the halves; its back carries the next letter's bottom
        const leaf = new THREE.Group();
        leaf.position.z = 0.005;
        mod.add(leaf);
        const front = part(plane(), flapMat, 0, yc, 0.0008, leaf);
        own.push(part(new THREE.BoxGeometry(lw, lh, 0.0014), edgeMat, 0, yc, 0, leaf).geometry);
        const back = part(plane(), flapMat, 0, yc, -0.0008, leaf);
        back.rotation.x = Math.PI;
        front.receiveShadow = back.receiveShadow = false;
        // the hinge pin's ends, either side of the flaps
        for (const s of [-1, 1]) {
          const pin = part(cyl(mh * 0.011, mw * 0.035, 10), pinMat, s * (lw / 2 + mw * 0.02), 0, 0.004, mod, false);
          pin.rotation.z = Math.PI / 2;
          own.push(pin.geometry);
        }
        wheel.mod = { up, down, leaf, front, back };
        show(up, wheel.at, 'top');
        show(down, wheel.at, 'bottom');
        show(front, wheel.at, 'top');
        show(back, wheel.at, 'bottom');
        wheel.fall = null;
      }
    });
    for (const key of [...blanks.keys()]) if (!used.has(key)) blanks.delete(key);

    // the cabinet: a back panel, a black anodised frame, two eye bolts and the cables it hangs from
    const pad = Math.max(8, Math.min(chh * 0.26, left - 6)); // the frame stays on screen at the margin
    const top = rowsY[0] - pad;
    const bot = rowsY[rowsY.length - 1] + chh + pad;
    const x0 = left - pad;
    const x1 = left + (cols - 1) * pitch + cw + pad;
    const W = (x1 - x0) / S;
    const H = (bot - top) / S;
    const T = pad / S;
    const cx = X((x0 + x1) / 2);
    const cy = Y((top + bot) / 2);
    const back = part(new THREE.PlaneGeometry(W - T, H - T), backMat, cx, cy, -dep * 0.98);
    own.push(back.geometry);
    const frame = [
      [cx, cy + H / 2 - T / 2, W, T],
      [cx, cy - H / 2 + T / 2, W, T],
      [cx - W / 2 + T / 2, cy, T, H - 2 * T],
      [cx + W / 2 - T / 2, cy, T, H - 2 * T],
    ];
    for (const [x, y, w, h] of frame) {
      const geo = rbox(w, h, dep * 1.35, Math.min(w, h) * 0.12);
      own.push(geo);
      part(geo, M.black, x, y, -dep * 0.98 + (dep * 1.35) / 2 - 0.004, board);
    }
    for (const s of [-1, 1]) {
      const ex = cx + s * W * 0.32;
      const eyeR = Math.max(0.018, T * 0.35);
      const eye = part(new THREE.TorusGeometry(eyeR, eyeR * 0.22, 8, 20), M.steel, ex, cy + H / 2 + eyeR * 1.1, -dep * 0.3, board);
      own.push(eye.geometry);
      const len = bay.VIEW_H + 1 - (cy + H / 2 + eyeR * 2.1);
      const cable = part(cyl(0.0022, len, 6), M.steel, ex, cy + H / 2 + eyeR * 2.1 + len / 2, -dep * 0.3, board);
      own.push(cable.geometry);
    }
    // the placard is riveted to the frame's top bar when the bar is tall enough, above the board when not
    const th = tag.offsetHeight || 28;
    tag.style.left = `${x1 - pad - tag.offsetWidth}px`;
    tag.style.top = `${pad >= th + 4 ? top + (pad - th) / 2 : top - th - 8}px`;
    bay.dirty();
  }
  bay.onResize(build);
  if (document.fonts?.ready) document.fonts.ready.then(build);

  /* ---------- motion ---------- */
  bay.tick((dt) => {
    let moved = false;
    for (const wheel of wheels()) {
      if (wheel.left > 0) {
        wheel.acc += dt * 1000;
        while (wheel.left > 0 && wheel.acc >= wheel.period) {
          wheel.acc -= wheel.period;
          step(wheel);
        }
        moved = true;
      }
      const f = wheel.fall;
      if (!f || !wheel.mod) continue;
      moved = true;
      f.t += dt;
      const p = f.t / f.dur;
      const leaf = wheel.mod.leaf;
      if (p < 1) leaf.rotation.x = Math.PI * p * p; // it falls, gaining speed
      else if (p < 1.9) {
        // it lands on the stack: the new bottom is down, and the flap bounces once
        if (!f.landed) {
          f.landed = true;
          show(wheel.mod.down, f.to, 'bottom');
        }
        const q = (p - 1) / 0.9;
        leaf.rotation.x = Math.PI - 0.16 * Math.sin(Math.PI * q) * (1 - q);
      } else {
        // the fallen flap is now part of the lower stack; the next flap up is the one we see
        show(wheel.mod.down, f.to, 'bottom');
        show(wheel.mod.front, wheel.at, 'top');
        leaf.rotation.x = 0;
        wheel.fall = null;
      }
    }
    return moved;
  });

  run();
  const handle = { run };
  window.__flapLook = {
    run,
    state: () => ({ modules: wheels().length, blanks: blanks.size, moving: wheels().filter((w) => w.left > 0 || w.fall).length, shown: letters.map((w) => ALPHABET[w.at]).join('') }),
  };
  return handle;
}
