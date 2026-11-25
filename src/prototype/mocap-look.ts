// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The shop's eight motion-capture cameras in the C3 look. Behind the tool labels a truss of aluminium
 * extrusion stands on the workshop floor, framing the capture volume; the eight cameras are clamped to it
 * on ball heads, black bodies with a ring of red LEDs round the lens, facing out into the room. Your
 * pointer is a grey reflective marker ball floating in the volume; each camera pans and tilts to it on its
 * own motors with a speed and acceleration limit, so they lag and settle, and a thin sight line runs from
 * each lens along its heading. When all eight agree the lines and the marker turn red, the rings brighten
 * and the nearest tool lights up. Left alone, they tour the tools, as today. */
import { mountBay } from './bay';
import { axis, stepAxis, clamp } from '../lib/motor';
import { finePointer } from '../lib/visible';

const SPOTS = [
  [0, 0],
  [0.5, 0],
  [1, 0],
  [0, 0.5],
  [1, 0.5],
  [0, 1],
  [0.5, 1],
  [1, 1],
];
const ZT = -0.55; // the truss
const ZV = -0.12; // the plane the marker moves in

export function mountMocapLook({ section, stage, canvas: cv, tools }) {
  const bay = mountBay(section, { skyTurn: 0.6 });
  const { THREE, scene, cam, M, part, cyl, rbox } = bay;
  cv.style.visibility = 'hidden';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ledOn = new THREE.MeshBasicMaterial({ color: 0xff2a1c, toneMapped: false });
  const ledDim = new THREE.MeshBasicMaterial({ color: 0x8a1a14, toneMapped: false });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0x9aa0a6, transparent: true, opacity: 0.25, depthWrite: false });
  const markerMat = new THREE.MeshStandardMaterial({ color: 0xc9cbcf, roughness: 0.32, metalness: 0.25 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0c0d10, roughness: 0.05, metalness: 0.2, clearcoat: 1 });

  /* ---------- screen to the world: a ray from the camera onto a plane at depth z ---------- */
  const ray = new THREE.Raycaster();
  const _hit = new THREE.Vector3();
  function onPlane(sx, sy, z) {
    cam.updateMatrixWorld();
    ray.setFromCamera({ x: (sx / bay.cw) * 2 - 1, y: -(sy / bay.ch) * 2 + 1 }, cam);
    ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -z), _hit);
    return _hit.clone();
  }

  /* ---------- the truss and the cameras ---------- */
  const rig = new THREE.Group();
  scene.add(rig);
  const cams = [];
  const marker = new THREE.Group();
  scene.add(marker);
  part(new THREE.SphereGeometry(0.014, 24, 16), markerMat, 0, 0, 0, marker);
  part(cyl(0.0035, 0.03, 10), M.black, 0, -0.022, 0, marker); // its stalk
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.022, 0.026, 40), new THREE.MeshBasicMaterial({ color: 0xff2a1c, transparent: true, opacity: 0, toneMapped: false, side: THREE.DoubleSide }));
  marker.add(halo);
  let frame = { x0: 0, x1: 1, y0: 1, y1: 0 };
  let centres = [];

  function build() {
    rig.clear();
    cams.length = 0;
    const r = bay.rect(stage);
    // the stage's corners, pushed back onto the truss's plane so the frame sits round it on screen
    const inset = Math.min(56, r.w * 0.05); // the cameras on the ends stay on screen
    const tl = onPlane(r.x + inset, r.y, ZT);
    const br = onPlane(r.x + r.w - inset, r.y + r.h, ZT);
    frame = { x0: tl.x, x1: br.x, y0: tl.y, y1: br.y };
    const w = frame.x1 - frame.x0;
    const h = frame.y0 - frame.y1;
    const T = 0.035;
    const bar = (len, horiz, x, y) => {
      const b = part(rbox(horiz ? len : T, horiz ? T : len, T, 0.003), M.alu, x, y, ZT, rig);
      part(rbox(horiz ? len - 0.02 : 0.004, horiz ? 0.004 : len - 0.02, 0.002, 0.001), M.slot, x, y, ZT + T / 2 + 0.001, rig, false);
      return b;
    };
    bar(w + T, true, (frame.x0 + frame.x1) / 2, frame.y0);
    bar(w + T, true, (frame.x0 + frame.x1) / 2, frame.y1);
    bar(h, false, frame.x0, (frame.y0 + frame.y1) / 2);
    bar(h, false, frame.x1, (frame.y0 + frame.y1) / 2);
    // legs down to the floor with feet, so the truss stands in the room
    for (const x of [frame.x0, frame.x1]) {
      if (frame.y1 > 0.02) part(rbox(T, frame.y1, T, 0.003), M.alu, x, frame.y1 / 2, ZT, rig);
      part(rbox(0.14, 0.012, 0.3, 0.003), M.black, x, 0.006, ZT, rig);
    }
    for (const [fx, fy] of SPOTS) {
      const x = frame.x0 + fx * w;
      const y = frame.y0 - fy * h;
      const base = new THREE.Group();
      base.position.set(x, y, ZT);
      rig.add(base);
      part(rbox(0.05, 0.05, 0.05, 0.004), M.black, 0, 0, 0.0, base); // the clamp
      part(cyl(0.008, 0.06, 12), M.steel, 0, 0, 0.05, base).rotation.x = Math.PI / 2;
      part(new THREE.SphereGeometry(0.014, 16, 12), M.black, 0, 0, 0.085, base); // the ball head
      const head = new THREE.Group();
      head.position.set(0, 0, 0.085);
      head.rotation.order = 'YXZ';
      base.add(head);
      // the camera: a black body, the lens forward (+z), a ring of red LEDs round it, a status light behind
      part(rbox(0.07, 0.065, 0.085, 0.008), M.black, 0, 0.0, 0.03, head);
      part(rbox(0.074, 0.008, 0.06, 0.002), M.alu, 0, 0.036, 0.03, head); // the heat sink fins' cap
      part(cyl(0.017, 0.02, 24), M.black, 0, 0, 0.082, head).rotation.x = Math.PI / 2;
      part(new THREE.CircleGeometry(0.012, 24), glass, 0, 0, 0.0925, head, false);
      const ring = part(new THREE.TorusGeometry(0.021, 0.0028, 8, 32), ledDim, 0, 0, 0.0875, head, false);
      const lineM = new THREE.Mesh(new THREE.CylinderGeometry(0.0011, 0.0011, 1, 6), lineMat);
      lineM.geometry.translate(0, 0.5, 0);
      lineM.geometry.rotateX(Math.PI / 2); // along +z from the lens
      lineM.position.set(0, 0, 0.093);
      head.add(lineM);
      cams.push({ base, head, ring, line: lineM, yaw: axis(0, 5, 28), pitch: axis(0, 5, 28) });
    }
    // where the tools are, in the marker's plane
    const sr = bay.rect(stage);
    centres = tools.map((t) => {
      const tr = bay.rect(t);
      return onPlane(tr.x + tr.w / 2, tr.y + tr.h / 2, ZV);
    });
    void sr;
    if (!target) target = centres[0]?.clone() ?? new THREE.Vector3(0, 0.75, ZV);
    bay.dirty();
  }

  /* ---------- the target: your pointer, or a tour of the tools ---------- */
  let target = null;
  let lastPointer = -1e9;
  let tourAt = 0;
  let tourIdx = 0;
  let tracked = -1;
  const setTarget = (e) => {
    const r = section.getBoundingClientRect();
    target = onPlane(e.clientX - r.left, e.clientY - r.top, ZV);
    lastPointer = performance.now();
  };
  if (finePointer()) stage.addEventListener('pointermove', setTarget, { passive: true });
  stage.addEventListener('pointerdown', setTarget, { passive: true });
  tools.forEach((t, i) =>
    t.addEventListener('focus', () => {
      if (centres[i]) {
        target = centres[i].clone();
        lastPointer = performance.now();
      }
    }),
  );
  const mark = (i) => {
    if (i === tracked) return;
    tools[tracked]?.classList.remove('is-tracked');
    tracked = i;
    tools[tracked]?.classList.add('is-tracked');
  };

  bay.onResize(build);
  const _w = new THREE.Vector3();
  const _d = new THREE.Vector3();
  let wasLocked = null;
  bay.tick((dt) => {
    if (!target || !cams.length) return false;
    const now = performance.now();
    if (now - lastPointer > 2500 && centres.length) {
      if (now > tourAt) {
        tourAt = now + 2600;
        tourIdx = (tourIdx + 1) % centres.length;
      }
      target.lerp(centres[tourIdx], Math.min(1, dt * 4));
    }
    marker.position.copy(target);
    let locked = true;
    let moving = false;
    for (const c of cams) {
      c.head.getWorldPosition(_w);
      _d.subVectors(target, _w);
      const yaw = Math.atan2(_d.x, _d.z);
      const pitch = -Math.atan2(_d.y, Math.hypot(_d.x, _d.z));
      if (still) {
        c.yaw.p = yaw;
        c.pitch.p = pitch;
      } else {
        stepAxis(c.yaw, yaw, dt);
        stepAxis(c.pitch, pitch, dt);
      }
      if (Math.abs(c.yaw.v) > 1e-3 || Math.abs(c.pitch.v) > 1e-3) moving = true;
      c.head.rotation.y = c.yaw.p;
      c.head.rotation.x = c.pitch.p;
      if (Math.abs(yaw - c.yaw.p) > 0.03 || Math.abs(pitch - c.pitch.p) > 0.03) locked = false;
      c.line.scale.z = Math.max(0.01, _d.length() - 0.09);
    }
    if (locked !== wasLocked) {
      wasLocked = locked;
      lineMat.color.set(locked ? 0xff2a1c : 0x9aa0a6);
      lineMat.opacity = locked ? 0.6 : 0.25;
      for (const c of cams) c.ring.material = locked ? ledOn : ledDim;
      halo.material.opacity = locked ? 0.9 : 0;
    }
    halo.quaternion.copy(cam.quaternion);
    // the tool nearest the locked point lights up
    let best = -1;
    let bd = 0.25;
    if (locked)
      centres.forEach((c, i) => {
        const d = c.distanceTo(target);
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
    mark(best);
    return true;
  });
  window.__mocapLook = { state: () => ({ locked: wasLocked, tracked, target: target && target.toArray().map((v) => +v.toFixed(2)) }) };
}
