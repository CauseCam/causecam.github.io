import { circle, clamp, grad, grip, line, rect, text } from '../js/canvas.js';

// All masses are integer grams. Both slider steps keep the retained mass exact.
const limit = 798000,
  kg = (g) => (g / 1000).toFixed(3) + ' kg';
const white = '#fff7eb',
  ink = '#21182f',
  lime = '#b8fa18',
  red = '#ff9480',
  gold = '#ffd07b',
  dim = '#cdbedb';
export function weigh(s) {
  const start = limit - s.gap,
    kept = (s.pickup * s.keep) / 100;
  return { start, kept, lost: s.pickup - kept, total: start + kept, margin: kept - s.gap };
}
const margin = (g) => (g === 0 ? 'On target' : (g > 0 ? '+' : '−') + Math.abs(g) + ' g');
function report(s) {
  const m = weigh(s);
  return (
    'Model only. ' +
    m.kept +
    ' g of the ' +
    s.pickup +
    ' g stays on. ' +
    (m.margin === 0
      ? 'Exactly at the 2024 minimum.'
      : Math.abs(m.margin) + ' g ' + (m.margin > 0 ? 'above' : 'below') + ' the 2024 minimum.')
  );
}
function check(s) {
  const { margin } = weigh(s);
  if (s.level === 0) {
    if (s.gap !== 300 || s.keep !== 100)
      return 'Keep the initial deficit at 300 g and retain 100%.';
    if (margin < 0) return 'The starting deficit is larger than the pickup.';
    if (margin > 0) return 'The car is above the line. Use less rubber.';
  } else if (s.level === 1) {
    if (s.gap !== 300 || s.pickup !== 500) return 'Keep a 300 g deficit and 500 g of pickup.';
    if (margin < 0) return 'Too much fell off. Increase the retained fraction.';
    if (margin > 0) return 'You can lose more and still reach the line.';
  } else {
    if (s.gap !== 350) return 'Keep the initial deficit at 350 g.';
    if (margin !== 1)
      return 'Aim for 351 g held on the tires. Try a different pickup if the slider skips the target.';
  }
  return '';
}
function stop(s) {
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
          { gap: 300, pickup: 150, keep: 100 },
          { gap: 300, pickup: 500, keep: 40 },
          { gap: 350, pickup: 500, keep: 70 },
        ][s.level]
      );
  },
  goal(s) {
    return [
      'Start 300 g light. Keep all the pickup and finish exactly at 798 kg.',
      'Start 300 g light. Of 500 g collected, keep just enough to reach the minimum.',
      'Start 350 g light. Adjust pickup and retention to finish just 1 g above the minimum.',
    ][s.level];
  },
  action() {
    return 'Check the scales';
  },
  status(s, t) {
    if (!s.tried) return 'Only rubber still on the car is counted at the scales.';
    if (t < 1) return 'Following the rubber to the scales…';
    return (
      check(s) ||
      [
        'All 300 g stayed on, covering the entire deficit.',
        'Keeping 60% leaves 300 g on the car. The other 200 g fell away.',
        '351 g stayed on the car. The model reads exactly 798.001 kg.',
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
  change: stop,
  pointer(s, x, y, t, kind) {
    if (kind === 'down') {
      if (y > 485 && x > 30 && x < 970) s.grab = 'keep';
      else if (Math.hypot(x - 222, y - 224) < 204) s.grab = { y, start: s.pickup };
      else return;
    }
    if (!s.grab) return;
    if (s.grab === 'keep') s.keep = 2 * clamp(Math.round((x - 75) / 17), 0, 50);
    else s.pickup = 50 * clamp(Math.round(s.grab.start / 50 + (s.grab.y - y) / 12), 0, 20);
    if (kind === 'up' || kind === 'cancel') s.grab = null;
    return stop(s);
  },
};
function flake(c, x, y, theta, scale) {
  c.save();
  c.translate(x, y);
  c.rotate(theta);
  c.scale(scale, scale);
  c.beginPath();
  c.moveTo(-9, -4);
  c.lineTo(4, -7);
  c.lineTo(12, -1);
  c.lineTo(7, 5);
  c.lineTo(-4, 6);
  c.lineTo(-11, 1);
  c.closePath();
  c.fillStyle = '#1a1524';
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = '#938492';
  c.stroke();
  line(c, -5, -3, 4, -4, '#594f59', 2);
  c.restore();
}
function tire(c, s, t) {
  const cx = 222,
    cy = 224,
    turn = t * Math.PI * 1.28;
  c.save();
  c.translate(cx, cy);
  c.beginPath();
  c.ellipse(0, 190, 204, 18, 0, 0, Math.PI * 2);
  c.fillStyle = '#21192a';
  c.fill();
  const wall = grad(c, -130, -172, 100, 175, ['#8e8690', '#342e39', '#574f5d', '#262332']);
  circle(c, 0, 0, 171, wall, '#18121f', 6);
  circle(c, 0, 0, 151, null, gold, 8);
  circle(c, 0, 0, 133, '#191826', '#807681', 4);
  circle(c, 0, 0, 116, '#35303e', '#a9a0b1', 5);
  c.save();
  c.rotate(turn);
  for (let i = 0; i < 12; i++) {
    c.rotate(Math.PI / 6);
    line(c, 0, -55, 0, -100, '#827787', 13);
    line(c, 0, -55, 0, -100, '#afa7b0', 4);
  }
  circle(c, 0, 0, 70, '#262132', '#514454', 6);
  circle(c, 0, 0, 47, '#463b51', '#cfc5cc', 3);
  for (let i = 0; i < 6; i++) {
    c.rotate(Math.PI / 3);
    circle(c, 0, -31, 6, '#211a2b');
  }
  line(c, -18, -161, 14, -161, white, 5);
  c.restore();
  // Fleck sizes illustrate the split. The ledger on the right gives exact masses.
  const qty = s.pickup / 50;
  for (let i = 0; i < qty; i++) {
    const detach = 0.14 + i * 0.037;
    const released = (i + 0.5) / qty >= s.keep / 100 && t > detach;
    const theta = 1.52 + turn - detach * Math.PI * 1.28;
    if (released) {
      const dt = t - detach;
      // At the bottom of the contact patch, loose rubber is left behind.
      const x = 9 - 680 * dt;
      if (x > -197) flake(c, x, 171 + 13 * clamp(9 * dt) ** 2 + 5 * (i % 2), 3.1 + 5 * dt, 0.93);
    } else flake(c, 173 * Math.cos(theta), 173 * Math.sin(theta), theta + Math.PI / 2, 0.93);
  }
  grip(c, 0, 0, 'y', 30);
  c.restore();
}
function car(c) {
  c.save();
  c.translate(697, 365);
  const paint = grad(c, 0, -52, 0, 42, ['#ff957e', '#df493f', '#7f2736']);
  for (let i of [-157, 157]) rect(c, i - 67, 47, 134, 14, 4, '#9f8eab');
  c.beginPath();
  for (const [x, y] of [
    [-190, 18],
    [-143, -24],
    [-86, -41],
    [-74, -65],
    [-35, -66],
    [-14, -36],
    [59, -24],
    [167, 5],
    [224, 25],
    [232, 38],
    [-207, 38],
  ])
    c.lineTo(x, y);
  c.closePath();
  c.fillStyle = paint;
  c.fill();
  c.strokeStyle = ink;
  c.lineWidth = 3;
  c.stroke();
  rect(c, -214, -44, 23, 69, 4, ink);
  rect(c, -242, -55, 78, 19, 4, '#da4d46');
  rect(c, -178, 31, 330, 12, 5, ink);
  rect(c, 170, 31, 75, 11, 3, '#c7afc3');
  rect(c, -49, -37, 58, 15, 6, ink);
  line(c, 11, -22, 43, -32, white, 6);
  line(c, -71, -16, 22, 12, white, 6);
  line(c, 22, 12, 90, 12, white, 6);
  for (let x of [-157, 157]) {
    circle(c, x, 5, 42, '#221b29', '#716777', 2);
    circle(c, x, 5, 33, null, gold, 3);
    circle(c, x, 5, 24, '#62576a', '#b6aab9', 2);
    circle(c, x, 5, 8, ink);
  }
  c.restore();
}

function draw(c, s, t) {
  const m = weigh(s),
    u = s.tried ? t : 0,
    good = m.margin >= 0;
  c.save();
  c.lineCap = c.lineJoin = 'round';
  tire(c, s, u);
  rect(c, 433, 24, 542, 248, 27, '#2d223b', '#5d4b6e', 3);
  text(c, '2024 minimum · 798 kg', 700, 68, 32, dim);
  text(c, kg(m.total), 700, 137, 64, good ? lime : red, 'center', 700);
  text(c, margin(m.margin), 700, 204, 38, white);
  text(c, 'MODEL  /  NO FUEL', 700, 245, 23, dim);
  car(c);
  const kept = s.keep / 100,
    split = 75 + 850 * kept;
  text(c, m.kept + ' g kept', 75, 481, 36, lime, 'left');
  text(c, m.lost + ' g lost', 925, 481, 36, red, 'right');
  rect(c, 75, 526, 850, 26, 13, '#bc6c70');
  if (s.keep) rect(c, 75, 526, 850 * kept, 26, Math.min(13, 425 * kept), lime);
  grip(c, split, 539, 'x', 29);
  text(c, '0%', 75, 599, 28, dim, 'left');
  text(c, s.keep + '% of ' + s.pickup + ' g', 500, 599, 34, white);
  text(c, '100%', 925, 599, 28, dim, 'right');
  c.restore();
}
const rubber = {
  id: 113,
  title: 'F1 rubber pickup',
  category: 'mechanics',
  question: 'How much rubber reaches the scales?',
  playback: { seconds: 4 },
  previewAt: 0.51,
  presets: [
    { label: 'All stays on', settings: { gap: 300, pickup: 500, keep: 100 } },
    { label: 'Just enough', settings: { gap: 300, pickup: 500, keep: 60 } },
    { label: 'Falls short', settings: { gap: 300, pickup: 500, keep: 40 } },
  ],
  hint: 'Drag the tire up to add pickup. Slide the green handle to set the fraction still attached at the scales.',
  explain:
    'In 2024 the F1 minimum mass was 798 kg without fuel. Starting deficit is how far our fictional car is below that mark. The model adds only retained rubber. Flecks are illustrative. All pickup amounts are hypothetical. No race result is being reconstructed.',
  source: [
    'Formula 1 · 2024 minimum mass and tire pickup',
    'https://www.formula1.com/en/latest/article/explained-why-russell-was-stripped-of-belgian-gp-victory-the-rule-that-was.cEuTYfqsXAniVUbSQh4jL.cEuTYfqsXAniVUbSQh4jL',
  ],
  duration: 2.6,
  controls: [
    { id: 'gap', label: 'Starting deficit', min: 50, max: 600, step: 50, value: 300, unit: ' g' },
    {
      id: 'pickup',
      label: 'Rubber collected',
      min: 0,
      max: 1000,
      step: 50,
      value: 500,
      unit: ' g',
    },
    { id: 'keep', label: 'Still attached', min: 0, max: 100, step: 2, value: 50, unit: '%' },
  ],
  metrics(s) {
    const m = weigh(s);
    return [
      ['Before pickup', kg(m.start)],
      ['At the scales', kg(m.total)],
    ];
  },
  live: report,
  game,
  draw,
};
export default rubber;
