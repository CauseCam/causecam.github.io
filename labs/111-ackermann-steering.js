import { circle, clamp, grad, grip, line, rect, text } from '../js/canvas.js';

// Rear axle midpoint in canvas pixels. Dimensions are in meters.
const pi = Math.PI,
  deg = 180 / pi,
  X = 767,
  Y = 473,
  scale = 90;
const ink = '#211830',
  white = '#fff6e6',
  lavender = '#d9b2ff',
  amber = '#ffbf67',
  lime = '#b8fa18',
  rose = '#ff8f86',
  quiet = '#c8bcd9';
const degrees = (v) => (v * deg).toFixed(2) + '°';
const meters = (v) => v.toFixed(1) + ' m';
const near = (x, y, a, b, r) => Math.hypot(x - a, y - b) <= r;

export function geometry(s) {
  const center = X - scale * s.radius,
    front = Y - scale * s.base;
  const wheels = [-1, 1].map((side) => {
    const lateral = (side * s.track) / 2,
      x = X + scale * lateral;
    const ideal = Math.atan2(s.base, s.radius + lateral);
    const angle = s.mode ? Math.atan2(s.base, s.radius) : ideal;
    return {
      side,
      x,
      angle,
      ideal,
      color: side === -1 ? amber : lavender,
      intercept: x - (scale * s.base) / Math.tan(angle),
      path: Math.hypot(x - center, Y - front),
    };
  });
  const [inner, outer] = wheels;
  return {
    center,
    front,
    wheels,
    difference: (inner.angle - outer.angle) * deg,
    gap: Math.abs(inner.intercept - outer.intercept) / scale,
  };
}

function report(s) {
  const { gap, difference } = geometry(s);
  if (s.mode)
    return `The axes cross the rear axle line ${meters(gap)} apart. The tires would slide sideways.`;
  return `The inside wheel turns ${difference.toFixed(2)}° more. Both axes meet at the same point.`;
}

function goalCheck(s) {
  const g = geometry(s),
    a = g.wheels[0].angle * deg,
    b = g.wheels[1].angle * deg;
  if (s.mode) return 'The dashed lines are parallel. Change the steering mode.';
  if (s.level === 1) {
    if (s.base !== 2.8 || s.track !== 1.6) return 'Use a 2.8 m wheelbase and a 1.6 m track.';
    if (Math.abs(a - 45) > 0.001)
      return a > 45
        ? 'The inside wheel turns too far. Widen the turn.'
        : 'Tighten the turn to increase the inside angle.';
  }
  if (s.level === 2) {
    if (s.radius !== 4) return 'Return the turn radius to 4 m.';
    if (Math.abs(a - 45) > 0.1 || Math.abs(b - 32.3) > 0.1) {
      if (Math.abs(g.difference - 12.7) > 0.3)
        return g.difference > 12.7
          ? 'The angles differ too much. Narrow the track.'
          : 'Widen the track to spread the two angles apart.';
      return a < 45
        ? 'Lengthen the wheelbase to increase both angles.'
        : 'Shorten the wheelbase to reduce both angles.';
    }
  }
  return '';
}
const stop = (s) => {
  s.tried = false;
  return { play: false, t: 0 };
};
const game = {
  init(s, trial = false) {
    s.tried = false;
    if (trial && !s.level) s.mode = 1;
    if (s.level === 1) s.radius = 6;
    if (s.level === 2) Object.assign(s, { base: 2.4, track: 1.3 });
  },
  goal(s) {
    return [
      'Make both front wheel axes meet at the turn center.',
      'Keep the 2.8 m wheelbase and 1.6 m track. Get the inside wheel to 45° with one turn center.',
      'On a 4 m turn, get 45° inside and 32.3° outside, each within 0.1°.',
    ][s.level];
  },
  action() {
    return 'Test the turn';
  },
  status(s, t) {
    if (!s.tried) return 'Follow the dashed lines from the front wheels. Then test your settings.';
    if (t < 1) return 'Checking whether both tires can roll along their paths…';
    return (
      goalCheck(s) ||
      [
        'One center. Both tires can roll without sliding sideways.',
        'At a radius of 3.6 m, the inside wheel reaches exactly 45°.',
        'A 3.1 m wheelbase and 1.8 m track put both wheels on target.',
      ][s.level]
    );
  },
  run(s) {
    s.tried = true;
    return { play: true, t: 0 };
  },
  won(s, t) {
    return s.tried && t >= 1 && !goalCheck(s);
  },
  change: stop,
  pointer(s, x, y, t, kind) {
    if (kind === 'down') {
      const { center, front, wheels } = geometry(s);
      let id;
      if (near(x, y, center, Y, 60)) id = 'radius';
      else if (near(x, y, X, front, 50) || near(x, y, 951, (Y + front) / 2, 45)) id = 'base';
      else if (wheels.some((w) => near(x, y, w.x, Y, 48) || near(x, y, w.x, front, 48)))
        id = 'track';
      else if (Math.abs(y - 592) < 47 && x < X && x > 110) id = 'radius';
      if (!id) return;
      s.grab = { x, y, id, start: s[id], side: x < X ? -1 : 1 };
      return stop(s);
    }
    const g = s.grab;
    if (!g) return;
    const delta = g.id === 'radius' ? g.x - x : g.id === 'base' ? g.y - y : 2 * (x - g.x) * g.side;
    const c = steering.controls.find((d) => d.id === g.id);
    s[g.id] = clamp(Math.round(10 * (g.start + delta / scale)) / 10, c.min, c.max);
    if (kind === 'up' || kind === 'cancel') s.grab = null;
    return stop(s);
  },
};

function path(c, p, fill, stroke, width) {
  c.beginPath();
  p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
}
function arc(c, x, y, r, a, b, col, w) {
  c.beginPath();
  c.arc(x, y, r, a, b);
  c.strokeStyle = col;
  c.lineWidth = w;
  c.stroke();
}
function road(c, g, t) {
  // The chassis follows the same arc even when the tires slip.
  for (const w of g.wheels) {
    for (const front of [false, true]) {
      const r = front ? w.path : w.x - g.center;
      const col = front ? w.color : '#cbb9df';
      c.lineCap = 'butt';
      arc(c, g.center, Y, r, -pi, pi, front ? '#251d36' : '#2a213a', 29);
      arc(c, g.center, Y, r, -pi, pi, col + (front ? '55' : '26'), 3);
      const step = pi / 15;
      for (let j = -15; j < 15; j++) {
        const a = (j + t) * step;
        arc(c, g.center, Y, r, a, a + 0.042, col + (front ? 'bd' : '61'), 7);
      }
    }
  }
}
function chassis(c, g, s) {
  const h = Y - g.front;
  c.save();
  c.translate(X, g.front);

  for (const side of [-1, 1]) {
    const b = side * ((s.track * scale) / 2);
    for (const y of [0, h]) {
      line(c, 0, y, b, y, '#171323', 22);
      line(c, 0, y - 2, b, y - 2, '#92a2b5', 7);
      line(c, 0, y + (y ? -44 : 44), b, y, '#b2bacd', 6);
      line(c, 0, y + (y ? -60 : 60), b, y, '#615870', 6);
    }
  }
  rect(c, -30, -47, 60, h + 94, 24, '#191726', '#0c0c19', 4);
  rect(
    c,
    -26,
    -46,
    52,
    h + 88,
    19,
    grad(c, -26, 0, 26, 0, ['#8290a1', '#eef2ee', '#a1abbc', '#758293'])
  );
  rect(c, -34, 45, 68, h - 80, 18, '#212536', '#dae4e6', 3);
  rect(c, -28, 52, 56, h - 94, 14, grad(c, -28, 52, 25, h - 33, ['#415a71', '#20243a', '#121a29']));
  for (const side of [-1, 1]) {
    rect(c, side * 37 - 5, 65, 10, h - 119, 4, white);
    rect(c, side * 22 - 8, h + 29, 16, 9, 3, '#ff8f84');
  }
  rect(c, -31, -48, 62, 12, 6, '#e2e9ed');
  for (let k = 0; k < 3; k++) line(c, -21, h - 25 + k * 8, 21, h - 25 + k * 8, '#3a364b', 4);
  const y = h * 0.52;
  path(
    c,
    [
      [0, y - 21],
      [15, y + 6],
      [0, y - 2],
      [-15, y + 6],
    ],
    white
  );
  c.restore();
}
function tire(c, x, y, angle, w, t, front, s) {
  c.save();
  c.translate(x, y);
  c.rotate(-angle);
  rect(c, -17, -42, 37, 85, 9, '#130f1e80');
  const tread = grad(c, -16, 0, 16, 0, ['#302b42', '#5a5866', '#272536', '#48495b', '#191727']);
  rect(c, -16, -39, 32, 78, 9, tread, '#100e1d', 5);
  c.save();
  c.beginPath();
  c.roundRect(-14, -36, 28, 72, 7);
  c.clip();
  for (let j = -5; j <= 4; j++) {
    const yy = (j + t) * 11;
    line(c, -14, yy - 4, 0, yy + 1, '#121423', 3);
    line(c, 0, yy + 1, 14, yy - 4, '#121423', 3);
  }
  c.restore();
  line(c, -16, -28, -16, 28, '#948ea4', 2);
  if (front) {
    line(c, 0, -36, 0, -70, w.color, 5);
    path(
      c,
      [
        [-9, -64],
        [0, -82],
        [9, -64],
      ],
      w.color
    );
    circle(c, 0, 0, 7, w.color, ink, 3);
    if (s.mode) {
      const side = w.side;
      const end = side * (42 + 8 * Math.sin(t * 4 * pi));
      line(c, 0, 22, end, 22, rose, 5);
      path(
        c,
        [
          [end - side * 9, 12],
          [end + side * 6, 22],
          [end - side * 9, 32],
        ],
        rose
      );
    }
  }
  c.restore();
}
function draw(c, s, t) {
  const g = geometry(s),
    z = s.tried ? t : 0;
  const [inner, outer] = g.wheels;
  c.save();
  c.beginPath();
  c.roundRect(0, 0, 1000, 650, 22);
  c.clip();
  rect(c, 0, 0, 1000, 650, 22, grad(c, 0, 0, 930, 630, ['#281d3b', '#36284a', '#281f3a']));
  road(c, g, z);
  c.lineCap = c.lineJoin = 'round';
  line(c, 15, Y, 984, Y, '#e2d4ec8c', 3, [10, 9]);
  chassis(c, g, s);
  for (const w of g.wheels) {
    const x = w.intercept,
      y = g.front;
    line(c, x, Y, w.x, y, ink, 8);
    line(c, x, Y, w.x, y, w.color, 4, [14, 10]);

    const u = (1 - Math.cos(z * 2 * pi)) / 2;
    circle(c, w.x + (x - w.x) * u, y + (Y - y) * u, 7, w.color, ink, 2);
    line(c, w.x, y - 65, w.x, y + 39, '#fff9e3a0', 3, [7, 8]);
    arc(c, w.x, y, 54, -pi / 2 - w.angle, -pi / 2, w.color, 4);
    tire(c, w.x, Y, 0, w, z, false, s);
    tire(c, w.x, y, w.angle, w, z, true, s);
  }
  if (s.mode) {
    line(c, inner.intercept, Y, outer.intercept, Y, rose, 5);
    for (const w of g.wheels) {
      circle(c, w.intercept, Y, 13, ink, rose, 4);
      circle(c, w.intercept, Y, 6, w.color);
    }
  }

  line(c, g.center, Y + 35, g.center, 608, quiet, 2, [6, 8]);
  line(c, X, Y + 52, X, 608, quiet, 2, [6, 8]);
  line(c, g.center, 592, X, 592, quiet, 3);
  for (const x of [g.center, X]) line(c, x, 580, x, 604, quiet, 4);
  const mid = (g.center + X) / 2;
  rect(c, mid - 62, 567, 124, 49, 10, ink);
  text(c, meters(s.radius), mid, 592, 32, white);
  for (const y of [g.front, Y]) line(c, 915, y, 965, y, quiet, 3);
  line(c, 945, g.front, 945, Y, quiet, 3);
  c.save();
  c.translate(945, (g.front + Y) / 2);
  c.rotate(-pi / 2);
  rect(c, -60, -23, 120, 46, 9, ink);
  text(c, meters(s.base), 0, 0, 30, white);
  c.restore();
  if (!s.mode) circle(c, g.center, Y, 37 + 3 * Math.sin(2 * pi * z), null, '#b8fa184a', 5);
  grip(c, g.center, Y, 'x', 29);
  grip(c, X, g.front, 'y', 25);

  rect(c, 22, 22, 448, 170, 20, '#211730f5', '#594568', 2);
  for (const w of g.wheels) {
    const left = w.side < 0,
      x = left ? 49 : 261;
    text(c, left ? 'INSIDE' : 'OUTSIDE', x, 58, 26, w.color, 'left', 700);
    text(c, degrees(w.angle), x, 105, 45, white, 'left', 700);
  }
  line(c, 239, 46, 239, 123, '#594568', 2);
  circle(c, 58, 157, 7, s.mode ? rose : lime);
  text(
    c,
    s.mode ? 'Axes ' + meters(g.gap) + ' apart' : 'One turn center',
    80,
    158,
    27,
    s.mode ? rose : lime,
    'left'
  );
  c.restore();
}
const steering = {
  id: 111,
  category: 'mechanics',
  title: 'Ackermann steering',
  playback: { seconds: 3.6, loop: true },
  presets: [
    { label: 'Same angle', settings: { radius: 4, base: 2.8, track: 1.6, mode: 1 } },
    { label: 'One center', settings: { radius: 4, base: 2.8, track: 1.6, mode: 0 } },
    { label: 'Wide turn', settings: { radius: 7, base: 2.8, track: 1.6, mode: 0 } },
  ],
  question: 'Why do the front wheels steer at different angles?',
  hint: 'Drag the turn center sideways or the front axle up and down. Pull a tire sideways to change the track.',
  explain:
    'The inside wheel follows a tighter curve, so it has to steer more. Extend the dashed lines through both front hubs. For a slow turn without sliding, they must meet on the rear axle line. Try Equal angles and watch the two dots separate. The red arrows show where the tires slip. Turn radius is measured from the middle of the rear axle.',
  source: [
    'Racecar Engineering · Ackermann steering geometry',
    'https://www.racecar-engineering.com/articles/tech-explained-ackermann-steering-geometry/',
  ],
  duration: 2.2,
  controls: [
    { id: 'radius', label: 'Turn radius', min: 2.8, max: 7, step: 0.1, value: 4, unit: ' m' },
    { id: 'base', label: 'Wheelbase', min: 2, max: 3.6, step: 0.1, value: 2.8, unit: ' m' },
    { id: 'track', label: 'Track width', min: 1.2, max: 2, step: 0.1, value: 1.6, unit: ' m' },
    { id: 'mode', label: 'Steering', options: ['Ackermann', 'Equal angles'], value: 0 },
  ],
  metrics(s) {
    return geometry(s).wheels.map((w) => [
      w.side < 0 ? 'Inside wheel' : 'Outside wheel',
      degrees(w.angle),
    ]);
  },
  live: report,
  game,
  draw,
};
export default steering;
