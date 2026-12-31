import { line, text, grip, clamp, mix } from '../js/canvas.js';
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
} from '../js/physics.js';

const paperScale = 1.45,
  rackX = 63;
function bookTask(s) {
  const goal = [10, 25, 60][level(s)],
    limit = [112, 104, 112][level(s)];
  const { gain } = bookModel(s),
    hold = gain >= goal,
    budget = s.pages <= limit;
  return {
    goal,
    limit,
    hold,
    budget,
    ok: hold && budget,
  };
}
function bookGeometry(s, t) {
  const mid = 465,
    y = 344,
    base = paperScale * s.overlap;
  const { gain } = bookModel(s),
    { goal, hold } = bookTask(s);
  const time = s.tried ? t : 0;
  // Geometry is schematic. Harder-to-pull pairs resist longer before
  // separating. A held stack rebounds, without a permanent slip.
  const ratio = clamp(Math.log(gain) / Math.log(goal));
  const effort = eased(time / 0.36);
  const failAt = 0.18 + 0.18 * ratio;
  const slip = hold ? 0 : eased((time - failAt) / 0.44);
  const rebound = hold ? eased((time - 0.38) / 0.39) : 0;
  const flex =
    (22 + 19 * (1 - clamp(gain / (3 * goal)))) * effort * (1 - slip) * (1 - 0.86 * rebound);
  const opening = slip * (base + 118);
  // A pair that nearly holds comes to rest closer together. Distance is
  // an illustration of resistance, not a second quantitative prediction.
  const resistance = 0.8 * ratio + (0.2 * (s.overlap - 60)) / 110;
  const w = Math.max(0, base - opening),
    lift = eased((slip - 0.54) / 0.46) * (1.05 - 0.61 * resistance);
  const left = mix(mid + base / 2 - 323, 139 + 25 * resistance, slip) - flex,
    right = 2 * mid - left;
  return {
    mid,
    y,
    w,
    u: mid - w / 2,
    v: mid + w / 2,
    left,
    right,
    effort,
    flex,
    slip,
    lift,
    handleY: 472 - 2 * (s.pages - 24),
    overlapX: 870 - 4 * (s.overlap - 60),
  };
}
const bookGame = {
  init(s) {
    s.tried = false;
    s.pages = [80, 96, 104][level(s)];
    s.overlap = [125, 145, 155][level(s)];
  },
  goal(s) {
    const { goal, limit } = bookTask(s);
    return 'Get at least ' + goal + '× friction with at most ' + limit + ' sheets per book.';
  },
  status(s, t) {
    const { budget, limit, ok } = bookTask(s);
    if (s.tried && !ready(s, t)) return 'Pulling the books apart…';
    if (!s.tried) return 'Compare with flat sheets. Fewer sheets earn more points.';
    if (ok) {
      const best = [88, 100, 112][level(s)];
      return points(100 - (s.pages - best)) + ' · Both books held.';
    }
    if (!budget) return 'Remove at least ' + (s.pages - limit) + ' sheets per book.';
    if (s.flat) return 'Close the spine gaps so the sheets tilt.';
    if (s.overlap < 170) return 'The sheets slipped. Move the bottom grip left for more overlap.';
    if (s.mu < 0.65) return 'The overlap is at its limit. Try higher friction.';
    return 'Raise the left grip to add sheets.';
  },
  won(s, t) {
    return !!ready(s, t) && bookTask(s).ok;
  },
  action(s) {
    return again(s, 'Pull apart');
  },
  run: play,
  change: reset,
  pointer(s, x, y, t, kind, previewT) {
    const g = bookGeometry(...sceneAt(s, t, previewT));
    return interact(
      s,
      x,
      y,
      t,
      kind,
      () => {
        if (near(x, y, rackX, g.handleY, 56)) return 'pages';
        if (near(x, y, g.overlapX, 552, 58) || near(x, y, g.right + 17, g.y - 47 * g.lift, 62))
          return 'overlap';
      },
      (held) => {
        if (held.part === 'pages') s.pages = stepTo(held.start + (held.y - y) / 2, 24, 160, 4);
        else s.overlap = stepTo(held.start + (held.x - x) / (held.y > 485 ? 4 : 1.65), 60, 170, 5);
      }
    );
  },
};

// Alarcón et al. Eq. (3): integrate the sheet tension profile over z = n/M.
// N = 2M sheets per book. Lengths are in mm. A flat control has alpha = 0.
function bookModel(s) {
  const M = s.pages / 2,
    d = 250 - s.overlap;
  const alpha = s.flat ? 0 : (2 * s.mu * 0.1 * M * M) / d;
  let sum = 0;
  for (let i = 0; i < 64; i++) sum += Math.exp(alpha * (1 - ((i + 0.5) / 64) ** 2));
  return {
    gain: sum / 64,
    slope: Math.atan(s.flat ? 0 : (M * 0.1) / d) / rad,
    alpha,
  };
}
// The binding faces continue the cover, with the same projection on both sides.
function binding(c, x, y, h, orient, dx, dy) {
  const bright = orient > 0 ? lavender : lime,
    middle = orient > 0 ? violet : leaf;
  const deep = orient > 0 ? plum : moss;
  const a = x - 36 * orient,
    b = x + 3 * orient,
    top = y - h - 11,
    bottom = y + h + 11;
  face(
    c,
    [
      [a, top],
      [a + dx, top + dy],
      [b + dx, top + dy],
      [b, top],
    ],
    bright,
    ink,
    2
  );
  if (orient < 0) {
    face(
      c,
      [
        [a, top],
        [a + dx, top + dy],
        [a + dx, bottom + dy],
        [a, bottom],
      ],
      deep,
      ink,
      2
    );
    face(
      c,
      [
        [a, top],
        [a + dx, top + dy],
        [a + dx, top + dy + 11],
        [a, top + 11],
      ],
      middle
    );
    face(
      c,
      [
        [a, bottom - 11],
        [a + dx, bottom + dy - 11],
        [a + dx, bottom + dy],
        [a, bottom],
      ],
      middle
    );
  }
  face(
    c,
    [
      [a, top],
      [b, top],
      [b, bottom],
      [a, bottom],
    ],
    middle,
    ink,
    2
  );
  face(
    c,
    [
      [a, top],
      [b, top],
      [b, top + 10],
      [a, top + 10],
    ],
    bright
  );
  face(
    c,
    [
      [a, bottom - 9],
      [b, bottom - 9],
      [b, bottom],
      [a, bottom],
    ],
    deep
  );
  line(c, b, top, b, bottom, ink, 3);
}
function printBooks(c, s, t) {
  c.save();
  const { mid, y, w, u, v, left, right, effort, flex, slip, lift, handleY, overlapX } =
    bookGeometry(s, t);
  const { alpha, gain } = bookModel(s),
    { goal, hold, budget } = bookTask(s);
  const dx = 71,
    dy = -73,
    H = 52 + 0.48 * (s.pages - 24),
    half = s.flat ? H : H * 0.5;
  const bands = 2 * Math.round(3 + (s.pages - 24) / 19),
    step = (2 * H) / bands;
  const tested = ready(s, t);
  const collapse = eased((slip - 0.37) / 0.48);
  const squeeze = 1 - 0.12 * effort * (1 - slip);
  // Before release the central sheets alternate. After release they
  // close back against their own covers and the two bindings recoil.
  for (let i = bands - 1; i >= 0; i--) {
    const A = i % 2 === 0,
      dir = A ? 1 : -1;
    const x0 = A ? left : right,
      root = y + dir * lift * 44;
    const level = -H + (i + 0.5) * step;
    const rootY = root + (s.flat ? level : level / 2 + (dir * step) / 4);
    const packed = root + (s.flat ? level : level / 2 + (dir * step) / 4);
    const bow = dir * (s.flat ? 0 : Math.sin(pi * lift) * 9);
    const yy = mix(y + level * squeeze, packed, collapse) + bow;
    const foldX = mix(A ? u : v, x0 + dir * 261, collapse);
    const endX = mix(A ? v : u, x0 + dir * 270, collapse);
    const off = step * 0.465;
    const a = [x0, rootY - off],
      b = [foldX, yy - off],
      d = [endX, yy - off];
    if (i <= 1) {
      const back = ([X, Y]) => [X + dx, Y + dy];
      face(c, [a, b, back(b), back(a)], A ? lavender : lime, ink, 1.6);
      face(c, [b, d, back(d), back(b)], A ? cream : leaf, ink, 1.6);
      const cut = [a[0] + dir * 15, mix(a[1], b[1], 15 / Math.max(15, Math.abs(foldX - x0)))];
      face(c, [a, cut, back(cut), back(a)], A ? violet : leaf);
    }
    face(
      c,
      [a, b, d, [endX, yy + off], [foldX, yy + off], [x0, rootY + off]],
      A ? cream : lavender,
      ink,
      1.6
    );
    face(c, [b, d, [endX, yy + off], [foldX, yy + off]], A ? white : violet, ink, 1.4);
    if (i < 2 || i >= bands - 2) {
      const dY = i < 2 ? -off : off;
      line(c, x0, rootY + dY, foldX, yy + dY, A ? violet : leaf, 5);
      line(c, foldX, yy + dY, endX, yy + dY, A ? lavender : lime, 5);
    }
  }
  binding(c, left, y + 44 * lift, half, 1, dx, dy);
  binding(c, right, y - 44 * lift, half, -1, dx, dy);
  if (!s.flat && slip < 0.57) {
    const pressure = 5 + 8 * clamp(alpha / 6) + 3 * effort;
    const top = y - H * squeeze + dy;
    for (const X of w < 68 ? [mid] : [u + 9, v - 9]) {
      arrow(c, X + dx, top - 46 - effort * 9, X + dx, top - 5, lime, pressure);
      arrow(c, X, y + H * squeeze + 44, X, y + H * squeeze + 3, lime, pressure);
    }
  }
  if (s.tried && slip < 0.78) {
    const extent = 82 + effort * 52;
    arrow(c, 350, 110, 350 - extent, 110, lavender, 9);
    arrow(c, 695, 110, 695 + extent, 110, lime, 9);
  }
  line(c, rackX, 200, rackX, 472, violet, 4);
  line(c, rackX, 472, rackX, handleY, lime, 5);
  grip(c, rackX, handleY, 'y', 27);
  text(c, s.pages + ' sheets', 107, 133, 29, white, 'center', 700);
  const result =
    tested && s.challenge !== false && !budget
      ? 'Sheet limit'
      : slip > 0.65
        ? 'Separated'
        : hold && effort > 0.92
          ? 'Held'
          : flex > 8
            ? 'Pulling'
            : 'Friction gain';
  text(c, result, 464, 59, 32, white, 'right');
  text(c, gainText(gain, goal), 496, 58, 48, slip > 0.65 ? lavender : lime, 'left', 700);
  const row = 552;
  text(c, 'Initial overlap', 59, row, 28, lavender, 'left');
  text(c, s.overlap + ' mm', 373, row, 32, white, 'right', 700);
  line(c, 430, row, 870, row, violet, 5);
  line(c, overlapX, row, 870, row, lime, 6);
  grip(c, overlapX, row, 'x', 26);
  text(c, '170', 430, 604, 26, lavender);
  text(c, '60', 870, 604, 26, lavender);
  c.restore();
}
function gainText(g, target) {
  const f = g.toFixed(g < 10 ? 2 : 1);
  return (g < target && +f >= target ? '<' + target : f) + '×';
}
const books = {
  id: 101,
  category: 'physics',
  duration: 1.9,
  game: bookGame,
  title: 'Interleaved books',
  short: '4TUOEndVup0',
  playback: { seconds: 1.9 },
  presets: [
    {
      label: '24 sheets',
      settings: {
        pages: 24,
        overlap: 140,
        mu: 0.55,
        flat: 0,
      },
    },
    {
      label: '160 sheets',
      settings: {
        pages: 160,
        overlap: 140,
        mu: 0.55,
        flat: 0,
      },
    },
  ],
  question: 'Why do two books grip so tightly when you interleave their pages?',
  hint: 'Change the sheet count on the left and the overlap below.',
  explain:
    'Pulling a sloped sheet presses it against its neighbors, amplifying friction. Spacers at the spines flatten the sheets and remove that effect. The gain compares equal sheet counts against a flat stack, assuming 250 mm sheets, 0.1 mm thickness and a constant friction coefficient. The test load is a multiple of the force needed to separate the flat stack. The slope and slip distance are illustrative.',
  source: ['Alarcón et al. · Physical Review Letters', 'https://arxiv.org/abs/1508.03290'],
  controls: [
    {
      id: 'pages',
      label: 'Sheets per book',
      min: 24,
      max: 160,
      step: 4,
      value: 80,
      unit: '',
    },
    {
      id: 'overlap',
      label: 'Initial overlap',
      min: 60,
      max: 170,
      step: 5,
      value: 125,
      unit: ' mm',
    },
    {
      id: 'mu',
      label: 'Friction coefficient',
      min: 0.35,
      max: 0.65,
      step: 0.05,
      value: 0.55,
    },
    {
      id: 'flat',
      label: 'Spine spacing',
      options: ['Tight', 'Spaced'],
      value: 0,
    },
  ],
  metrics(s, t) {
    const { gain, slope } = bookModel(s);
    return [
      ['Initial gain', gainText(gain, bookTask(s).goal)],
      ['Initial tilt', slope.toFixed(2) + '°'],
    ];
  },
  live(s) {
    const { gain } = bookModel(s),
      { goal, hold } = bookTask(s),
      g = gainText(gain, goal);
    if (s.flat)
      return (
        'Spaced spines keep the sheets flat, so a pull of ' +
        goal +
        '× the baseline separates the books.'
      );
    const multiple = g.startsWith('<') ? gain.toFixed(3) : g.slice(0, -1);
    return (
      'With ' +
      multiple +
      '× the friction of flat sheets, the books ' +
      (hold ? 'hold' : 'come apart') +
      ' under a ' +
      goal +
      '× pull.'
    );
  },
  draw: printBooks,
};

export default books;
