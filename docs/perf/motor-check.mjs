// Self-check for src/lib/motor.ts: an axis never passes its target and lands on it exactly, at steady and uneven frame
// rates. usage: node docs/perf/motor-check.mjs
import assert from 'node:assert/strict';
import { axis, stepAxis } from '../../src/lib/motor.ts';

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const cases = [[10, 60, 2.5], [10, 60, 0.3], [3.5, 22, 0.78], [800, 3000, 600], [1, 4, 1], [2, 30, 25], [0.5, 2, 0.12]];
for (const fps of [30, 60, 144]) {
  for (const uneven of [false, true]) {
    for (const [vmax, amax, dist] of cases) {
      for (const to of [dist, -dist]) {
        const a = axis(0, vmax, amax);
        let arrived = false;
        for (let i = 0; i < 4000 && !arrived; i++) {
          stepAxis(a, to, (1 / fps) * (uneven ? 0.5 + rnd() : 1));
          assert.ok((a.p - to) * Math.sign(to) <= 0, `passed its target: ${a.p} for ${to} (vmax ${vmax}, amax ${amax}, ${fps} fps)`);
          arrived = a.p === to && a.v === 0;
        }
        assert.ok(arrived, `never landed on ${to} (vmax ${vmax}, amax ${amax}, ${fps} fps)`);
      }
    }
  }
}
console.log('motor: no overshoot, exact arrival');
