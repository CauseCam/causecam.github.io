import { line, circle, rect, text, grip, clamp, mix } from './canvas.js';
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
export { books, spool, paper };
