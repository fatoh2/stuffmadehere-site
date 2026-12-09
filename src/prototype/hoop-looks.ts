// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * Question: what should the machines look like at "10x"? Three looks for the hoop, all on one
 * improved behaviour, switched with ?variant= (A is today's hoop, src/mechanisms/hoop.ts):
 *   B  flat lit metal: front view, real lit metal, shadows on the page
 *   C  real 3D shop: perspective, floor and wall, the camera leans with the pointer
 *   D  CAD to metal: the rig appears as a CAD drawing and becomes metal
 *   E  C and D together: a CAD drawing in an empty viewport becomes metal, then the workshop
 *      fades in around it
 * C1, C2, C3 are calmer backgrounds for C: the workshop washed out pale, the workshop in the dark with a
 * work light on the rig, and a softened workshop above a clean concrete floor.
 * C and E stand the rig on a gantry in a real workshop: a Poly Haven panorama (CC0) projected
 * onto a ground plane, slightly soft as if the camera were focused on the hoop.
 * The behaviour: while you hold the ball the hoop moves to the far side, so a throw needs a real
 * save; the path the ball would have taken and where the hoop was are drawn; a made basket
 * rattles the rim and kicks the net; a long save replays at 1/4 speed. */
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { GroundedSkybox } from 'three/examples/jsm/objects/GroundedSkybox.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ?nophone, ?nomerge and ?polyhaven turn the phone tier, the merged still parts and the self-hosted workshop off, to measure each against itself
const SPEED_Q = new URLSearchParams(location.search);
/* real light for the metal to reflect: Poly Haven HDRIs (CC0), a photo studio and a machine shop. The workshop's light and
 * panorama are served from this site (public/proto): the light halved to 512 px, 446 kB instead of 1.7 MB, because the
 * hero waits for it and on a slow phone that wait was its download */
const OWN = !SPEED_Q.has('polyhaven');
export const HDRI = (n) => (OWN && n === 'workshop' ? '/proto/workshop-512.hdr' : `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/${n}_1k.hdr`);
export const PANO = (n) => (OWN && n === 'workshop' ? '/proto/workshop.webp' : `https://cdn.polyhaven.com/asset_img/primary/${n}.png?width=1920&format=webp`);
export const SHOP_ROT = 1.2; // turns the workshop so the bench and the white brick wall sit behind the rig
/* speed, the phone tier: on a touch phone the 3D draws at most 1.5 device pixels per CSS pixel (the GPU-bound looks ran
 * 60% faster at 1.5 than at 2), without antialiasing, with 1024 px shadow maps; 2D overlays keep their full sharpness */
export const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 768 && !SPEED_Q.has('nophone');
export const GPU_DPR = Math.min(devicePixelRatio, PHONE ? 1.5 : 2);
export const SHADOW = PHONE ? 1024 : 2048;
// speed: each light file is fetched and decoded once for every look on the page
const hdrs = {};
const loadHDR = (n) =>
  (hdrs[n] ??= new RGBELoader().loadAsync(HDRI(n)).then((t) => {
    t.mapping = THREE.EquirectangularReflectionMapping;
    return t;
  }));
/* a machine's light: `set` gets the light file prefiltered for reflections, now and again each time its WebGL context comes
 * back (new light also makes every look get ready and redraw). The first machine on the page prefilters it on its own
 * graphics context (two shaders and some 25 passes, 60-400 ms); the numbers are read back once and the rest only upload
 * them. A page may keep only LIVE contexts, and the machines nearest the view have them: opening one more lets the
 * farthest go, and once the page sits still after a scroll the ones now nearest come back. */
const pool = [];
const lost = (m) => m.r.getContext().isContextLost();
function share() {
  // a canvas not in the page yet is being mounted; one that left it has been let go for good
  for (let i = pool.length; i--; ) if (!pool[i].el.isConnected && lost(pool[i])) pool.splice(i, 1);
  const far = new Map(pool.map((m) => [m, m.el.isConnected ? away(m.el) : 0]));
  const by = [...pool].sort((a, b) => far.get(a) - far.get(b));
  const back = by.slice(0, LIVE).filter(lost);
  let room = LIVE - pool.filter((m) => !lost(m)).length;
  for (const m of by.slice(LIVE).reverse()) if (room < back.length && !lost(m)) { m.ext?.loseContext(); room++; }
  for (const m of back.slice(0, Math.max(0, room))) setTimeout(() => lost(m) && m.ext?.restoreContext()); // after the loss above is done
}
let sharing = false;
addEventListener('scroll', () => {
  if (sharing) return;
  sharing = true;
  inTurn(() => ((sharing = false), share()));
}, { passive: true });
const prefiltered = {}; // name -> the prefiltered light read back, or null where it cannot be read: then each machine prefilters its own
async function readBack(renderer, rt) {
  const { width, height } = rt;
  const data = new Uint16Array(width * height * 4);
  await renderer.readRenderTargetPixelsAsync(rt, 0, 0, width, height, data);
  return { data, width, height };
}
export function onLight(renderer, name, set) {
  const el = renderer.domElement;
  const gone = () => renderer.getContext().isContextLost(); // run again once it is back
  const run = async () => {
    let give; // set for the first machine to ask: it hands the light to the rest
    const got = await (prefiltered[name] ?? void (prefiltered[name] = new Promise((res) => (give = res))));
    const tex = await loadHDR(name);
    if (gone()) return give?.(null);
    if (got) {
      const env = new THREE.DataTexture(got.data, got.width, got.height, THREE.RGBAFormat, THREE.HalfFloatType, THREE.CubeUVReflectionMapping, undefined, undefined, THREE.LinearFilter, THREE.LinearFilter, 1, THREE.LinearSRGBColorSpace);
      env.needsUpdate = true;
      return set(env);
    }
    const pm = new THREE.PMREMGenerator(renderer);
    const rt = pm.fromEquirectangular(tex);
    tex.dispose();
    pm.dispose();
    give?.(readBack(renderer, rt).catch(() => null));
    set(rt.texture);
  };
  el.addEventListener('webglcontextrestored', () => {
    renderer.shadowMap.needsUpdate = true;
    run();
  });
  run();
  pool.push({ r: renderer, el, ext: renderer.getContext().getExtension('WEBGL_lose_context') });
  share();
}
/* the workshop behind a machine. Speed: the photo is softened and wrapped on its dome once for the page (0.1-0.3 s; eight
 * machines each did their own), `set` places this machine's own mesh of it */
const ROOM_FILTER = 'blur(4.5px) grayscale(0.45) contrast(0.68) brightness(1.1)';
const rooms = {};
async function makeRoom(filter, wash) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = PANO('workshop');
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const x = c.getContext('2d');
  x.filter = filter;
  x.drawImage(img, 0, 0);
  x.filter = 'none';
  x.fillStyle = wash;
  x.fillRect(0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return new GroundedSkybox(t, 2.7, 60);
}
export function onRoom(scene, set, filter = ROOM_FILTER, wash = 'transparent') {
  void (rooms[filter] ??= makeRoom(filter, wash).catch(() => null)).then((room) => {
    if (!room) return; // no photo: the machine stands in front of its plain background
    const sky = new THREE.Mesh(room.geometry, new THREE.MeshBasicMaterial({ map: room.material.map, depthWrite: false, fog: false }));
    sky.position.y = 2.7 - 0.01;
    sky.renderOrder = -10; // drawn first, so what is see-through lands on top of it
    set(sky);
    scene.add(sky);
    prepared.delete(scene); // the room's shader and picture are new: it gets ready again, in pieces
  });
}
/* speed: a look's frame loop returns early until this is true. A scene's first frame (and its first after the light or fog
 * changes) costs 0.1-1.5 s: its shaders compile, and every part's first use blocks for a few ms more. So before it, the
 * look's frame is drawn in pieces nobody sees (prepare, below), each once the page has sat still (lib/idle.ts): off screen
 * in turns of about 8 ms, on screen about 24 ms a frame. It also makes the renderer redraw its shadow maps only when
 * something they show moved. A look that draws through a composer passes it. */
const prepared = new WeakMap();
const onScreen = (el) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
};
export function ready3d(renderer, scene, cam, composer = null) {
  shadowsOnChange(renderer);
  const lost = () => renderer.getContext().isContextLost();
  if (lost()) return false;
  let c = prepared.get(scene);
  if (!c || c.env !== scene.environment || c.fog !== scene.fog) {
    const run = (c = { env: scene.environment, fog: scene.fog, ok: false });
    const seen = new WeakMap();
    run.step = (ms) => (run.ok = prepare(renderer, () => (composer ? composer.render() : renderer.render(scene, cam)), scene, seen, ms));
    prepared.set(scene, run);
    const over = () => run.ok || lost() || prepared.get(scene) !== run;
    const turn = () => {
      run.step(8);
      inTurn(turn, over, renderer.domElement, true);
    };
    inTurn(turn, over, renderer.domElement, true);
  }
  if (!c.ok && settled() && onScreen(renderer.domElement)) c.step(24);
  shownOnce(renderer.domElement, c.ok);
  return c.ok;
}
/* a machine's canvas is data-pending from its first check until its first whole frame, then says so ('machineshown'):
 * the still in front of its section (lib/posters.ts) waits for every canvas there */
const shown = new WeakSet();
function shownOnce(el, ok) {
  if (shown.has(el)) return;
  if (!ok) return void (el.dataset.pending ??= '');
  shown.add(el);
  delete el.dataset.pending;
  el.dispatchEvent(new Event('machineshown', { bubbles: true }));
}
/* one piece of a first frame: draws it, but skips each part already drawn in an earlier piece, the rest once `ms` is up,
 * and any part whose shader the driver is still compiling. three.js asks for a new shader's error log before its first use,
 * which waits for the compile; here that question is answered with "not yet" instead, so the compiles run side by side off
 * the main thread. Being the real frame it covers shadow, clipping and composer shaders too, which compileAsync leaves
 * out. Hidden parts are in it (a ball that shows up mid-run cost 50-100 ms right then); only one corner pixel is drawn
 * to. True once nothing is left. */
const NOT_YET = Symbol('still compiling');
function prepare(renderer, draw, scene, seen, ms) {
  const gl = renderer.getContext();
  const direct = renderer.renderBufferDirect;
  let spent = 0; // ms on first uses only: walking the scene alone can take 8 ms on a busy computer, one part a piece
  let left = false;
  renderer.renderBufferDirect = (cam, sc, geometry, material, object, group) => {
    const key = material.id + '|' + material.side; // a see-through two-sided part is drawn once per side
    const done = seen.get(object) ?? new Set();
    if (done.has(key)) return;
    if (spent > ms) return void (left = true);
    const t = performance.now();
    try {
      direct(cam, sc, geometry, material, object, group);
      seen.set(object, done.add(key));
    } catch (e) {
      if (e !== NOT_YET) throw e;
      left = true;
    }
    spent += performance.now() - t;
  };
  if (renderer.extensions.has('KHR_parallel_shader_compile'))
    gl.getProgramInfoLog = (p) => {
      if (!gl.getProgramParameter(p, 0x91b1)) throw NOT_YET; // COMPLETION_STATUS_KHR
      return WebGL2RenderingContext.prototype.getProgramInfoLog.call(gl, p);
    };
  const undo = [];
  unhide(scene, undo);
  const test = renderer.getScissorTest();
  const box = renderer.getScissor(new THREE.Vector4());
  renderer.setScissor(0, 0, 1, 1);
  renderer.setScissorTest(true);
  renderer.shadowMap.needsUpdate = true;
  try {
    draw();
  } finally {
    renderer.renderBufferDirect = direct;
    delete gl.getProgramInfoLog;
    for (const u of undo) u();
    renderer.setScissor(box);
    renderer.setScissorTest(test);
    renderer.shadowMap.needsUpdate = true; // these shadow maps are in pieces
  }
  return !left;
}
// shows every hidden part and stops parts out of the camera's sight being left out; a light stays out where it or a group
// above it is hidden, so the shaders are built for the lights the scene really has
function unhide(o, undo, off = false) {
  off ||= !o.visible;
  const { visible, frustumCulled } = o;
  o.visible = !o.isLight || !off;
  o.frustumCulled = false;
  undo.push(() => Object.assign(o, { visible, frustumCulled }));
  for (const c of o.children) unhide(c, undo, off);
}
/* speed: a machine that is built but not in view yet gets ready (in idle turns) and draws its first whole frame off screen,
 * so it is there as it scrolls in. Call it from the frame loop while hidden, with the ready3d check and the frame to draw. */
const warmed = new WeakMap();
export function warmHidden(scene, ready, draw) {
  if (!ready() || warmed.get(scene) === prepared.get(scene)) return;
  warmed.set(scene, prepared.get(scene)); // a light or fog that arrives later means new shaders: drawn again
  draw();
}
function shadowsOnChange(r) {
  if (r.__shadowsOnChange) return;
  r.__shadowsOnChange = true;
  r.shadowMap.autoUpdate = false;
  const render = r.render.bind(r);
  const seen = new WeakMap(); // scene -> the numbers its shadow maps were last drawn from
  r.render = (scene, cam) => {
    if (scene.isScene && r.shadowMap.enabled) {
      if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld();
      let k = seen.get(scene);
      if (!k) seen.set(scene, (k = []));
      if (casters(scene, k)) r.shadowMap.needsUpdate = true;
    }
    render(scene, cam);
  };
}
/* speed, fewer draw calls: a group's direct mesh children that never move within it (a stand, a shelf, a head block's
 * plates and bolts) become one mesh per material and shadow flags, in the group's space, so the group can still move as
 * a whole. Call it once the group is built. Sub-groups, `keep` parts (ones the look moves or changes later), hidden,
 * transparent or multi-material meshes and a material's lone mesh stay as they are. */
export function mergeStatic(group, keep = []) {
  if (SPEED_Q.has('nomerge')) return;
  const sets = new Map();
  for (const o of group.children) {
    if (!o.isMesh || o.isInstancedMesh || !o.visible || o.children.length || keep.includes(o)) continue;
    if (Array.isArray(o.material) || o.material.transparent || o.geometry.morphAttributes.position) continue;
    const key = [o.material.id, o.castShadow, o.receiveShadow, o.renderOrder, Object.keys(o.geometry.attributes).sort().join()].join('|');
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push(o);
  }
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const geo = mergeGeometries(list.map((o) => {
      o.updateMatrix();
      return (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix);
    }));
    if (!geo) continue;
    const one = new THREE.Mesh(geo, list[0].material);
    Object.assign(one, { castShadow: list[0].castShadow, receiveShadow: list[0].receiveShadow, renderOrder: list[0].renderOrder });
    for (const o of list) group.remove(o);
    group.add(one);
  }
}
/* writes numbers into k in order; done() says whether any differs from what k held (the last frame's numbers). Numbers
 * count to 1e-5 (a hundredth of a millimetre in these scenes): a spring or an ease toward zero keeps changing its last
 * digits for minutes, which would keep a still machine redrawing */
function tracker(k) {
  let i = 0;
  let diff = false;
  const put = (x) => {
    const v = Math.round(x * 1e5);
    if (k[i] !== v) {
      k[i] = v;
      diff = true;
    }
    i++;
  };
  const putAll = (a) => {
    for (let j = 0; j < a.length; j++) put(a[j]);
  };
  const done = () => {
    if (k.length !== i) {
      k.length = i;
      diff = true;
    }
    return diff;
  };
  return { put, putAll, done };
}
/* speed: for a look that runs every frame, whether anything drawn differs from its last drawn frame: what is visible and
 * where, the camera, geometry, materials, textures, lights, the canvas size. A still machine then costs no drawing; the
 * canvas keeps showing its last picture. (A shader uniform animated by hand would be missed: none of these looks has one.) */
/* speed: idle motion (the putter's flag, the launcher's idle roll) runs while someone is around the machine and eases out
 * after `secs` with no pointer, wheel or key over it, so changed() can skip the still frames. Call it once a frame; it
 * gives 1 (moving) to 0 (still). Coming back on screen counts as someone around */
export function idleCalm(el, secs = 5) {
  let still = 0;
  let k = 1;
  let seen = -1e9;
  const wake = () => (still = 0);
  for (const e of ['pointermove', 'pointerdown', 'wheel', 'keydown']) el.addEventListener(e, wake, { passive: true });
  return (now, dt) => {
    if (now - seen > 500) still = 0;
    seen = now;
    still += dt;
    k = still < secs ? Math.min(1, k + dt / 0.6) : Math.max(0, k - dt / 1.5);
    return k;
  };
}
const lastFrame = new WeakMap();
const MAPS = ['map', 'emissiveMap', 'alphaMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'normalMap', 'displacementMap', 'aoMap'];
export function changed(renderer, scene, cam) {
  let k = lastFrame.get(scene);
  if (!k) lastFrame.set(scene, (k = []));
  const { put, putAll, done } = tracker(k);
  if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld();
  if (!cam.parent) cam.updateMatrixWorld();
  put(renderer.domElement.width);
  put(renderer.domElement.height);
  put(renderer.toneMappingExposure);
  putAll(cam.matrixWorld.elements);
  putAll(cam.projectionMatrix.elements);
  const bg = scene.background;
  put(bg?.isColor ? bg.r + bg.g * 2 + bg.b * 4 : (bg?.id ?? -1));
  put(scene.environment?.id ?? -1);
  put(scene.environmentIntensity);
  put(scene.fog ? scene.fog.near + scene.fog.far * 1e3 : -1);
  const mats = new Set();
  scene.traverseVisible((o) => {
    put(o.id);
    putAll(o.matrixWorld.elements);
    if (o.isLight) {
      put(o.intensity);
      put(o.color.r + o.color.g * 2 + o.color.b * 4);
      return;
    }
    const g = o.geometry;
    if (g) {
      put(g.id);
      put(g.attributes.position?.version ?? 0);
      put(g.attributes.color?.version ?? 0);
      put(g.index?.version ?? 0);
      put(g.drawRange.start);
      put(g.drawRange.count);
    }
    if (o.isInstancedMesh) {
      put(o.count);
      put(o.instanceMatrix.version);
      put(o.instanceColor?.version ?? 0);
    }
    const m = o.material;
    if (m) for (const x of Array.isArray(m) ? m : [m]) {
      put(x.id);
      mats.add(x);
    }
  });
  for (const m of mats) {
    // three.js draws a see-through two-sided material in two passes and bumps its version for each: every drawn frame would ask for the next
    if (!(m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass)) put(m.version);
    put(+m.visible);
    put(m.opacity);
    for (const c of [m.color, m.emissive]) put(c ? c.r + c.g * 2 + c.b * 4 : -1);
    put(m.emissiveIntensity ?? 0);
    put(m.roughness ?? 0);
    put(m.metalness ?? 0);
    put(m.envMapIntensity ?? 0);
    for (const s of MAPS) {
      const t = m[s];
      put(t ? t.id : -1);
      if (t) {
        put(t.version);
        put(t.offset.x);
        put(t.offset.y);
      }
    }
    if (m.clippingPlanes) for (const p of m.clippingPlanes) put(p.constant);
  }
  return done();
}
// everything a shadow map is drawn from: casters' and lights' transforms, geometry, depth textures, shadow cameras.
// Writes it into k and says whether anything differs from last time.
function casters(scene, k) {
  const { put, putAll, done } = tracker(k);
  scene.traverseVisible((o) => {
    if (!o.castShadow) return;
    put(o.id);
    putAll(o.matrixWorld.elements);
    if (o.isLight) {
      if (o.target) putAll(o.target.matrixWorld.elements);
      putAll(o.shadow.camera.projectionMatrix.elements);
      put(o.shadow.mapSize.x);
      put(o.angle ?? 0);
      put(o.distance ?? 0);
      return;
    }
    const g = o.geometry;
    if (g) {
      put(g.id);
      put(g.attributes.position?.version ?? 0);
      put(g.index?.version ?? 0);
      put(g.drawRange.start);
      put(g.drawRange.count);
    }
    if (o.isInstancedMesh) {
      put(o.count);
      put(o.instanceMatrix.version);
    }
    for (const m of [o.material, o.customDepthMaterial]) {
      if (!m || Array.isArray(m)) continue;
      put(m.id);
      put(+m.visible);
      put(m.displacementMap?.version ?? -1);
      put(m.alphaMap?.version ?? -1);
      put(m.alphaTest ? (m.map?.version ?? -1) : -2);
      if (m.clippingPlanes) for (const p of m.clippingPlanes) put(p.constant);
    }
  });
  return done();
}
import { axis, stepAxis, clamp } from '../lib/motor';
import { cue } from '../lib/sound';
import { away, inTurn, LIVE, settled } from '../lib/idle';
import { mountCannon } from './cannon-look';

const G = 9.81;
const BR = 0.11; // ball radius, m
const RR = 0.2; // rim radius, m
const NET_D = 0.36; // net depth, m
const INK = '21,22,26';
const BLUE = '29,111,196';

const reachIn = (T, a) => (T < (2 * a.vmax) / a.amax ? (a.amax * T * T) / 4 : a.vmax * T - (a.vmax * a.vmax) / a.amax);
// the hoop rides its motor through a soft, critically damped coupling (about 33 ms; 50 felt slow, owner 2026-12-06): a start or a stop eases in instead of
// jumping to full acceleration in one step, and it never swings past where it stops (it overshot by mm and wobbled back).
// mp and mv are the motor's own position and speed; the planner runs this same step forward
const SOFT = 60;
const drive = (p, vmax, amax) => ({ ...axis(p, vmax, amax), mp: p, mv: 0 });
function stepDrive(a, target, dt) {
  const p = a.p;
  const v = a.v;
  a.p = a.mp;
  a.v = a.mv;
  stepAxis(a, target, dt);
  a.mp = a.p;
  a.mv = a.v;
  a.v = v + (SOFT * SOFT * (a.mp - p) - 2 * SOFT * v) * dt;
  a.p = p + a.v * dt;
  // settled: at rest exactly, or the planner never sees it stopped (and runs every catch out in full, every frame)
  if (!a.mv && Math.abs(a.mp - a.p) < 2e-4 && Math.abs(a.v) < 0.01) { a.p = a.mp; a.v = 0; }
}
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function mountHoopLooks(variant, o) {
  const SHOP = variant.startsWith('C') || variant === 'E';
  const BG = variant.startsWith('C') ? variant.slice(1) || '0' : '0'; // '' plain, 1 pale, 2 dim, 3 clean floor
  const DARK = BG === '2' || BG === '5';
  const PALE = BG === '1' || BG === '4';
  const CLEAN = BG === '3' || BG === '4' || BG === '5'; // our own concrete floor in front of the softened room
  const PAPER = '232,233,230';
  const CAD = variant === 'D' || variant === 'E';
  const look = SHOP ? 'shop' : CAD ? 'cad' : 'flat';
  const section = o.section;
  const canvas = o.canvas;
  o.score.hidden = true;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  section.classList.add('proto-hoop');

  const over = document.createElement('canvas');
  over.className = 'miss__rig';
  over.style.pointerEvents = 'none';
  canvas.after(over);
  const g2 = over.getContext('2d');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !PHONE, alpha: true });
  renderer.setPixelRatio(GPU_DPR);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = look === 'shop' ? 1.05 : 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.localClippingEnabled = CAD;

  const scene = new THREE.Scene();
  if (!SHOP) scene.environment = studio(renderer); // until the light file is here; the workshop's already is, and this took 0.1-0.3 s
  scene.environmentIntensity = look === 'shop' ? 0.7 : 0.95;
  onLight(renderer, SHOP ? 'workshop' : 'studio_small_09', (env) => {
    scene.environment = env;
    scene.environmentRotation.y = SHOP ? -SHOP_ROT : -0.6;
    scene.environmentIntensity = DARK ? 0.28 : 1.0;
  });
  if (CAD) scene.background = new THREE.Color(0xf2f4f7);

  // the workshop: a panorama projected onto a ground plane, softened like an out-of-focus background
  let sky = null;
  let skyFade = CAD ? 0 : 1;
  const SOFTEN = {
    0: 'blur(2.2px) contrast(0.88) brightness(1.05) saturate(0.88)',
    1: 'blur(5px) grayscale(0.7) contrast(0.5) brightness(1.22)',
    2: 'blur(4px) grayscale(0.5) contrast(0.85) brightness(0.3)',
    3: ROOM_FILTER,
    4: 'blur(5px) grayscale(0.85) contrast(0.5) brightness(1.22)',
    5: 'blur(4.5px) grayscale(0.55) contrast(0.85) brightness(0.3)',
  };
  // SPIKE: ?splat[=bedroom|garage][&res=0.5][&sharp] puts a Gaussian-splat scan (Spark, its public sample scans) behind the rig instead of the panorama
  const SPLAT = SHOP ? new URLSearchParams(location.search).get('splat') : null;
  const meter = SPLAT !== null || new URLSearchParams(location.search).has('fps') ? fpsMeter(SPLAT) : null;
  if (SPLAT !== null) mountSplat(SPLAT);
  if (SHOP && SPLAT === null) {
    onRoom(scene, (room) => {
      sky = room;
      sky.rotation.y = SHOP_ROT;
      sky.material.transparent = skyFade < 1;
      sky.material.opacity = skyFade;
    }, SOFTEN[BG], PALE ? 'rgba(232,233,230,0.4)' : undefined); // pale: the room fades toward the page grey so it reads as a memory of a workshop
  }
  function mountSplat(name) {
    // a room is placed with its capture centre on the rig's camera: a scan only looks right from near where it was filmed
    const scans = {
      bedroom: { url: 'https://storage.googleapis.com/forge-dev-public/painted_bedroom.spz', mb: 7.8, s: 1.4 }, // World Labs sample (AI-made room)
      garage: { url: 'https://huggingface.co/aleatorydialogue/trained_splats/resolve/main/garage.splat', mb: 12.8, s: 1 }, // Apache-2.0 phone-style capture
    };
    const scan = scans[name] ?? scans.bedroom;
    const res = Number(new URLSearchParams(location.search).get('res')) || 1; // ?res=0.5 draws the scan at half resolution
    const t0 = performance.now();
    // Spark needs three 0.180 (0.170 fails: no THREE.Timer), so the scan gets its own renderer on a canvas behind the
    // rig's transparent one, drawn with the rig's camera each frame: always behind the rig, which a backdrop is anyway
    const bg = document.createElement('canvas');
    bg.className = 'miss__rig';
    bg.style.pointerEvents = 'none';
    // softened like the panorama (an out-of-focus background) unless ?sharp
    if (!new URLSearchParams(location.search).has('sharp')) bg.style.filter = SOFTEN[BG];
    canvas.before(bg);
    Promise.all([import('https://esm.sh/three@0.180.0'), import('https://esm.sh/@sparkjsdev/spark@2.4.0?deps=three@0.180.0')])
      .then(async ([T, { SparkRenderer, SplatMesh }]) => {
        const tCode = performance.now();
        const r = new T.WebGLRenderer({ canvas: bg, antialias: false });
        r.setPixelRatio(Math.min(devicePixelRatio, 2) * res);
        const s = new T.Scene();
        s.add(new SparkRenderer({ renderer: r }));
        const m = new SplatMesh({ url: scan.url });
        m.quaternion.set(1, 0, 0, 0); // the scans are stored upside down (camera convention)
        m.scale.setScalar(scan.s);
        s.add(m);
        splat = { r, s, m, c: new T.PerspectiveCamera(), w: 0, h: 0, pose: '', settle: 0 };
        await m.initialized;
        window.__splat = { m, box: m.getBoundingBox() };
        meter?.note(`code ${((tCode - t0) / 1000).toFixed(1)} s, scan ${scan.mb} MB, ready at ${((performance.now() - t0) / 1000).toFixed(1)} s${res !== 1 ? `, res ${res}` : ''}`);
      })
      .catch((e) => meter?.note(`failed: ${e.message}`));
  }
  let splat = null;
  function drawSplat() {
    if (!splat) return;
    const { r, s, c, m } = splat;
    if (splat.w !== cw || splat.h !== ch) {
      r.setSize(cw, ch, false);
      m.position.copy(camBase);
      splat.w = cw;
      splat.h = ch;
    }
    // the scan is still: draw it only while the camera moves, and for a second after so the depth sort can settle
    const pose = cam.position.toArray().concat(cam.quaternion.toArray(), cam.fov, cw, ch).map((v) => v.toFixed(4)).join();
    if (pose !== splat.pose) {
      splat.pose = pose;
      splat.settle = 60;
    }
    if (splat.settle-- <= 0) return;
    c.position.copy(cam.position);
    c.quaternion.copy(cam.quaternion);
    Object.assign(c, { fov: cam.fov, aspect: cam.aspect, near: cam.near, far: cam.far });
    c.updateProjectionMatrix();
    r.render(s, c);
  }

  /* ---------- layout (metres) ---------- */
  const L = { W: 8, H: 4.4, railY: 4, xmin: -3, xmax: 3, ymin: 2, ymax: 3, homeX: 1, homeY: 2.8, phone: false };
  let cw = 1;
  let ch = 1;
  function layout() {
    const aspect = cw / ch;
    L.phone = aspect < 0.8;
    const PW = cw < 600 ? 2.1 : 2.8; // m across a portrait screen: on a phone the hoop a third larger than the 2.8 it was
    L.W = L.phone ? PW : 4.4 * aspect;
    L.H = L.phone ? PW / aspect : 4.4;
    L.railY = L.H - (L.phone ? 1.35 : 0.42);
    L.xmin = -L.W / 2 + 0.5;
    L.xmax = L.W / 2 - 0.5;
    L.ymax = L.railY - 0.95;
    L.ymin = L.phone ? L.H * 0.42 : 2.25;
    L.homeX = L.phone ? 0 : L.W * 0.17;
    L.homeY = L.ymax - 0.1;
  }

  /* ---------- camera and lights ---------- */
  const FOV = look === 'shop' ? 32 : 13;
  const cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  const camBase = new THREE.Vector3();
  const lookBase = new THREE.Vector3();
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const focus = { k: 0, x: 0, y: 0, z: 0 }; // replay close-up, 0 = off
  let scrim = null;
  if (SHOP && !DARK) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 320;
    const x = c.getContext('2d');
    const k = BG === '0' ? 1 : 0.6;
    for (const [cx, cy, r, a] of [[0, 300, 230, 0.78 * k], [512, 320, 150, 0.7 * k]]) {
      const gr = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      gr.addColorStop(0, `rgba(232,233,230,${a})`);
      gr.addColorStop(0.55, `rgba(232,233,230,${a * 0.75})`);
      gr.addColorStop(1, 'rgba(232,233,230,0)');
      x.fillStyle = gr;
      x.fillRect(0, 0, 512, 320);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    scrim = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, opacity: skyFade }));
    scrim.position.z = -30;
    cam.add(scrim);
    scene.add(cam);
  }
  function placeCamera() {
    cam.aspect = cw / ch;
    const dist = L.H / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    if (look === 'shop') {
      camBase.set(L.W * 0.26, 2.0, dist * 1.02);
      lookBase.set(L.W * 0.03, L.H / 2 + 0.05, -0.3);
    } else {
      camBase.set(0, L.H / 2 + 0.9, dist);
      lookBase.set(0, L.H / 2, 0);
    }
    cam.updateProjectionMatrix();
    if (scrim) {
      const h = 2 * 30 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * 1.1;
      scrim.scale.set(h * cam.aspect * 1.1, h, 1);
    }
  }

  const key = new THREE.DirectionalLight(0xfff6ea, look === 'shop' ? 1.5 : 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(SHADOW, SHADOW);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = look === 'shop' ? 6 : 10;
  key.shadow.blurSamples = 16;
  scene.add(key, key.target);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8d8c88, look === 'shop' ? 0.12 : 0.55));
  function placeLights() {
    key.target.position.set(0, L.H / 2, -0.5);
    if (SHOP) {
      key.target.position.set(0, 0, -1.5);
      key.position.set(-2.2, 9, 3.5);
    } else key.position.set(-2.6, L.H / 2 + 5, 8);
    const s = Math.max(L.W, L.H) / 2 + (SHOP ? 5 : 2);
    Object.assign(key.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.5, far: 40 });
    key.shadow.camera.updateProjectionMatrix();
  }
  let lamp = null;
  if (look === 'shop') {
    lamp = new THREE.SpotLight(0xfff0dc, DARK ? 150 : 35, 0, DARK ? 0.55 : 0.7, DARK ? 0.8 : 0.7, 1.6);
    if (DARK) {
      lamp.castShadow = true;
      lamp.shadow.mapSize.set(1024, 1024);
      lamp.shadow.bias = -0.0004;
      lamp.shadow.radius = 6;
      key.castShadow = false;
      key.intensity = 0.35;
    }
    scene.add(lamp, lamp.target);
  }

  /* ---------- materials ---------- */
  const clip = new THREE.Plane(new THREE.Vector3(-1, 0, 0), CAD ? -99 : 99);
  const brushed = brushedMap();
  const M = {
    alu: new THREE.MeshStandardMaterial({ color: 0xd8dbdf, metalness: 1, roughness: 1, roughnessMap: brushed }),
    steel: new THREE.MeshStandardMaterial({ color: 0x8e9399, metalness: 1, roughness: 0.75, roughnessMap: brushed }),
    black: new THREE.MeshStandardMaterial({ color: 0x1c1d20, metalness: 0.55, roughness: 0.4 }),
    slot: new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.2, roughness: 0.8 }),
    acrylic: new THREE.MeshPhysicalMaterial({ color: 0xf7f8f9, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 }),
    rim: new THREE.MeshStandardMaterial({ color: 0xff5a1f, metalness: 0.25, roughness: 0.36 }),
    bolt: new THREE.MeshStandardMaterial({ color: 0x17181a, metalness: 0.85, roughness: 0.28 }),
    net: new THREE.MeshStandardMaterial({ color: 0xf0f0ec, roughness: 0.85 }),
  };
  if (CAD) for (const m of Object.values(M)) if (m !== M.net) Object.assign(m, { clippingPlanes: [clip], clipShadows: true });
  const cadLine = new THREE.LineBasicMaterial({ color: 0x1d6fc4, transparent: true, opacity: 1 });
  const cadEdges = [];

  function part(geo, mat, x = 0, y = 0, z = 0, parent) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    if (CAD && geo.userData.size) {
      const [w, h, d] = geo.userData.size;
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), cadLine);
      m.add(e);
      cadEdges.push(e);
    }
    parent.add(m);
    return m;
  }
  const box = (w, h, d, r = 0.006) => rbox(w, h, d, r);
  const cyl = (r, l, s = 24) => new THREE.CylinderGeometry(r, r, l, s);

  /* ---------- the back of the scene ---------- */
  const backG = new THREE.Group();
  scene.add(backG);
  let floorGrid = null;
  function buildBack() {
    backG.clear();
    if (SHOP) {
      // shadows on the photographed floor
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(80, 80),
        CLEAN
          ? new THREE.MeshStandardMaterial({ color: DARK ? 0x46474a : PALE ? 0xdcdddb : 0xd8d6d0, roughness: 0.86, map: grain(0.03) })
          : new THREE.ShadowMaterial({ opacity: DARK ? 0.6 : 0.42 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = !CLEAN;
      backG.add(floor);
      if (CLEAN) {
        scene.fog = new THREE.Fog(DARK ? 0x1c1d1f : PALE ? 0xd9dad7 : 0xd6d2c6, 9, 24);
        // the clean floor carries C1's shadows: the same catcher, not fogged, so the long ones reach the back wall
        const shade = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: DARK ? 0.6 : 0.42, fog: false }));
        shade.rotation.x = -Math.PI / 2;
        shade.position.y = 0.002;
        shade.receiveShadow = true;
        backG.add(shade);
      }
      if (CAD) {
        floorGrid = new THREE.GridHelper(80, 320, 0xc9d3df, 0xdde3ea);
        floorGrid.material.transparent = true;
        floorGrid.material.opacity = 0.9 * (1 - skyFade);
        floorGrid.position.y = 0.002;
        backG.add(floorGrid);
      }
    } else {
      const catcher = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ opacity: CAD ? 0.08 : 0.13 }));
      catcher.position.set(0, 8, -0.62);
      catcher.receiveShadow = true;
      backG.add(catcher);
      if (CAD) {
        const grid = new THREE.GridHelper(60, 240, 0xd5dde7, 0xe3e8ee);
        grid.rotation.x = Math.PI / 2;
        grid.position.set(0, 0, -0.63);
        backG.add(grid);
      }
    }
  }

  /* ---------- the rig ---------- */
  const railG = new THREE.Group();
  scene.add(railG);
  function buildRail() {
    railG.clear();
    railG.position.set(0, L.railY, -0.42);
    const len = SHOP ? L.W + 1.3 : L.W - 0.2;
    part(box(len, 0.12, 0.09, 0.008), M.alu, 0, 0, 0, railG);
    for (const sy of [-1, 1]) {
      part(box(len - 0.02, 0.014, 0.01, 0.002), M.slot, 0, sy * 0.03, 0.043, railG);
      part(box(len - 0.02, 0.005, 0.012, 0.001), M.alu, 0, sy * 0.03 + 0.0095, 0.044, railG);
      part(box(len - 0.02, 0.005, 0.012, 0.001), M.alu, 0, sy * 0.03 - 0.0095, 0.044, railG);
    }
    for (const s of [-1, 1]) part(box(0.035, 0.13, 0.1, 0.008), M.black, (s * len) / 2, 0, 0, railG);
    if (SHOP) {
      const h = L.railY + 0.06;
      for (const sx of [-1, 1]) {
        const x = sx * (len / 2 + 0.06);
        part(box(0.09, h, 0.09, 0.008), M.alu, x, -h / 2 + 0.06, 0, railG);
        for (const sy of [-1, 1]) part(box(0.004, 0.012, 0.01, 0.001), M.slot, x + sx * 0.046, -h / 2 + 0.06 + sy * 0.6, 0, railG);
        part(box(0.14, 0.03, 0.8, 0.006), M.black, x, -L.railY + 0.015, 0, railG);
        for (const sz of [-1, 1]) {
          const brace = part(box(0.045, 0.62, 0.045, 0.005), M.alu, x, -L.railY + 0.27, sz * 0.2, railG);
          brace.rotation.x = sz * 0.72;
        }
        part(box(0.2, 0.2, 0.01, 0.004), M.black, x - sx * 0.05, -0.04, 0.05, railG);
      }
    }
  }

  const carG = new THREE.Group();
  scene.add(carG);
  part(box(0.48, 0.27, 0.03), M.black, 0, 0, 0.065, carG);
  part(box(0.44, 0.23, 0.012), M.alu, 0, 0, 0.086, carG);
  part(box(0.11, 0.25, 0.09, 0.01), M.alu, 0.04, 0, 0.13, carG);
  const motor = part(cyl(0.055, 0.2), M.black, 0.04, 0.2, 0.03, carG);
  motor.rotation.z = Math.PI / 2;
  const cap = part(cyl(0.057, 0.035), M.alu, 0.155, 0.2, 0.03, carG);
  cap.rotation.z = Math.PI / 2;
  const wheels = [];
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const w = part(cyl(0.032, 0.028, 18), M.black, sx * 0.15, sy * 0.088, 0.03, carG);
      w.rotation.x = Math.PI / 2;
      wheels.push(w);
    }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const b = part(cyl(0.011, 0.01, 10), M.bolt, sx * 0.19, sy * 0.085, 0.094, carG);
    b.rotation.x = Math.PI / 2;
  }
  const dispCanvas = document.createElement('canvas');
  dispCanvas.width = 256;
  dispCanvas.height = 112;
  const dispTex = new THREE.CanvasTexture(dispCanvas);
  dispTex.colorSpace = THREE.SRGBColorSpace;
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.074), new THREE.MeshBasicMaterial({ map: dispTex, toneMapped: false }));
  disp.position.set(-0.115, -0.01, 0.0935);
  carG.add(disp);
  function drawDisplay(made, shots) {
    const x = dispCanvas.getContext('2d');
    x.fillStyle = '#0c0d0f';
    x.fillRect(0, 0, 256, 112);
    x.fillStyle = 'rgba(255,70,50,.13)';
    x.font = '700 64px Chivo, sans-serif';
    x.textBaseline = 'middle';
    x.fillText('88/88', 16, 60);
    x.fillStyle = '#ff4b36';
    x.shadowColor = 'rgba(255,60,40,.8)';
    x.shadowBlur = 10;
    x.fillText(`${String(made).padStart(2, '0')}/${String(shots).padStart(2, '0')}`, 16, 60);
    x.shadowBlur = 0;
    dispTex.needsUpdate = true;
  }

  const mast = part(box(0.05, 2.6, 0.05, 0.004), M.steel, 0.04, 0, -0.29, scene);
  const hoopG = new THREE.Group();
  scene.add(hoopG);
  const BOARD = { w: 0.8, h: 0.5, cy: 0.19 };
  part(box(BOARD.w, BOARD.h, 0.025, 0.02), M.acrylic, 0, BOARD.cy, -0.22, hoopG);
  part(box(0.18, 0.14, 0.04), M.black, 0.04, 0.27, -0.255, hoopG);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const b = part(cyl(0.017, 0.012, 14), M.bolt, sx * 0.34, BOARD.cy + sy * 0.2, -0.204, hoopG);
    b.rotation.x = Math.PI / 2;
  }
  part(box(0.14, 0.1, 0.012), M.rim, 0, 0.035, -0.202, hoopG);
  part(box(0.07, 0.022, 0.03), M.rim, 0, 0, -0.19, hoopG);
  const rim = part(new THREE.TorusGeometry(RR, 0.011, 14, 64), M.rim, 0, 0, 0, hoopG);
  rim.rotation.x = Math.PI / 2;

  // the net: strings as thin cylinders, a diamond mesh that stretches, bulges and trails
  const NN = 16;
  const NK = 5;
  const netCount = NN * (NK - 1) * 2;
  const net = new THREE.InstancedMesh(cyl(1, 1, 5), M.net, netCount);
  net.castShadow = true;
  hoopG.add(net);
  const netV = { s: 0, v: 0, sw: 0, swv: 0 };
  const netShow = { s: 0, sw: 0 }; // what is drawn: live, or a replayed frame
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _a = new THREE.Vector3();
  const _b = new THREE.Vector3();
  const _d = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _s = new THREE.Vector3();
  function netPoint(k, i, out) {
    const f = k / (NK - 1);
    const th = ((i + 0.5 * k) / NN) * Math.PI * 2;
    const r = (RR - (RR - 0.12) * f) * (1 + netShow.s * 0.28 * Math.sin(Math.PI * f));
    out.set(Math.cos(th) * r + netShow.sw * f * f, -NET_D * f * (1 + netShow.s * 0.22), Math.sin(th) * r);
  }
  const netDrawn = { s: NaN, sw: NaN };
  function updateNet() {
    // speed: a net at rest is not rebuilt (a new instance matrix makes changed() redraw the whole rig)
    if (Math.abs(netShow.s - netDrawn.s) < 1e-5 && Math.abs(netShow.sw - netDrawn.sw) < 1e-5) return;
    netDrawn.s = netShow.s;
    netDrawn.sw = netShow.sw;
    let n = 0;
    for (let k = 0; k < NK - 1; k++)
      for (let i = 0; i < NN; i++)
        for (const j of [i, i - 1]) {
          netPoint(k, i, _a);
          netPoint(k + 1, (j + NN) % NN, _b);
          _d.subVectors(_b, _a);
          const len = _d.length();
          _q.setFromUnitVectors(_up, _d.normalize());
          _m.compose(_s.addVectors(_a, _b).multiplyScalar(0.5), _q, _d.set(0.0032, len, 0.0032));
          net.setMatrixAt(n++, _m);
        }
    net.instanceMatrix.needsUpdate = true;
  }

  /* ---------- balls ---------- */
  const ballGeo = new THREE.SphereGeometry(BR, 48, 32);
  const ballMap = ballTexture(renderer);
  const balls = [];
  let nextId = 1;
  // never drawn, never disposed: three.js compiles hidden meshes with the scene, so the balls' shader is built before the
  // first throw and outlives the last ball (the first ball, and the first after the last one faded, froze the page 0.3-0.5 s)
  const warmBall = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ map: ballMap, roughness: 0.62, metalness: 0, transparent: true }));
  warmBall.visible = false;
  scene.add(warmBall);
  function newBall(x, y) {
    const mat = new THREE.MeshStandardMaterial({ map: ballMap, roughness: 0.62, metalness: 0, transparent: true });
    const mesh = new THREE.Mesh(ballGeo, mat);
    mesh.castShadow = true;
    scene.add(mesh);
    const b = { id: nextId++, x, y, vx: 0, vy: 0, w: 0, rot: 0, state: 'held', plane: null, mesh, age: 0, op: 1 };
    balls.push(b);
    while (balls.filter((q) => q.state !== 'held').length > 6) kill(balls.find((q) => q.state !== 'held' && q.state !== 'fly'));
    return b;
  }
  function kill(b) {
    if (!b) return;
    scene.remove(b.mesh);
    b.mesh.material.dispose();
    balls.splice(balls.indexOf(b), 1);
  }

  /* ---------- state ---------- */
  // 10 m/s and 60 m/s² across: at 7 and 34 many flicks came down out of its reach (300 random flicks on the page, with the
  // planner below: 79% → 94% made at desktop size, 89% → 95% on a phone, not counting balls that hit the cannon). 80 and 29 since
  // the soft coupling: with it, 60 and 22 felt slow (owner, 2026-12-06); now a move takes about as long as before the coupling
  const hx = drive(0, 10, 80);
  const hy = drive(0, 3.5, 29);
  const shake = { a: 0, v: 0 };
  let tx = 0;
  let ty = 0;
  let simT = 0;
  let made = 0;
  let shots = 0;
  let held = null;
  let hist = [];
  let mirror = null;
  let interacted = false;
  let nextAuto = 1.6;
  let demos = 0; // the rig shows three throws by itself, then waits for the visitor (an idle rig is not redrawn)
  const rackAt = { x: 0, y: 0, on: false };
  let rackGoneAt = -9;
  let textTop = Infinity; // px: on a phone the drawn paths stop above the text
  let cannonAim = null; // C3: while the cannon is held the hoop waits where the chosen load will come down
  let shot = null;
  let caught = false; // a catch in this step: the hoop sets off for the next ball at once
  let showMaths = false;
  let replay = null;
  let lastReplay = -99;
  const frames = [];
  let sweep = CAD ? { t: -0.5, done: false } : null;
  let visible = false;
  let started = false;

  function walls(b) {
    const lo = -L.W / 2 + BR;
    const hi = L.W / 2 - BR;
    if (b.x < lo) { b.x = lo; b.vx = Math.abs(b.vx) * 0.6; }
    if (b.x > hi) { b.x = hi; b.vx = -Math.abs(b.vx) * 0.6; }
    if (b.y > L.H - BR) { b.y = L.H - BR; b.vy = -Math.abs(b.vy) * 0.5; }
  }
  // the hoop's catch heights, top down
  const PLANES = 16;
  const planeY = (i) => L.ymax - ((L.ymax - L.ymin) * i) / (PLANES - 1);
  // where a ball comes down through each catch height (walls and ceiling included), until it would touch the floor or the cannon.
  // Only where it drops in from 15 cm above at least: one that barely tops the rim was missed when the hoop sat a hair high
  const DROP = 0.15;
  function crossings(b) {
    const out = [];
    if (Math.max(b.top ?? b.y, b.y + (b.vy > 0 ? (b.vy * b.vy) / (2 * G) : 0)) < L.ymin + DROP) return out; // never as high as the hoop
    let top = Math.max(b.top ?? b.y, b.y); // a ball already past its peak keeps the height it came from
    const q = { x: b.x, y: b.y, vx: b.vx, vy: b.vy };
    const hit = cannon?.touches(BR);
    const h = 1 / 240;
    let age = b.age;
    let i = 0;
    for (let t = h; t < 3 && i < PLANES; t += h) {
      const px = q.x;
      const py = q.y;
      q.vy -= G * h;
      q.x += q.vx * h;
      q.y += q.vy * h;
      age += h;
      walls(q);
      if (q.y < BR || (hit && !(b.cannon && age < 0.45) && hit(q.x, q.y))) break;
      top = Math.max(top, q.y);
      // where between the two steps it crosses: unrounded, or the hoop's target jumped by up to 3 cm a frame as the ball flew
      for (; q.vy < 0 && i < PLANES && q.y < planeY(i); i++) {
        if (py < planeY(i) || top < planeY(i) + DROP) continue;
        const f = (py - planeY(i)) / (py - q.y);
        out.push({ x: px + (q.x - px) * f, t: t - h + h * f, plane: planeY(i) });
      }
    }
    return out;
  }
  function pathOf(b) {
    const q = { x: b.x, y: b.y, vx: b.vx, vy: b.vy };
    const pts = [{ x: q.x, y: q.y }];
    const h = 1 / 240;
    for (let i = 1; i < 240 * 3; i++) {
      q.vy -= G * h;
      q.x += q.vx * h;
      q.y += q.vy * h;
      walls(q);
      if (i % 4 === 0) pts.push({ x: q.x, y: q.y });
      if (q.y <= BR) { pts.push({ x: q.x, y: BR }); break; }
    }
    return pts;
  }
  // how far from there the hoop still is when the ball comes, from where it is and as fast as it is going now (its own motor run forward)
  function short(a, x, t) {
    const q = { ...a };
    for (let s = 0; s < t; s += 1 / 240) stepDrive(q, x, 1 / 240);
    return Math.abs(q.p - x);
  }
  // the hoop's start for a catch: where it is now, or at rest where it catches the ball thrown before
  const rest = (a, p) => ({ ...a, p, v: 0, mp: p, mv: 0 });
  const startX = (from) => (from ? rest(hx, clamp(from.x, L.xmin, L.xmax)) : hx);
  const startY = (from) => (from ? rest(hy, from.plane) : hy);
  function makes(c, from) {
    const x = clamp(c.x, L.xmin, L.xmax);
    const t = c.t - (from ? from.t : 0);
    const off = Math.abs(x - c.x); // a ball coming down past the end of the rail
    if (off >= 0.1 || t <= 0) return false;
    const ax = startX(from);
    const ay = startY(from);
    // past the motors' reach (from rest; at most top speed when moving) there is no need to run them
    const far = (a, d, tol) => Math.abs(d - a.p) > (a.v || a.mv || a.p !== a.mp ? a.vmax * t : reachIn(t, a)) + tol;
    if (far(ax, x, 0.08) || far(ay, c.plane, 0.03)) return false;
    // across: the rail's end and the hoop's arrival together leave the ball 12 cm from the rim's middle at most (it catches to 14.5).
    // Its height a tenth of a second early, while the ball is still 12 cm above at least: a hoop still easing down to it
    // stayed above a ball that peaked just over that height, and the ball never dropped in
    return short(ax, x, t) < Math.min(0.08, 0.12 - off) && short(ay, c.plane, t - 0.1) < 0.03;
  }
  // the catch a ball is planned for: the one it had while still makeable, else the highest makeable, else the one missed by least
  function planFor(b, from) {
    const cs = crossings(b);
    let c = b.plane != null && cs.find((q) => q.plane === b.plane);
    if (!c || !makes(c, from)) c = cs.find((q) => makes(q, from));
    if (!c) {
      // measured with the motors, not from rest: a hoop at full speed, a hair late for its catch, turned to one it could not make
      const ax = startX(from);
      const ay = startY(from);
      let least = Infinity;
      for (const q of cs) {
        const t = q.t - (from ? from.t : 0);
        const x = clamp(q.x, L.xmin, L.xmax);
        const s = Math.max(short(ax, x, t), short(ay, q.plane, t)) + Math.abs(x - q.x);
        if (s < least) { least = s; c = q; }
      }
    }
    b.plane = c ? c.plane : null;
    return c || null;
  }
  // the balls in the air are caught one after another, in the order they were thrown, each from where the one before is caught
  function plan() {
    let first = null;
    let last = null;
    for (const b of balls.filter((q) => q.state === 'fly').sort((p, q) => p.t0 - q.t0)) {
      const c = planFor(b, last);
      if (!c) continue;
      first ??= c;
      last = c;
    }
    return { first, last };
  }
  // a shot the hoop could not make is changed, as little as it takes, into one it can: the hoop never misses (owner, 2026-12-05).
  // Turns (degrees) and speed factors, tried smallest change first; a cannon ball keeps its barrel's direction
  const NUDGES = [0, 2, -2, 4, -4, 7, -7, 10, -10, 14, -14, 19, -19, 25, -25, 32, -32, 40, -40, 50, -50, 62, -62]
    .flatMap((d) => [1, 0.96, 1.04, 0.92, 1.08, 0.87, 1.14, 0.8, 1.22, 0.72, 1.32, 0.64, 1.45, 1.6].map((k) => [(d * Math.PI) / 180, k]))
    .sort((p, q) => Math.abs(p[0]) + Math.abs(Math.log(p[1])) - Math.abs(q[0]) - Math.abs(Math.log(q[1])));
  function aim(b, vx, vy, turn, from) {
    const a = Math.atan2(vy, vx);
    const s = Math.hypot(vx, vy);
    for (const [da, k] of NUDGES) {
      if (da && !turn) continue;
      b.vx = Math.cos(a + da) * Math.min(15, s * k);
      b.vy = Math.sin(a + da) * Math.min(15, s * k);
      if (crossings(b).some((c) => makes(c, from))) return true;
    }
    b.vx = vx;
    b.vy = vy;
    return false;
  }

  function release(b, vx, vy, extra = {}) {
    const sp = Math.hypot(vx, vy);
    const k = sp > 15 ? 15 / sp : 1;
    const ok = aim(b, vx * k, vy * k, !extra.cannon, plan().last);
    b.w = -b.vx / BR * 0.35;
    b.state = 'fly';
    b.plane = null;
    b.t0 = simT;
    if (!ok && !extra.cannon) { b.state = 'loose'; return; } // dropped, or tossed nowhere near the hoop's heights: not a shot
    shots++;
    drawDisplay(made, shots);
    shot = { b, t0: simT, from: { x: b.x, y: b.y }, hoop0: { x: hx.p, y: hy.p }, miss: pathOf(b), made: false, tCatch: 0, x1: hx.p, fade: 1, ...extra };
  }
  function score(b, dx) {
    b.state = 'made';
    b.madeT = 0;
    b.dx0 = dx;
    made++;
    caught = true;
    drawDisplay(made, shots);
    netV.v += 9;
    shake.v += 0.5 * Math.sign(dx || 1);
    cue.swish();
    if (shot && shot.b === b) {
      shot.made = true;
      shot.tCatch = simT;
      shot.x1 = hx.p;
      shot.y1 = hy.p;
      const travel = Math.abs(shot.x1 - shot.hoop0.x);
      if (shot.fired) { if (!window.__noCatch) window.setTimeout(() => o.onCatch?.(b), shot.cannon ? 1500 : 900); } // headless clips stay on the shot
      // no replay in the workshop look: its rewind and close-up moved the whole section after a catch (owner, 2026-12-04)
      else if (!SHOP && !reduce && travel > 1.1 && (!shot.auto || simT - lastReplay > 9)) replay = { wait: 0.55, shot };
    }
  }

  function controller() {
    // re-planned every frame: a catch the hoop can no longer make moves to one it can, instead of being chased to the end.
    // A ball in the air comes before mirroring the next one in the hand (that left the first one to fall)
    const best = plan().first;
    if (best) { tx = clamp(best.x, L.xmin, L.xmax); ty = best.plane; }
    else if (held && mirror != null) { tx = clamp(mirror, L.xmin, L.xmax); ty = L.ymax; }
    else if (cannonAim) { tx = clamp(cannonAim.x, L.xmin, L.xmax); ty = clamp(cannonAim.y, L.ymin, L.ymax); }
  }

  function stepBall(b, h, rim0) {
    b.age += h;
    if (b.state === 'held') return;
    if (b.state === 'made') {
      // a short rattle on the rim, then down through the net
      b.madeT += h;
      const t = b.madeT;
      const rimY = hy.p;
      if (t < 0.3) {
        const f = t / 0.3;
        b.x = hx.p + b.dx0 * Math.cos(t * 38) * (1 - f);
        b.y = rimY - BR * 0.2 - f * f * (NET_D + BR * 0.4);
        b.rot += 4 * h;
      } else {
        b.state = 'loose';
        b.vx = hx.v * 0.35;
        b.vy = -1.6;
      }
      return;
    }
    const py = b.y;
    b.vy -= G * h;
    b.x += b.vx * h;
    b.y += b.vy * h;
    walls(b);
    b.top = Math.max(b.top ?? b.y, b.y);
    if (cannon) cannon.collide(b, BR);
    if (b.y < BR) {
      b.y = BR;
      if (b.vy < -0.8) b.vy = -b.vy * 0.55;
      else b.vy = 0;
      b.vx *= 0.985;
      if (b.state === 'fly') b.state = 'loose';
      b.w = -b.vx / BR;
    }
    b.rot += b.w * h;
    // above the rim before this step and below it after: the rim's height before counts too, or a rim rising back from a
    // millimetre overshoot past a falling ball within one step let it through unseen
    if (b.state === 'fly' && b.vy < 0 && py >= rim0 && b.y < hy.p) {
      const dx = b.x - hx.p;
      if (Math.abs(dx) < RR - BR * 0.5) score(b, dx);
      else if (Math.abs(dx) < RR + BR) {
        b.y = hy.p + 0.002;
        b.vy = Math.abs(b.vy) * 0.42;
        b.vx += Math.sign(dx) * 1.3;
        b.plane = null;
        b.top = b.y;
        cue.pawl();
      }
    }
    if (b.state === 'loose' && b.age > 7) b.op -= h * 2;
  }

  function simulate(dt) {
    controller();
    const refill = clamp((simT - rackGoneAt - 0.8) / 0.3, 0, 1);
    rackBall.visible = rackAt.on && !held && refill > 0;
    rackBall.scale.setScalar(Math.max(0.01, ease(refill)));
    if (!held && !balls.some((b) => b.state === 'fly')) {
      // when nobody throws, a ball comes in from the side the hoop is not on
      if (!interacted && demos < 3 && simT > nextAuto) {
        demos++;
        autoThrow();
      }
    }
    const n = 4;
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      simT += h;
      const pv = hx.v;
      const rim0 = hy.p;
      stepDrive(hx, tx, h);
      stepDrive(hy, ty, h);
      const acc = (hx.v - pv) / h;
      netV.swv += (-260 * netV.sw - 14 * netV.swv - acc * 0.012) * h;
      netV.sw += netV.swv * h;
      netV.v += (-180 * netV.s - 9 * netV.v) * h;
      netV.s += netV.v * h;
      shake.v += (-300 * shake.a - 10 * shake.v) * h;
      shake.a += shake.v * h;
      for (const b of balls.slice()) stepBall(b, h, rim0);
      // the plan has it leave for the next ball the moment one drops in; waiting for the next frame lost up to
      // 33 ms, and a pair that needed the whole rail missed its second ball
      if (caught) { caught = false; controller(); }
    }
    for (const b of balls.slice()) if (b.op <= 0) kill(b);
    frames.push({ t: simT, hx: hx.p, hy: hy.p, sh: shake.a, ns: netV.s, sw: netV.sw, balls: balls.map((b) => ({ id: b.id, x: b.x, y: b.y, rot: b.rot })) });
    while (frames.length && frames[0].t < simT - 5) frames.shift();
    if (replay && replay.wait != null) {
      replay.wait -= dt;
      if (replay.wait <= 0) {
        replay = { shot: replay.shot, t: Math.max(replay.shot.t0 - 0.1, replay.shot.tCatch - 0.85), end: replay.shot.tCatch + 0.4 };
        lastReplay = simT;
      }
    }
  }

  let autoTurn = 0;
  function autoThrow() {
    nextAuto = simT + 6.5;
    if (cannon && (!rackAt.on || autoTurn++ % 2 === 1)) {
      cannon.demo();
      return;
    }
    const fromLeft = rackAt.on || hx.p > 0;
    const x0 = rackAt.on ? rackAt.x : fromLeft ? -L.W / 2 + 0.3 : L.W / 2 - 0.3;
    const y0 = rackAt.on ? rackAt.y : 0.45;
    if (rackAt.on) rackGoneAt = simT;
    const dir = fromLeft ? 1 : -1;
    const xT = rackAt.on ? clamp(x0 + 0.7 + Math.random() * 1.1, L.xmin, L.xmax) : x0 + dir * (0.9 + Math.random() * 0.9);
    const apex = Math.min(L.H - 0.25, L.ymax + 0.55 + Math.random() * 0.4);
    const yP = (L.ymin + L.ymax) / 2;
    const vy = Math.sqrt(2 * G * (apex - y0));
    const T = vy / G + Math.sqrt((2 * (apex - yP)) / G);
    const b = newBall(x0, y0);
    release(b, (xT - x0) / T, vy, { auto: true });
  }

  /* ---------- pointer ---------- */
  const ray = new THREE.Raycaster();
  const zPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const _hit = new THREE.Vector3();
  function toWorld(e) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, cam);
    if (!ray.ray.intersectPlane(zPlane, _hit)) return null;
    return { x: clamp(_hit.x, -L.W / 2 + BR, L.W / 2 - BR), y: clamp(_hit.y, BR, L.H - BR) };
  }
  // the whole section takes the throw, text included (no red text selection); only real controls keep their clicks
  section.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !started || e.target.closest('a, button, input, label')) return;
    if (e.pointerType === 'touch' && !e.target.closest('.rack')) return; // a thumb scrolls; the rack is the touch target
    e.preventDefault();
    if (replay) endReplay();
    const p = toWorld(e);
    if (!p) return;
    interacted = true;
    section.setPointerCapture(e.pointerId);
    held = newBall(p.x, p.y);
    hist = [{ x: p.x, y: p.y, t: e.timeStamp }];
    mirror = -p.x;
  });
  section.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    lean.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    lean.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    if (!held) return;
    // each sample is stamped with when the pointer was there, not when the page got to it: on a busy page a flick
    // arrives in one late bunch (the in-between points grouped), and handling-time stamps made the throw weak or wild
    const grouped = e.getCoalescedEvents?.() ?? [];
    for (const c of grouped.length ? grouped : [e]) {
      const q = toWorld(c);
      if (q) hist.push({ x: q.x, y: q.y, t: c.timeStamp });
    }
    const p = hist[hist.length - 1];
    held.x = p.x;
    held.y = p.y;
    mirror = -p.x;
    while (hist.length > 2 && e.timeStamp - hist[0].t > 90) hist.shift();
  });
  const up = () => {
    if (!held) return;
    const a = hist[0];
    const z = hist[hist.length - 1];
    const dt = Math.max(0.016, (z.t - a.t) / 1000);
    const b = held;
    held = null;
    mirror = null;
    if (rackAt.on) rackGoneAt = simT;
    release(b, (z.x - a.x) / dt, (z.y - a.y) / dt);
  };
  section.addEventListener('pointerup', up);
  section.addEventListener('pointercancel', up);

  /* ---------- replay ---------- */
  function endReplay() {
    replay = null;
  }
  function frameAt(t) {
    let lo = 0;
    let hi = frames.length - 1;
    if (hi < 0) return null;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (frames[mid].t < t) lo = mid + 1;
      else hi = mid;
    }
    const b = frames[lo];
    const a = frames[Math.max(0, lo - 1)];
    const f = b.t === a.t ? 1 : clamp((t - a.t) / (b.t - a.t), 0, 1);
    const lerp = (p, q) => p + (q - p) * f;
    const ids = new Map(a.balls.map((x) => [x.id, x]));
    return {
      hx: lerp(a.hx, b.hx), hy: lerp(a.hy, b.hy), sh: lerp(a.sh, b.sh), ns: lerp(a.ns, b.ns), sw: lerp(a.sw, b.sw),
      balls: b.balls.map((q) => { const p = ids.get(q.id) || q; return { id: q.id, x: lerp(p.x, q.x), y: lerp(p.y, q.y), rot: lerp(p.rot, q.rot) }; }),
    };
  }

  /* ---------- drawing ---------- */
  function pose(s) {
    carG.position.set(s.hx, L.railY, -0.42);
    for (const w of wheels) w.rotation.y = -s.hx / 0.032;
    hoopG.position.set(s.hx, s.hy, 0);
    hoopG.rotation.z = s.sh * 0.05;
    mast.position.set(s.hx + 0.04, s.hy + BOARD.cy + BOARD.h / 2 + 1.25, -0.29);
    netShow.s = s.ns;
    netShow.sw = s.sw;
    updateNet();
    const seen = new Set();
    for (const q of s.balls) {
      const b = balls.find((x) => x.id === q.id);
      if (!b) continue;
      seen.add(b);
      b.mesh.visible = true;
      b.mesh.position.set(q.x, q.y, 0);
      b.mesh.rotation.z = q.rot;
      b.mesh.material.opacity = clamp(b.op, 0, 1);
    }
    for (const b of balls) if (!seen.has(b)) b.mesh.visible = false;
  }
  const live = () => ({ hx: hx.p, hy: hy.p, sh: shake.a, ns: netV.s, sw: netV.sw, balls: balls.map((b) => ({ id: b.id, x: b.x, y: b.y, rot: b.rot })) });

  const _v = new THREE.Vector3();
  function scr(x, y, z = 0) {
    _v.set(x, y, z).project(cam);
    return [((_v.x + 1) / 2) * cw, ((1 - _v.y) / 2) * ch];
  }
  function overlay(dt) {
    const dpr = Math.min(devicePixelRatio, 2);
    g2.setTransform(dpr, 0, 0, dpr, 0, 0);
    g2.clearRect(0, 0, cw, ch);
    g2.save();
    if (textTop < ch) {
      g2.beginPath();
      g2.rect(0, 0, cw, textTop);
      g2.clip();
    }
    const col = CAD ? BLUE : DARK ? PAPER : INK;
    if (sweep && !sweep.done && !SHOP) {
      const [sx] = scr(clip.constant, 0);
      g2.fillStyle = `rgba(${BLUE},.9)`;
      g2.fillRect(sx - 1, 0, 2, ch);
    }
    if (shot) {
      if (shot.made && !replay) shot.fade = Math.max(0, shot.fade - dt / 3.2);
      else if (!shot.made && shot.b.state !== 'fly') shot.fade = Math.max(0, shot.fade - dt / 1.5);
      const a = replay ? 1 : Math.min(1, shot.fade * 1.6);
      if (a > 0) drawShot(shot, a, col);
    }
    if (showMaths) for (const b of balls) if (b.state === 'fly' && b.plane != null) {
      const p = pathOf(b);
      g2.strokeStyle = 'rgba(217,40,30,.9)';
      g2.lineWidth = 1.5;
      g2.setLineDash([]);
      g2.beginPath();
      p.forEach((q, i) => { const [x, y] = scr(q.x, q.y); i ? g2.lineTo(x, y) : g2.moveTo(x, y); });
      g2.stroke();
    }
    if (replay && replay.t != null) {
      const label = `Replay  ·  1/4 speed  ·  +${Math.max(0, replay.t - replay.shot.t0).toFixed(3)} s`;
      g2.font = '600 13px Chivo, sans-serif';
      const w = g2.measureText(label).width + 40;
      const x = cw / 2 - w / 2;
      const y = L.phone ? ch * 0.2 : scr(0, L.railY - 0.32)[1];
      g2.fillStyle = 'rgba(21,22,26,.88)';
      g2.beginPath();
      g2.roundRect(x, y, w, 30, 15);
      g2.fill();
      g2.fillStyle = '#ff4b36';
      g2.beginPath();
      g2.arc(x + 17, y + 15, 4, 0, Math.PI * 2);
      g2.fill();
      g2.fillStyle = '#e8e9e6';
      g2.textBaseline = 'middle';
      g2.fillText(label, x + 28, y + 15.5);
    }
    g2.restore();
    cannon?.draw(g2, scr, label, col, cw);
  }
  // over the workshop photo a label sits on a small paper backing so it stays readable
  function label(t, x, y, a, col) {
    if (SHOP) {
      const w = g2.measureText(t).width + 16;
      g2.fillStyle = DARK ? `rgba(21,22,26,${0.7 * a})` : `rgba(232,233,230,${0.86 * a})`;
      g2.beginPath();
      g2.roundRect(x - w / 2, y - 14, w, 20, 4);
      g2.fill();
    }
    g2.fillStyle = `rgba(${col},${a})`;
    g2.fillText(t, x, y);
  }
  function drawShot(s, a, col) {
    g2.save();
    g2.lineWidth = 1.5;
    g2.font = '600 12px Chivo, sans-serif';
    g2.letterSpacing = '0.06em';
    g2.textBaseline = 'alphabetic';
    // the path the ball was on
    g2.strokeStyle = `rgba(${col},${0.55 * a})`;
    g2.setLineDash([5, 6]);
    g2.beginPath();
    s.miss.forEach((q, i) => { const [x, y] = scr(q.x, q.y); i ? g2.lineTo(x, y) : g2.moveTo(x, y); });
    g2.stroke();
    const end = s.miss[s.miss.length - 1];
    const [ex, ey] = scr(end.x, end.y);
    g2.setLineDash([]);
    g2.beginPath();
    g2.moveTo(ex - 6, ey - 6); g2.lineTo(ex + 6, ey + 6);
    g2.moveTo(ex + 6, ey - 6); g2.lineTo(ex - 6, ey + 6);
    g2.stroke();
    // where the hoop was when you let go
    const h0 = s.hoop0;
    const [bx0, by0] = scr(h0.x - BOARD.w / 2, h0.y + BOARD.cy + BOARD.h / 2, -0.21);
    const [bx1, by1] = scr(h0.x + BOARD.w / 2, h0.y + BOARD.cy - BOARD.h / 2, -0.21);
    const [r0x, ry] = scr(h0.x - RR, h0.y);
    const [r1x] = scr(h0.x + RR, h0.y);
    g2.strokeStyle = `rgba(${col},${0.5 * a})`;
    g2.setLineDash([4, 4]);
    g2.strokeRect(bx0, by0, bx1 - bx0, by1 - by0);
    g2.beginPath();
    g2.ellipse((r0x + r1x) / 2, ry, (r1x - r0x) / 2, Math.max(2, (r1x - r0x) * 0.12), 0, 0, Math.PI * 2);
    g2.stroke();
    g2.setLineDash([]);
    g2.textAlign = 'center';
    label('HOOP WHEN YOU LET GO', (bx0 + bx1) / 2, by0 - 8, 0.85 * a, col);
    // how far it went to get there
    const x1 = s.made ? s.x1 : hx.p;
    const yD = L.railY - 0.2;
    const [dx0, dy] = scr(h0.x, yD, -0.3);
    const [dx1] = scr(x1, yD, -0.3);
    if (Math.abs(dx1 - dx0) > 8) {
      g2.strokeStyle = `rgba(${col},${0.85 * a})`;
      g2.beginPath();
      g2.moveTo(dx0, dy); g2.lineTo(dx1, dy);
      const dir = Math.sign(dx1 - dx0);
      if (CAD) {
        for (const [x, d] of [[dx0, -dir], [dx1, dir]]) { g2.moveTo(x - d * 7, dy - 3.5); g2.lineTo(x, dy); g2.lineTo(x - d * 7, dy + 3.5); }
      } else {
        g2.moveTo(dx0, dy - 6); g2.lineTo(dx0, dy + 6);
        g2.moveTo(dx1, dy - 6); g2.lineTo(dx1, dy + 6);
      }
      g2.stroke();
      const m = Math.abs(x1 - h0.x);
      const t = s.made ? `${m.toFixed(2)} M IN ${(s.tCatch - s.t0).toFixed(2)} S` : `${m.toFixed(2)} M`;
      label(t, (dx0 + dx1) / 2, dy - 9, a, col);
    }
    g2.restore();
  }

  /* ---------- frame ---------- */
  function resize() {
    const r = section.getBoundingClientRect();
    cw = Math.max(1, r.width);
    ch = Math.max(1, r.height);
    renderer.setSize(cw, ch, false);
    const dpr = Math.min(devicePixelRatio, 2);
    over.width = Math.round(cw * dpr);
    over.height = Math.round(ch * dpr);
    layout();
    placeCamera();
    fitAboveText();
    placeLights();
    buildBack();
    buildRail();
    if (lamp) {
      if (DARK) {
        lamp.position.set(0.8, L.H + 2.4, 3.4);
        lamp.target.position.set(0.3, L.railY - 1.2, -0.3);
      } else {
        lamp.position.set(0.6, L.H + 2.6, 2.4);
        lamp.target.position.set(0.3, L.H * 0.4, -0.7);
      }
    }
    if (!started) {
      hx.p = hx.mp = tx = L.homeX;
      hy.p = hy.mp = ty = L.homeY;
    }
    hx.p = clamp(hx.p, L.xmin, L.xmax);
    hx.mp = clamp(hx.mp, L.xmin, L.xmax);
    tx = clamp(tx, L.xmin, L.xmax);
  }
  /* ---------- phone: the hoop's lowest catch stays clear of the heading; on a short screen the rail moves up ---------- */
  function fitAboveText() {
    const tag = section.querySelector('.miss__tag');
    if (tag) tag.style.top = '';
    const fr = L.phone && o.bottom?.firstElementChild?.getBoundingClientRect();
    if (!fr) return;
    const sr = section.getBoundingClientRect();
    cam.position.copy(camBase);
    cam.lookAt(lookBase);
    cam.updateMatrixWorld();
    // a portrait tablet still shows the "Drag anywhere" placard (a phone hides it): it goes just above the heading,
    // and the hoop's lowest catch is kept above the placard too, so the hoop never passes behind it
    let top = fr.top;
    if (tag?.offsetParent) {
      const y = fr.top - sr.top - tag.offsetHeight - 16;
      tag.style.top = `${y}px`;
      top = sr.top + y;
    }
    const t = toWorld({ clientX: sr.left + sr.width / 2, clientY: top });
    if (!t) return;
    L.ymin = Math.max(L.ymin, t.y + 0.62); // the rim this far above the text leaves the net clear of it
    if (L.ymax < L.ymin + 0.5) {
      L.railY = Math.min(L.H - 0.62, L.ymin + 0.5 + 0.95);
      L.ymax = L.railY - 0.95;
    }
    L.ymin = Math.min(L.ymin, L.ymax - 0.25);
    L.homeY = L.ymax - 0.1;
  }

  /* ---------- phone: the rack above the text is the touch target, as on the real site ---------- */
  const rackBall = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ map: ballMap, roughness: 0.62, metalness: 0 }));
  rackBall.castShadow = true;
  rackBall.visible = false;
  scene.add(rackBall);
  function placeRack() {
    const sr = section.getBoundingClientRect();
    const fr = o.bottom?.firstElementChild?.getBoundingClientRect();
    textTop = L.phone && fr ? fr.top - sr.top - 8 : Infinity;
    if (!o.rack) return;
    o.rack.style.bottom = L.phone && fr ? `${Math.max(0, sr.bottom - fr.top + 14)}px` : '';
    const rr = o.rack.getBoundingClientRect();
    // the ray below needs the camera at rest (the frame adds the lean and the replay focus later)
    cam.position.copy(camBase);
    cam.lookAt(lookBase);
    cam.updateMatrixWorld();
    rackAt.on = L.phone && rr.width > 0 && getComputedStyle(o.rack).display !== 'none';
    const p = rackAt.on && toWorld({ clientX: rr.left + rr.width / 2, clientY: rr.top + rr.height / 2 });
    if (p) {
      rackAt.x = p.x;
      rackAt.y = p.y;
      rackBall.position.set(p.x, p.y, 0);
    }
  }
  /* ---------- C3: the Fire cartridge is a blank-powered ball cannon (cannon-look.ts) ---------- */
  const cannon = o.fire && variant === 'C3'
    ? mountCannon({
        THREE, scene, L, M, rbox, part, brushedMap, ballGeo, ballMap, toWorld, pathOf,
        section, button: o.fire, fireBox: o.fire.parentElement, hint: o.hint, head: o.head,
        rest: () => { cam.position.copy(camBase); cam.lookAt(lookBase); cam.updateMatrixWorld(); },
        launch: (x, y, vx, vy, auto) => {
          if (!auto) { interacted = true; if (replay) endReplay(); }
          const b = newBall(x, y);
          b.cannon = true;
          release(b, vx, vy, auto ? { auto: true, cannon: true } : { fired: true, cannon: true });
        },
        reach: (t) => reachIn(Math.max(0, t - 2 / SOFT), hx), // the soft coupling trails the motor by about 2 / SOFT s
        scr,
        aim: (x) => { cannonAim = x; },
      })
    : null;
  new ResizeObserver(() => { resize(); placeRack(); cannon?.place(); }).observe(section);
  resize();
  placeRack();
  cannon?.place();
  drawDisplay(0, 0);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.35 }).observe(section);

  let last = performance.now();
  let manual = false; // headless captures step the frames by hand
  let insetShown = false;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (manual) return;
    // ready ahead while off screen: its shaders compile and one hidden frame uploads the textures and builds the shadow
    // shaders, which stalled the first visible frame
    if (!visible) return void warmHidden(scene, () => ready3d(renderer, scene, cam), () => renderer.render(scene, cam));
    if (!ready3d(renderer, scene, cam)) return;
    tick(dt);
    meter?.frame(now);
  }
  function tick(dt) {
    started = true;
    if (sweep && !sweep.done) {
      sweep.t += dt / 2.6;
      const f = ease(clamp(sweep.t, 0, 1));
      clip.constant = -L.W / 2 - 0.5 + f * (L.W + 1);
      if (sweep.t >= 1) sweep.done = true;
    } else if (CAD) {
      cadLine.opacity = Math.max(SHOP ? 0.0 : 0.16, cadLine.opacity - dt * 0.6);
      clip.constant = 99;
      if (SHOP && skyFade < 1) {
        // the drawing is metal now: the workshop comes up around it
        skyFade = Math.min(1, skyFade + dt / 1.6);
        const f = ease(skyFade);
        if (sky) {
          sky.material.transparent = true;
          sky.material.opacity = f;
        }
        if (floorGrid) floorGrid.material.opacity = 0.9 * (1 - f);
        if (scrim) scrim.material.opacity = f;
      }
    }
    if (replay && replay.t != null) {
      replay.t += dt * 0.25;
      if (replay.t >= replay.end) endReplay();
    }
    const replaying = replay && replay.t != null;
    if (!replaying && (!sweep || sweep.t > 0.45)) simulate(dt);
    pose(replaying ? frameAt(replay.t) || live() : live());
    cannon?.update(dt);
    // camera: a lean with the pointer in the shop, a close-up during the replay
    const want = replaying ? 1 : 0;
    focus.k += (want - focus.k) * Math.min(1, dt * 4);
    if (replaying) {
      const s = replay.shot;
      // both ends of the race in frame, the catch in the upper part, clear of the heading
      focus.x = (s.hoop0.x + s.x1) / 2;
      focus.z = Math.min(SHOP ? 0.16 : 0.35, Math.max(0, 1 - (Math.abs(s.x1 - s.hoop0.x) + 2.2) / L.W));
      focus.y = SHOP ? s.y1 - 0.15 : s.y1 - 0.12 * L.H * (1 - focus.z);
    }
    lean.x += (lean.tx - lean.x) * Math.min(1, dt * 3);
    lean.y += (lean.ty - lean.y) * Math.min(1, dt * 3);
    const k = ease(clamp(focus.k, 0, 1));
    {
      const lx = look === 'shop' && !reduce ? lean.x * 0.8 : 0;
      const ly = look === 'shop' && !reduce ? -lean.y * 0.35 : 0;
      const dz = k * focus.z;
      cam.position.set(camBase.x + lx + (focus.x - lookBase.x) * k, camBase.y + ly + (focus.y - lookBase.y) * k, camBase.z * (1 - dz));
      _b.set(lookBase.x + (focus.x - lookBase.x) * k, lookBase.y + (focus.y - lookBase.y) * k, lookBase.z);
      cam.lookAt(_b);
    }
    drawSplat();
    // a still rig is not redrawn; while the cannon's inset shows, and the frame after it goes, it is
    const draw = changed(renderer, scene, cam);
    const ins = cannon?.inset(cw, ch);
    if (draw || ins || insetShown) renderer.render(scene, cam);
    insetShown = !!ins;
    if (ins) {
      const au = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;
      renderer.setScissorTest(true);
      renderer.setViewport(ins.x, ch - ins.y - ins.full, ins.w, ins.full);
      renderer.setScissor(ins.x, ch - ins.y - ins.h, ins.w, ins.h);
      renderer.render(scene, ins.cam);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, cw, ch);
      renderer.shadowMap.autoUpdate = au;
    }
    overlay(dt);
  }
  requestAnimationFrame(frame);

  // debug hooks for the headless screenshots
  window.__proto = {
    throwFrom: (x, y, vx, vy) => { interacted = true; const b = newBall(x, y); release(b, vx, vy); },
    auto: () => autoThrow(),
    quiet: () => { interacted = true; },
    manual: (v) => { manual = v; },
    advance: (dt, n = 1) => { for (let i = 0; i < n; i++) tick(dt); },
    dbg: () => ({ hx: +hx.p.toFixed(2), hy: +hy.p.toFixed(2), tx: +tx.toFixed(2), ty: +ty.toFixed(2), balls: balls.map((b) => [b.state, +b.x.toFixed(2), +b.y.toFixed(2), +b.vx.toFixed(1), +b.vy.toFixed(1), b.plane && +b.plane.toFixed(2)]) }),
    state: () => ({ L, hx: hx.p, hy: hy.p, made, shots, replay: !!replay, balls: balls.map((b) => b.state) }),
    rack: () => ({ ...rackAt, vis: rackBall.visible, scr: scr(rackBall.position.x, rackBall.position.y), cam: cam.position.toArray().map((v) => +v.toFixed(3)), base: camBase.toArray().map((v) => +v.toFixed(3)), lean: [lean.x, lean.y], textTop }),
  };

  return {
    fire(x, y, charge) {
      if (cannon) {
        cannon.press();
        cannon.letGo();
        return;
      }
      const r = section.getBoundingClientRect();
      const p = toWorld({ clientX: r.left + x, clientY: r.top + y }) || { x: L.W / 2 - 0.4, y: 0.5 };
      const b = newBall(p.x, p.y);
      interacted = true;
      release(b, -(2.5 + charge * 2.5), 6.5 + charge * 2.5, { fired: true });
    },
    stats: () => ({ made, shots }),
    maths(on) { showMaths = on; },
  };
}

/* A soft-box studio for the metal to reflect: a dim room with one large panel up and to the left,
 * a strip on the right and a low fill, so edges catch light the way they do in product photos. */
function studio(renderer) {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(24, 14, 24), new THREE.MeshBasicMaterial({ color: 0x45474b, side: THREE.BackSide }));
  room.position.y = 5;
  s.add(room);
  const panel = (w, h, x, y, z, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    m.material.color.setScalar(k);
    m.position.set(x, y, z);
    m.lookAt(0, 2, 0);
    s.add(m);
  };
  panel(9, 3.5, -5, 10, 4, 6);
  panel(2, 9, 10, 4, 1, 3);
  panel(16, 2.4, 0, 6.5, 11, 3.2);
  panel(16, 1.2, 0, 1.2, 11, 0.9);
  panel(5, 5, 2, 7, -10, 1.2);
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(s, 0.035).texture;
  pm.dispose();
  return env;
}

// SPIKE: frames per second of the hoop over the last second, and how the splat scan loaded, in the corner of the screen (readable on a phone)
function fpsMeter(name) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;padding:4px 8px;border-radius:4px;background:rgba(0,0,0,.72);color:#fff;font:12px/1.4 ui-monospace,monospace;pointer-events:none';
  document.body.append(el);
  let n = 0;
  let since = performance.now();
  let fps = '…';
  let note = name === null ? 'no splat (panorama)' : `splat ${name || 'forge'}: loading`;
  const show = () => { el.textContent = `${fps} fps · ${note}`; };
  show();
  return {
    frame(now) {
      n++;
      if (now - since < 1000) return;
      fps = Math.round((n * 1000) / (now - since));
      n = 0;
      since = now;
      show();
    },
    note(t) { note = `splat ${name || 'forge'}: ${t}`; show(); },
  };
}

// n specks in random colours, 50 at a time in each: a canvas reads a new colour string in 1-4 microseconds, more than a speck takes to draw
export function specks(x, n, colour, draw) {
  for (let i = 0; i < n; i++) {
    if (i % 50 === 0) x.fillStyle = colour(Math.random());
    draw();
  }
}
const grains = {}; // speed: each grain is drawn once per page (26,000 specks); every caller gets its own texture of it
export function grain(amount) {
  const c = (grains[amount] ??= document.createElement('canvas'));
  if (c.width !== 512) {
    c.width = c.height = 512;
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, 512, 512);
    specks(x, 26000, (r) => { const v = 255 - r * 255 * amount * 2; return `rgb(${v},${v},${v})`; }, () => x.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 2, 1 + Math.random() * 2));
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 6);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function ballTexture(renderer) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#d9581f';
  x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 30000; i++) {
    x.fillStyle = Math.random() < 0.5 ? 'rgba(110,35,8,.12)' : 'rgba(255,170,120,.1)';
    x.fillRect(Math.random() * 1024, Math.random() * 512, 2, 2);
  }
  x.strokeStyle = '#1a110c';
  x.lineWidth = 7;
  x.beginPath();
  x.moveTo(0, 256);
  x.lineTo(1024, 256);
  for (const u of [256, 768]) { x.moveTo(u, 0); x.lineTo(u, 512); }
  x.stroke();
  for (const sgn of [-1, 1]) {
    x.beginPath();
    for (let u = 0; u <= 1024; u += 4) {
      const v = 256 + sgn * (150 + 70 * Math.cos((u / 1024) * Math.PI * 4));
      u ? x.lineTo(u, v) : x.moveTo(u, v);
    }
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

/* A box with rounded, bevelled edges so the edges catch the light the way machined parts do. */
export function rbox(w, h, d, r = 0.006) {
  const b = Math.min(r, d / 3, w / 4, h / 4);
  const iw = w - 2 * b;
  const ih = h - 2 * b;
  const rr = Math.min(b, iw / 4, ih / 4);
  const x = -iw / 2;
  const y = -ih / 2;
  const s = new THREE.Shape();
  s.moveTo(x + rr, y);
  s.lineTo(x + iw - rr, y);
  s.quadraticCurveTo(x + iw, y, x + iw, y + rr);
  s.lineTo(x + iw, y + ih - rr);
  s.quadraticCurveTo(x + iw, y + ih, x + iw - rr, y + ih);
  s.lineTo(x + rr, y + ih);
  s.quadraticCurveTo(x, y + ih, x, y + ih - rr);
  s.lineTo(x, y + rr);
  s.quadraticCurveTo(x, y, x + rr, y);
  const depth = Math.max(0.0005, d - 2 * b);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 3 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  g.userData.size = [w, h, d];
  return g;
}

/* Horizontal brushing as a roughness map: rows of slightly different roughness, a few scratches. */
export function brushedMap() {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 1024;
  const x = c.getContext('2d');
  for (let i = 0; i < 1024; i++) {
    const v = 70 + Math.random() * 45 + (Math.random() < 0.03 ? -30 : 0);
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.fillRect(0, i, 8, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 12);
  return t;
}
