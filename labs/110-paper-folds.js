import { line, circle, text, grip, clamp, mix } from '../js/canvas.js';
import {
  pi,
  lime,
  leaf,
  moss,
  white,
  cream,
  lavender,
  violet,
  ink,
  stage,
  count,
  face,
  paint,
  arrow,
  level,
  near,
  stepTo,
  eased,
  ready,
  play,
  idle,
  reset,
  points,
  again,
  interact,
  sceneAt,
} from '../js/physics.js';

const available = [0.297, 3, 1219.2];
function foldModel(s, n = s.folds) {
  // Single-direction folds, Gallivan's minimum length. Convert µm to m.
  const layers = 2 ** n,
    length = (available[s.strip] * s.cut) / 100;
  const need = (pi * s.microns * 1e-6 * (layers + 4) * (layers - 1)) / 6;
  return {
    layers,
    length,
    need,
    ok: length >= need,
  };
}
// The slider permits 2.97 mm cuts or 12.192 m cuts. Preserve those
// increments. For minimum requirements round UP, never below feasibility.
function distance(m, minimum = false) {
  const [scale, unit, digits] =
    m < 0.001 ? [1e6, ' µm', 2] : m < 1 ? [1e3, ' mm', 2] : [1, ' m', 3];
  const place = 10 ** digits,
    fixed = m * scale * place;
  return (minimum ? Math.ceil(fixed - 1e-9) : Math.round(fixed)) / place + unit;
}
function paperTask(s) {
  const { length, ok, layers, need } = foldModel(s),
    h = (layers * s.microns) / 1000;
  const n = [6, 8, 12][level(s)],
    budget = [0.2, 2.7, 980][level(s)],
    height = [5, 19, 450][level(s)];
  return {
    n,
    budget,
    height,
    h,
    pass: ok && s.folds >= n && h >= height && length <= budget + 1e-9,
    enough: ok,
    length,
    need,
  };
}
const hingeY = 379,
  vertical = 0.735,
  weightX = 864;
function paperGeometry(s, t) {
  const { enough, need, length } = paperTask(s);
  // The final packet sweeps through a real half-turn. An undersized
  // strip springs back before closure. Angle and zoom are illustrative.
  const phase = s.tried ? clamp(t) : 0,
    shortage = clamp(1 - length / need);
  const turn = enough
    ? eased(phase / 0.88)
    : (0.885 - 0.288 * shortage) * eased(phase / 0.64) -
      (0.095 + 0.07 * shortage) * eased((phase - 0.64) / 0.32);
  const angle = turn * pi;
  // Move in on the binding as the free end passes the vertical.
  const zoom = eased((turn - 0.5) / 0.5);
  // Compress the three source lengths into this local cross-section.
  // Within a given strip every 1% trim moves its edge by exactly 1.72 px.
  const x = 432 - 13 * s.strip + 121 * zoom,
    width = 99 + 26 * s.strip + 1.72 * s.cut + 121 * zoom;
  const h = 28 + 5.55 * s.folds + 0.113 * s.microns,
    gap = 5;
  return {
    x,
    width,
    h,
    gap,
    angle,
    turn,
    gripX: x - width,
    gripY: hingeY + (vertical * (gap + h)) / 2,
    thicknessY: 446 - 1.13 * (s.microns - 20),
  };
}
const paperGame = {
  init(s) {
    s.tried = false;
    s.folds = [5, 7, 10][level(s)];
    s.strip = level(s);
    s.cut = 100;
  },
  goal(s) {
    const { budget, n, height } = paperTask(s);
    return (
      'Use no more than ' +
      distance(budget) +
      ' of paper. Make at least ' +
      n +
      ' folds and reach ' +
      height +
      ' mm in thickness.'
    );
  },
  status(s, t) {
    const { n, budget, h, height, enough, need, length, pass } = paperTask(s);
    if (!s.tried) return 'Cut close to the minimum length for a higher score.';
    if (t < 1) return 'Testing the final bend…';
    if (pass)
      return (
        points(100 - (100 * (length - need)) / length) + ' · Spare paper ' + distance(length - need)
      );
    if (s.folds < n)
      return 'Try ' + (n - s.folds) + (n - s.folds === 1 ? ' more fold.' : ' more folds.');
    if (s.folds > n && (need > budget || h < height))
      return 'Use fewer folds and adjust the sheet thickness.';
    if (need > budget) return 'The bend needs more than your budget. Use thinner paper.';
    if (available[s.strip] < need) return 'The full strip is too short. Choose a longer one.';
    if (available[s.strip] / 100 > budget) return 'Even 1% is over budget. Choose a shorter strip.';
    if (!enough)
      return 'Short by ' + distance(need - length, true) + '. Drag the edge left for more paper.';
    if (h < height)
      return 'The stack is ' + distance((height - h) / 1000) + ' too thin. Use thicker paper.';
    return 'Trim at least ' + distance(length - budget) + ' more.';
  },
  won(s, t) {
    return !!ready(s, t) && paperTask(s).pass;
  },
  action(s) {
    return again(s, 'Test the fold');
  },
  run: play,
  change: reset,
  pointer(s, x, y, t, kind, previewT) {
    const a = paperGeometry(...sceneAt(s, t, previewT));
    const change = interact(
      s,
      x,
      y,
      t,
      kind,
      () => {
        if (near(x, y, a.gripX, a.gripY)) return 'cut';
        if (near(x, y, weightX, a.thicknessY)) return 'microns';
        if (y >= 511 && y <= 628 && x > 46 && x < 955) return 'folds';
      },
      (g) => {
        if (g.part === 'cut') s.cut = stepTo(g.start + (g.x - x) / 1.72, 1, 100);
        if (g.part === 'microns') s.microns = stepTo(g.start + (g.y - y) / 1.13, 20, 200, 5);
        if (g.part === 'folds') s.folds = stepTo(1 + (x - 87.5) / 75, 1, 12);
      }
    );
    // Each numbered stop accepts a single tap, even without a drag.
    if (kind === 'down' && s.grab?.part === 'folds') {
      const index = stepTo(1 + (x - 87.5) / 75, 1, 12);
      if (index !== s.folds) {
        s.folds = index;
        return idle(s);
      }
    }
    return change;
  },
};
function foldedStrip(c, s, t) {
  c.save();
  c.lineJoin = 'round';
  const { layers, ok, length } = foldModel(s);
  const { x, width, h, gap, angle, turn, gripX, gripY, thicknessY } = paperGeometry(s, t);
  const depth = 64,
    rise = -60,
    cs = Math.cos(angle),
    sn = Math.sin(angle);
  const slope = pi / 2 - angle,
    tangent = Math.atan2(depth, -rise);
  const tip = (r, u = 1) => [x + r * sn + width * cs * u, r * cs - width * sn * u];
  const back = ([X, Y]) => [X + depth, Y + rise];
  const lower = [x - width, gap],
    bend = (r, a = slope) => [x + r * Math.cos(a), r * Math.sin(a)];
  c.save();
  c.translate(0, hingeY);
  c.scale(1, vertical);
  // Show the underside until the rotating face comes into view.
  face(c, [lower, [x, gap], back([x, gap]), back(lower)], turn < 0.2 ? lime : leaf, ink, 1.8);
  const outerVisible = slope < tangent;
  const radius = outerVisible ? h : gap;
  const bevels = [
    [tangent, -0.12, moss],
    [-0.12, -0.96, leaf],
    [-0.96, -pi / 2, lime],
  ];
  for (const [begin, end, col] of bevels) {
    if (slope >= begin) continue;
    const limit = Math.max(slope, end);
    c.beginPath();
    c.arc(x, 0, h, begin, limit, true);
    c.arc(x + depth, rise, h, limit, begin);
    c.closePath();
    paint(c, col, col, 1);
  }
  const p = tip(radius),
    q = bend(radius);
  face(c, [p, q, back(q), back(p)], outerVisible ? lime : leaf, ink, 1.3);
  if (cs * depth - sn * rise > 0) {
    face(c, [tip(gap), tip(h), back(tip(h)), back(tip(gap))], violet, ink, 2);
  }
  // Nested strips share a hinge but follow different bend radii. The
  // outer edge therefore sweeps a longer arc than the inner edge.
  const bands = Math.min(9, layers / 2),
    pitch = (h - gap) / bands;
  for (let i = 0; i < bands; i++) {
    const r = gap + i * pitch,
      outer = r + pitch;
    c.beginPath();
    c.moveTo(x - width, r);
    c.lineTo(x, r);
    if (angle > 0) c.arc(x, 0, r, pi / 2, slope, true);
    c.lineTo(...tip(r));
    c.lineTo(...tip(outer));
    if (angle > 0) c.arc(x, 0, outer, slope, pi / 2);
    c.lineTo(x - width, outer);
    c.closePath();
    paint(c, i % 2 ? lavender : cream, ink, Math.min(3, pitch * 0.36));
  }
  c.beginPath();
  c.moveTo(x - width, h);
  c.lineTo(x, h);
  if (angle > 0) c.arc(x, 0, h, pi / 2, slope, true);
  c.lineTo(...tip(h));
  paint(c, null, ink, 9);
  paint(c, null, lime, 5);
  c.restore();
  // Early in the stroke the dotted path shows which end folds over.
  if (turn < 0.37) {
    c.save();
    c.globalAlpha = 1 - eased((turn - 0.14) / 0.23);
    const point = (u) => [
      x + h * Math.sin(u) + width * Math.cos(u),
      hingeY + vertical * (h * Math.cos(u) - width * Math.sin(u)),
    ];
    const a = angle + 0.1,
      b = 1.94;
    c.beginPath();
    c.moveTo(...point(a));
    for (let j = 1; j <= 48; j++) c.lineTo(...point(mix(a, b, j / 48)));
    c.setLineDash([9, 9]);
    paint(c, null, lavender, 3);
    c.setLineDash([]);
    arrow(c, ...point(b - 0.06), ...point(b + 0.11), lavender, 7);
    c.restore();
  }
  // The leading edge follows a visible arc instead of merely changing color.
  if (turn < 0.987) {
    const [tipX, tipY] = tip(h);
    circle(c, tipX, hingeY + vertical * tipY, 8, lime, ink, 3);
  }
  const oldHeight = distance((layers * s.microns) / 2e6),
    newHeight = distance((layers * s.microns) / 1e6);
  text(
    c,
    count(layers / 2) + (layers === 2 ? ' layer' : ' layers') + ' · ' + oldHeight,
    427,
    56,
    29,
    white,
    'right',
    600
  );
  arrow(c, 448, 57, 500, 57, lavender, 7);
  text(
    c,
    count(layers) + ' layers' + ' · ' + newHeight,
    525,
    56,
    29,
    ok ? lime : lavender,
    'left',
    700
  );
  if (!ok && s.tried && t > 0.61) {
    text(c, 'Too short', 119, 188, 29, lavender);
  }
  line(c, weightX, 242, weightX, 446, violet, 4);
  line(c, weightX, 446, weightX, thicknessY, lime, 6);
  text(c, 'Sheet thickness', 843, 147, 27, lavender);
  text(c, s.microns + ' µm', 849, 188, 31, white, 'center', 700);
  grip(c, weightX, thicknessY, 'y', 26);
  grip(c, gripX, gripY, 'x', 26);
  text(c, distance(length), Math.max(140, gripX), 500, 30, ok ? white : lavender);
  const bar = 555;
  line(c, 87.5, bar, 912.5, bar, violet, 3);
  line(c, 87.5, bar, 87.5 + 75 * (s.folds - 1), bar, lime, 5);
  text(c, 'Folds', 907, 502, 27, lavender, 'right');
  for (let k = 1; k <= 12; k++) {
    const X = 87.5 + 75 * (k - 1),
      current = k === s.folds,
      possible = foldModel(s, k).ok;
    circle(c, X, bar, current ? 10 : 6, possible ? cream : stage, possible ? cream : lavender, 2);
    if (current) grip(c, X, bar, 'x', 25);
    text(
      c,
      String(k),
      X,
      605,
      current ? 34 : 28,
      current ? lime : white,
      'center',
      current ? 700 : 500
    );
  }
  c.restore();
}
const paper = {
  id: 110,
  category: 'geometry',
  duration: 2.3,
  game: paperGame,
  title: 'The paper fold limit',
  short: 'BaKhvok0XGM',
  playback: { seconds: 2.3 },
  previewAt: 0.56,
  presets: [
    {
      label: '3 folds',
      settings: {
        folds: 3,
        microns: 100,
        cut: 100,
        strip: 0,
      },
    },
    {
      label: '9 folds',
      settings: {
        folds: 9,
        microns: 100,
        cut: 100,
        strip: 0,
      },
    },
  ],
  question: 'How long must a strip be to fold it in half twelve times in one direction?',
  hint: 'Drag the paper edge to trim the strip and use the bottom scale to set the folds.',
  explain:
    'Each fold doubles the layer count and forces the outer sheet around a longer curve. Britney Gallivan’s formula gives the minimum length for repeated folds in one direction. The enlarged cross-section shows the last fold, with lengths compressed to fit. Layer count and stack thickness assume the final fold closes. Compression, stretching and tearing are ignored.',
  source: [
    'Guinness World Records · Britney Gallivan',
    'https://www.guinnessworldrecords.com/world-records/494571-most-times-to-fold-a-piece-of-paper',
  ],
  controls: [
    {
      id: 'folds',
      label: 'Folds',
      min: 1,
      max: 12,
      step: 1,
      value: 5,
      unit: '',
    },
    {
      id: 'microns',
      label: 'Sheet thickness',
      min: 20,
      max: 200,
      step: 5,
      value: 100,
      unit: ' µm',
    },
    {
      id: 'cut',
      label: 'Length used',
      min: 1,
      max: 100,
      step: 1,
      value: 100,
      unit: '%',
    },
    {
      id: 'strip',
      label: 'Original length',
      options: ['297 mm', '3 m', '1219.2 m'],
      value: 0,
    },
  ],
  metrics(s, t) {
    const { layers, need } = foldModel(s);
    return [
      ['Stack thickness', distance((layers * s.microns) / 1e6)],
      ['Min. length', distance(need, true)],
    ];
  },
  live(s) {
    const { need, length, layers, ok } = foldModel(s);
    if (!ok)
      return (
        'Add ' +
        distance(need - length, true) +
        ' of paper to complete ' +
        s.folds +
        (s.folds === 1 ? ' fold.' : ' folds.')
      );
    const stack = distance((layers * s.microns) / 1e6),
      spare = distance(length - need);
    return (
      'After ' +
      s.folds +
      (s.folds === 1 ? ' fold, ' : ' folds, ') +
      'the stack is ' +
      stack +
      ' thick with ' +
      spare +
      ' to spare.'
    );
  },
  draw: foldedStrip,
};

export default paper;
