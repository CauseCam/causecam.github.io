import { circle, text, clamp, line, grip as knob } from '../js/canvas.js';
import {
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
} from '../js/optics.js';

// Orthographic views of a cylinder clipped by y <= 1 - 2k |x|.
const footprint = Array.from(
  {
    length: 181,
  },
  (_, i) => [C((i * T) / 180), S((i * T) / 180)]
);
function basis(yaw, pitch) {
  return (x, y, z) => {
    const d = -S(yaw) * x + C(yaw) * z;
    return [C(yaw) * x + S(yaw) * z, S(pitch) * d - C(pitch) * y, C(pitch) * d + S(pitch) * y];
  };
}
function ends(map, k) {
  const foot = footprint.map(([x, z]) => map(x, -1, z));
  const cap = footprint.map(([x, z]) => map(x, 1 - 2 * k[x >= 0 ? 1 : 0] * A(x), z));
  return {
    foot,
    cap,
  };
}
function hull(v) {
  const w = v.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  function sweep(points) {
    const a = [];
    for (const p of points) {
      while (a.length > 1) {
        const n = a[a.length - 2],
          m = a[a.length - 1];
        if ((m[0] - n[0]) * (p[1] - n[1]) > (m[1] - n[1]) * (p[0] - n[0])) break;
        a.pop();
      }
      a.push(p);
    }
    a.pop();
    return a;
  }
  return sweep(w).concat(sweep(w.reverse()));
}
function design(s) {
  return [
    [100, 100],
    [55, 55],
    [42, 82],
  ][tier(s)].map((v) => v * 0.01);
}
const targetShape = (k) => [
  [0, -1],
  [1, -1 + 2 * k[1]],
  [1, 1],
  [-1, 1],
  [-1, -1 + 2 * k[0]],
];
// Geometry is shared by the canvas, readouts and completion check.
const fitCache = [];
function fit(s, view = 0) {
  const stamp = [tier(s), s.left, s.right, s.angle].join('/');
  if (fitCache[view]?.stamp === stamp) return fitCache[view].result;
  const yaw = s.angle * rad + (view === 1 ? P / 2 : 0);
  const map = view === 2 ? basis(0, -P / 2) : basis(yaw, 0);
  const { foot, cap } = ends(map, [s.left * 0.01, s.right * 0.01]);
  const path = hull(foot.concat(cap));
  const outline = [
    hull(targetShape(design(s))),
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ],
    footprint,
  ][view];
  // Compare support lines in both directions: reject over-cut material as well.
  let over = 0,
    short = 0;
  if (view !== 2) {
    for (let j = 0; j < 72; j++) {
      const u = C((j * T) / 72),
        v = S((j * T) / 72);
      // Maximize the projection of each tilted half-disk analytically.
      // This avoids classifying a tight fit by the rendered polygon resolution.
      const lateral = u * C(yaw),
        depth = u * S(yaw);
      const left = Math.min(0, lateral - 2 * v * s.left * 0.01);
      const right = Math.max(0, lateral + 2 * v * s.right * 0.01);
      const extent = v >= 0 ? v + A(u) : -v + Math.hypot(depth, Math.max(-left, right));
      const die = outline.reduce((hi, [x, y]) => Math.max(hi, x * u + y * v), -Infinity);
      const diff = extent - die;
      over = Math.max(over, diff);
      short = Math.max(short, -diff);
    }
  }
  const error = Math.max(over, short);
  const result = {
    path,
    outline,
    over,
    short,
    error,
    ok: error <= 0.022 + 1e-10,
  };
  fitCache[view] = {
    stamp,
    result,
  };
  return result;
}
function cylinder(c, k, yaw, pitch) {
  const map = basis(yaw, pitch),
    { foot, cap } = ends(map, k);
  // Quantized lighting keeps each side of the projected cylinder a flat face.
  const sides = [];
  for (let i = 0; i < 180; i++) {
    const a = (T * (i + 0.5)) / 180,
      n = map(C(a), 0, S(a));
    if (n[2] < 0) continue;
    const col = n[0] < -0.8 ? '#B592E1' : n[0] < -0.32 ? O.lilac : n[0] < 0.51 ? O.grape : O.mid;
    const prev = sides[sides.length - 1];
    if (prev && prev.last === i && prev.col === col) prev.last = i + 1;
    else
      sides.push({
        first: i,
        last: i + 1,
        col,
      });
  }
  const silhouette = hull(foot.concat(cap));
  shape(c, silhouette, O.mid, O.night, 0.033);
  for (const { first, last, col } of sides) {
    const strip = foot.slice(first, last + 1).concat(cap.slice(first, last + 1).reverse());
    shape(c, strip, col, col, 0.008);
  }
  if (k[0] + k[1] === 0) shape(c, cap, O.cream, O.paper, 0.011);
  else
    for (const side of [-1, 1]) {
      const normal = map(2 * k[side > 0 ? 1 : 0] * side, 1, 0);
      if (normal[2] < 0) continue;
      const face = side < 0 ? cap.slice(45, 136) : cap.slice(135).concat(cap.slice(1, 46));
      const col = side < 0 ? O.lime : O.grass;
      shape(c, face, col, col, 0.006);
    }
  shape(c, silhouette, null, O.paper, 0.013);
}
// Each wedge has volume 4k/3 in a cylinder of radius 1 and height 2.
const volume = (s) => 100 - (2 * (s.left + s.right)) / (3 * P);
const cutMap = (s) => basis(s.angle * rad, 0.4);
function cutEdge(s, side) {
  const k = side < 0 ? s.left : s.right;
  const [x, y] = cutMap(s)(side, 1 - 0.02 * k, 0);
  return [276 + 151 * x, 295 + 151 * y];
}
// Split the removed material along the true 3D cutting planes, then move
// both pieces clear of the solid. The workpiece never changes scale.
function offcut(c, map, side, k, lift) {
  if (k <= 0 || lift <= 0.001) return;
  const up = 0.53 * lift,
    out = 0.19 * lift * side;
  const top = [],
    base = [],
    walls = [];
  for (let j = -45; j <= 45; j++) {
    const a = (j * P) / 90,
      x = side * C(a),
      z = S(a);
    top.push(map(x + out, 1 + up, z));
    base.push(map(x + out, 1 + up - 2 * k * A(x), z));
    if (j < 45 && map(side * C(a + P / 180), 0, S(a + P / 180))[2] > 0) walls.push(j + 45);
  }
  c.save();
  c.globalAlpha *= 0.84 * clamp(lift * 2.8);
  const shell = hull(top.concat(base));
  shape(c, shell, O.night);
  if (walls.length) {
    const i = walls[0],
      j = walls[walls.length - 1] + 2;
    shape(c, top.slice(i, j).concat(base.slice(i, j).reverse()), O.mid);
  }
  shape(c, top, O.grape, O.lilac, 0.012);
  shape(c, shell, null, O.lilac, 0.014);
  c.restore();
}
function prismLive(s) {
  const v = s.hole,
    { ok, over, short } = fit(s, v);
  if (s.challenge === false) {
    const cut = (100 - volume(s)).toFixed(1),
      d = (50 * Math.max(over, short)).toFixed(1);
    if (v === 2) return 'Removing ' + cut + '% of the volume leaves the circular base unchanged.';
    if (ok) return 'With ' + cut + '% removed, the solid fits this die.';
    return over > short
      ? 'After removing ' +
          cut +
          '% of the volume, the peach overhang reaches ' +
          d +
          '% of the die width.'
      : 'With ' + cut + '% removed, the dark gap reaches ' + d + '% of the die width.';
  }
  if (v === 2) return 'The base stays circular regardless of the cut depths.';
  if (ok)
    return v === 1
      ? 'From this angle the side fills the square.'
      : 'The front silhouette now matches the die within tolerance.';
  const excess = over > short,
    d = (50 * Math.max(over, short)).toFixed(1);
  return excess
    ? 'The peach area sticks out by up to ' + d + '% of the die width.'
    : 'The dark gap reaches ' + d + '% of the die width.';
}
const puzzle = {
  live: prismLive,
  id: 105,
  title: 'Cut to fit',
  short: 'HjoCAR-Rl0o',
  playback: { seconds: 3.14 },
  previewAt: 0.72,
  presets: [
    {
      label: 'Uncut',
      settings: {
        left: 0,
        right: 0,
        angle: 0,
        hole: 0,
      },
    },
    {
      label: 'Two cuts',
      settings: {
        left: 100,
        right: 100,
        angle: 0,
        hole: 0,
      },
    },
  ],
  category: 'geometry',
  question: 'Can you cut a cylinder to match an unfamiliar opening?',
  hint: 'Lower the grips to cut, then drag the solid sideways to turn it.',
  explain:
    'Cut either side of a cylinder independently. The front silhouette must match the die, including any gaps. This model checks 72 support directions with 1.1% tolerance relative to width. Side and base views let you inspect the other openings.',
  source: ['Paul Bourke · The Fitting Puzzle', 'https://paulbourke.net/fun/fittoy/'],
  duration: 1.1,
  controls: [
    {
      id: 'left',
      label: 'Left cut',
      min: 0,
      max: 100,
      step: 1,
      unit: '%',
      value: 37,
    },
    {
      id: 'right',
      label: 'Right cut',
      min: 0,
      max: 100,
      step: 1,
      unit: '%',
      value: 65,
    },
    {
      id: 'angle',
      label: 'Rotation',
      min: -70,
      max: 70,
      step: 1,
      unit: '°',
      value: 12,
    },
    {
      id: 'hole',
      label: 'Inspect die',
      options: ['Front', 'Side', 'Base'],
      value: 0,
    },
  ],
  game: {
    init(s) {
      s.angle = [12, -23, 18][tier(s)];
      clearTrial(s);
    },
    goal(s) {
      return [
        'Fill the triangular die without gaps.',
        'Match the five-sided front die.',
        'Match the asymmetric front die.',
      ][tier(s)];
    },
    action(s) {
      return 'Test the fit';
    },
    run(s) {
      if (s.challenge === false) {
        s.tested = true;
        return attempt();
      }
      s.hole = 0;
      return tryIt(s);
    },
    change: clearTrial,
    won(s, t) {
      return checked(s, t) && fit(s).ok;
    },
    status(s, t) {
      const { ok, over, short } = fit(s);
      if (s.hole === 2) return 'The base stays circular after cutting. Compare the front die too.';
      if (s.hole === 1)
        return fit(s, 1).ok
          ? 'The side fills its square. Check the front too.'
          : 'The side leaves a gap. Try rotating toward 0°.';
      if (s.tested && t < 0.9999) return 'Comparing the silhouettes.';
      if (ok)
        return checked(s, t)
          ? 'Both gaps and overhangs are within tolerance.'
          : 'Looks close. Test the fit.';
      if (A(s.angle) > 1) return 'Turn the solid to align the ridge with the peak of the die.';
      const target = design(s);
      const delta = [s.left - target[0] * 100, s.right - target[1] * 100];
      const side = A(delta[0]) > A(delta[1]) ? 0 : 1;
      if (A(delta[side]) > 1) {
        const more = delta[side] < 0;
        return (
          (side ? 'Right' : 'Left') +
          (more
            ? ' side protrudes. Lower its grip to cut deeper.'
            : ' side has a gap. Raise its grip to cut less.')
        );
      }
      return over > short ? 'Trim the peach overhang.' : 'Reduce the cut on the side with a gap.';
    },
    pointer(s, x, y, t, kind) {
      const free = s.challenge === false,
        rx = 276 + 2 * s.angle;
      const pick = () => {
        for (const [part, u, sign] of [
          ['left', 59, -1],
          ['right', 494, 1],
        ]) {
          if (closeTo(x, y, u, 152 + 2.6 * s[part], 58)) return part;
          if (free && A(x - u) < 35 && y >= 147 && y <= 417) return part + 'Track';
          if (free && closeTo(x, y, ...cutEdge(s, sign), 34)) return part;
        }
        if (closeTo(x, y, rx, 517, 54) || closeTo(x, y, 276, 295, 193)) return 'turn';
        if (free && A(x - 276) <= 159 && A(y - 517) < 39) return 'spinTrack';
      };
      const apply = (part) => {
        const h = s.hold;
        if (part === 'turn' || part === 'spinTrack')
          s.angle = clamp(
            Math.round((part === 'turn' ? 2 * h.angle + x - h.x : x - 276) / 2),
            -70,
            70
          );
        else {
          const key = part.startsWith('left') ? 'left' : 'right';
          const n = part === key ? h[key] + (y - h.y) / 2.6 : (y - 152) / 2.6;
          s[key] = clamp(Math.round(n), 0, 100);
        }
      };
      const result = handleDrag(s, x, y, kind, pick, apply);
      if (kind === 'down' && s.hold?.part.endsWith('Track')) {
        apply(s.hold.part);
        s.hold.moved = true;
        s.tested = false;
        return paused();
      }
      return result;
    },
  },
  metrics(s, t) {
    const free = s.challenge === false,
      { over, short } = fit(s, free ? s.hole : 0);
    return [
      [free ? 'Overhang' : 'Front excess', (over * 50).toFixed(1) + '%'],
      [free ? 'Gap' : 'Front gap', (short * 50).toFixed(1) + '%'],
    ];
  },
  draw(c, s, t) {
    c.save();
    c.lineJoin = 'round';
    const free = s.challenge === false,
      X = 276,
      Y = 295,
      R = 151;
    const yaw = s.angle * rad,
      map = cutMap(s),
      k = [s.left * 0.01, s.right * 0.01];
    const phase = s.tested ? t : 1;
    const lift = free ? smooth((phase + 0.025) / 0.42) : 0;
    const opacity = 1 - smooth((phase - 0.5) / 0.27);
    c.save();
    c.translate(X, Y);
    c.scale(R, R);
    cylinder(c, k, yaw, 0.4);
    if (lift > 0 && opacity > 0) {
      c.globalAlpha *= opacity;
      const back = s.angle > 0 ? 1 : -1;
      for (const side of [back, -back]) offcut(c, map, side, side < 0 ? k[0] : k[1], lift);
    }
    c.restore();
    // Leaders end at the extremities of the cuts, including after rotation.
    for (const [side, depth, u] of [
      [-1, s.left, 59],
      [1, s.right, 494],
    ]) {
      const [px, py] = cutEdge(s, side),
        v = 152 + 2.6 * depth;
      line(c, u, 152, u, 412, O.mid, 8);
      line(c, u, 152, u, v, O.lime, 8);
      for (let j = 0; j <= 4; j++)
        line(c, u - 10, 152 + 65 * j, u + 10, 152 + 65 * j, O.lilac, 2.5);
      line(c, u, v, px, py, O.night, 7);
      line(c, u, v, px, py, O.cream, 3);
      circle(c, px, py, 8, O.lime, O.night, 3);
      knob(c, u, v, 'y', 31);
      text(c, depth + '%', u, 87, 28, O.paper);
    }
    line(c, X - 142, 517, X + 142, 517, O.grape, 6);
    for (let j = -2; j <= 2; j++) line(c, X + 70 * j, 508, X + 70 * j, 526, O.lilac, 3);
    knob(c, X + 2 * s.angle, 517, 'turn', 31);
    text(c, 'Turn' + ' ' + s.angle + '°', X, 574, 27, O.paper);
    text(c, 'Volume left' + ' ' + volume(s).toFixed(1) + '%', X, 613, 29, O.lime);
    const cx = 762,
      cy = 286,
      r = 167;
    const { path, outline: unit, ok, over, short } = fit(s, s.hole);
    const frame = [
      [-193, -164],
      [-165, -192],
      [165, -192],
      [193, -164],
      [193, 164],
      [165, 192],
      [-165, 192],
      [-193, 164],
    ];
    const plate = frame.map(([x, y]) => [cx + x, cy + y]);
    shape(
      c,
      plate.map(([x, y]) => [x, y + 19]),
      O.night,
      O.night,
      3
    );
    shape(
      c,
      [
        [cx - 193, cy + 164],
        [cx - 165, cy + 192],
        [cx - 165, cy + 211],
        [cx - 193, cy + 183],
      ],
      O.mid
    );
    shape(
      c,
      [
        [cx + 193, cy + 164],
        [cx + 165, cy + 192],
        [cx + 165, cy + 211],
        [cx + 193, cy + 183],
      ],
      O.mid
    );
    shape(c, plate, O.grape, O.lilac, 2.5);
    const outline = unit.map(([x, y]) => [cx + r * x, cy + r * y]);
    const silhouette = path.map(([x, y]) => [cx + r * x, cy + r * y]);
    // The three regions are actual boolean intersections at the same scale.
    shape(c, outline, O.night);
    shape(c, silhouette, O.warn);
    c.save();
    shape(c, outline, null);
    c.clip();
    shape(c, silhouette, O.lime);
    c.restore();
    shape(c, outline, null, ok ? O.lime : O.paper, 4);
    if (s.tested && t < 1 && !free) {
      const h = cy - r + 2 * r * t;
      line(c, cx - r - 17, h, cx + r + 17, h, O.night, 5);
      line(c, cx - r - 17, h, cx + r + 17, h, O.paper, 2);
    }
    text(c, ['Front die', 'Side die', 'Base die'][s.hole], cx, 574, 27, O.paper);
    const summary = ok
      ? 'Fits'
      : (over > short ? 'Overhang' : 'Gap') + ' ' + (50 * Math.max(over, short)).toFixed(1) + '%';
    text(c, summary, cx, 613, 29, ok ? O.lime : over > short ? O.warn : O.lilac);
    c.restore();
  },
};

export default puzzle;
