import { line, circle, text, clamp, grip as drawGrip } from './canvas.js';
const TAU = Math.PI * 2,
  D = Math.PI / 180,
  { atan2, sin, cos, max, min, abs, sqrt, round } = Math;
const ink = '#1B1429',
  paper = '#FFF8F1',
  cream = '#F9EBD6',
  lilac = '#D6B2FD',
  violet = '#885ABB',
  side = '#57387D',
  shade = '#45325F',
  lime = '#B8FA18',
  leaf = '#77A80F',
  lossColor = '#FF987E';
function fade(t, a = 0, b = 1) {
  let q = clamp((t - a) / (b - a));
  return q * q * (3 - 2 * q);
}
function face(c, p, fill, stroke, w = 2) {
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.stroke(p);
  }
}
function path(points, closed = true) {
  let p = new Path2D();
  points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  if (closed) p.closePath();
  return p;
}
function local(c, x, y, a, fn) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  fn();
  c.restore();
}
function band(c, rad, width, color, a = 0, b = TAU) {
  let p = new Path2D();
  p.arc(0, 0, rad, a, b);
  face(c, p, null, color, width);
}
function teeth(n, ri, ro, width = 0.5, bev = 0.05, phase = 0) {
  let p = new Path2D(),
    pitch = TAU / n;
  for (let i = 0; i < n; i++) {
    let a = phase + i * pitch,
      h = pitch * width * 0.5,
      b = pitch * bev;
    p.arc(0, 0, ri, a - pitch * 0.5, a - h - b);
    p.lineTo(ro * cos(a - h), ro * sin(a - h));
    p.arc(0, 0, ro, a - h, a + h);
    p.lineTo(ri * cos(a + h + b), ri * sin(a + h + b));
    p.arc(0, 0, ri, a + h + b, a + pitch * 0.5);
  }
  p.closePath();
  return p;
}
const trial = (s) => (s.level || 0) % 3;
const near = (x, y, X, Y, r) => Math.hypot(x - X, y - Y) <= r;
function resetTrial(s) {
  s.attempt = false;
  s.dragging = '';
  return {
    t: 0,
    play: false,
    loop: false,
  };
}
function launch(s) {
  s.attempt = true;
  s.dragging = '';
  return {
    t: 0,
    play: true,
    loop: false,
  };
}
function grip(c, x, y, axis = 'x', r = 24) {
  drawGrip(c, x, y, axis, r);
}
function flat(c, p, top, wall = side, h = 10, rim = ink, width = 3) {
  local(c, 0, h, 0, () => face(c, p, wall, ink, width));
  face(c, p, top, rim, width);
}
function poly(c, points, fill, border, width = 2) {
  face(c, path(points), fill, border, width);
}
function hub(c, r, n = 6, color = cream) {
  const q = path(
    Array.from(
      {
        length: n,
      },
      (_, i) => [r * cos((i * TAU) / n), r * sin((i * TAU) / n)]
    )
  );
  face(c, q, color, ink, 3);
}
function ds(c, path, color, size = 3, dash = [9, 7]) {
  c.save();
  c.setLineDash(dash);
  face(c, path, null, color, size);
  c.restore();
}
function label(c, s, x, y, size = 27, color = paper, align = 'center') {
  text(c, s, x, y, size, color, align, 700);
}
function lead(c, x, y, X, Y, col = lilac) {
  line(c, x, y, X, Y, col, 2.5);
  circle(c, x, y, 5, col, ink, 2);
}
function signal(c, x, y, r = 9, col = lossColor) {
  circle(c, x, y, r + 4, ink);
  circle(c, x, y, r, col);
  line(c, x - 0.42 * r, y - 0.42 * r, x + 0.42 * r, y + 0.42 * r, ink, 2.8);
  line(c, x + 0.42 * r, y - 0.42 * r, x - 0.42 * r, y + 0.42 * r, ink, 2.8);
}
function wedge(c, x, y, a, size = 11, col = lime) {
  local(c, x, y, a, () =>
    poly(
      c,
      [
        [size, 0],
        [-0.8 * size, -size * 0.8],
        [-0.8 * size, size * 0.8],
      ],
      col
    )
  );
}
function arcArrow(c, r, a, u, col, width = 5, tip = 10) {
  band(c, r, width, col, min(a, u), max(a, u));
  wedge(c, r * cos(u), r * sin(u), u + ((u > a ? 1 : -1) * Math.PI) / 2, tip, col);
}
function gesture(s, x, y, t, kind, hit, update) {
  if (kind === 'cancel') {
    if (s.dragging) s.dragging = '';
    return;
  }
  if (kind === 'down') {
    const picked = hit();
    if (!picked) return;
    s.dragging = picked;
    s.grabX = x;
    s.grabY = y;
    s.attempt = false;
  } else if (!s.dragging) return;
  if (kind === 'move' || kind === 'up') {
    if (x !== s.grabX || y !== s.grabY) update(s.dragging);
    if (kind === 'up') s.dragging = '';
  }
  return {
    t: 0,
    play: false,
    loop: false,
  };
}
// Preserve exact backtracking to the grab point, including a final pointerup with no pointermove.
function gripGesture(s, x, y, t, kind, hit, update) {
  if ((kind === 'move' || kind === 'up') && s.dragging && x === s.grabX && y === s.grabY)
    update(s.dragging);
  return gesture(s, x, y, t, kind, hit, update);
}
function circlePath(r) {
  let p = new Path2D();
  p.arc(0, 0, r, 0, TAU);
  return p;
}

export {
  TAU,
  D,
  atan2,
  sin,
  cos,
  max,
  min,
  abs,
  round,
  ink,
  paper,
  cream,
  lilac,
  violet,
  side,
  shade,
  lime,
  leaf,
  lossColor,
  fade,
  face,
  path,
  local,
  band,
  teeth,
  trial,
  near,
  resetTrial,
  launch,
  grip,
  flat,
  poly,
  hub,
  label,
  signal,
  wedge,
  gripGesture,
  sqrt,
  circlePath,
  ds,
  lead,
  arcArrow,
};
