// stitch: embroidery by rule.
//
// Nothing here is shaded by hand. Thread shines where the light falls
// across it and goes dull where the light runs along it, so every
// stitch carries the angle its thread lies at, and its brightness is
// how far that angle is from the light. Turn the light and a rose
// lights up petal by petal, and the two halves of a leaf swap which is
// bright.
//
// There are three stitches. Satin fills a shape with threads laid side
// by side in one direction. A cord is a line with a body: stem stitch,
// a midrib, a spine. A straight stitch is one thread from end to end.
// Each is a plain object, so a design is a list of them and the page
// that grows the design never draws.
//
//   satin     { pts, dir, col: [light, dark], face, round }
//   cord      { line, col, w, rope }
//   straight  { th: [x0, y0, x1, y1], dir, col: [light, dark], tip, w }
//
// `dir` is the thread's angle in the context's own space. `face` 1 is
// the lighter face of a shape and 0 the other; `round` is a shape
// stitched round and round, which shines the same from anywhere. A
// cord with `rope` shows the slant of each stitch across it. A
// straight stitch pales to `tip` at its far end.
//
// The Mantón de Manila needed it first, on silk, and Thistle second,
// on knitted wool, which is when it moved here.
//
// Nothing above the last section needs a document, so the rule can be
// tested without a browser.

// --------------------------------------------------------------- light ---
// how brightly a thread at angle d is lit from angle L: 1 across it, 0 along it
export const lit = (d, L) => Math.abs(Math.sin(d - L));

// one hex colour a part of the way to another, as a hex colour
export function mix(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16), b = parseInt(hexB.slice(1), 16);
  const c = k => Math.round(((a >> k) & 255) * (1 - t) + ((b >> k) & 255) * t);
  return '#' + ((1 << 24) | (c(16) << 16) | (c(8) << 8) | c(0)).toString(16).slice(1);
}

// The threads that cover a shape: lines `sp` apart at angle `dir`,
// through a circle that holds the shape. `n` each side of the one
// through the middle (cx, cy), each reaching R either way along (ux, uy).
export function layOf(pts, dir, sp) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const R = Math.hypot(x1 - x0, y1 - y0) / 2 + sp;
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, R, n: Math.ceil(R / sp), ux: Math.cos(dir), uy: Math.sin(dir) };
}

// The colour a satin shape is filled with before its threads are laid:
// the face's own colour, pulled toward the dark by how little it is lit.
export function faceOf(s, L) {
  const k = s.round ? 0.5 : lit(s.dir, L);
  return mix(s.face ? s.col[0] : mix(s.col[0], s.col[1], 0.3), s.col[1], 0.25 * (1 - k));
}

// what the painters are told: `sheen` 0 to 1, `px` the size of a pixel
// in the context's units, `thread` the width of a thread in them, and
// `coarse`, the pixel size past which no single thread is drawn
const read = o => {
  const thread = (o && o.thread) || 0.018, px = (o && o.px) || thread / 4;
  return { sheen: o && o.sheen != null ? o.sheen : 0.7, px, thread, coarse: (o && o.coarse) || thread * 5 / 3 };
};

// --------------------------------------------------------------- paint ---
const outline = (g, pts) => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); };
const along = (g, p) => { g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); };

// satin: the shape filled with the face colour, then the threads laid
// across it side by side, every other one catching the light
export function satin(g, s, L, opts) {
  const o = read(opts), pts = s.pts, k = s.round ? 0.5 : lit(s.dir, L);
  outline(g, pts);
  g.fillStyle = faceOf(s, L);
  g.fill();
  if (o.px > o.coarse) return;   // too small to see a thread
  g.save(); g.clip();
  const sp = Math.max(o.px * 2.2, o.thread);
  const { cx, cy, R, n, ux, uy } = layOf(pts, s.round ? L + Math.PI / 2 : s.dir, sp), nx = -uy, ny = ux;
  g.lineWidth = sp * 0.5; g.lineCap = 'butt';
  // the shine, strong where the light crosses the thread
  g.strokeStyle = `rgba(255, 250, 240, ${(0.08 + 0.55 * k) * o.sheen})`;
  g.beginPath();
  for (let i = -n; i <= n; i++) { const ox = cx + nx * i * sp, oy = cy + ny * i * sp; g.moveTo(ox - ux * R, oy - uy * R); g.lineTo(ox + ux * R, oy + uy * R); }
  g.stroke();
  // the groove between threads
  g.strokeStyle = `rgba(0, 0, 0, ${0.1 + 0.1 * (1 - k)})`;
  g.beginPath();
  for (let i = -n; i <= n; i++) { const ox = cx + nx * (i + 0.5) * sp, oy = cy + ny * (i + 0.5) * sp; g.moveTo(ox - ux * R, oy - uy * R); g.lineTo(ox + ux * R, oy + uy * R); }
  g.stroke();
  g.restore();
  // the edge of the stitching stands up a little
  outline(g, pts);
  g.strokeStyle = 'rgba(0, 0, 0, 0.3)'; g.lineWidth = o.px * 1.2; g.stroke();
}

// a cord, lit along the side the light is on. With `rope` it is stem
// stitch, and shows the slant of each stitch across it.
export function cord(g, s, L, opts) {
  const o = read(opts), p = s.line, w = s.w || o.thread * 2.8;
  g.lineCap = 'round'; g.lineJoin = 'round';
  along(g, p); g.strokeStyle = s.col; g.lineWidth = w; g.stroke();
  if (o.px > o.coarse) return;
  g.save(); g.translate(Math.cos(L) * w * 0.24, Math.sin(L) * w * 0.24);
  g.strokeStyle = `rgba(255, 250, 240, ${0.35 * o.sheen})`; g.lineWidth = w * 0.36; g.stroke();
  g.restore();
  if (!s.rope) return;
  const step = w * 0.62;
  g.strokeStyle = 'rgba(0, 0, 0, 0.26)'; g.lineWidth = w * 0.11; g.lineCap = 'butt';
  g.beginPath();
  let carry = 0;
  for (let i = 1; i < p.length; i++) {
    const dx = p[i][0] - p[i - 1][0], dy = p[i][1] - p[i - 1][1], l = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx) + 0.95;
    const hx = Math.cos(a) * w * 0.55, hy = Math.sin(a) * w * 0.55;
    for (let d = carry; d < l; d += step) { const x = p[i - 1][0] + dx * d / l, y = p[i - 1][1] + dy * d / l; g.moveTo(x - hx, y - hy); g.lineTo(x + hx, y + hy); }
    carry = (carry - l) % step; if (carry < 0) carry += step;
  }
  g.stroke();
}

// a straight stitch: one thread, paler at its far end, with the shine
// along it where the light crosses and a groove down one side
export function straight(g, s, L, opts) {
  const o = read(opts), [x0, y0, x1, y1] = s.th, w = s.w || o.thread, k = lit(s.dir, L);
  const c0 = mix(s.col[1], s.col[0], 0.25 + 0.75 * k), c1 = mix(s.col[0], s.tip || s.col[0], 0.35 + 0.45 * k);
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1);
  if (o.px > o.coarse) { g.strokeStyle = mix(c0, c1, 0.5); g.lineWidth = Math.max(w, o.px); g.stroke(); return; }
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, c0); gr.addColorStop(0.55, mix(c0, c1, 0.4)); gr.addColorStop(1, c1);
  g.strokeStyle = gr; g.lineWidth = w; g.stroke();
  const nx = -Math.sin(s.dir) * w * 0.42, ny = Math.cos(s.dir) * w * 0.42;
  g.lineCap = 'butt';
  g.strokeStyle = 'rgba(0, 0, 0, 0.2)'; g.lineWidth = w * 0.2;
  g.beginPath(); g.moveTo(x0 + nx, y0 + ny); g.lineTo(x1 + nx, y1 + ny); g.stroke();
  g.strokeStyle = `rgba(255, 250, 240, ${(0.04 + 0.4 * k) * o.sheen})`; g.lineWidth = w * 0.3;
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
}

// which stitch an object is: 'satin', 'cord', 'straight', or '' for
// something the page draws itself
export const kindOf = s => s.pts ? 'satin' : s.line ? 'cord' : s.th ? 'straight' : '';

// One stitch, whichever it is. Returns false for what it does not know.
export function paintStitch(g, s, L, opts) {
  const kind = kindOf(s);
  if (kind === 'satin') satin(g, s, L, opts);
  else if (kind === 'cord') cord(g, s, L, opts);
  else if (kind === 'straight') straight(g, s, L, opts);
  return !!kind;
}

// A stitch's outline in the context's own fill and stroke, for the
// shadow it casts when it stands proud of the cloth (see `shadow`).
export function silhouette(g, s, opts) {
  const o = read(opts);
  if (s.pts) { outline(g, s.pts); g.fill(); return; }
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (s.line) { along(g, s.line); g.lineWidth = s.w || o.thread * 2.8; g.stroke(); return; }
  if (s.th) { g.beginPath(); g.moveTo(s.th[0], s.th[1]); g.lineTo(s.th[2], s.th[3]); g.lineWidth = s.w || o.thread; g.stroke(); }
}
