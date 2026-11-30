// Embroidery's rule: how a thread is lit, the threads that cover a shape, and which stitch is which.
import assert from 'node:assert/strict';
import { lit, mix, layOf, faceOf, kindOf, paintStitch, silhouette } from '../src/stitch.js';

const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, m || a + ' is not ' + b);

// a thread shines where the light crosses it and is dull where the light runs along it
near(lit(0, Math.PI / 2), 1);
near(lit(0, 0), 0);
near(lit(0, Math.PI), 0);                         // from either end
near(lit(1.2, 0.3), lit(1.2 + Math.PI, 0.3));     // a thread has no front
near(lit(0.3, 1.2), lit(1.2, 0.3));
// so the two halves of a leaf, stitched either side of the midrib, are never bright together
near(lit(0.9, 0.9), 0); assert.ok(lit(-0.9, 0.9) > 0.9);

// colours stay hex, so one mix can be the start of the next
assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
assert.equal(mix('#102030', '#405060', 0), '#102030');
assert.equal(mix('#102030', '#405060', 1), '#405060');
assert.match(mix(mix('#e0536a', '#8e2238', 0.3), '#8e2238', 0.2), /^#[0-9a-f]{6}$/);

// the lay of a shape: enough threads, long enough, to cover it at any angle
const square = [[0, 0], [2, 0], [2, 2], [0, 2]];
for (const dir of [0, 0.4, Math.PI / 2, 2.2]) {
  const l = layOf(square, dir, 0.25);
  near(l.cx, 1); near(l.cy, 1);
  assert.ok(l.R >= Math.SQRT2, 'reaches the corners');
  assert.ok(l.n * 0.25 >= Math.SQRT2, 'and there are threads out to them');
  near(Math.hypot(l.ux, l.uy), 1);
}
assert.ok(layOf(square, 0, 0.1).n > layOf(square, 0, 0.5).n);   // finer thread, more of it

// a face is darker the less it is lit, the back face darker than the front, and a round one is the same from anywhere
const lum = hex => { const n = parseInt(hex.slice(1), 16); return (n >> 16) + ((n >> 8) & 255) + (n & 255); };
const petal = { pts: square, dir: 0, col: ['#f2a3b4', '#b65a72'], face: 1 };
assert.ok(lum(faceOf(petal, Math.PI / 2)) > lum(faceOf(petal, 0)));
assert.equal(faceOf(petal, Math.PI / 2), '#f2a3b4');
assert.ok(lum(faceOf(petal, 1)) > lum(faceOf({ ...petal, face: 0 }, 1)));
assert.equal(faceOf({ ...petal, round: true }, 0), faceOf({ ...petal, round: true }, 2));

// which stitch is which
assert.equal(kindOf(petal), 'satin');
assert.equal(kindOf({ line: [[0, 0], [1, 1]], col: '#000000' }), 'cord');
assert.equal(kindOf({ th: [0, 0, 1, 1], dir: 0, col: ['#ffffff', '#000000'] }), 'straight');
assert.equal(kindOf({ ink: [] }), '');

// painting, on a context that only counts: every stitch fills or strokes, and leaves the context as it found it
function counter() {
  const calls = { fill: 0, stroke: 0, save: 0, restore: 0 };
  const g = new Proxy({}, { get: (t, k) => k in calls ? () => { calls[k]++; } : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k in t ? t[k] : () => {}, set: (t, k, v) => { t[k] = v; return true; } });
  return { g, calls };
}
const stitches = [petal, { line: [[0, 0], [1, 1], [2, 1]], col: '#3f6a34', w: 0.4, rope: true }, { th: [0, 0, 3, 1], dir: 0.3, col: ['#f2a8d2', '#c25c9e'], tip: '#fbe0f0', w: 0.3 }];
for (const s of stitches) for (const px of [0.01, 5]) {
  const { g, calls } = counter();
  assert.equal(paintStitch(g, s, 1, { sheen: 0.7, px, thread: 0.3 }), true);
  assert.ok(calls.fill + calls.stroke > 0);
  assert.equal(calls.save, calls.restore);
}
// far away, a stitch is its colour and nothing more
{ const a = counter(), b = counter();
  paintStitch(a.g, petal, 1, { px: 0.01, thread: 0.3 }); paintStitch(b.g, petal, 1, { px: 5, thread: 0.3 });
  assert.ok(a.calls.stroke > b.calls.stroke); assert.equal(b.calls.stroke, 0); }
{ const { g, calls } = counter(); assert.equal(paintStitch(g, { ink: [] }, 1, {}), false); assert.equal(calls.fill + calls.stroke, 0); }
for (const s of stitches) { const { g, calls } = counter(); silhouette(g, s, { thread: 0.3 }); assert.equal(calls.fill + calls.stroke, 1); }

console.log('stitch: ok');
