import { clamp } from './canvas.js';
const P = Math.PI,
  T = 2 * P,
  rad = P / 180,
  C = Math.cos,
  S = Math.sin,
  A = Math.abs;
function radial(c, x, y, r, colors) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
function shape(c, points, fill, stroke, width = 1) {
  c.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
  c.closePath();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
}
const tier = (s) => (s.level || 0) % 3;
const closeTo = (x, y, a, b, r) => Math.hypot(x - a, y - b) <= r;
const paused = () => ({
  t: 0,
  play: false,
});
const attempt = () => ({
  t: 0,
  play: true,
  loop: false,
});
function clearTrial(s) {
  delete s.hold;
  s.tested = false;
  return paused();
}
function tryIt(s) {
  delete s.hold;
  s.tested = true;
  return attempt();
}
const checked = (s, t) => s.tested && t >= 0.9999;
function handleDrag(s, x, y, kind, find, move) {
  if (kind === 'cancel') {
    delete s.hold;
    return;
  }
  if (kind === 'down') {
    const picked = find();
    if (!picked) return;
    // Keep the initial pointer offset even if the touch started at an edge.
    s.hold = {
      part: picked,
      x,
      y,
    };
    for (const k of ['angle', 'position', 'offset', 'left', 'right', 'town', 'moon', 'pen', 'arm'])
      s.hold[k] = s[k];
    return;
  }
  if (!s.hold) return;
  const moved = s.hold.moved || Math.hypot(x - s.hold.x, y - s.hold.y) > 1;
  if (moved) {
    s.hold.moved = true;
    move(s.hold.part);
    s.tested = false;
  }
  if (kind === 'up') delete s.hold;
  if (moved) return paused();
}
const O = {
  paper: '#FFF8F1',
  cream: '#F9EBD6',
  lime: '#B8FA18',
  grass: '#80A900',
  lilac: '#D6B2FD',
  grape: '#885ABB',
  mid: '#614488',
  shade: '#46325E',
  night: '#1B1429',
  warn: '#FF9674',
};
function curve(c, points, col, w = 2, dash = []) {
  c.save();
  c.beginPath();
  c.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) c.lineTo(points[i][0], points[i][1]);
  c.lineWidth = w;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = col;
  c.setLineDash(dash);
  c.stroke();
  c.restore();
}

const smooth = (u) => {
  u = clamp(u);
  return u * u * (3 - 2 * u);
};

export {
  P,
  T,
  rad,
  C,
  S,
  A,
  shape,
  tier,
  closeTo,
  paused,
  attempt,
  clearTrial,
  tryIt,
  checked,
  handleDrag,
  O,
  smooth,
  radial,
  curve,
};
