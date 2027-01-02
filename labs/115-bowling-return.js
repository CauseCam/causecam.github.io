import { circle, clamp, grad, grip, line, rect, text } from '../js/canvas.js';

const white = '#fff7ea',
  soft = '#d8cbdf',
  ink = '#20172e',
  green = '#b8fa18',
  gold = '#ffcc78',
  red = '#ff9585';
const edge = 506,
  scale = 0.78;
export function sort(s) {
  const pin = s.gap - s.pin,
    ball = s.ball - s.gap;
  return { pin, ball, separated: pin > 0 && ball >= 0 };
}
function report(s) {
  const m = sort(s);
  if (m.pin === 0 || m.ball === 0)
    return 'An exact fit touches the cushion. In this model any contact blocks passage.';
  if (m.pin < 0) return 'The opening is too low. Both objects hit the cushion.';
  if (m.ball < 0) return 'Both objects fit. The ball would follow the pins.';
  return (
    'The pin clears by ' + m.pin + ' mm. The ball is ' + m.ball + ' mm too tall for the opening.'
  );
}
function check(s) {
  const m = sort(s);
  if (s.level === 0) {
    if (s.pin !== 120 || s.ball !== 216) return 'Restore the pin to 120 mm and the ball to 216 mm.';
    if (!m.separated) return report(s);
    if (m.pin !== 1) return 'The pin passes. How much lower can you go?';
  } else if (s.level === 1) {
    if (s.pin !== 120 || s.ball !== 216) return 'Use a 120 mm pin and 216 mm ball.';
    if (!m.separated) return report(s);
    if (m.pin !== m.ball)
      return m.pin < m.ball
        ? 'The pin has less room. Raise the opening.'
        : 'The ball barely catches. Lower the opening.';
  } else {
    if (s.gap !== 160) return 'Hold the opening at 160 mm.';
    if (m.pin !== 22 || m.ball !== 34)
      return 'Adjust the two objects. Subtract the pin height from the gap and the gap from the ball diameter.';
  }
  return '';
}
function reset(s) {
  s.tried = false;
  return { t: 0, play: false };
}
const game = {
  init(s, trial = false) {
    s.tried = false;
    if (trial)
      Object.assign(
        s,
        [
          { gap: 93, pin: 120, ball: 216 },
          { gap: 206, pin: 120, ball: 216 },
          { gap: 160, pin: 120, ball: 216 },
        ][s.level]
      );
  },
  goal(s) {
    return [
      'With a 120 mm pin and 216 mm ball, find the lowest whole-millimeter opening that lets only the pin through.',
      'Keep the 120 mm pin and 216 mm ball. Give the pin as much clearance as the ball has overlap.',
      'Keep a 160 mm opening. Size the pin for 22 mm of clearance and the ball for 34 mm of overlap.',
    ][s.level];
  },
  action() {
    return 'Run the belt';
  },
  status(s, t) {
    if (!s.tried) return 'Drag either cushion. Both views share the same opening.';
    if (t < 1) return 'Testing both profiles…';
    return (
      check(s) ||
      [
        '121 mm leaves one millimeter above the pin. Go lower and it touches.',
        '168 mm splits the difference. The pin clears by 48 mm and the ball overlaps by 48 mm.',
        'The 138 mm pin slips under. The 194 mm ball meets the cushion.',
      ][s.level]
    );
  },
  run(s) {
    s.tried = true;
    return { t: 0, play: true };
  },
  won(s, t) {
    return s.tried && t >= 1 && !check(s);
  },
  change: reset,
  pointer(s, x, y, t, kind) {
    if (kind === 'down') {
      if (y >= 535 && x >= 28 && x <= 972) s.grab = 'gap';
      else if (x >= 454 && x <= 654 && y <= 520) s.grab = { y, start: s.gap };
      else return;
    }
    if (!s.grab) return;
    s.gap = clamp(
      s.grab === 'gap'
        ? 80 + Math.round((x - 80) / 5.25)
        : s.grab.start + Math.round((s.grab.y - y) / scale),
      80,
      240
    );
    if (kind === 'up' || kind === 'cancel') s.grab = null;
    return reset(s);
  },
};
// A side profile, measured from the base in units of the pin's widest diameter.
const shape = [
  [0, 0.44],
  [0.04, 0.5],
  [0.13, 0.62],
  [0.23, 0.75],
  [0.39, 0.88],
  [0.55, 0.966],
  [0.68, 0.994],
  [0.76, 1],
  [0.86, 0.992],
  [1, 0.952],
  [1.19, 0.847],
  [1.48, 0.637],
  [1.7, 0.48],
  [1.88, 0.39],
  [2.04, 0.357],
  [2.18, 0.355],
  [2.32, 0.38],
  [2.53, 0.462],
  [2.68, 0.523],
  [2.78, 0.536],
  [2.86, 0.519],
  [2.94, 0.481],
  [3.03, 0.4],
  [3.1, 0.29],
  [3.14, 0.18],
  [3.16, 0],
];
function contact(gap, d, isPin) {
  if (gap > d) return 959;
  const h = Math.max(0, (2 * gap) / d - 1);
  if (!isPin) return edge + d * scale * 0.5 * (1 - Math.sqrt(Math.max(0, 1 - h * h)));
  if (h <= shape[0][1]) return edge;
  const idx = shape.findIndex((p) => p[1] >= h);
  const [a, u] = shape[idx - 1],
    [b, v] = shape[idx];
  return edge + d * scale * (a + ((b - a) * (h - u)) / (v - u));
}
function pin(c, x, y, d) {
  c.save();
  c.translate(x, y - d / 2);
  c.beginPath();
  for (const [a, b] of shape) c.lineTo(-d * a, (-b * d) / 2);
  for (const [a, b] of [...shape].reverse()) c.lineTo(-d * a, (b * d) / 2);
  c.closePath();
  c.fillStyle = grad(c, 0, -d / 2, 0, d / 2, [
    '#d0c3c3',
    '#fffdf6',
    '#f6f0df',
    '#a99c9f',
    '#736078',
  ]);
  c.fill();
  c.clip();
  for (const a of [2.01, 2.23])
    rect(
      c,
      -d * a,
      -d * 0.5,
      d * 0.112,
      d,
      0,
      grad(c, 0, -d * 0.22, 0, d * 0.22, ['#b41f31', '#f45448', '#ad1c34'])
    );
  rect(c, -d * 0.025, -d * 0.5, d * 0.025, d, 0, '#a49795');
  line(c, -d * 0.94, -d * 0.31, -d * 0.61, -d * 0.33, '#ffffff', 5);
  c.restore();
}
function ball(c, x, y, d) {
  const r = d * 0.5;
  c.save();
  c.translate(x - r, y - r);
  const g = c.createRadialGradient(-0.36 * r, -0.5 * r, r * 0.07, 0, 0, r * 1.05);
  for (const [k, color] of [
    [0, '#cfd9ec'],
    [0.16, '#6691c6'],
    [0.52, '#245484'],
    [0.81, '#142a54'],
    [1, '#445485'],
  ])
    g.addColorStop(k, color);
  circle(c, 0, 0, r, g, '#142037', 2);
  c.rotate((x - 380) / r);
  for (const [a, b] of [
    [-0.26, -0.25],
    [0.09, -0.28],
    [0.06, 0.26],
  ]) {
    circle(c, a * r, b * r, 0.1 * r, '#081224', '#7187ab', 1.8);
  }
  c.restore();
}
function belt(c, y, u) {
  rect(c, 30, y, 940, 23, 11, '#413a53', '#7f768a', 2);
  for (let i = 0; i < 14; i++) circle(c, 48 + 69.4 * i, y + 11, 7.8, '#a9a1af', ink, 2);
  line(c, 36, y, 962, y, '#d6b58d', 5);
  for (let i = 0; i < 18; i++) {
    const x = 38 + ((i * 50 + u * 600) % 900);
    line(c, x, y, x + 19, y, '#8a6149', 5);
  }
}
function lane(c, s, u, isPin) {
  const y = isPin ? 230 : 486,
    d = isPin ? s.pin : s.ball;
  const low = y - s.gap * scale,
    target = contact(s.gap, d, isPin);
  const front = Math.min(target, 396 + 563 * u);
  const crosses = s.gap > d;
  const m = Math.abs(s.gap - d);
  const label = m === 0 ? 'Touches' : (crosses ? 'Clears ' : 'Held ') + m + ' mm';
  const correct = isPin === crosses;
  belt(c, y, u);
  line(c, 480, low, 660, low, '#ae9abb', 2, [7, 10]);
  rect(
    c,
    edge,
    y - 200,
    85,
    low - y + 200,
    7,
    grad(c, edge, 0, edge + 85, 0, ['#514552', '#847684', '#433646'])
  );
  rect(c, edge, y - 200, 12, low - y + 200, 5, '#d36a46');
  rect(c, edge - 1, low - 10, 85, 10, 4, gold);
  if (isPin) pin(c, front, y, d * scale);
  else ball(c, front, y, d * scale);
  text(c, (isPin ? 'Pin · ' : 'Ball · ') + d + ' mm', 37, y - 204, 32, white, 'left');
  text(c, label, 962, y - 204, 33, correct ? green : red, 'right');
  grip(c, 551, low - 13, 'y', 24);
}
function draw(c, s, t) {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  const u = s.tried ? t : 0.055;
  lane(c, s, u, true);
  lane(c, s, u, false);
  text(c, '80', 80, 552, 29, soft, 'left');
  text(c, 'Opening · ' + s.gap + ' mm', 500, 552, 35, white);
  text(c, '240', 920, 552, 29, soft, 'right');
  line(c, 80, 605, 920, 605, '#9889a4', 5);
  line(c, 80 + 5.25 * (s.pin - 80), 605, 80 + 5.25 * (s.ball - 80), 605, green, 11);
  grip(c, 80 + 5.25 * (s.gap - 80), 605, 'x', 28);
  c.restore();
}
export default {
  id: 115,
  title: 'Bowling ball return',
  category: 'mechanics',
  question: 'What gap lets a pin through but catches the ball?',
  playback: { seconds: 3.4 },
  previewAt: 0.69,
  presets: [
    { label: 'Both hit', settings: { gap: 96, pin: 120, ball: 216 } },
    { label: 'Pin only', settings: { gap: 140, pin: 120, ball: 216 } },
    { label: 'Both pass', settings: { gap: 230, pin: 120, ball: 216 } },
  ],
  hint: 'Drag the cushion or use the bottom slider. The green span lies between the two sizes. Try to make both margins equal.',
  explain:
    'Two side views show one opening. A fallen pin can slide underneath. A ball too tall to pass is guided toward the side door, outside this view. This model tests rigid profiles at a fixed height. At an exact fit the model counts contact as a block. Dimensions are illustrative and omit real cushion movement and flaps.',
  source: [
    'Brunswick · GS pinsetter, ball cushion',
    'https://brunswickbowling.nyc3.cdn.digitaloceanspaces.com/production/document-library/Service-Manuals/Pinsetters/GS/Service-Manuals_GS-Advanced-Guarding-Service-Manual-Full-47-902748-000-R-3-1-2017.pdf#page=39',
  ],
  duration: 2.2,
  controls: [
    { id: 'gap', label: 'Opening', min: 80, max: 240, step: 1, value: 150, unit: ' mm' },
    { id: 'pin', label: 'Fallen pin height', min: 100, max: 144, step: 1, value: 120, unit: ' mm' },
    { id: 'ball', label: 'Ball diameter', min: 180, max: 224, step: 1, value: 216, unit: ' mm' },
  ],
  metrics(s) {
    const m = sort(s);
    return [
      ['Pin clearance', m.pin + ' mm'],
      ['Ball overlap', m.ball + ' mm'],
    ];
  },
  live: report,
  game,
  draw,
};
