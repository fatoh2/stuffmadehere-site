// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * Parts drawers in the C3 look: a plan chest on the shop floor, seen from above as you stand at it.
 * Six shallow steel drawers; the DOM fronts sit in each drawer's card holder. Pull one (click, or drag
 * the front toward you) and it runs out on ball-bearing slides toward the viewer, hits the end stop with
 * a small bounce, and the videos lie inside as prints. Push it back and the soft-close damper takes the
 * last few centimetres. One drawer at a time: opening another first closes the open one (an interlock).
 * A drawer that is out covers the drawers below it, as a real one does.
 *
 * The camera looks straight ahead from above with its lens shifted down (an architectural camera), so
 * the chest's face stays a true rectangle: a point on the face plane z = 0 lands on its own section px.
 * Something pulled out by p is the face scaled by L / (L - p) about the camera's axis, which is how the
 * DOM fronts follow their drawers. World units are CSS px at the face, about a millimetre. */
import * as THREE from 'https://esm.sh/three@0.170.0';
import { rbox, brushedMap, grain, loadHDR, ready3d, SHOP_ROT, PHONE, GPU_DPR, SHADOW } from './hoop-looks';
import { cue } from '../lib/sound';

const DEG = Math.PI / 180;
const VMAX = 2400; // slide speed, px/s
const ACC = 11000;
const SOFT = 90; // the soft-close damper takes over inside this
const SPEC = {
  // a long lens: less lean on the prints' lettering at the chest's ends
  // at most 6 across, so a big drawer's captions stay the size of the others' (16 used to go 8 across)
  wide: { L: 4500, theta: 40, gap: 14, cap: 0.42, font: 34, plinth: 70, top: 22, cols: (n) => (n <= 5 ? 5 : 6) },
  // a phone lays the big drawers 3 across, so 16 videos come to about a screen and the chest is less deep
  narrow: { L: 5000, theta: 44, gap: 10, cap: 0.52, font: 38, plinth: 44, top: 14, cols: (n) => (n <= 1 ? 1 : n <= 8 ? 2 : 3) },
};

export function mountDrawersLook(o) {
  const section = o.section;
  const cabinet = o.cabinet;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  section.classList.add('proto-bay');
  const canvas = document.createElement('canvas');
  canvas.className = 'bay';
  canvas.setAttribute('aria-hidden', 'true');
  section.prepend(canvas);
  const basePad = parseFloat(getComputedStyle(section).paddingBottom) || 0;
  const font = getComputedStyle(document.body).fontFamily;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !PHONE });
  renderer.setPixelRatio(GPU_DPR);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0xd6d2c6);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xd6d2c6, 6000, 16000);
  loadHDR('workshop').then((tex) => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(tex).texture;
    scene.environmentRotation.y = -SHOP_ROT + Math.PI;
    scene.environmentIntensity = 0.85;
    tex.dispose();
    pm.dispose();
    dirty = true;
  });
  const key = new THREE.DirectionalLight(0xfff4e6, 2.0);
  const KEY = new THREE.Vector3(-0.42, 0.82, 0.4).normalize();
  key.castShadow = true;
  key.shadow.mapSize.set(SHADOW, SHADOW);
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 1.2;
  scene.add(key, key.target);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8d8c88, 0.35));

  const brushed = brushedMap();
  const M = {
    paint: new THREE.MeshStandardMaterial({ color: 0x4b5157, metalness: 0.25, roughness: 0.52 }), // graphite powder coat
    inner: new THREE.MeshStandardMaterial({ color: 0x24272b, metalness: 0.2, roughness: 0.8 }),
    top: new THREE.MeshStandardMaterial({ color: 0xd9d7d0, roughness: 0.82, map: grain(0.025) }), // linoleum work top
    edge: new THREE.MeshPhysicalMaterial({ color: 0xcdd0d4, metalness: 1, roughness: 1, roughnessMap: brushed, anisotropy: 0.6 }),
    alu: new THREE.MeshPhysicalMaterial({ color: 0xd2d5d9, metalness: 1, roughness: 1, roughnessMap: brushed, anisotropy: 0.7 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xe4e6e9, metalness: 1, roughness: 0.18 }),
    card: new THREE.MeshStandardMaterial({ color: 0xf3f1ea, roughness: 0.9 }),
    felt: new THREE.MeshStandardMaterial({ color: 0x33363b, roughness: 0.95 }),
    box: new THREE.MeshStandardMaterial({ color: 0x9da2a8, metalness: 0.6, roughness: 0.45 }), // galvanised drawer box
    slide: new THREE.MeshStandardMaterial({ color: 0xbfc3c8, metalness: 1, roughness: 0.32 }),
    floor: new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.86, map: grain(0.03) }),
    kick: new THREE.MeshStandardMaterial({ color: 0x1c1e21, metalness: 0.3, roughness: 0.6 }),
    mark: new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.5 }),
  };
  M.floor.map.repeat.set(30, 30);
  const part = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const slab = (x0, x1, y0, y1, z0, z1, mat, parent, r = 1.5) => part(rbox(x1 - x0, y1 - y0, z1 - z0, r), mat, (x0 + x1) / 2, -(y0 + y1) / 2, (z0 + z1) / 2, parent);

  /* ---------- the DOM ---------- */
  const drawers = [...cabinet.querySelectorAll('.drawer')].map((root, i) => ({
    i,
    root,
    front: root.querySelector('.drawer__front'),
    bin: root.querySelector('.drawer__bin'),
    parts: [...root.querySelectorAll('.drawer__part')].map((a) => ({
      a,
      id: new URL(a.href).searchParams.get('v'),
      title: a.querySelector('.drawer__title')?.textContent ?? '',
      year: a.querySelector('.drawer__year')?.textContent ?? '',
      mesh: null,
      lift: 0,
      hover: false,
    })),
    p: 0,
    v: 0,
    want: false,
    hover: false,
    D: 300,
    g: null,
    mid: null,
    lay: null,
    r: null,
  }));

  /* ---------- prints: the thumbnail and its caption on photo paper ---------- */
  const texCache = new Map();
  function printTex(pt) {
    if (texCache.has(pt.id)) return texCache.get(pt.id);
    const W = 512;
    const H = Math.round(W * (0.5625 + S.cap));
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const draw = (img) => {
      const x = c.getContext('2d');
      x.fillStyle = '#f4f2ec';
      x.fillRect(0, 0, W, H);
      const iw = W - 24;
      const ih = iw * 0.5625;
      x.fillStyle = '#2a2c30';
      x.fillRect(12, 12, iw, ih);
      if (img) x.drawImage(img, 12, 12, iw, ih);
      x.fillStyle = '#15161a';
      x.font = `700 ${S.font}px ${font}`;
      x.textBaseline = 'top';
      // two lines at most, then an ellipsis
      const words = pt.title.split(' ');
      const lines = [];
      let line = '';
      for (const w of words) {
        const t2 = line ? `${line} ${w}` : w;
        if (x.measureText(t2).width > iw && line) {
          lines.push(line);
          line = w;
        } else line = t2;
      }
      lines.push(line);
      if (lines.length > 2) {
        let l2 = lines[1];
        while (x.measureText(`${l2}…`).width > iw && l2.length) l2 = l2.slice(0, -1);
        lines.length = 2;
        lines[1] = `${l2.trimEnd()}…`;
      }
      const lh = S.font * 1.2;
      let y = 12 + ih + S.font * 0.55;
      for (const l of lines) {
        x.fillText(l, 12, y);
        y += lh;
      }
      x.fillStyle = '#6b6f75';
      x.font = `500 ${Math.round(S.font * 0.85)}px ${font}`;
      x.fillText(pt.year, 12, y + S.font * 0.15);
      t.needsUpdate = true;
      dirty = true;
    };
    draw(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => draw(img);
    img.src = `https://i.ytimg.com/vi/${pt.id}/mqdefault.jpg`;
    texCache.set(pt.id, t);
    return t;
  }
  function makePrints(d) {
    const L2 = d.lay;
    d.parts.forEach((pt, k) => {
      if (pt.mesh) return;
      const mat = new THREE.MeshStandardMaterial({ map: printTex(pt), roughness: 0.55 });
      const geo = new THREE.PlaneGeometry(L2.w, L2.pd).rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      const c = k % L2.cols;
      const rr = L2.rows - 1 - Math.floor(k / L2.cols); // the first videos sit at the back, so they read first
      m.position.set(L2.ix0 + L2.gap + c * (L2.w + L2.gap) + L2.w / 2, L2.floorY + 0.7, L2.z0 - L2.gap - rr * (L2.pd + L2.gap) - L2.pd / 2);
      m.rotation.y = ((k * 7919) % 13) / 13 * 0.03 - 0.015; // laid in by hand
      d.g.add(m);
      pt.mesh = m;
      pt.base = m.position.clone();
    });
  }

  /* ---------- the chest, built from the DOM's measurements ---------- */
  let S = SPEC.wide;
  let cw = 1;
  let ch = 1;
  let L = 3000;
  let px0 = 0;
  let py0 = 0;
  let C = null;
  let chest = null;
  let sig = '';
  let dirty = true;
  const cam = new THREE.PerspectiveCamera(30, 1, 50, 40000);

  function measure() {
    const sr = section.getBoundingClientRect();
    cw = Math.max(1, sr.width);
    ch = Math.max(1, sr.height);
    const cr = cabinet.getBoundingClientRect();
    S = cw < 768 ? SPEC.narrow : SPEC.wide;
    C = { x0: cr.left - sr.left, x1: cr.right - sr.left, y0: cr.top - sr.top, y1: cr.bottom - sr.top };
    for (const d of drawers) {
      const r = d.root.getBoundingClientRect();
      d.r = { x0: r.left - sr.left, x1: r.right - sr.left, y0: r.top - sr.top, y1: r.bottom - sr.top };
    }
    L = S.L;
    px0 = (C.x0 + C.x1) / 2;
    py0 = (C.y0 + C.y1) / 2 - L * Math.tan(S.theta * DEG);
    const s2 = [cw, C.x0, C.x1, C.y0, C.y1, ...drawers.map((d) => d.r.y0)].map((v) => Math.round(v)).join(',');
    if (s2 !== sig) {
      sig = s2;
      build();
    }
    placeCamera();
    // resizing the canvas clears it: draw now, not on the next frame, or the chest blinks out (once its shaders are built)
    apply();
    if (ready3d(renderer, scene, cam)) renderer.render(scene, cam);
    else dirty = true;
  }

  function placeCamera() {
    const fullW = cw;
    const fullH = 2 * (ch - py0);
    cam.fov = 2 * Math.atan(fullH / 2 / L) / DEG;
    cam.aspect = fullW / fullH;
    cam.position.set(px0, -py0, L);
    cam.setViewOffset(fullW, fullH, cw / 2 - px0, ch - 2 * py0, cw, ch);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    renderer.setSize(cw, ch, false);
    Object.assign(canvas.style, { width: `${cw}px`, height: `${ch}px` });
  }

  function build() {
    if (chest) {
      scene.remove(chest);
      chest.traverse((m) => m.geometry?.dispose());
      for (const d of drawers) for (const pt of d.parts) pt.mesh = null;
    }
    chest = new THREE.Group();
    scene.add(chest);
    const narrow = S === SPEC.narrow;
    // each drawer's prints: as many columns as keep it to two rows on a wide screen
    let maxD = 0;
    for (const d of drawers) {
      const fw = d.r.x1 - d.r.x0;
      const n = d.parts.length;
      const cols = Math.min(n, S.cols(n));
      const rows = Math.ceil(n / cols);
      const ix0 = d.r.x0 + 10;
      const iw = fw - 20;
      const w = Math.min((iw - S.gap * (S.cols(n) + 1)) / S.cols(n), narrow ? 999 : 260);
      const pd = w * (0.5625 + S.cap);
      d.lay = { cols, rows, w, pd, gap: S.gap, ix0, z0: -22, floorY: -(d.r.y1 - 7) };
      d.D = rows * (pd + S.gap) + S.gap + 40;
      maxD = Math.max(maxD, d.D);
    }
    const depth = maxD + 140;
    const first = drawers[0].r;
    const last = drawers[drawers.length - 1].r;
    const sideL = first.x0 - C.x0;
    const sideR = C.x1 - first.x1;
    // carcass: sides, the frame above and below the drawers, runners between them, a back
    slab(C.x0, C.x0 + sideL, C.y0, C.y1, -depth, 0, M.paint, chest);
    slab(C.x1 - sideR, C.x1, C.y0, C.y1, -depth, 0, M.paint, chest);
    slab(C.x0 + sideL - 1, C.x1 - sideR + 1, C.y0, first.y0, -depth, 0, M.paint, chest, 1);
    slab(C.x0 + sideL - 1, C.x1 - sideR + 1, last.y1, C.y1, -depth, 0, M.paint, chest, 1);
    for (let i = 0; i < drawers.length - 1; i++) slab(C.x0 + sideL - 1, C.x1 - sideR + 1, drawers[i].r.y1, drawers[i + 1].r.y0, -depth, -1, M.inner, chest, 0.5);
    slab(C.x0, C.x1, C.y0, C.y1, -depth - 12, -depth, M.inner, chest, 1);
    // the work top: linoleum on a slab, an aluminium edge strip along the front
    slab(C.x0 - 10, C.x1 + 10, C.y0 - S.top, C.y0, -depth - 24, 12, M.top, chest, 2);
    slab(C.x0 - 10.5, C.x1 + 10.5, C.y0 - S.top - 0.5, C.y0 + 0.5, 10, 13, M.kick, chest, 1); // a black rubber edge
    // plinth: a recessed black kick plate on the floor
    slab(C.x0 + 24, C.x1 - 24, C.y1, C.y1 + S.plinth, -depth + 30, -36, M.kick, chest, 1);
    const floorY = C.y1 + S.plinth;
    const floor = part(new THREE.PlaneGeometry(60000, 60000), M.floor, px0, -floorY, 0, chest);
    floor.rotation.x = -Math.PI / 2;
    floor.castShadow = false;
    // on a phone the chest stands against the shop wall: only the front of its top shows, and the heading is on the wall
    if (narrow) part(new THREE.PlaneGeometry(60000, 60000), M.floor, px0, -floorY + 30000, -95, chest).castShadow = false;

    for (const d of drawers) {
      const r = d.r;
      const fw = r.x1 - r.x0;
      const fh = r.y1 - r.y0;
      const g = new THREE.Group();
      chest.add(g);
      d.g = g;
      // the front: pressed steel, a chrome card holder (the DOM text sits on its card), a bar pull
      slab(r.x0, r.x1, r.y0, r.y1, -18, 0, M.paint, g, 2.5);
      const cy0 = r.y0 + (narrow ? 5 : 6);
      const cy1 = r.y1 - (narrow ? 16 : 20);
      slab(r.x0 + 10, r.x1 - 10, cy0, cy1, 0, 0.6, M.card, g, 0.2);
      for (const [x0, x1, y0, y1] of [
        [r.x0 + 8, r.x1 - 8, cy0 - 2, cy0 + 0.5],
        [r.x0 + 8, r.x1 - 8, cy1 - 0.5, cy1 + 2],
        [r.x0 + 8, r.x0 + 10.5, cy0 - 2, cy1 + 2],
        [r.x1 - 10.5, r.x1 - 8, cy0 - 2, cy1 + 2],
      ])
        slab(x0, x1, y0, y1, 0, 1.6, M.chrome, g, 0.4);
      const hy = -(r.y1 - (narrow ? 8 : 10));
      const hw = Math.min(fw * 0.32, 260);
      const cx = (r.x0 + r.x1) / 2;
      const bar = part(new THREE.CylinderGeometry(3.2, 3.2, hw, 20).rotateZ(Math.PI / 2), M.alu, cx, hy, narrow ? 9 : 12, g);
      for (const s of [-1, 1]) part(new THREE.CylinderGeometry(2.4, 2.8, narrow ? 9 : 12, 14).rotateX(Math.PI / 2), M.alu, cx + s * (hw / 2 - 6), hy, narrow ? 4.5 : 6, g);
      bar.userData.pull = true;
      // the drawer box behind it: galvanised walls, a felt floor, slides on both sides
      const bd = depth - 40;
      const by0 = r.y0 + 5;
      const by1 = r.y1 - 3;
      slab(r.x0 + 4, r.x0 + 8, by0, by1, -18 - bd, -18, M.box, g, 0.6);
      slab(r.x1 - 8, r.x1 - 4, by0, by1, -18 - bd, -18, M.box, g, 0.6);
      slab(r.x0 + 4, r.x1 - 4, by0, by1, -22 - bd, -18 - bd, M.box, g, 0.6);
      slab(r.x0 + 8, r.x1 - 8, by1 - 4, by1 - 2, -18 - bd, -18, M.felt, g, 0.3);
      for (const x of [r.x0 + 2.5, r.x1 - 2.5]) slab(x - 1, x + 1, by0 + 4, by0 + 12, -18 - bd * 0.9, -22, M.slide, g, 0.3);
      // the slide's middle member runs out at half the drawer's travel
      const mid = new THREE.Group();
      chest.add(mid);
      for (const x of [r.x0 + 0.8, r.x1 - 0.8]) slab(x - 0.8, x + 0.8, by0 + 3, by0 + 13, -bd * 0.85 - 30, -30, M.slide, mid, 0.3);
      d.mid = mid;
      d.lay.floorY = -(by1 - 4); // the felt's top face
      if (d.p > 0 || d.want) makePrints(d);
    }
    // light and shadow frustum around the chest
    const cx = px0;
    const cyW = -(C.y0 + C.y1) / 2;
    key.target.position.set(cx, cyW, -depth / 2);
    key.position.copy(key.target.position).addScaledVector(KEY, 4000);
    const ext = Math.max(C.x1 - C.x0, C.y1 - C.y0 + maxD) / 2 + 600;
    Object.assign(key.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1000, far: 9000 });
    key.shadow.camera.updateProjectionMatrix();
    dirty = true;
  }

  /* ---------- projection helpers ---------- */
  const _v = new THREE.Vector3();
  const proj = (x, y, z) => {
    _v.set(x, y, z).project(cam);
    return [((_v.x + 1) / 2) * cw, ((1 - _v.y) / 2) * ch];
  };
  const scaleAt = (p) => L / (L - p);

  /* ---------- opening, closing, the interlock ---------- */
  let pending = null;
  let padFor = null;
  function request(d) {
    const open = drawers.find((x) => x.want && x !== d);
    if (d.want) {
      close(d);
      return;
    }
    if (open) {
      close(open);
      pending = d;
      return;
    }
    openDrawer(d);
  }
  function openDrawer(d) {
    d.want = true;
    d.front.setAttribute('aria-expanded', 'true');
    d.root.classList.add('is-open');
    d.bin.hidden = false;
    makePrints(d);
    // room below the chest for the drawer to run out into, then bring it into view
    const s = scaleAt(d.D);
    const bottom = py0 + (d.r.y1 - py0) * s + 90;
    const need = bottom - (ch - (parseFloat(section.style.paddingBottom || '0') ? parseFloat(section.style.paddingBottom) - basePad : 0));
    padFor = d;
    section.style.paddingBottom = need > 0 ? `${basePad + need}px` : '';
    showClose();
    requestAnimationFrame(() => {
      const top = section.getBoundingClientRect().top + scrollY;
      const want = top + bottom - innerHeight + 20;
      const frontTop = top + d.r.y0 - 90;
      // only when its front would end off the screen: the whole drawer if it fits on the screen, else from where it
      // comes out of the chest; and clear of the servo's catch range round the section's notch (0.35 of a screen),
      // or its plunger pulls the page back up 1.5 s later
      if (top + bottom - 70 > scrollY + innerHeight) {
        const t = bottom - (d.r.y0 - 90) <= innerHeight ? want : frontTop;
        o.scrollTo(t > top && t < top + innerHeight * 0.36 ? top + innerHeight * 0.36 : t);
      }
    });
    if (still) d.p = d.D;
  }
  function close(d) {
    d.want = false;
    // follow the drawer back to the chest, so the room it leaves can go without the page jumping
    const top = section.getBoundingClientRect().top + scrollY;
    if (!pending && scrollY > top + 4) o.scrollTo(top);
    d.front.setAttribute('aria-expanded', 'false');
    d.root.classList.remove('is-open');
    if (still) d.p = 0;
    showClose();
  }
  function closed(d) {
    d.bin.hidden = true;
    if (padFor === d) {
      section.style.paddingBottom = '';
      padFor = null;
    }
    if (pending) {
      const n = pending;
      pending = null;
      openDrawer(n);
    }
  }

  for (const d of drawers) {
    d.bin.hidden = true;
    d.front.addEventListener('click', (e) => {
      if (d.dragged) {
        d.dragged = false;
        return;
      }
      request(d);
      cue.index();
    });
    d.front.addEventListener('pointerenter', () => (d.hover = true));
    d.front.addEventListener('pointerleave', () => (d.hover = false));
    // pull it by hand: the front stays under the pointer, and lets go with the pointer's speed
    if (fine) {
      d.front.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || drawers.some((x) => x !== d && (x.want || x.p > 1))) return;
        const g = py0 + (e.clientY - section.getBoundingClientRect().top - py0) / scaleAt(d.p);
        d.drag = { y0: e.clientY, g, moved: false, hist: [] };
        d.front.setPointerCapture(e.pointerId);
      });
      d.front.addEventListener('pointermove', (e) => {
        const dr = d.drag;
        if (!dr) return;
        if (!dr.moved && Math.abs(e.clientY - dr.y0) < 6) return;
        if (!dr.moved) {
          dr.moved = true;
          d.bin.hidden = false;
          makePrints(d);
        }
        const y = e.clientY - section.getBoundingClientRect().top;
        let p = L * (1 - (dr.g - py0) / Math.max(1, y - py0));
        if (p > d.D) p = d.D + (p - d.D) * 0.25; // the end stop gives a little
        d.p = Math.max(0, p);
        const now = performance.now();
        dr.hist.push([now, d.p]);
        while (dr.hist.length > 2 && now - dr.hist[0][0] > 90) dr.hist.shift();
        dirty = true;
      });
      const up = () => {
        const dr = d.drag;
        if (!dr) return;
        d.drag = null;
        if (!dr.moved) return;
        d.dragged = true;
        const [a, b] = [dr.hist[0], dr.hist[dr.hist.length - 1]];
        d.v = a && b && b[0] > a[0] ? ((b[1] - a[1]) / (b[0] - a[0])) * 1000 : 0;
        const open = d.v > 300 || (d.v > -300 && d.p > d.D * 0.4);
        if (open && !d.want) openDrawer(d);
        else if (!open && d.want) close(d);
        else if (!open) d.v = Math.min(d.v, 0);
      };
      d.front.addEventListener('pointerup', up);
      d.front.addEventListener('pointercancel', up);
    }
    for (const pt of d.parts) {
      const on = (v) => () => {
        pt.hover = v;
        dirty = true;
      };
      pt.a.addEventListener('pointerenter', on(true));
      pt.a.addEventListener('pointerleave', on(false));
      pt.a.addEventListener('focus', on(true));
      pt.a.addEventListener('blur', on(false));
    }
  }
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const d = drawers.find((x) => x.want);
    if (d) close(d);
  });
  // on a phone an open drawer runs far past the screen: a close button stays in view while one is out
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'button drawers__close';
  closeBtn.textContent = 'Close drawer';
  closeBtn.hidden = true;
  cabinet.after(closeBtn);
  closeBtn.addEventListener('click', () => {
    const d = drawers.find((x) => x.want);
    if (!d) return;
    close(d);
    cue.index();
    d.front.focus({ preventScroll: true });
  });
  const showClose = () => (closeBtn.hidden = !(visible && drawers.some((x) => x.want)));

  /* ---------- the slides ---------- */
  function step(d, dt) {
    if (d.drag) return true;
    let moving = false;
    if (d.want) {
      if (d.p > d.D) {
        d.p += (d.D - d.p) * Math.min(1, dt * 14);
        d.v = 0;
        if (d.p - d.D < 0.2) d.p = d.D;
        return true;
      }
      if (d.p === d.D && d.v === 0) return false;
      d.v = Math.min(VMAX, d.v + ACC * dt);
      d.p += d.v * dt;
      if (d.p >= d.D) {
        // the end stop: a knock, a small rebound, and again until it rests
        d.p = d.D;
        if (d.v > 260) {
          if (d.v > 900) cue.pawl();
          d.v = -d.v * 0.16;
        } else d.v = 0;
      }
      return true;
    }
    const rest = d.hover && !drawers.some((x) => x.want || x.p > 1) && fine ? 7 : 0; // a pointer over a shut drawer eases it out a touch
    if (d.p <= SOFT) {
      // the soft-close damper: no faster than the gap left
      const np = d.p + (rest - d.p) * Math.min(1, dt * 7);
      moving = Math.abs(np - d.p) > 0.02;
      d.p = Math.abs(np - rest) < 0.05 ? rest : np;
      d.v = 0;
      if (!moving && d.p === 0 && !d.bin.hidden) closed(d);
      return moving;
    }
    d.v = Math.max(-VMAX, Math.min(0, d.v) - ACC * dt);
    d.p = Math.max(SOFT, d.p + d.v * dt);
    return true;
  }

  function apply() {
    const out = drawers.find((x) => x.p > 0.5 && x.p > 10) ?? null;
    for (const d of drawers) {
      d.g.position.z = d.p;
      d.mid.position.z = d.p / 2;
      const s = scaleAt(d.p);
      d.front.style.transformOrigin = `${px0 - d.r.x0}px ${py0 - d.r.y0}px`;
      d.front.style.transform = d.p > 0.05 ? `scale(${s.toFixed(5)})` : '';
    }
    // a drawer that is out covers the fronts below it; their text is clipped to what still shows
    const cover = out ? py0 + (out.r.y1 - py0) * scaleAt(out.p) : -1;
    for (const d of drawers) {
      const c = out && d.i > out.i ? Math.max(0, Math.min(d.r.y1 - d.r.y0 + 2, cover - d.r.y0)) : 0;
      d.front.style.clipPath = c > 0 ? `inset(${c.toFixed(1)}px 0 0 0)` : '';
      d.root.style.pointerEvents = c > (d.r.y1 - d.r.y0) * 0.6 ? 'none' : '';
      d.root.style.zIndex = d.p > 0.5 ? '2' : ''; // the drawer that is out lies over the fronts below it
    }
    // each print's link sits over the print, wherever the drawer has carried it
    for (const d of drawers) {
      if (d.bin.hidden || !d.parts[0]?.mesh) continue;
      const frontTop = py0 + (d.r.y0 - py0) * scaleAt(d.p); // a print's link stops where the front hides it
      for (const pt of d.parts) {
        const m = pt.mesh;
        const hw = d.lay.w / 2;
        const hd = d.lay.pd / 2;
        const z = m.position.z + d.p;
        const y = m.position.y;
        const a = proj(m.position.x - hw, y, z - hd);
        const b = proj(m.position.x + hw, y, z + hd);
        const c = proj(m.position.x - hw, y, z + hd);
        const x0 = Math.min(a[0], c[0]);
        const x1 = Math.max(b[0], a[0] + (b[0] - c[0]));
        Object.assign(pt.a.style, { left: `${(x0 - d.r.x0).toFixed(1)}px`, top: `${(a[1] - d.r.y0).toFixed(1)}px`, width: `${(x1 - x0).toFixed(1)}px`, height: `${Math.max(0, Math.min(b[1], frontTop) - a[1]).toFixed(1)}px` });
      }
    }
  }

  let visible = false;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    showClose();
  }, { threshold: 0.02 }).observe(section);
  new ResizeObserver(() => measure()).observe(section);
  measure();
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (!visible || !ready3d(renderer, scene, cam)) return;
    let moving = false;
    for (const d of drawers) if (step(d, dt)) moving = true;
    // a print under the pointer lifts off the felt
    for (const d of drawers)
      for (const pt of d.parts) {
        if (!pt.mesh) continue;
        const t = pt.hover ? 10 : 0;
        if (Math.abs(pt.lift - t) > 0.05) {
          pt.lift += (t - pt.lift) * Math.min(1, dt * 12);
          pt.mesh.position.y = pt.base.y + pt.lift;
          moving = true;
        }
      }
    if (!moving && !dirty) return;
    dirty = false;
    apply();
    renderer.render(scene, cam);
    section.classList.remove('proto-hold'); // the chest has drawn: main.ts hid the flat fronts until now
  }
  requestAnimationFrame(frame);
  window.__drawers = {
    open: (i) => request(drawers[i]),
    state: () => drawers.map((d) => ({ p: +d.p.toFixed(1), D: Math.round(d.D), want: d.want })),
  };
}
