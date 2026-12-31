import { line, circle, rect, text, grip, clamp, mix } from '../js/canvas.js';
import {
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
  paint,
  arrow,
  level,
  near,
  ready,
  play,
  reset,
  points,
  again,
  interact,
  sceneAt,
} from '../js/physics.js';

const R = 127,
  baseY = 488,
  startX = 469;
function spoolModel(s, t) {
  const a = s.angle * rad,
    ratio = s.core / 100,
    k = Math.cos(a) - ratio;
  const critical = Math.acos(ratio) / rad;
  // Effective inertial mass M + I/R² = 1.6 kg. From rest over 0.4 s
  // x = (1/2) · (F/1.6) · (cos θ - r/R) · 0.4².
  const travel = Math.abs(k) < 1e-12 ? 0 : 50 * s.pull * k;
  const phase = s.grab?.phase ?? (s.tried ? t : 0);
  const dx = travel * clamp(phase) ** 2;
  // A travelling camera keeps the reel on screen, preserving no-slip
  // rotation and the world-space track scale through every setting.
  const scale = s.challenge === false ? 7.5 : 3;
  const road = dx * scale,
    pan = road - 231 * Math.tanh(road / 231);
  const origin = startX - pan,
    x = origin + road,
    y = baseY - R,
    r = R * ratio;
  const ca = Math.cos(a),
    sa = Math.sin(a),
    tx = x + r * sa,
    ty = y + r * ca;
  const d = 156 + 53 * sa,
    len = 47 + s.pull * 6;
  const hx = tx + d * ca,
    hy = ty - d * sa;
  const ex = hx + ca * len,
    ey = hy - sa * len;
  const goal = [65, -100, -135][level(s)],
    tolerance = [12, 7, 3][level(s)];
  return {
    a,
    critical,
    dx,
    x,
    y,
    r,
    tx,
    ty,
    ex,
    ey,
    hx,
    hy,
    ca,
    sa,
    goal,
    tolerance,
    error: Math.abs(travel - goal),
    travel,
    origin,
    scale,
    road,
  };
}
const signed = (v) => (v >= 0.005 ? '+' : '') + Math.round(v * 100) / 100 + ' mm';
const spoolGame = {
  init(s) {
    s.tried = false;
    s.angle = [45, 40, 60][level(s)];
    s.pull = [3, 4, 5][level(s)];
  },
  goal(s) {
    const { goal, tolerance } = spoolModel(s, 0);
    return (
      'Travel ' +
      Math.abs(goal) +
      ' mm ' +
      (goal > 0 ? 'right' : 'left') +
      ' in 0.4 s, within ±' +
      tolerance +
      ' mm.'
    );
  },
  status(s, t) {
    const { error, tolerance, travel, goal } = spoolModel(s, t);
    if (!s.tried) return 'Predict where the contact point will be when the pull ends.';
    if (t < 1) return 'Pulling the thread…';
    if (error <= tolerance + 1e-9)
      return points(100 - (30 * error) / tolerance) + ' · Error ' + error.toFixed(2) + ' mm';
    const reach = 50 * s.pull * (goal > 0 ? 1 - s.core / 100 : s.core / 100);
    if (reach + tolerance < Math.abs(goal))
      return (
        'Out of range. ' +
        (s.pull < 5 ? 'Pull harder.' : goal < 0 ? 'Use a larger core.' : 'Use a smaller core.')
      );
    if (travel * goal <= 0)
      return (
        (travel === 0 ? 'No rolling at the critical angle. ' : 'Wrong way. ') +
        (goal < 0 ? 'Increase the angle.' : 'Decrease the angle.')
      );
    return (
      error.toFixed(2) +
      ' mm ' +
      (travel < goal ? 'left of target. Lower the angle.' : 'right of target. Raise the angle.')
    );
  },
  won(s, t) {
    const { error, tolerance } = spoolModel(s, t);
    return !!ready(s, t) && error <= tolerance + 1e-9;
  },
  action(s) {
    return again(s, 'Pull for 0.4 s');
  },
  run: play,
  change: reset,
  pointer(s, x, y, t, kind, previewT) {
    const [view, at] = sceneAt(s, t, previewT),
      m = spoolModel(view, at);
    const cmd = interact(
      s,
      x,
      y,
      t,
      kind,
      () =>
        near(x, y, m.hx, m.hy, 62) ? 'angle' : near(x, y, m.x - m.r - 21, m.y, 59) ? 'core' : null,
      (g) => {
        // Locate the closest position of the actual control, including
        // the moving camera and the position where the pointer grabbed it.
        const angle = g.part === 'angle';
        let best = Infinity,
          next = g.start;
        for (let i = angle ? 0 : 20; i <= (angle ? 90 : 75); i += angle ? 1 : 5) {
          const q = spoolModel(
            {
              ...s,
              [g.part]: i,
            },
            g.phase
          );
          const dx = (angle ? q.hx : q.x - q.r - 21) - g.anchorX - (x - g.x);
          const dy = angle ? q.hy - g.anchorY - (y - g.y) : 0;
          const error = dx * dx + (angle ? 2.5 : 0) * dy * dy;
          if (error < best) {
            best = error;
            next = i;
          }
        }
        s[g.part] = next;
      }
    );
    if (kind === 'down' && s.grab) {
      const angle = s.grab.part === 'angle';
      Object.assign(s.grab, {
        phase: view.tried ? at : 0,
        anchorX: angle ? m.hx : m.x - m.r - 21,
        anchorY: angle ? m.hy : m.y,
      });
    }
    return cmd;
  },
};
function cutout(c, r0, r1, offset, color) {
  const w = pi / 10;
  c.beginPath();
  c.arc(offset, 0, r1, -w, w);
  c.arc(offset, 0, r0, w, -w, true);
  c.closePath();
  paint(c, color);
}
function wheel(c, x, y, r, turn) {
  c.save();
  c.translate(x, y);
  // The near flange is a true circle so that the marked contact and cord
  // tangent remain exact. The second flange is projected behind it.
  circle(c, -34, 0, R, moss, ink, 3);
  face(
    c,
    [
      [-34, -R],
      [0, -R],
      [0, R],
      [-34, R],
    ],
    moss
  );
  c.beginPath();
  c.arc(-34, 0, R, pi, 1.5 * pi);
  c.lineTo(0, -R);
  c.arc(0, 0, R, 1.5 * pi, pi, true);
  c.closePath();
  paint(c, leaf);
  circle(c, -12, 0, R, moss, ink, 2);
  circle(c, 0, 0, R, lime, ink, 3);
  circle(c, 0, 0, R - 24, leaf, ink, 2);
  circle(c, 0, 0, R - 31, lime);
  const inner = r + 10,
    outer = R - 33;
  c.save();
  c.rotate(turn);
  if (outer - inner > 10)
    for (let j = 0; j < 6; j++) {
      c.rotate(pi / 3);
      cutout(c, inner, outer, 0, ink);
      if (outer - inner > 22) cutout(c, inner + 7, outer - 6, 0, plum);
    }
  // This dark stripe turns through exactly the signed travel divided by R.
  face(
    c,
    [
      [-9, -R + 1],
      [9, -R + 1],
      [5, -R + 36],
      [0, -R + 44],
      [-5, -R + 36],
    ],
    ink
  );
  c.restore();
  circle(c, 0, 0, r + 6, ink);
  circle(c, 0, 0, r, lavender);
  circle(c, 0, 0, r - 9, violet);
  c.save();
  c.rotate(turn);
  line(c, 0, -r + 1, 0, -19, cream, 6);
  circle(c, 0, 0, 16, cream, ink, 3);
  face(
    c,
    [
      [-10, -5],
      [0, -11],
      [10, -5],
      [10, 5],
      [0, 11],
      [-10, 5],
    ],
    ink
  );
  c.restore();
  c.restore();
}
function rollExperiment(c, s, t) {
  c.save();
  const m = spoolModel(s, t);
  const {
    x,
    y,
    r,
    road,
    origin,
    scale,
    ca,
    sa,
    tx,
    ty,
    hx,
    hy,
    ex,
    ey,
    travel,
    goal,
    tolerance,
    error,
  } = m;
  const dest = origin + travel * scale,
    gx = origin + goal * scale;
  const reached = ready(s, t) && error <= tolerance + 1e-9;
  const from = clamp(origin, 45, 955),
    to = clamp(dest, 45, 955);
  // The track moves with the camera. All graduations, target and trail
  // are in world coordinates; only labels at the edges are pinned.
  face(
    c,
    [
      [35, baseY],
      [965, baseY],
      [939, baseY - 20],
      [60, baseY - 20],
    ],
    violet
  );
  rect(c, 35, baseY, 930, 23, 0, plum);
  line(c, 35, baseY, 965, baseY, lavender, 3);
  for (let k = Math.ceil((37 - origin) / (5 * scale)); origin + 5 * k * scale < 965; k++) {
    const q = origin + 5 * k * scale;
    line(c, q, baseY + 2, q, baseY + (k % 5 === 0 ? 19 : 10), k % 5 === 0 ? cream : lavender, 2);
  }
  if (s.challenge !== false) {
    const target = clamp(gx, 55, 945);
    const limit = clamp(tolerance * scale, 8, 36);
    const col = reached ? lime : lavender;
    rect(c, target - limit, baseY - 19, 2 * limit, 42, 0, col);
    if (target === gx)
      face(
        c,
        [
          [target - 11, 515],
          [target + 11, 515],
          [target, 531],
        ],
        col
      );
    else arrow(c, target < 500 ? target + 26 : target - 26, 522, target, 522, col, 6);
  }
  if (Math.abs(dest - x) > 32) {
    c.save();
    c.beginPath();
    c.rect(35, 161, 930, baseY - 161);
    c.clip();
    c.setLineDash([10, 11]);
    circle(c, dest, y, R, null, violet, 3);
    c.restore();
  }
  // The cycloidal path follows the cream marker near the outer rim.
  const mark = R - 10;
  const xy = (d) => [origin + d + Math.sin(d / R) * mark, y - Math.cos(d / R) * mark];
  if (Math.abs(road) > 3) {
    const tail = Math.max(0, Math.abs(road) - 860) * Math.sign(road);
    c.save();
    c.beginPath();
    c.rect(32, 145, 936, baseY - 145);
    c.clip();
    c.beginPath();
    for (let i = 0; i <= 130; i++) {
      const p = xy(mix(tail, road, i / 130));
      if (i) c.lineTo(...p);
      else c.moveTo(...p);
    }
    paint(c, null, lavender, 4);
    c.restore();
  }
  wheel(c, x, y, r, road / R);
  circle(c, ...xy(road), 10, white, ink, 3);
  const back = Math.min((tx - 39) / Math.max(0.0001, ca), (baseY - ty) / Math.max(0.0001, sa));
  const bx = tx - back * ca,
    by = ty + back * sa;
  line(c, tx, ty, bx, by, ink, 6);
  line(c, tx, ty, bx, by, lavender, 3, [9, 7]);
  if (by >= baseY - 1) circle(c, bx, by, 11, ink, lavender, 4);
  else arrow(c, bx + 27 * ca, by - 27 * sa, bx, by, lavender, 5);
  circle(c, x, baseY, 9, lime, ink, 3);
  line(c, tx, ty, hx, hy, ink, 13);
  line(c, tx, ty, hx, hy, white, 7);
  circle(c, tx, ty, 6, cream, ink, 2);
  arrow(c, hx, hy, ex, ey, white, 7 + s.pull);
  grip(c, hx, hy, 'turn', 28);
  grip(c, x - r - 21, y, 'x', 26);
  text(c, 'Pull ' + s.angle + '°  ·  ' + s.pull + ' N', 51, 61, 32, white, 'left', 700);
  text(c, 'Core ' + s.core + '%', 867, 61, 32, lavender, 'right', 700);
  if (Math.abs(travel) > 1e-9) {
    const dir = Math.sign(travel);
    line(c, from, 550, to, 550, violet, 4, [7, 6]);
    if (Math.abs(x - from) > 2) line(c, from, 550, x, 550, lime, 7);
    face(
      c,
      [
        [to, 550],
        [to - 15 * dir, 541],
        [to - 15 * dir, 559],
      ],
      lime
    );
    circle(c, x, 550, 8, white, ink, 2);
  } else circle(c, x, 550, 10, lime);
  const current = m.dx;
  text(
    c,
    s.challenge === false ? 'After 0.4 s  ' + signed(travel) : 'Target ' + signed(goal),
    51,
    603,
    30,
    lavender,
    'left'
  );
  text(c, travel === 0 ? 'At rest' : 'Now ' + signed(current), 946, 602, 34, lime, 'right', 700);
  if (travel !== 0) {
    const dir = Math.sign(travel);
    arrow(c, 532 - dir * 38, 602, 532 + dir * 38, 602, lime, 8);
  }
  c.restore();
}
const spool = {
  id: 104,
  category: 'mechanics',
  duration: 2.1,
  game: spoolGame,
  title: 'The reversing spool',
  short: 'EAhG2UGPSXo',
  playback: { seconds: 2.1 },
  presets: [
    {
      label: 'Pull low',
      settings: {
        angle: 12,
        core: 50,
        pull: 4,
      },
    },
    {
      label: 'Balance',
      settings: {
        angle: 60,
        core: 50,
        pull: 4,
      },
    },
    {
      label: 'Pull high',
      settings: {
        angle: 87,
        core: 50,
        pull: 4,
      },
    },
  ],
  question: 'Can a pull to the right make a spool roll left?',
  hint: 'Drag the thread or resize the core to reverse the rolling direction.',
  explain:
    'The thread leaves the underside of the core. The spool rolls right if the line of force reaches the table left of the contact point. Its critical angle from horizontal is arccos(core radius / outer radius). This slow-motion test assumes no slip, a start from rest and fixed effective mass of 1.6 kg, and ends at 0.4 seconds before coasting. Follow the white rim marker and track graduations to compare rotation with travel.',
  source: [
    'TU Delft · Pulling a spool',
    'https://interactivetextbooks.tudelft.nl/showthephysics/demos/demo56/demo56.html',
  ],
  controls: [
    {
      id: 'angle',
      label: 'Pull angle',
      min: 0,
      max: 90,
      step: 1,
      value: 45,
      unit: '°',
    },
    {
      id: 'core',
      label: 'Core / rim radius',
      min: 20,
      max: 75,
      step: 5,
      value: 50,
      unit: '%',
    },
    {
      id: 'pull',
      label: 'Pull force',
      min: 1,
      max: 5,
      step: 1,
      value: 3,
      unit: ' N',
    },
  ],
  metrics(s, t) {
    const { critical, dx, travel } = spoolModel(s, t);
    return [
      [s.tried ? 'Displacement' : 'Predicted shift', signed(s.tried ? dx : travel)],
      ['Critical angle', critical.toFixed(1) + '°'],
    ];
  },
  live(s) {
    const { critical, travel } = spoolModel(s, 0);
    if (travel === 0)
      return 'The line of force passes through the contact point, so the spool stays still.';
    const right = travel > 0,
      distanceMm = Math.round(Math.abs(travel) * 100) / 100;
    return (
      'The pull is ' +
      (right ? 'below' : 'above') +
      ' the ' +
      critical.toFixed(2) +
      '° threshold, so the spool rolls ' +
      distanceMm +
      ' mm ' +
      (right ? 'right' : 'left') +
      ' in 0.4 s.'
    );
  },
  draw: rollExperiment,
};

export default spool;
