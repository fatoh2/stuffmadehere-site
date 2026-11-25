// @ts-nocheck
/* PROTOTYPE, throw away (branch prototype/hoop-looks).
 * The explosive bat in the C3 look, at full size: the room is framed like the home page's hoop (4.4 m
 * tall), so a real 0.9 m bat fits. A machined aluminium bat with grip tape on its handle swings on a hub
 * on a steel stand; behind the hub a breech holds the blank cartridge. A two-wheel pitching machine on
 * the right sends the ball in at 30 m/s. Everything runs at one eighth speed, as his high-speed camera
 * showed it, and the physics is today's: the swing is timed so the bat is level when the ball arrives,
 * the collision gives the exit speed, the handle's load decides whether it holds. The cartridge flashes
 * and smokes, the ball leaves a strobe of itself along its flight, and past the limit the barrel snaps
 * off the handle and tumbles to the floor, to be rebuilt a moment later. */
import { mountBay } from './bay';
import { clamp } from '../lib/motor';
import { cue } from '../lib/sound';
import { capture } from '../lib/pointer';

const SLOW = 0.125;
const G = 9.81;
const BAT_M = 1.0;
const BALL_M = 0.145;
const E = 0.5;
const BAT_L = 0.9;
const PITCH = 30;
const OMEGA_MAX = 52;
const HANDLE_LIMIT = 11000;
const BALL_R = 0.037;
const BREAK = 0.42; // where the handle lets go, as a fraction of the length

export function mountBatLook({ section, canvas: cv, loadBtn, out }) {
  // a room just tall enough that the machine area spans about 2.3 m (bat, gap, pitching machine), 2.5 to 4.4 m
  const bay = mountBay(section, { viewH: (w, h) => clamp(h / ((w * (w >= 1024 ? 0.55 : 0.9)) / 2.3), 2.5, 4.4), skyTurn: 5.8 }); // a light stretch of the shop behind the text
  const { THREE, scene, M, part, cyl, rbox, X, Y } = bay;
  cv.style.visibility = 'hidden';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const say = (t) => out && (out.textContent = t);
  const readout = document.createElement('p');
  readout.className = 'tag jig3d__read';
  cv.parentElement.append(readout);
  const setRead = (r) => {
    readout.textContent = `1/8 speed · bat ${BAT_L} m, ${BAT_M} kg effective · ball ${BALL_M} kg · e ${E}` + (r ? ` · exit ${r.exit.toFixed(1)} m/s · carry ${r.carry.toFixed(0)} m · handle ${Math.round(r.force).toLocaleString()} N${r.broke ? ' · FAILED' : ''}` : '');
  };
  setRead(null);

  /* ---------- materials ---------- */
  const grip = new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.9 });
  const ballTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#f4f1e8';
    x.fillRect(0, 0, 256, 128);
    x.strokeStyle = '#c5302a';
    x.lineWidth = 3;
    for (const sgn of [-1, 1]) {
      x.beginPath();
      for (let u = 0; u <= 256; u += 2) {
        const v = 64 + sgn * (30 + 20 * Math.cos((u / 256) * Math.PI * 4));
        u ? x.lineTo(u, v) : x.moveTo(u, v);
      }
      x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const ballMat = new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.55 });
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0xf4f1e8, transparent: true, opacity: 0.3, depthWrite: false });
  const tyre = new THREE.MeshStandardMaterial({ color: 0x202124, roughness: 0.75 });
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,248,225,1)');
    g.addColorStop(0.35, 'rgba(255,170,60,0.8)');
    g.addColorStop(1, 'rgba(255,90,20,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  const puffTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();

  /* ---------- the bat: a lathe profile, handle and barrel as two parts so it can break ---------- */
  const profile = (u) => (u < 0.03 ? 0.02 : u < 0.06 ? 0.014 : u < 0.45 ? 0.012 + (u - 0.06) * 0.006 : Math.min(0.034, 0.0143 + (u - 0.45) * 0.07));
  const lathe = (u0, u1) => {
    const pts = [new THREE.Vector2(0, u0 * BAT_L)];
    for (let k = 0; k <= 24; k++) {
      const u = u0 + ((u1 - u0) * k) / 24;
      pts.push(new THREE.Vector2(profile(u), u * BAT_L));
    }
    pts.push(new THREE.Vector2(0, u1 * BAT_L));
    const g = new THREE.LatheGeometry(pts, 28);
    g.rotateZ(-Math.PI / 2); // along +x from the hub
    return g;
  };
  const batG = new THREE.Group(); // turns on the hub
  scene.add(batG);
  const handle = new THREE.Group();
  batG.add(handle);
  part(lathe(0.03, BREAK), M.alu, 0, 0, 0, handle);
  const tape = part(lathe(0.06, 0.3), grip, 0, 0, 0, handle);
  tape.scale.set(1, 1.06, 1.06);
  const barrel = new THREE.Group(); // its own part once it lets go
  batG.add(barrel);
  part(lathe(BREAK, 1), M.alu, 0, 0, 0, barrel);
  part(cyl(0.034, 0.004, 28), M.black, BAT_L - 0.002, 0, 0, barrel).rotation.z = Math.PI / 2; // the end cap
  // the hub, the breech with its cartridge, the stand
  const standG = new THREE.Group();
  scene.add(standG);
  const pitcherG = new THREE.Group();
  scene.add(pitcherG);
  const wheels = [];
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 24, 16), ballMat);
  ball.castShadow = true;
  scene.add(ball);
  const ghosts = Array.from({ length: 22 }, () => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 12, 8), ghostMat.clone());
    m.visible = false;
    scene.add(m);
    return m;
  });
  let nextGhost = 0;
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  flash.scale.set(0.35, 0.35, 1);
  scene.add(flash);
  const smoke = Array.from({ length: 12 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xc9c5bd, transparent: true, depthWrite: false, opacity: 0 }));
    s.visible = false;
    scene.add(s);
    return { s, v: new THREE.Vector3(), age: 0, life: 1 };
  });

  /* ---------- layout ---------- */
  const pivot = { x: 0, y: 1.05 };
  let pitcherX = 3;
  function build() {
    const r = bay.rect(cv);
    pivot.x = X(r.x + r.w * 0.18);
    pivot.y = 1.05;
    // the pitching machine fully in view, unless that would put it inside the bat's swing (narrow phones)
    pitcherX = Math.max(pivot.x + BAT_L + 0.24, X(r.x + r.w) - 0.42);
    batG.position.set(pivot.x, pivot.y, 0);
    standG.clear();
    // a heavy base on the floor, a post to the hub, the hub and the breech
    part(rbox(0.5, 0.03, 0.42, 0.006), M.black, pivot.x, 0.015, -0.05, standG);
    part(cyl(0.035, pivot.y - 0.03, 24), M.steel, pivot.x, (pivot.y + 0.03) / 2, -0.07, standG);
    part(rbox(0.12, 0.12, 0.08, 0.01), M.steel, pivot.x, pivot.y, -0.07, standG);
    part(cyl(0.06, 0.05, 32), M.alu, pivot.x, pivot.y, -0.02, standG).rotation.x = Math.PI / 2;
    part(cyl(0.02, 0.06, 20), M.bolt, pivot.x, pivot.y, 0.01, standG).rotation.x = Math.PI / 2;
    const breech = part(rbox(0.1, 0.07, 0.07, 0.008), M.black, pivot.x - 0.11, pivot.y, -0.02, standG);
    part(cyl(0.012, 0.02, 16), new THREE.MeshStandardMaterial({ color: 0xcaa148, metalness: 1, roughness: 0.3 }), pivot.x - 0.16, pivot.y, -0.02, standG).rotation.z = Math.PI / 2; // the cartridge
    void breech;
    flash.position.set(pivot.x - 0.13, pivot.y, 0.05);
    // the pitching machine: legs, a frame, two tyres on hubs, a feed tube
    pitcherG.clear();
    wheels.length = 0;
    const py = pivot.y - 0.1;
    pitcherG.position.set(pitcherX, 0, -0.02);
    for (const sx of [-1, 1]) part(rbox(0.04, py + 0.1, 0.04, 0.005), M.black, sx * 0.14, (py + 0.1) / 2, -0.1, pitcherG);
    part(rbox(0.36, 0.5, 0.06, 0.01), M.blue, 0.05, py, -0.12, pitcherG);
    for (const sy of [-1, 1]) {
      const w = new THREE.Group();
      w.position.set(-0.02, py + sy * (0.13 + BALL_R), 0);
      pitcherG.add(w);
      const t = part(new THREE.TorusGeometry(0.1, 0.035, 14, 36), tyre, 0, 0, 0, w);
      part(cyl(0.08, 0.04, 28), M.alu, 0, 0, 0, w).rotation.x = Math.PI / 2;
      for (let k = 0; k < 5; k++) part(rbox(0.012, 0.012, 0.045, 0.002), M.black, Math.cos((k * Math.PI * 2) / 5) * 0.05, Math.sin((k * Math.PI * 2) / 5) * 0.05, 0, w, false);
      void t;
      wheels.push({ w, dir: -sy });
    }
    part(cyl(0.05, 0.4, 20), M.steel, 0.25, py + 0.12, 0, pitcherG).rotation.z = -1.0; // the feed tube
    readout.style.maxWidth = `${r.w - 24}px`;
    if (!live) resetBall();
    pose();
  }

  /* ---------- the physics, today's, in metres ---------- */
  let theta = 2.2; // the bat's angle, up and back to start; it swings clockwise through level
  let omega = 0;
  let swinging = false;
  let broken = false;
  const piece = { x: 0, y: 0, vx: 0, vy: 0, a: 0, w: 0 };
  const b = { x: 0, y: 0, vx: 0, vy: 0 };
  let live = false;
  let phase = 'idle';
  let t = 0;
  let charge = 0.7;
  let startSwingAt = 0;
  let holdBall = 0; // when the pitch is shorter than the swing, the machine holds the ball and feeds it late
  let result = null;
  let flashK = 0;
  let idleAt = performance.now() + 2200;
  let demos = 0;
  let interacted = false;
  let spin = 0;
  let ghostClock = 0;
  const resetBall = () => {
    b.x = pitcherX - 0.06;
    b.y = pivot.y - 0.1;
  };
  function swing(c) {
    if (phase !== 'idle' && phase !== 'broken') return;
    charge = clamp(c, 0.1, 1);
    broken = false;
    barrel.parent !== batG && batG.add(barrel);
    barrel.position.set(0, 0, 0);
    barrel.rotation.set(0, 0, 0);
    theta = 2.2;
    omega = 0;
    swinging = false;
    result = null;
    setRead(null);
    for (const g of ghosts) g.visible = false;
    resetBall();
    b.vx = -PITCH;
    b.vy = 0;
    live = true;
    const om = 8 + (OMEGA_MAX - 8) * charge;
    const plateX = pivot.x + BAT_L * 0.8;
    const arrive = (b.x - plateX) / PITCH;
    startSwingAt = arrive - 2.2 / om;
    holdBall = Math.max(0, -startSwingAt);
    startSwingAt = Math.max(0, startSwingAt);
    phase = 'pitch';
    t = 0;
    say(`charge ${Math.round(charge * 100)}%: bat tip ${(om * BAT_L * 0.8).toFixed(0)} m/s`);
  }
  function contact() {
    const vbat = omega * BAT_L * 0.8;
    const vout = ((1 + E) * BAT_M * vbat + (BALL_M - E * BAT_M) * -PITCH) / (BAT_M + BALL_M);
    const angle = (28 * Math.PI) / 180;
    b.vx = vout * Math.cos(angle);
    b.vy = vout * Math.sin(angle);
    const carry = (vout * vout * Math.sin(2 * angle)) / G;
    const force = BAT_M * omega * omega * BAT_L * 0.5 + (BALL_M * (vout + PITCH)) / 0.0012;
    const broke = force > HANDLE_LIMIT;
    result = { bat: vbat, exit: vout, carry, force, broke };
    setRead(result);
    flashK = 1;
    cue.bang(charge);
    for (let i = 0; i < 8; i++) puff();
    if (broke) {
      broken = true;
      // the barrel lets go at the break: it keeps its speed and turn, in the world
      const ax = Math.cos(theta);
      const ay = Math.sin(theta);
      piece.x = pivot.x + ax * BAT_L * BREAK;
      piece.y = pivot.y + ay * BAT_L * BREAK;
      piece.vx = omega * BAT_L * 0.7 * Math.sin(theta) * 0.5 + 2;
      piece.vy = 3;
      piece.a = theta;
      piece.w = -omega * 0.6;
      scene.add(barrel);
      say(`${Math.round(force).toLocaleString()} N at the handle, limit ${HANDLE_LIMIT.toLocaleString()}: the bat failed. Exit ${vout.toFixed(0)} m/s anyway. Rebuilding.`);
    } else say(`bat ${vbat.toFixed(0)} m/s, pitch ${PITCH} m/s, e ${E}: exit ${vout.toFixed(0)} m/s (${(vout * 2.237).toFixed(0)} mph), carry ${carry.toFixed(0)} m, handle ${Math.round(force).toLocaleString()} N`);
    phase = 'flight';
    t = 0;
  }
  function puff() {
    const q = smoke.find((s) => !s.s.visible) ?? smoke[0];
    q.s.position.set(pivot.x - 0.13, pivot.y, 0.02);
    q.v.set(-0.6 - Math.random() * 0.8, 0.2 + Math.random() * 0.5, (Math.random() - 0.5) * 0.4);
    q.age = 0;
    q.life = 1.2 + Math.random();
    q.s.visible = true;
  }

  /* ---------- the hold-to-load button, as today ---------- */
  const gauge = loadBtn.querySelector('.cartridge__gauge');
  let holding = false;
  let t0 = 0;
  let raf = 0;
  const tick = () => {
    if (!holding) return;
    charge = clamp((performance.now() - t0) / 1200, 0.1, 1);
    if (gauge) gauge.style.transform = `scaleX(${charge})`;
    raf = requestAnimationFrame(tick);
  };
  const begin = (e) => {
    if (phase !== 'idle' && phase !== 'broken') return;
    e.preventDefault();
    capture(loadBtn, e);
    holding = true;
    interacted = true;
    t0 = performance.now();
    loadBtn.classList.add('is-holding');
    tick();
  };
  const end = () => {
    if (!holding) return;
    holding = false;
    cancelAnimationFrame(raf);
    loadBtn.classList.remove('is-holding');
    if (gauge) gauge.style.transform = 'scaleX(0)';
    swing(charge);
  };
  loadBtn.addEventListener('pointerdown', begin);
  loadBtn.addEventListener('pointerup', end);
  loadBtn.addEventListener('pointercancel', end);
  loadBtn.addEventListener('contextmenu', (e) => e.preventDefault());
  loadBtn.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !holding) {
      e.preventDefault();
      holding = true;
      interacted = true;
      t0 = performance.now();
      tick();
    }
  });
  loadBtn.addEventListener('keyup', (e) => {
    if (e.key === ' ' || e.key === 'Enter') end();
  });

  /* ---------- every frame ---------- */
  function pose() {
    batG.rotation.z = theta;
    ball.position.set(b.x, b.y, 0);
    ball.visible = live || phase === 'idle';
    if (broken) {
      barrel.position.set(piece.x - Math.cos(piece.a) * BAT_L * BREAK, piece.y - Math.sin(piece.a) * BAT_L * BREAK, 0);
      barrel.rotation.z = piece.a;
      // the barrel's local origin is the hub; place it so its break point sits at the piece's centre
      barrel.position.set(piece.x - Math.cos(piece.a) * BAT_L * BREAK, piece.y - Math.sin(piece.a) * BAT_L * BREAK, 0);
    }
    flash.material.opacity = flashK;
    flash.scale.setScalar(0.2 + 0.4 * (1 - flashK));
    for (const w of wheels) w.w.rotation.z = spin * w.dir;
  }
  bay.onResize(build);
  bay.tick((dt) => {
    const now = performance.now();
    if (still) return false;
    const sdt = dt * SLOW;
    spin += dt * 6;
    if (phase === 'pitch') {
      t += sdt;
      if (t >= holdBall) b.x += b.vx * sdt;
      if (t >= startSwingAt && !swinging) swinging = true;
      if (swinging) {
        omega = 8 + (OMEGA_MAX - 8) * charge;
        theta -= omega * sdt;
        const tipX = pivot.x + Math.cos(theta) * BAT_L * 0.8;
        const tipY = pivot.y + Math.sin(theta) * BAT_L * 0.8;
        if (Math.hypot(tipX - b.x, tipY - b.y) < 0.09 || (theta <= 0 && b.x < tipX)) {
          b.x = tipX;
          b.y = tipY;
          contact();
        }
      }
    } else if (phase === 'flight') {
      t += sdt;
      b.vy -= G * sdt;
      b.x += b.vx * sdt;
      b.y += b.vy * sdt;
      ghostClock += sdt;
      if (ghostClock > 1 / 300) {
        ghostClock = 0;
        const g = ghosts[nextGhost++ % ghosts.length];
        g.position.set(b.x, b.y, 0);
        g.visible = true;
        g.material.opacity = 0.32;
      }
      for (const g of ghosts) if (g.visible) g.material.opacity = Math.max(0, g.material.opacity - dt * 0.12);
      if (!broken) {
        omega = Math.max(0, omega - 60 * sdt);
        theta = Math.max(-1.1, theta - omega * sdt);
      } else {
        piece.vy -= G * sdt;
        piece.x += piece.vx * sdt;
        piece.y += piece.vy * sdt;
        piece.a += piece.w * sdt;
        if (piece.y < 0.035) {
          piece.y = 0.035;
          piece.vy = Math.abs(piece.vy) * 0.25;
          piece.vx *= 0.7;
          piece.w *= 0.6;
        }
      }
      if (b.x > X(bay.cw) + 0.5 || b.y > bay.VIEW_H + 0.5 || t > 1.4) {
        phase = result?.broke ? 'broken' : 'idle';
        live = false;
        resetBall();
        t = 0;
        idleAt = now + (result?.broke ? 2600 : 5200);
      }
    } else if (phase === 'broken') {
      t += dt;
      if (t > 1.6) {
        broken = false;
        batG.add(barrel);
        barrel.position.set(0, 0, 0);
        barrel.rotation.set(0, 0, 0);
        theta = 2.2;
        phase = 'idle';
        for (const g of ghosts) g.visible = false;
        say('Rebuilt. Load a charge.');
      }
    } else if (phase === 'idle' && !interacted && demos < 3 && now > idleAt) {
      demos++;
      swing(demos === 1 ? 0.95 : 0.68);
    }
    flashK = Math.max(0, flashK - dt * 3);
    for (const q of smoke) {
      if (!q.s.visible) continue;
      q.age += dt;
      if (q.age > q.life) {
        q.s.visible = false;
        continue;
      }
      q.v.multiplyScalar(Math.exp(-2 * dt));
      q.v.y += 0.15 * dt;
      q.s.position.addScaledVector(q.v, dt);
      const k = q.age / q.life;
      q.s.scale.setScalar(0.08 + 0.35 * k);
      q.s.material.opacity = 0.45 * (1 - k);
    }
    pose();
    return true;
  });
  window.__batLook = { state: () => ({ phase, theta: +theta.toFixed(2), live, broken, result }), swing: (c) => swing(c) };
  return {
    swing(c) {
      interacted = true;
      swing(c);
    },
  };
}
