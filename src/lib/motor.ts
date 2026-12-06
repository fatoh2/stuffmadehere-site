/** A motor-driven axis: position and velocity under a speed limit and an acceleration limit.
 *  Trapezoidal profile with a braking curve, no overshoot, snaps home when it arrives. */
export interface Axis {
  p: number;
  v: number;
  vmax: number;
  amax: number;
}

export function axis(p: number, vmax: number, amax: number): Axis {
  return { p, v: 0, vmax, amax };
}

export function stepAxis(a: Axis, target: number, dt: number): void {
  const d = target - a.p;
  const m = a.amax * dt;
  // the braking curve one step ahead: following it sheds exactly amax·dt a step and lands on the target. The continuous
  // curve sqrt(2·amax·d) cannot be followed in steps and carried axes past their stop and back, up to 12% of a move
  const vdes = Math.sign(d) * Math.min(a.vmax, Math.sqrt(m * m + 2 * a.amax * Math.abs(d)) - m);
  const dv = vdes - a.v;
  a.v += dv < -m ? -m : dv > m ? m : dv;
  const step = a.v * dt;
  // 0.99: on that curve the last steps close in on the target without reaching it exactly
  if (Math.abs(step) >= Math.abs(d) * 0.99 && Math.abs(a.v) < m * 1.5) {
    a.p = target;
    a.v = 0;
  } else {
    a.p += step;
  }
}

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
