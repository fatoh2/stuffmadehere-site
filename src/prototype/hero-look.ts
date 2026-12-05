// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The hero in the C3 look: the name is machined, for real, on a CNC router's bed. A blue anodised fixture plate
 * with its grid of tapped holes fills the hero; on it lies one block of raw aluminium under the whole name, held by
 * step clamps on a strip along its top and bottom edges. A gantry router mills away everything that is not a
 * letter, right down to the plate: a roughing pass with a big end mill that lifts as it nears a letter, then a
 * finishing pass with a small one that skims the tops and cleans up to the edges, leaving the crisp letter behind
 * it as it goes. When the spindle parks, the clamps come off, the two strips are lifted away and a blast of air
 * clears the chips: only the letters are left on the plate.
 * The camera is a shift lens: its image plane is parallel to the bed, so every line of the name is the same width
 * and each px of the heading is k metres of the part (the letters' tops land on the heading's own glyphs); the
 * frame is shifted so the letters are seen from the front, walls and all.
 * The same machine mills the other headings in C3 (heading: true, see heading-look.ts): only the stock, over the
 * page, no clamps; when the cut is done its frame is frozen to a picture and its WebGL context let go.
 * The cut is the page's own path (src/mechanisms/cnc.ts), on a height map that the stock's mesh is displaced by.
 * The heading stays in the page as text, transparent over the picture. */
import * as THREE from 'three';
import { rbox, brushedMap, loadHDR, ready3d, SHOP_ROT, PHONE, GPU_DPR, SHADOW } from './hoop-looks';
import { spindle } from '../lib/sound';
import { addTicker } from '../lib/loop';

const D2R = Math.PI / 180;
const TAU = Math.PI * 2;
const HOLE = 0.1; // the fixture plate's hole pitch, m
const COVER = 0.0008; // m the rough stock stands above the finished letters' tops
const MPE = 0.3; // metres of part per em of the heading: the name is the same part at every screen size
const LEAN = 0.62; // the shift lens: tan of the angle the letters are seen at, mid-frame
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function mountHeroLook(o) {
  const { hero, mark, seconds = 6 } = o;
  const bed = !o.heading; // the hero: the router's whole bed; a heading: just the stock, over the page
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const text = mark.querySelector('.cnc__text');
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  if (bed) {
    hero.classList.add('proto-bay');
    canvas.className = 'bay';
    hero.prepend(canvas);
  } else mark.append(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !PHONE, alpha: !bed });
  renderer.setPixelRatio(GPU_DPR);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (bed) renderer.setClearColor(0x15406f);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  cam.up.set(0, 0, -1); // looking straight down, the far side of the bed at the top of the frame
  let dirty = true;
  let lit = false; // nothing is drawn before the workshop's light is in: no dark first frames
  let gone = false;
  void loadHDR('workshop').then((tex) => {
    if (gone) return;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(tex).texture;
    scene.environmentRotation.y = -SHOP_ROT + 0.8;
    pm.dispose();
    lit = dirty = true;
  });
  const key = new THREE.DirectionalLight(0xfff2e2, 2.2);
  key.position.set(-1.4, 3.2, -1.1);
  key.castShadow = true;
  key.shadow.mapSize.set(SHADOW, SHADOW);
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.002;
  key.shadow.radius = 3;
  Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: 0.5, far: 8 });
  scene.add(key, key.target, new THREE.HemisphereLight(0xffffff, 0x50607a, 0.35));

  /* ---------- materials ---------- */
  const brushed = brushedMap();
  const M = {
    alu: new THREE.MeshPhysicalMaterial({ color: 0xcdd0d4, metalness: 1, roughness: 1, roughnessMap: brushed, anisotropy: 0.6 }),
    steel: new THREE.MeshPhysicalMaterial({ color: 0xa5abb2, metalness: 1, roughness: 0.4, roughnessMap: brushed, anisotropy: 0.4 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1b1c1f, metalness: 0.6, roughness: 0.42 }),
    spindle: new THREE.MeshStandardMaterial({ color: 0x23252a, metalness: 0.5, roughness: 0.35 }),
    carbide: new THREE.MeshStandardMaterial({ color: 0x6e737a, metalness: 1, roughness: 0.28 }),
    nut: new THREE.MeshStandardMaterial({ color: 0xc8ccd1, metalness: 1, roughness: 0.2 }),
    rail: new THREE.MeshStandardMaterial({ color: 0x9fa6ad, metalness: 1, roughness: 0.25 }),
    slot: new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.2, roughness: 0.8 }),
    chip: new THREE.MeshStandardMaterial({ color: 0xe0e3e6, metalness: 1, roughness: 0.25 }),
    billet: new THREE.MeshStandardMaterial({ color: 0xc2c6cb, metalness: 1, roughness: 0.26, envMapIntensity: 1.15 }),
  };
  const part = (geo, mat, x, y, z, parent, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    parent.add(m);
    return m;
  };
  const cyl = (r, l, s = 32) => new THREE.CylinderGeometry(r, r, l, s);

  /* ---------- the fixture plate: blue anodised, a tapped hole every 100 mm (a heading has none: the page is under it) ---------- */
  const BLUE = '#1f63ad';
  function drawPlate(x, w, h, toWorld, pxPerM) {
    // fills a canvas region with the plate: the ground colour, a fine grain and the holes where the world puts them
    if (!bed) {
      x.clearRect(0, 0, w, h);
      return;
    }
    x.fillStyle = BLUE;
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < (w * h) / 60; i++) {
      const v = Math.random() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,30,0.05)';
      x.fillStyle = v;
      x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1);
    }
    const [wx0, wz0] = toWorld(0, 0);
    const [wx1, wz1] = toWorld(w, h);
    const r = 0.0075 * pxPerM;
    for (let gx = Math.floor(wx0 / HOLE) - 1; gx <= wx1 / HOLE + 1; gx++)
      for (let gz = Math.floor(wz0 / HOLE) - 1; gz <= wz1 / HOLE + 1; gz++) {
        const cx = (gx * HOLE + HOLE / 2 - wx0) * pxPerM;
        const cy = (gz * HOLE + HOLE / 2 - wz0) * pxPerM;
        x.fillStyle = 'rgba(205,215,230,0.85)'; // the bright chamfer round the hole
        x.beginPath();
        x.arc(cx, cy, r * 1.35, 0, TAU);
        x.fill();
        x.fillStyle = '#0c1b2c';
        x.beginPath();
        x.arc(cx, cy, r, 0, TAU);
        x.fill();
        x.strokeStyle = 'rgba(255,255,255,0.12)'; // the thread
        x.lineWidth = Math.max(0.6, r * 0.12);
        x.beginPath();
        x.arc(cx, cy, r * 0.72, 0, TAU);
        x.stroke();
      }
  }
  if (bed) {
    const px = 1024; // a 0.2 m tile
    const c = document.createElement('canvas');
    c.width = c.height = px;
    drawPlate(c.getContext('2d'), px, px, (x, y) => [x / (px / 0.2), y / (px / 0.2)], px / 0.2);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(40, 40); // 8 m of plate
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ map: t, metalness: 0.35, roughness: 0.5 }));
    plate.rotation.x = -Math.PI / 2;
    plate.receiveShadow = true;
    scene.add(plate);
  } else {
    // the page under a heading: it takes the letters' shadows and nothing else
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.3 }));
    catcher.rotation.x = -Math.PI / 2;
    catcher.receiveShadow = true;
    scene.add(catcher);
  }

  /* ---------- the name: a height map over the mark, and the mesh it displaces ---------- */
  let W = 1;
  let H = 1;
  let k = 0.0014; // m per mark px
  let BIL = 0.03; // the stock's thickness
  let bars = []; // the cut: the block under the name (hero) or one bar per line (heading)
  let stock = []; // what is stamped at the start: the bars and, on the bed, the clamped strips
  let strips = []; // the hero's clamped strips, outside the cut: { x, y, w, h, out }
  let fontSize = 100;
  let viewH = 1; // the canvas's height, px
  let hC;
  let cC;
  let pC;
  let hTex;
  let cTex;
  let pTex;
  let plateLayer;
  let plateProps;
  let ink;
  let md;
  let markMesh = null;
  const world = new THREE.Group();
  scene.add(world);
  // the world's origin is the mark's centre: canvas px to metres on the bed
  const toWorld = (x, y) => [(x - W / 2) * k, (y - H / 2) * k];

  function canvas2(w, h, read = false) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    // CPU-backed: read back a region at a time for the GPU, and copied from by the other CPU canvases every frame
    // (a GPU canvas as their source costs a whole-canvas read-back per stroke: 12 ms a frame at 1440 px)
    if (read) c.getContext('2d', { willReadFrequently: true });
    return c;
  }

  function layout() {
    const rect = mark.getBoundingClientRect();
    const MW = Math.ceil(rect.width);
    const MH = Math.ceil(rect.height);
    if (MW < 20 || MH < 20) return false; // not laid out yet
    const cs = getComputedStyle(text);
    fontSize = parseFloat(cs.fontSize);
    const lineH = parseFloat(cs.lineHeight) || fontSize * 1.1;
    const ls = parseFloat(cs.letterSpacing) || 0;
    k = MPE / fontSize;
    BIL = clamp(lineH * k * 0.13, 0.014, 0.045);
    const pad = Math.round(fontSize * 0.04);
    const stubH = bed ? Math.round(0.036 / k) : 0; // the strip a clamp holds, outside the cut
    const ex = pad + 2;
    const ey = pad + stubH + 2;
    W = MW + ex * 2;
    H = MH + ey * 2;
    // the canvas: the whole hero, or the heading with room round it for the router
    let cw;
    let ch;
    let mx;
    let my;
    if (bed) {
      cw = Math.max(1, hero.clientWidth);
      ch = Math.max(1, hero.clientHeight);
      const hr = hero.getBoundingClientRect();
      mx = rect.left - hr.left;
      my = rect.top - hr.top;
    } else {
      mx = Math.round(fontSize * 0.5);
      my = Math.round(fontSize * 1.4);
      cw = MW + mx * 2;
      ch = MH + my + Math.round(fontSize * 0.3);
      // the canvas fades out at its sides and top, so the gantry's beam and the router's run in are not cut off square
      const fade = `linear-gradient(to right, transparent, #000 ${Math.round(fontSize * 0.4)}px, #000 calc(100% - ${Math.round(fontSize * 0.4)}px), transparent), linear-gradient(to bottom, transparent, #000 ${Math.round(fontSize * 0.9)}px)`;
      // maxWidth: the page caps every canvas at its box's width, and this one is wider than the heading
      Object.assign(canvas.style, { maxWidth: 'none', inset: 'auto', left: `${-mx}px`, top: `${-my}px`, width: `${cw}px`, height: `${ch}px`, maskImage: fade, webkitMaskImage: fade, maskComposite: 'intersect', webkitMaskComposite: 'source-in' });
    }
    viewH = ch;
    renderer.setSize(cw, ch, false);
    // the shift lens: looking straight down from hc over the letters' tops, the frame slid up by LEAN·f
    const f = innerHeight / 2 / Math.tan(15 * D2R); // px
    const hc = f * k;
    const fullH = ch + 2 * LEAN * f;
    cam.fov = (2 * Math.atan(fullH / 2 / f)) / D2R;
    cam.aspect = cw / fullH;
    cam.setViewOffset(cw, fullH, 0, 0, cw, ch);
    const cx = (cw / 2 - (mx + MW / 2)) * k;
    const cz = (ch / 2 - (my + MH / 2)) * k;
    cam.position.set(cx, BIL + hc, cz + LEAN * hc);
    cam.lookAt(cx, 0, cz + LEAN * hc);
    cam.near = Math.max(0.05, hc * 0.5);
    cam.far = hc * 2 + 2;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    // the letters, from the page's own line boxes (as the 2D cutter does)
    ink = canvas2(W, H);
    const ic = ink.getContext('2d', { willReadFrequently: true });
    ic.fillStyle = '#fff';
    ic.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ic.textBaseline = 'alphabetic';
    const boxes = [];
    const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const raw = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (!raw) continue;
      const str = cs.textTransform === 'uppercase' ? raw.toUpperCase() : raw;
      const range = document.createRange();
      range.selectNodeContents(node);
      const lines = Array.from(range.getClientRects()).filter((r) => r.width > 2 && r.height > 2);
      const words = str.split(' ');
      let wi = 0;
      for (const lb of lines) {
        const x0 = lb.left - rect.left + ex;
        const baseline = lb.top - rect.top + ey + (lb.height + fontSize * 0.7) / 2 - 1;
        let line = '';
        while (wi < words.length) {
          const trial = line ? line + ' ' + words[wi] : words[wi];
          if (measure(ic, trial, ls) > lb.width + 2 && line) break;
          line = trial;
          wi++;
        }
        drawTracked(ic, line, x0, baseline, ls);
        const tw = measure(ic, line, ls);
        boxes.push({ x: x0 - pad, y: lb.top - rect.top + ey + (lb.height - lineH) / 2, w: tw + pad * 2, h: lineH });
      }
    }
    md = ic.getImageData(0, 0, W, H).data;
    if (bed && boxes.length) {
      // one block under the whole name, inside the screen with a margin (never into a letter), a strip top and bottom for the clamps
      let ix0 = W;
      let ix1 = 0;
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++)
          if (md[(y * W + x) * 4] > 20) {
            if (x < ix0) ix0 = x;
            if (x > ix1) ix1 = x;
          }
      const lo = Math.min(ex - mx + 14, ix0 - 3);
      const hi = Math.max(ex - mx + cw - 14, ix1 + 3);
      const x0 = Math.max(Math.min(...boxes.map((b) => b.x)), lo);
      const x1 = Math.min(Math.max(...boxes.map((b) => b.x + b.w)), hi);
      const y0 = Math.min(...boxes.map((b) => b.y));
      const y1 = Math.max(...boxes.map((b) => b.y + b.h));
      bars = [{ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }];
      strips = [
        { x: x0, y: y0 - stubH, w: x1 - x0, h: stubH, out: -1 },
        { x: x0, y: y1, w: x1 - x0, h: stubH, out: 1 },
      ];
      stock = [{ x: x0, y: y0 - stubH, w: x1 - x0, h: y1 - y0 + stubH * 2 }];
    } else {
      bars = boxes;
      strips = [];
      stock = boxes;
    }
    buildLayers();
    buildMarkMesh();
    buildLetters();
    buildClamps();
    full = true;
    if (bed) [parkX, parkZ] = toWorld(W, -H * 1.3); // well back, its shadow off the top of the hero
    else [parkX, parkZ] = toWorld(W * 0.8, -my - fontSize * 5); // off the top of the heading's canvas
    dirty = true;
    return true;
  }

  function buildLayers() {
    const pxPerM = 1 / k;
    plateLayer = canvas2(W, H, true);
    drawPlate(plateLayer.getContext('2d'), W, H, toWorld, pxPerM);
    const props = (rough, metal) => `rgb(0,${Math.round(rough * 255)},${Math.round(metal * 255)})`;
    plateProps = canvas2(W, H, true);
    {
      const x = plateProps.getContext('2d');
      x.fillStyle = props(0.5, 0.35);
      x.fillRect(0, 0, W, H);
    }
    // the stock's top: fly-cut aluminium, sweeping arcs (a heading's is black anodised, so it reads like the page's ink)
    const billet = canvas2(W, H, true);
    {
      const x = billet.getContext('2d');
      x.fillStyle = bed ? '#c2c6cb' : '#0c0d10';
      x.fillRect(0, 0, W, H);
      const R = fontSize * 2.2;
      for (let cx = -R; cx < W + R; cx += fontSize * 0.09) {
        x.strokeStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '40,45,55'},${0.02 + Math.random() * 0.03})`;
        x.lineWidth = 1 + Math.random() * 2;
        x.beginPath();
        x.arc(cx, H / 2, R, -0.7, 0.7);
        x.stroke();
      }
    }
    const billetProps = canvas2(W, H, true);
    {
      const x = billetProps.getContext('2d');
      x.fillStyle = bed ? props(0.26, 1) : props(0.78, 0); // anodising: a satin dyed oxide over the metal
      x.fillRect(0, 0, W, H);
    }
    hC = canvas2(W, H, true);
    cC = canvas2(W, H, true);
    pC = canvas2(W, H, true);
    layers.billet = billet;
    layers.billetProps = billetProps;
    resetCanvases();
    const soft = canvas2(W, H, true); // the mesh is displaced by a softened copy: a stepped edge on a 3 px grid would fray
    for (const [c, name] of [[soft, 'h'], [cC, 'c'], [pC, 'p']]) {
      const t = new THREE.CanvasTexture(c);
      t.generateMipmaps = false; // updated a region at a time while cutting
      t.minFilter = THREE.LinearFilter;
      if (name === 'c') t.colorSpace = THREE.SRGBColorSpace;
      if (name === 'h') hTex = t;
      else if (name === 'c') cTex = t;
      else pTex = t;
    }
  }
  const layers = {};
  function resetCanvases(finished = false) {
    const hx = hC.getContext('2d');
    hx.fillStyle = '#000';
    hx.fillRect(0, 0, W, H);
    const cx = cC.getContext('2d');
    cx.clearRect(0, 0, W, H);
    cx.drawImage(plateLayer, 0, 0);
    pC.getContext('2d').drawImage(plateProps, 0, 0);
    full = true;
    if (finished) return; // the letters are their own mesh; the strips are gone
    for (const b of stock) stampBar(hx, b.x, b.y, b.w, b.h);
  }
  function stampBar(hx, x, y, w, h) {
    const r = Math.min(fontSize * 0.04, h / 3);
    for (const [ctx, src] of [[hx, null], [cC.getContext('2d'), layers.billet], [pC.getContext('2d'), layers.billetProps]]) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.clip();
      if (src) ctx.drawImage(src, 0, 0);
      else {
        ctx.fillStyle = '#fff';
        ctx.fillRect(x, y, w, h);
      }
      ctx.restore();
    }
  }
  /** a region back to bare plate (or to nothing, under a heading) */
  function toPlate(x, y, w, h) {
    hC.getContext('2d').fillStyle = '#000';
    hC.getContext('2d').fillRect(x, y, w, h);
    const cx = cC.getContext('2d');
    cx.clearRect(x, y, w, h);
    cx.drawImage(plateLayer, x, y, w, h, x, y, w, h);
    pC.getContext('2d').drawImage(plateProps, x, y, w, h, x, y, w, h);
    markDirty(x, y, x + w, y + h);
  }

  function buildMarkMesh() {
    if (markMesh) {
      world.remove(markMesh);
      markMesh.geometry.dispose();
    }
    const pw = W * k;
    const ph = H * k;
    const geo = new THREE.PlaneGeometry(pw, ph, Math.max(2, Math.round(W / 2.2)), Math.max(2, Math.round(H / 2.2)));
    // under a heading the cut-away stock is see-through: the colour's alpha says where there is metal
    const cut = bed ? {} : { alphaTest: 0.5 };
    const mat = new THREE.MeshStandardMaterial({ map: cTex, roughnessMap: pTex, metalnessMap: pTex, roughness: 1, metalness: 1, displacementMap: hTex, displacementScale: BIL + COVER, envMapIntensity: 1.15, ...cut });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTexel = { value: new THREE.Vector2(1 / W, 1 / H) };
      sh.uniforms.uSize = { value: new THREE.Vector2(pw, ph) };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uTexel;\nuniform vec2 uSize;').replace(
        '#include <beginnormal_vertex>',
        `// the normal from the height map's slope, so the letters' walls are lit as walls
        vec2 tuv = vDisplacementMapUv;
        float hL = texture2D(displacementMap, tuv - vec2(uTexel.x, 0.0)).x;
        float hR = texture2D(displacementMap, tuv + vec2(uTexel.x, 0.0)).x;
        float hD = texture2D(displacementMap, tuv - vec2(0.0, uTexel.y)).x;
        float hU = texture2D(displacementMap, tuv + vec2(0.0, uTexel.y)).x;
        vec3 objectNormal = normalize(vec3((hL - hR) * displacementScale / (2.0 * uTexel.x * uSize.x), (hD - hU) * displacementScale / (2.0 * uTexel.y * uSize.y), 1.0));
        #ifdef USE_TANGENT
          vec3 objectTangent = vec3(tangent.xyz);
        #endif
        vWall = 1.0 - objectNormal.z;`,
      ).replace('#include <common>', '#include <common>\nvarying float vWall;');
      // through a black anodised heading's stock, a fresh cut wall is bright bare aluminium
      if (!bed)
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vWall;')
          .replace('#include <map_fragment>', '#include <map_fragment>\nfloat bare = smoothstep(0.15, 0.5, vWall);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.64, 0.67), bare);')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.3, bare);')
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 1.0, bare);');
    };
    markMesh = new THREE.Mesh(geo, mat);
    markMesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, displacementMap: hTex, displacementScale: BIL + COVER, ...(bed ? {} : { map: cTex, alphaTest: 0.5 }) });
    markMesh.rotation.x = -Math.PI / 2;
    markMesh.position.set(0, 0.0006, 0);
    markMesh.castShadow = markMesh.receiveShadow = true;
    world.add(markMesh);
  }

  /* ---------- the finished letters: traced from the mask and extruded, chamfered on top ---------- */
  let lettersMesh = null;
  function clearLetters() {
    // everything inside the cut goes, rough skin and any sliver by a wall: the finished letters stand alone
    for (const b of bars) toPlate(b.x, b.y - 2, b.w, b.h + 4);
  }
  /** marching squares over the letter mask, the crossing interpolated on its grey edge, joined into closed loops */
  function traceLoops() {
    const val = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : md[(y * W + x) * 4] / 255);
    const pts = new Map(); // edge id -> [x, y]
    const adj = new Map(); // edge id -> neighbour ids
    const WW = W + 3;
    const hid = (x, y) => 2 * ((y + 1) * WW + (x + 1));
    const vid = (x, y) => 2 * ((y + 1) * WW + (x + 1)) + 1;
    const at = (id) => {
      let p = pts.get(id);
      if (p) return p;
      const cell = id >> 1;
      const x = (cell % WW) - 1;
      const y = ((cell / WW) | 0) - 1;
      if (id & 1) {
        const a = val(x, y);
        const b = val(x, y + 1);
        p = [x, y + clamp((0.5 - a) / (b - a || 1e-6), 0, 1)];
      } else {
        const a = val(x, y);
        const b = val(x + 1, y);
        p = [x + clamp((0.5 - a) / (b - a || 1e-6), 0, 1), y];
      }
      pts.set(id, p);
      return p;
    };
    const link = (a, b) => {
      at(a);
      at(b);
      if (!adj.has(a)) adj.set(a, []);
      if (!adj.has(b)) adj.set(b, []);
      adj.get(a).push(b);
      adj.get(b).push(a);
    };
    for (let y = -1; y < H; y++)
      for (let x = -1; x < W; x++) {
        const c0 = val(x, y) > 0.5;
        const c1 = val(x + 1, y) > 0.5;
        const c2 = val(x + 1, y + 1) > 0.5;
        const c3 = val(x, y + 1) > 0.5;
        const idx = (c0 ? 8 : 0) | (c1 ? 4 : 0) | (c2 ? 2 : 0) | (c3 ? 1 : 0);
        if (idx === 0 || idx === 15) continue;
        const T = hid(x, y);
        const R = vid(x + 1, y);
        const B = hid(x, y + 1);
        const L = vid(x, y);
        switch (idx) {
          case 1: case 14: link(L, B); break;
          case 2: case 13: link(B, R); break;
          case 3: case 12: link(L, R); break;
          case 4: case 11: link(T, R); break;
          case 6: case 9: link(T, B); break;
          case 7: case 8: link(L, T); break;
          case 5: link(L, T); link(B, R); break;
          case 10: link(T, R); link(L, B); break;
        }
      }
    const seen = new Set();
    const loops = [];
    for (const start of adj.keys()) {
      if (seen.has(start)) continue;
      const loop = [];
      let prev = -1;
      let cur = start;
      while (cur !== undefined && !seen.has(cur)) {
        seen.add(cur);
        loop.push(pts.get(cur));
        const nb = adj.get(cur);
        const next = nb[0] !== prev ? nb[0] : nb[1];
        prev = cur;
        cur = next;
      }
      if (loop.length > 8) loops.push(simplify(loop, 0.45));
    }
    return loops;
  }
  function simplify(pts, eps) {
    // Ramer-Douglas-Peucker on a closed loop, split in two halves
    const rdp = (a) => {
      if (a.length < 3) return a;
      const [x0, y0] = a[0];
      const [x1, y1] = a[a.length - 1];
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy) || 1e-6;
      let best = -1;
      let bi = 0;
      for (let i = 1; i < a.length - 1; i++) {
        const d = Math.abs(dy * a[i][0] - dx * a[i][1] + x1 * y0 - y1 * x0) / len;
        if (d > best) {
          best = d;
          bi = i;
        }
      }
      if (best < eps) return [a[0], a[a.length - 1]];
      return rdp(a.slice(0, bi + 1)).slice(0, -1).concat(rdp(a.slice(bi)));
    };
    const half = pts.length >> 1;
    return rdp(pts.slice(0, half + 1)).slice(0, -1).concat(rdp(pts.slice(half).concat([pts[0]])).slice(0, -1));
  }
  function inside(p, poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i];
      const [xj, yj] = poly[j];
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function buildLetters() {
    if (lettersMesh) {
      world.remove(lettersMesh);
      lettersMesh.geometry.dispose();
    }
    const loops = traceLoops();
    const depthOf = loops.map((l, i) => loops.reduce((n, m, j) => (j !== i && inside(l[0], m) ? n + 1 : n), 0));
    const toV = ([x, y]) => new THREE.Vector2(x * k, -y * k); // local metres, y up
    const shapes = [];
    const outers = [];
    loops.forEach((l, i) => {
      if (depthOf[i] % 2) return;
      const sh = new THREE.Shape(l.map(toV));
      shapes.push(sh);
      outers.push({ l, sh });
    });
    loops.forEach((l, i) => {
      if (!(depthOf[i] % 2)) return;
      const o = outers.find((q) => inside(l[0], q.l));
      if (o) o.sh.holes.push(new THREE.Path(l.map(toV)));
    });
    const bev = Math.min(0.0016, BIL * 0.08);
    const geo = new THREE.ExtrudeGeometry(shapes, { depth: BIL - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.9, bevelOffset: -bev * 0.9, bevelSegments: 1, curveSegments: 1 });
    geo.translate(0, 0, bev);
    const tex = new THREE.CanvasTexture(layers.billet);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1 / (W * k), 1 / (H * k));
    tex.offset.set(0, 1);
    // a heading's letters are black anodised on top; their cut walls and chamfers (the extrusion's sides) are bare aluminium
    const top = bed ? new THREE.MeshStandardMaterial({ map: tex, metalness: 1, roughness: 0.26, envMapIntensity: 1.15 }) : new THREE.MeshStandardMaterial({ map: tex, metalness: 0, roughness: 0.8, envMapIntensity: 0.4 });
    lettersMesh = new THREE.Mesh(geo, bed ? top : [top, new THREE.MeshStandardMaterial({ color: 0xe2e5ea, metalness: 1, roughness: 0.38, envMapIntensity: 1.7 })]);
    lettersMesh.rotation.x = -Math.PI / 2;
    lettersMesh.position.set(-(W / 2) * k, 0, -(H / 2) * k);
    lettersMesh.castShadow = lettersMesh.receiveShadow = true;
    world.add(lettersMesh);
  }

  /* ---------- step clamps on the strips; at the end they come off and the strips are lifted away ---------- */
  const clamps = new THREE.Group();
  world.add(clamps);
  const offcuts = new THREE.Group();
  world.add(offcuts);
  function buildClamps() {
    clamps.clear();
    offcuts.clear();
    for (const s of strips) {
      const n = Math.max(2, Math.round((s.w * k) / 0.7));
      const hm = s.h * k;
      for (let i = 0; i < n; i++) {
        const [wx, wz] = toWorld(s.x + (s.w * (i + 0.5)) / n, s.y + s.h / 2);
        const g = new THREE.Group();
        // its nose on the strip, its heel on a step block off the stock: local +x points away from the block
        g.position.set(wx, 0, wz + s.out * (0.035 - hm / 2 + 0.004));
        g.rotation.y = (-s.out * Math.PI) / 2;
        g.userData = { rest: g.position.clone(), out: s.out };
        clamps.add(g);
        const arm = part(rbox(0.11, 0.016, 0.03, 0.003), M.steel, 0.02, BIL + 0.011, 0, g);
        arm.rotation.z = 0.06;
        part(rbox(0.03, BIL + 0.004, 0.032, 0.003), M.black, 0.07, (BIL + 0.004) / 2, 0, g); // step block
        part(cyl(0.006, BIL + 0.05, 16), M.steel, 0.025, (BIL + 0.05) / 2, 0, g); // stud
        const nut = part(cyl(0.011, 0.01, 6), M.nut, 0.025, BIL + 0.025, 0, g);
        nut.rotation.y = 0.3;
        part(cyl(0.012, 0.003, 24), M.nut, 0.025, BIL + 0.019, 0, g); // washer
      }
      const [wx, wz] = toWorld(s.x + s.w / 2, s.y + s.h / 2);
      const m = part(rbox(s.w * k, BIL, hm, Math.min(0.002, hm / 4)), M.billet, wx, BIL / 2 + 0.0006, wz, offcuts);
      m.userData = { rest: m.position.clone(), out: s.out };
    }
    rest();
  }
  function rest() {
    for (const g of [...clamps.children, ...offcuts.children]) g.position.copy(g.userData.rest);
    clamps.visible = true;
    offcuts.visible = false;
    released = false;
  }
  let released = false;
  function release(t) {
    // the nuts come off and the clamps lift; the strips, cut free of the letters, follow them off the bed
    if (!strips.length) return;
    if (!released && t > 0.5) {
      released = true;
      for (const s of strips) toPlate(s.x - 1, s.y - 1, s.w + 2, s.h + 2);
      offcuts.visible = true;
    }
    const away = viewH * k * 1.1;
    for (const g of clamps.children) {
      g.position.copy(g.userData.rest);
      g.position.y += smooth(0.2, 0.5, t) * 0.03 + smooth(0.5, 1.7, t) * 0.08;
      g.position.z += g.userData.out * Math.pow(smooth(0.5, 1.7, t), 2) * away;
    }
    for (const m of offcuts.children) {
      m.position.copy(m.userData.rest);
      m.position.y += smooth(0.55, 0.8, t) * 0.025;
      m.position.z += m.userData.out * Math.pow(smooth(0.7, 1.9, t), 2) * away;
    }
    if (t > 2) clamps.visible = offcuts.visible = false;
    dirty = true;
  }

  /* ---------- the gantry router ---------- */
  const gantry = new THREE.Group();
  scene.add(gantry);
  const beamY = 0.42;
  const beam = new THREE.Group();
  gantry.add(beam);
  part(rbox(6, 0.14, 0.09, 0.004), M.alu, 0, beamY, 0, beam);
  for (const dy of [-0.04, 0.04]) part(new THREE.BoxGeometry(6, 0.012, 0.006), M.rail, 0, beamY + dy, 0.048, beam); // the linear rails
  part(new THREE.BoxGeometry(6, 0.008, 0.002), M.slot, 0, beamY, 0.0455, beam);
  const carriage = new THREE.Group();
  gantry.add(carriage);
  part(rbox(0.17, 0.16, 0.02, 0.004), M.black, 0, beamY, 0.062, carriage);
  for (const [x, y] of [[-0.05, 0.04], [0.05, 0.04], [-0.05, -0.04], [0.05, -0.04]]) part(rbox(0.05, 0.026, 0.018, 0.003), M.black, x, beamY + y, 0.05, carriage, false); // the bearing blocks
  const zAxis = new THREE.Group(); // origin at the cutter's tip
  gantry.add(zAxis);
  // seen from above a bare cylinder is a round cap: the Z axis is built out so it reads as a router
  part(rbox(0.13, 0.36, 0.014, 0.004), M.alu, 0, 0.28, -0.062, zAxis); // the Z plate
  for (const x of [-0.046, 0.046]) part(new THREE.BoxGeometry(0.012, 0.34, 0.008), M.rail, x, 0.28, -0.051, zAxis, false); // its rails
  part(rbox(0.064, 0.064, 0.064, 0.005), M.black, 0, 0.5, -0.04, zAxis); // the Z stepper, on top of the plate
  part(cyl(0.018, 0.012, 24), M.nut, 0, 0.535, -0.04, zAxis, false); // its end cap
  part(rbox(0.11, 0.07, 0.1, 0.006), M.alu, 0, 0.2, -0.015, zAxis); // the spindle clamp
  part(cyl(0.041, 0.24, 40), M.spindle, 0, 0.19, 0, zAxis); // the spindle motor
  part(cyl(0.043, 0.018, 40), M.alu, 0, 0.075, 0, zAxis); // its nose
  part(cyl(0.03, 0.014, 32), M.black, 0, 0.316, 0, zAxis); // the fan cover's hub
  for (let i = 0; i < 12; i++) {
    const fin = part(new THREE.BoxGeometry(0.1, 0.02, 0.0045), M.alu, 0, 0.305, 0, zAxis, false); // cooling fins, radial over the fan
    fin.rotation.y = (i / 12) * Math.PI;
  }
  part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.018, 0.32, 0.012), new THREE.Vector3(0.05, 0.4, 0.03), new THREE.Vector3(0.05, 0.48, -0.005), new THREE.Vector3(0.034, 0.5, -0.03)]), 24, 0.007, 10), M.black, 0, 0, 0, zAxis); // the power cable, looped up to the plate
  part(cyl(0.019, 0.024, 6), M.nut, 0, 0.055, 0, zAxis); // the collet nut
  if (!bed) gantry.traverse((m) => (m.castShadow = false)); // over a heading the page is not the bed: only the stock shades it
  const cutter = new THREE.Group();
  zAxis.add(cutter);
  let cutterMesh = null;
  function setCutter(r) {
    if (cutterMesh) cutter.remove(cutterMesh);
    cutterMesh = new THREE.Group();
    cutter.add(cutterMesh);
    part(cyl(Math.max(0.002, r), 0.045, 20), M.carbide, 0, 0.0225, 0, cutterMesh);
    part(cyl(Math.max(0.002, r) * 1.02, 0.004, 20), M.nut, 0, 0.035, 0, cutterMesh, false); // a flute's land catching the light
  }

  /* ---------- chips ---------- */
  const MAXC = 700;
  const chipGeo = new THREE.TorusGeometry(0.0028, 0.0007, 4, 8, Math.PI * 1.3);
  const chipsMesh = new THREE.InstancedMesh(chipGeo, M.chip, MAXC);
  chipsMesh.count = 0;
  chipsMesh.castShadow = true;
  chipsMesh.frustumCulled = false;
  scene.add(chipsMesh);
  const chips = [];
  const dummy = new THREE.Object3D();
  function spawnChip(wx, wz, dir) {
    if (chips.length >= MAXC) chips.shift();
    const a = Math.random() * TAU;
    const sp = 0.4 + Math.random() * 1.2;
    chips.push({ p: new THREE.Vector3(wx, 0.004, wz), v: new THREE.Vector3(Math.cos(a) * sp - dir * 0.5, 0.6 + Math.random() * 1.4, Math.sin(a) * sp), r: new THREE.Euler(Math.random() * TAU, Math.random() * TAU, 0), w: (Math.random() - 0.5) * 30, rest: false, life: 1 });
  }
  function stepChips(dt, blast) {
    let moving = false;
    for (let i = chips.length - 1; i >= 0; i--) {
      const c = chips[i];
      if (blast && c.rest) {
        // the air blast: off the plate, away from the middle
        c.rest = false;
        const away = Math.sign(c.p.x) || 1;
        c.v.set(away * (1.5 + Math.random() * 2), 0.4 + Math.random() * 0.8, -0.5 - Math.random());
      }
      if (c.rest) continue;
      moving = true;
      c.v.y -= 9.8 * dt;
      c.p.addScaledVector(c.v, dt);
      c.r.x += c.w * dt;
      c.r.y += c.w * 0.7 * dt;
      if (blast) c.life -= dt * 0.9;
      const floor = onLetter(c.p) ? BIL + 0.0015 : 0.0015;
      if (c.p.y < floor && !blast) {
        c.p.y = floor;
        if (Math.abs(c.v.y) < 0.6) c.rest = true;
        c.v.multiplyScalar(0.3);
        c.v.y = Math.abs(c.v.y);
      }
      if (c.life <= 0 || c.p.y < -0.5) chips.splice(i, 1);
    }
    chipsMesh.count = chips.length;
    chips.forEach((c, i) => {
      dummy.position.copy(c.p);
      dummy.rotation.copy(c.r);
      dummy.scale.setScalar(clamp(c.life * 1.4, 0, 1));
      dummy.updateMatrix();
      chipsMesh.setMatrixAt(i, dummy.matrix);
    });
    chipsMesh.instanceMatrix.needsUpdate = true;
    return moving;
  }
  function onLetter(p) {
    const x = Math.round(p.x / k + W / 2);
    const y = Math.round(p.z / k + H / 2);
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    return md[(y * W + x) * 4] > 127;
  }

  /* ---------- the path: the page's cutter, pass for pass ---------- */
  const isLetter = (x, y) => {
    x |= 0;
    y |= 0;
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    return md[(y * W + x) * 4] > 127;
  };
  const nearLetter = (x, y, r) => {
    if (isLetter(x, y)) return true;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      if (isLetter(x + Math.cos(a) * r, y + Math.sin(a) * r)) return true;
    }
    return isLetter(x + r * 0.5, y) || isLetter(x - r * 0.5, y);
  };
  let passes = [];
  let band = 0;
  const rowsFor = (b, p) => {
    const top = b.y + p.r * 0.6;
    const bot = b.y + b.h - p.r * 0.6;
    const n = Math.max(1, Math.ceil((bot - top) / p.step));
    const out = [];
    for (let i = 0; i <= n; i++) out.push(top + ((bot - top) * i) / n);
    return out;
  };
  const cutsHere = (p, x, y) => (p.name === 'rough' ? !nearLetter(x, y, p.r + 1) : !isLetter(x, y) && nearLetter(x, y, band));
  const travelsHere = (p, x, y) => (p.name === 'rough' ? true : nearLetter(x, y, band + p.step * 2));
  function plan() {
    const scale = Math.max(0.5, Math.min(3.2, fontSize / 80));
    passes = [
      { r: 4.5 * scale, step: 5 * scale, feed: 2600, rapid: 15000, name: 'rough' },
      { r: 1.3 * scale, step: 2 * scale, feed: 3400, rapid: 17000, name: 'finish' },
    ];
    band = passes[0].r + passes[0].step + 2;
    const shares = [0.62, 0.38];
    passes.forEach((p, i) => {
      let est = 0;
      for (const b of bars) {
        let d = 1;
        for (const ry of rowsFor(b, p)) {
          let rx = d > 0 ? b.x : b.x + b.w;
          while (d > 0 ? rx < b.x + b.w : rx > b.x) {
            const eng = cutsHere(p, rx, ry);
            const sl = eng ? 2 : 6;
            est += sl / (eng ? p.feed : travelsHere(p, rx, ry) ? p.feed * 2.5 : p.rapid);
            rx += d * sl;
          }
          d = -d;
        }
      }
      const kk = est > 0 ? est / (seconds * shares[i]) : 1;
      p.feed *= kk;
      p.rapid *= kk;
    });
  }

  /* ---------- the run ---------- */
  let state = 'idle'; // idle → approach → cut → park → done
  let pi = 0;
  let bi = 0;
  let rows = [];
  let ri = 0;
  let rowY = 0;
  let dir = 1;
  let x = 0;
  let lifted = true;
  let t = 0;
  const head = { x: 0, y: 0.25, z: 0 }; // world, the cutter's tip
  const tipY = { x: 0.25, v: 0 };
  let sp = null;
  /* what changed since the last upload: the whole of each texture, or a rectangle of it */
  let full = true;
  const dr = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  function markDirty(x0, y0, x1, y1) {
    dr.x0 = Math.min(dr.x0, x0);
    dr.y0 = Math.min(dr.y0, y0);
    dr.x1 = Math.max(dr.x1, x1);
    dr.y1 = Math.max(dr.y1, y1);
  }
  const texDirty = () => full || dr.x1 > dr.x0;
  /* a frame's cutting is gathered into strokes (one per run of engaged travel) and drawn once per canvas:
   * the height map in black, the colour and the props with the plate as the stroke's pattern */
  let runs = []; // { r, pts: [[x, y], ...] }
  let cur = null;
  function cutAt(px, py, r) {
    if (!cur || cur.r !== r) {
      cur = { r, pts: [] };
      runs.push(cur);
    }
    cur.pts.push([px, py]);
  }
  function breakRun() {
    cur = null;
  }
  /* the finishing pass skims the rough skin off the letters' tops as it goes: a band per row, where the head has been */
  let revs = [];
  let rev = null;
  function revealAt(px, py, p) {
    const y0 = py - p.step / 2 - 1;
    if (!rev || rev.y0 !== y0) {
      rev = { y0, y1: py + p.step / 2 + 1, x0: px, x1: px };
      revs.push(rev);
    }
    rev.x0 = Math.min(rev.x0, px - p.r);
    rev.x1 = Math.max(rev.x1, px + p.r);
  }
  function flushCuts() {
    for (const r of revs) toPlate(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
    revs = [];
    rev = null;
    if (!runs.length) return;
    const hx = hC.getContext('2d');
    const cx = cC.getContext('2d');
    const px = pC.getContext('2d');
    const plateP = cx.createPattern(plateLayer, 'no-repeat');
    const propsP = px.createPattern(plateProps, 'no-repeat');
    for (const run of runs) {
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      const path = new Path2D();
      run.pts.forEach(([x, y], i) => {
        if (i) path.lineTo(x, y);
        else path.moveTo(x, y);
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      });
      if (run.pts.length === 1) path.lineTo(run.pts[0][0] + 0.01, run.pts[0][1]);
      for (const [ctx, style] of [[hx, '#000'], [cx, plateP], [px, propsP]]) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = run.r * 2 + (ctx === hx ? 0 : 1);
        if (ctx === cx) {
          // cut through: what was metal is plate again (or nothing, under a heading)
          ctx.save();
          ctx.globalCompositeOperation = 'destination-out';
          ctx.strokeStyle = '#000';
          ctx.stroke(path);
          ctx.restore();
        }
        ctx.strokeStyle = style;
        ctx.stroke(path);
      }
      markDirty(x0 - run.r - 2, y0 - run.r - 2, x1 + run.r + 2, y1 + run.r + 2);
    }
    runs = [];
    cur = null;
  }
  function start() {
    if (still) return;
    resetCanvases();
    rest();
    plan();
    pi = 0;
    bi = 0;
    rows = rowsFor(bars[0], passes[0]);
    ri = 0;
    rowY = rows[0];
    dir = 1;
    x = bars[0].x;
    setCutter(passes[0].r * k);
    state = 'approach';
    t = 0;
    sp?.stop();
    sp = spindle();
  }
  function finishNow() {
    resetCanvases(true);
    clamps.visible = offcuts.visible = false;
    state = 'done';
    head.x = parkX;
    head.z = parkZ;
    tipY.x = 0.3;
    dirty = true;
  }

  function step(dt) {
    t += dt;
    let blast = false;
    if (state === 'approach') {
      // rapid in from the park, spindle spinning up, then down to the bar
      const [wx, wz] = toWorld(x, rowY);
      const f = clamp(t / 0.9, 0, 1);
      const e = f * f * (3 - 2 * f);
      head.x = parkX + (wx - parkX) * e;
      head.z = parkZ + (wz - parkZ) * e;
      tipY.x = 0.25 + (BIL + 0.01 - 0.25) * e;
      if (f >= 1) state = 'cut';
    } else if (state === 'cut') {
      let tt = dt;
      while (tt > 0 && state === 'cut') {
        const p = passes[pi];
        const b = bars[bi];
        const engaged = cutsHere(p, x, rowY);
        const speed = engaged ? p.feed : travelsHere(p, x, rowY) ? p.feed * 2.5 : p.rapid;
        const stepLen = engaged ? 2 : 6;
        const cost = stepLen / speed;
        const frac = cost > tt ? tt / cost : 1;
        x += dir * stepLen * frac;
        tt -= cost * frac;
        lifted = !engaged;
        if (!engaged) breakRun();
        if (engaged) {
          cutAt(x, rowY, p.r);
          if (Math.random() < 0.35) {
            const [wx, wz] = toWorld(x, rowY);
            spawnChip(wx, wz, dir);
          }
        }
        if (p.name === 'finish') revealAt(x, rowY, p);
        if ((dir > 0 && x >= b.x + b.w) || (dir < 0 && x <= b.x)) {
          breakRun();
          dir = -dir;
          ri++;
          x = dir > 0 ? b.x : b.x + b.w;
          if (ri >= rows.length) {
            bi++;
            if (bi >= bars.length) {
              bi = 0;
              pi++;
              if (pi >= passes.length) {
                state = 'park';
                flushCuts();
                clearLetters(); // any sliver the passes left inside the cut goes: the finished letters stand
                t = 0;
                sp?.stop();
                sp = null;
                break;
              }
              setCutter(passes[pi].r * k);
            }
            dir = 1;
            rows = rowsFor(bars[bi], passes[pi]);
            ri = 0;
            x = bars[bi].x;
          }
          rowY = rows[ri];
        }
      }
      flushCuts();
      const [wx, wz] = toWorld(x, rowY);
      head.x = wx;
      head.z = wz;
      const want = lifted ? BIL + 0.006 : 0.0005;
      // the Z axis's spring in steps of at most 1/120 s: one step per frame is unstable below about 25 fps,
      // where it threw the cutter up and down between the bar and 40 cm
      for (let n = Math.ceil(dt * 120), h = dt / n, i = 0; i < n; i++) {
        tipY.v += ((want - tipY.x) * 900 - tipY.v * 50) * h;
        tipY.x = clamp(tipY.x + tipY.v * h, 0.0005, 0.4);
      }
      sp?.set(!lifted);
    } else if (state === 'park') {
      const f = clamp(t / 1.1, 0, 1);
      tipY.x += (0.28 - tipY.x) * Math.min(1, dt * 6);
      if (t > 0.35) {
        const e = clamp((t - 0.35) / 0.9, 0, 1);
        head.x += (parkX - head.x) * Math.min(1, dt * 4 * e);
        head.z += (parkZ - head.z) * Math.min(1, dt * 4 * e);
      }
      release(t);
      blast = t > 0.6;
      if (f >= 1 && t > 2.2 && chips.length === 0) {
        state = 'done';
        dirty = true;
      }
    }
    const moving = stepChips(dt, blast || state === 'done');
    return state !== 'done' && state !== 'idle' ? true : moving;
  }
  let parkX = 0;
  let parkZ = 0;
  function place() {
    carriage.position.x = head.x;
    beam.position.z = head.z - 0.11;
    carriage.position.z = head.z - 0.11;
    zAxis.position.set(head.x, tipY.x, head.z);
    cutter.rotation.y += 0.9;
  }

  /* ---------- the GPU copy: only the rectangle that changed is sent ---------- */
  function upload() {
    if (full) {
      const sx = hTex.image.getContext('2d');
      sx.filter = 'blur(0.8px)';
      sx.clearRect(0, 0, W, H);
      sx.drawImage(hC, 0, 0);
      hTex.needsUpdate = cTex.needsUpdate = pTex.needsUpdate = true;
    } else if (dr.x1 > dr.x0) {
      const x0 = clamp(Math.floor(dr.x0) - 3, 0, W);
      const y0 = clamp(Math.floor(dr.y0) - 3, 0, H);
      const w = clamp(Math.ceil(dr.x1) + 3, 0, W) - x0;
      const h = clamp(Math.ceil(dr.y1) + 3, 0, H) - y0;
      if (w > 0 && h > 0) {
        const sx = hTex.image.getContext('2d');
        sx.save();
        sx.beginPath();
        sx.rect(x0, y0, w, h);
        sx.clip();
        sx.clearRect(x0, y0, w, h);
        sx.filter = 'blur(0.8px)';
        sx.drawImage(hC, x0 - 4, y0 - 4, w + 8, h + 8, x0 - 4, y0 - 4, w + 8, h + 8);
        sx.restore();
        for (const [tx, c] of [[hTex, hTex.image], [cTex, cC], [pTex, pC]]) sub(tx, c, x0, y0, w, h);
      }
    }
    full = false;
    dr.x0 = dr.y0 = Infinity;
    dr.x1 = dr.y1 = -Infinity;
  }
  function sub(tx, c, x0, y0, w, h) {
    const p = renderer.properties.get(tx);
    if (!p.__webglTexture || p.__version !== tx.version) {
      tx.needsUpdate = true; // not on the GPU yet: send it whole
      return;
    }
    const gl = renderer.getContext();
    renderer.state.bindTexture(gl.TEXTURE_2D, p.__webglTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, tx.flipY);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, tx.premultiplyAlpha);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, tx.flipY ? H - y0 - h : y0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, c.getContext('2d').getImageData(x0, y0, w, h));
  }

  // lay out once the page has; start the cut once the fonts are in; a later resize shows the finished part
  let laidW = 0;
  let fontsIn = false;
  function settle() {
    if (gone) return;
    const w = (bed ? hero : mark).clientWidth;
    if (laidW && (!bed || Math.abs(w - laidW) < 2)) return; // a heading is laid out once; its owner handles a resize
    if (!layout()) return;
    const first = !laidW;
    laidW = w;
    if (first) {
      head.x = parkX;
      head.z = parkZ;
      if (still) finishNow();
      else if (fontsIn && !hold) start();
    } else finishNow();
  }
  let hold = !!o.hold; // a heading built ahead of time (heading-look's prepare) shows its stock and waits for run() to cut
  const ro = new ResizeObserver(settle);
  ro.observe(bed ? hero : mark);
  void document.fonts.ready.then(() => {
    fontsIn = true;
    if (gone) return;
    if (laidW && !still) {
      layout();
      if (!hold) start();
    } else settle();
  });

  // debug: a recorder can take the clock (manual) and step frames at a fixed rate
  let manual = false;
  // its own clock: the shared loop clips every frame to 0.05 s, which slows the whole cut on a phone under 20 fps
  let prevNow = 0;
  const untick = addTicker((dt, now) => {
    const real = prevNow ? (now - prevNow) / 1000 : dt;
    prevNow = now;
    if (!manual) tick(real);
  });
  let shown = false;
  function tick(dt) {
    if (!lit || gone || !ready3d(renderer, scene, cam)) return;
    dt = Math.min(dt, 0.1); // a 10 fps device still cuts in real time; only a longer stall (a hidden tab) is clipped
    let moving = false;
    if (state !== 'idle') moving = step(dt);
    if (!moving && !dirty && !texDirty()) return;
    upload();
    dirty = false;
    place();
    renderer.render(scene, cam);
    if (!shown) {
      // the picture is up: now the heading's own text can go transparent, and a heading's old frozen frame can go
      shown = true;
      mark.classList.add('is-live');
      for (const c of mark.querySelectorAll(':scope > canvas')) if (c !== canvas) c.remove();
    }
    if (state === 'done') {
      if (!bed) freeze();
      else if (!doneTold) {
        doneTold = true;
        o.onDone?.(); // the hero's cut is over: main.ts gets the machines below ready while nothing moves
      }
    }
  }
  let doneTold = false;
  function freeze() {
    // the last frame as a plain picture, and the WebGL context let go: a page has only so many
    const c = document.createElement('canvas');
    c.width = canvas.width;
    c.height = canvas.height;
    c.getContext('2d').drawImage(canvas, 0, 0);
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = canvas.style.cssText;
    canvas.replaceWith(c);
    dispose();
    o.onDone?.();
  }
  function dispose() {
    gone = true;
    untick();
    ro.disconnect();
    sp?.stop();
    sp = null;
    renderer.dispose();
    renderer.forceContextLoss();
  }
  if (bed)
    window.__hero = {
      state: () => {
        const v = new THREE.Vector3(head.x, tipY.x, head.z).project(cam);
        return { state, pi, bi, ri, chips: chips.length, tipH: tipY.x, tip: [Math.round(((v.x + 1) / 2) * canvas.clientWidth), Math.round(((1 - v.y) / 2) * canvas.clientHeight)] };
      },
      manual: (v) => (manual = v),
      advance: (dt, n = 1) => {
        for (let i = 0; i < n; i++) tick(dt);
      },
    };
  return {
    run() {
      hold = false;
      if (state === 'cut' || state === 'approach' || gone || !laidW || !fontsIn) return; // not laid out yet: settle() starts it
      start();
    },
    dispose() {
      if (gone) return;
      dispose();
      canvas.remove();
    },
  };
}

function measure(mc, s, ls) {
  return mc.measureText(s).width + ls * s.length;
}
function drawTracked(mc, s, x, y, ls) {
  if (!ls) {
    mc.fillText(s, x, y);
    return;
  }
  let cx = x;
  for (const ch of s) {
    mc.fillText(ch, cx, y);
    cx += mc.measureText(ch).width + ls;
  }
}
