import { clamp } from './canvas.js';
const pi = Math.PI,
  rad = pi / 180;
// Flat cutaway palette shared with the six faces of the CauseCam mark.
const lime = '#B8FA18',
  leaf = '#80A900',
  moss = '#526F0D',
  white = '#FFF8F1',
  cream = '#F9EBD6',
  lavender = '#D6B2FD',
  violet = '#885ABB',
  plum = '#533778',
  ink = '#1B1429',
  stage = '#302441';
const count = (n) => n.toLocaleString('en-US');
function face(c, pts, color, edge = null, w = 1) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  paint(c, color, edge, w);
}
function paint(c, fill, outline, width = 1) {
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (outline) {
    c.strokeStyle = outline;
    c.lineWidth = width;
    c.stroke();
  }
}
function arrow(c, x, y, X, Y, color, width = 7) {
  const span = Math.hypot(X - x, Y - y);
  if (span < 2) return;
  const h = Math.min(2.65 * width, span * 0.54);
  c.save();
  c.translate(x, y);
  c.rotate(Math.atan2(Y - y, X - x));
  face(
    c,
    [
      [0, -width / 2],
      [span - h, -width / 2],
      [span - h, -h * 0.6],
      [span, 0],
      [span - h, h * 0.6],
      [span - h, width / 2],
      [0, width / 2],
    ],
    color
  );
  c.restore();
}
const level = (s) => (s.level || 0) % 3;
const near = (x, y, A, B, size = 54) => Math.hypot(x - A, y - B) <= size;
const stepTo = (v, lo, hi, step = 1) => clamp(Math.round(v / step) * step, lo, hi);
const eased = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const ready = (s, t) => s.tried && t >= 1;
const play = (s) => {
  s.tried = true;
  return {
    t: 0,
    play: true,
    loop: false,
  };
};
const idle = (s) => {
  s.tried = false;
  return {
    t: 0,
    play: false,
  };
};
const reset = (s) => {
  delete s.grab;
  return idle(s);
};
const points = (n) => Math.round(clamp(n, 0, 100)) + ' pts';
const again = (s, label) => (s.tried ? 'Try again' : label);
function interact(s, x, y, t, kind, pick, update) {
  if (kind === 'cancel') {
    delete s.grab;
    return;
  }
  if (kind === 'down') {
    delete s.grab;
    const part = pick();
    if (!part) return;
    s.grab = {
      part,
      x,
      y,
      start: s[part],
    };
  }
  const g = s.grab;
  if (!g) return;
  // A tap without an edit must preserve a recorded test result.
  const old = s[g.part];
  if (kind !== 'down' && (g.moved || Math.hypot(x - g.x, y - g.y) > 2)) {
    g.moved = true;
    update(g);
  }
  if (kind === 'up') delete s.grab;
  return old === s[g.part] ? undefined : idle(s);
}
// The app draws a virtual trial during Explore while dispatching input
// to the original controls. Probe the same pose the user actually saw.
function sceneAt(s, t, previewT) {
  const active = Number.isFinite(previewT);
  return [
    active
      ? {
          ...s,
          tried: true,
        }
      : s,
    active ? clamp(previewT) : t,
  ];
}

export {
  pi,
  rad,
  lime,
  leaf,
  moss,
  white,
  cream,
  lavender,
  violet,
  plum,
  ink,
  face,
  arrow,
  level,
  near,
  stepTo,
  eased,
  ready,
  play,
  reset,
  points,
  again,
  interact,
  sceneAt,
  paint,
  stage,
  count,
  idle,
};
