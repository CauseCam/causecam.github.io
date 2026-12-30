import { circle, rect, text, clamp, line, grip as knob } from './canvas.js';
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
// CauseCam. Hard-edged projected solids and live result diagrams.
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
const smooth = (u) => {
  u = clamp(u);
  return u * u * (3 - 2 * u);
};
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

// Apparent discs. Free play follows a short strip across the shadow track.
// Challenges keep the X control local to each observer for precision aiming.
const parallax = 1.2;
function siteY(k) {
  return 598 - 84 * Math.sqrt(Math.max(0, 1 - k * k));
}
function sky(s, t) {
  const k = s.town * 0.01,
    r = (s.moon * 0.01) / (1 - 0.0166 * Math.sqrt(Math.max(0, 1 - k * k)));
  const x = s.position * 0.01 - (s.challenge === false ? parallax * k : 0),
    y = s.offset * 0.01,
    d = Math.hypot(x, y);
  const kind = d >= 1 + r ? 0 : d <= A(1 - r) + 1e-9 ? (r >= 1 ? 3 : 2) : 1;
  const acos = (v) => Math.acos(clamp(v, -1, 1));
  let cover;
  if (kind === 0) cover = 0;
  else if (kind > 1) cover = Math.min(1, r * r);
  else
    cover =
      (acos((1 + d * d - r * r) / (2 * d)) +
        r * r * acos((d * d + r * r - 1) / (2 * d * r)) -
        0.5 * Math.sqrt(Math.max(0, (-d + 1 + r) * (d + 1 - r) * (d - 1 + r) * (d + 1 + r)))) /
      P;
  // The camera pans halfway with the Moon to keep both disks fully visible.
  const sx = 500 + (s.challenge === false ? 76 * parallax * k : 0);
  return {
    r,
    x,
    y,
    kind,
    cover,
    sx,
    hx: sx + 152 * x,
    hy: 253 + 152 * y,
  };
}
// The illuminated corona is the only luminous surface. The occluder, area
// intersection, scale, and section through Earth are all solid silhouettes.
function solarDisc(c, total) {
  const halo = radial(c, 0, 0, 247, [
    total ? '#fff5c5' : '#ffb13a',
    '#ffb13a',
    '#ff9b3d47',
    '#ff9b3d00',
  ]);
  circle(c, 0, 0, 247, halo);
  const sun = c.createRadialGradient(-24, -34, 12, 0, 0, 153);
  sun.addColorStop(0, '#FFF6CD');
  sun.addColorStop(0.64, '#FFD477');
  sun.addColorStop(0.95, '#FFB347');
  sun.addColorStop(1, '#FF973B');
  circle(c, 0, 0, 152, sun, '#FFEDAF', 2);
}
// The shaded ground samples exactly the same overlap function as the
// movable observer. Darkness of the sky is illustrative, not a lux scale.
function skyColor(day, night, f) {
  return 'rgb(' + day.map((v, i) => Math.round(v + (night[i] - v) * f)).join(',') + ')';
}
function landscape(c, s, cover) {
  const shade = clamp(cover) ** 2.4;
  const high = skyColor([110, 94, 181], [24, 17, 43], shade);
  const low = skyColor([175, 136, 215], [50, 32, 78], shade);
  const air = skyColor([255, 202, 145], [134, 73, 116], shade);
  c.fillStyle = high;
  c.fillRect(0, 0, 1000, 650);
  if (cover > 0.7) {
    c.save();
    c.globalAlpha = smooth((cover - 0.7) / 0.3);
    for (let i = 0; i < 45; i++)
      circle(
        c,
        (137 * i + 17) % 1000,
        17 + ((i * i * 9 + 25 * i) % 395),
        i % 5 === 0 ? 2.5 : 1.5,
        O.cream
      );
    c.restore();
  }
  shape(
    c,
    [
      [0, 367],
      [185, 420],
      [355, 442],
      [660, 436],
      [1000, 386],
      [1000, 650],
      [0, 650],
    ],
    low
  );
  shape(
    c,
    [
      [0, 443],
      [180, 463],
      [553, 475],
      [875, 463],
      [1000, 441],
      [1000, 650],
      [0, 650],
    ],
    air
  );
  shape(
    c,
    [
      [0, 454],
      [59, 472],
      [145, 435],
      [200, 464],
      [244, 455],
      [355, 499],
      [507, 522],
      [730, 491],
      [806, 459],
      [853, 474],
      [943, 445],
      [1000, 476],
      [1000, 650],
      [0, 650],
    ],
    skyColor([127, 81, 160], [56, 33, 82], shade)
  );
  shape(
    c,
    [
      [0, 485],
      [75, 507],
      [160, 486],
      [337, 544],
      [595, 552],
      [790, 510],
      [898, 495],
      [936, 509],
      [1000, 474],
      [1000, 650],
      [0, 650],
    ],
    skyColor([81, 55, 123], [33, 21, 59], shade)
  );
  c.save();
  c.beginPath();
  c.ellipse(500, 598, 310, 84, 0, P, T);
  c.lineTo(810, 650);
  c.lineTo(190, 650);
  c.closePath();
  c.fillStyle = O.grape;
  c.fill();
  c.clip();
  c.beginPath();
  c.ellipse(500, 657, 350, 111, 0, P, T);
  c.lineTo(850, 650);
  c.lineTo(150, 650);
  c.closePath();
  c.fillStyle = O.mid;
  c.fill();
  // In a challenge the X control is relative to the observer. Infer the
  // equivalent position at mid-strip to recover the same ground profile.
  const position = s.position + (s.challenge === false ? 0 : parallax * s.town);
  const params = {
    ...s,
    challenge: false,
    position,
  };
  let prev = -1,
    start = 190;
  for (let i = 0; i <= 155; i++) {
    params.town = ((i + 0.5) * 200) / 155 - 100;
    const band = i === 155 ? -1 : Math.floor(7 * sky(params, 0).cover + 0.001);
    if (prev === band) continue;
    const x = 190 + 4 * i;
    if (prev > 0) {
      c.fillStyle = 'rgba(15,9,36,' + 0.12 * prev + ')';
      c.fillRect(start, 480, x - start, 171);
    }
    prev = band;
    start = x;
  }
  c.restore();
  c.beginPath();
  c.ellipse(500, 598, 310, 84, 0, P, T);
  c.lineWidth = 5;
  c.strokeStyle = O.cream;
  c.stroke();
}
function eclipseLive(s) {
  const skyNow = sky(s, 0),
    pct = (skyNow.r * 100).toFixed(1),
    visible = ((1000 - tenths(skyNow.cover)) / 10).toFixed(1);
  if (skyNow.kind === 3) return 'The Moon covers the entire solar disk.';
  if (skyNow.kind === 2)
    return 'A ring containing ' + visible + '% of the Sun’s area remains visible.';
  return (
    'Here the Moon appears ' +
    pct +
    '% as wide as the Sun, leaving ' +
    visible +
    '% of the solar disk visible.'
  );
}
const solarGoal = (s) => [50, 80, 98][tier(s)],
  margin = (s) => [1.2, 0.8, 0.5][tier(s)];
// Match the displayed one-decimal result, including boundary ties.
const tenths = (cover) => Math.round(1000 * cover);
const onTarget = (s, cover) => A(tenths(cover) - solarGoal(s) * 10) <= 10 * margin(s);
const eclipse = {
  live: eclipseLive,
  id: 107,
  title: 'Solar eclipse',
  category: 'light',
  question: 'Where would the Moon cover half the Sun?',
  hint: 'Drag the Moon, its rim or the observer below.',
  explain:
    'Disk overlap gives the covered fraction of the Sun. X and Y are fractions of its radius. A smaller Moon can leave a ring, while a larger one can hide the Sun. In free mode, moving the observer changes apparent size and alignment. In a challenge, X is relative to the observer, so only apparent size changes. The ground strip and sky brightness are illustrative.',
  source: ['NASA · Why Do Eclipses Happen?', 'https://science.nasa.gov/eclipses/geometry/'],
  duration: 1.25,
  controls: [
    {
      id: 'position',
      label: 'X / Sun radius',
      min: -140,
      max: 140,
      step: 1,
      value: 40,
      unit: '%',
    },
    {
      id: 'offset',
      label: 'Y / Sun radius',
      min: -40,
      max: 40,
      step: 1,
      value: -14,
      unit: '%',
    },
    {
      id: 'moon',
      label: 'Moon / Sun diameter',
      unit: '%',
      min: 90,
      max: 110,
      step: 1,
      value: 96,
    },
    {
      id: 'town',
      label: 'Observer position',
      min: -100,
      max: 100,
      step: 1,
      value: 0,
      unit: '%',
    },
  ],
  game: {
    init(s) {
      s.position = [40, -78, 54][tier(s)];
      s.offset = [-14, 21, 32][tier(s)];
      s.moon = [96, 100, 94][tier(s)];
      clearTrial(s);
    },
    goal(s) {
      const a = solarGoal(s) + '%',
        e = margin(s);
      return 'Cover ' + a + ' of the Sun’s disk within ±' + e + ' percentage points.';
    },
    action(s) {
      return 'Measure coverage';
    },
    run: tryIt,
    change: clearTrial,
    won(s, t) {
      return checked(s, t) && onTarget(s, sky(s, t).cover);
    },
    status(s, t) {
      const { r, cover } = sky(s, t),
        diff = 100 * cover - solarGoal(s);
      if (s.tested && t < 0.9999) return 'Measuring the overlap.';
      if (onTarget(s, cover))
        return checked(s, t) ? 'The coverage is on target.' : 'That looks close. Measure the area.';
      if (tenths(r * r) < 10 * (solarGoal(s) - margin(s)))
        return 'The Moon is too small. Increase its diameter.';
      const val = A(diff).toFixed(1);
      return diff < 0
        ? val + ' pp below target. Bring the centers closer.'
        : val + ' pp above target. Move the Moon away.';
    },
    pointer(s, x, y, t, kind) {
      const m = sky(s, t),
        { hx, hy } = m,
        R = 152 * m.r,
        k = R / Math.SQRT2,
        tx = 500 + s.town * 3.1,
        ty = siteY(s.town * 0.01);
      const pick = () => {
        if (closeTo(x, y, tx, ty, 53)) return 'site';
        if (x >= 184 && x <= 816 && A(y - siteY((x - 500) / 310)) <= 33) return 'ground';
        if (closeTo(x, y, hx - k, hy - k, 51)) return 'size';
        if (closeTo(x, y, hx, hy, R + 8)) return 'moon';
        if (closeTo(x, y, m.sx, 253, 154)) return 'sky';
      };
      const apply = (part) => {
        const h = s.hold;
        if (part === 'site' || part === 'ground')
          s.town = clamp(
            Math.round(part === 'site' ? h.town + (x - h.x) / 3.1 : (x - 500) / 3.1),
            -100,
            100
          );
        else if (part === 'size') {
          const delta = (h.x + h.y - x - y) / Math.SQRT2;
          s.moon = clamp(Math.round(h.moon + (delta * s.moon) / R), 90, 110);
        } else {
          s.position = clamp(Math.round(h.position + (x - h.x) / 1.52), -140, 140);
          s.offset = clamp(Math.round(h.offset + (y - h.y) / 1.52), -40, 40);
        }
      };
      const answer = handleDrag(s, x, y, kind, pick, apply);
      if (kind === 'down' && s.hold?.part === 'ground') {
        apply('ground');
        s.hold.moved = true;
        s.tested = false;
        return paused();
      }
      return answer;
    },
  },
  metrics(s, t) {
    const { kind, cover } = sky(s, t);
    return [
      ['Eclipse', ['None', 'Partial', 'Annular', 'Total'][kind]],
      ['Sun covered', (tenths(cover) / 10).toFixed(1) + '%'],
    ];
  },
  draw(c, s, t) {
    const { r, kind, cover, hx, hy, sx } = sky(s, t),
      R = 152 * r,
      free = s.challenge === false;
    c.save();
    c.lineJoin = 'round';
    landscape(c, s, cover);
    c.save();
    c.translate(sx, 253);
    solarDisc(c, kind === 3);
    c.restore();
    circle(c, hx, hy, R, O.night);
    c.save();
    c.clip();
    circle(c, sx, 253, 152, kind === 3 ? '#18112B' : '#382245');
    c.save();
    c.clip();
    if (s.tested && t < 1) {
      const sweep = sx - 152 + 304 * t;
      rect(c, sx - 152, 101, 304 * t, 304, 0, O.grape);
      line(c, sweep, 101, sweep, 405, O.paper, 3);
    }
    c.restore();
    if (kind !== 3) {
      c.save();
      c.beginPath();
      c.rect(0, 0, 1000, 650);
      c.rect(hx - 73, hy + 36, 146, 80);
      c.clip('evenodd');
      circle(c, sx, 253, 152, null, '#FBD27F', 2.3);
      c.restore();
    }
    c.restore();
    circle(c, hx, hy, R, null, O.lilac, 3.5);
    const reach = R / Math.SQRT2;
    line(c, hx, hy, hx - reach, hy - reach, O.lilac, 2.5, [7, 6]);
    knob(c, hx - reach, hy - reach, 'xy', 27);
    knob(c, hx, hy, 'xy', 32);
    const value = (tenths(cover) / 10).toFixed(1) + '%';
    // Put the reading on the opaque lunar silhouette, including full daylight.
    text(c, 'Covered', hx, hy + 56, 25, O.cream);
    text(c, value, hx, hy + 91, 35, O.paper);
    const tx = 500 + s.town * 3.1,
      ty = siteY(s.town * 0.01);
    text(c, 'Observer', 500, 594, 28, O.paper);
    knob(c, tx, ty, 'x', 31);
    if (!free) {
      const marker = 409 - 301 * cover,
        goal = 409 - 301 * solarGoal(s) * 0.01;
      line(c, 925, 108, 925, 409, O.mid, 10);
      line(c, 925, marker, 925, 409, O.lime, 10);
      for (let i = 0; i <= 4; i++) {
        const v = 409 - (301 * i) / 4;
        line(c, 937, v, 948, v, O.lilac, 2);
      }
      line(c, 902, goal, 948, goal, O.cream, 4);
      circle(c, 925, marker, 11, O.lime, O.night, 3);
      text(c, 'Target', 925, 44, 25, O.paper);
      text(c, solarGoal(s) + '%', 925, 76, 27, O.paper);
    }
    // Fixed below the horizon, clear of the Moon at every alignment.
    const labelX = 86,
      labelY = 548;
    text(c, 'Moon / Sun', labelX, labelY, 25, O.paper);
    text(c, (100 * r).toFixed(1) + '%', labelX, labelY + 41, 33, O.paper);
    c.restore();
  },
};

// Centre of wheel and tracer under internal rolling; the arm angle sets the ellipse tilt.
const r0 = 123;
function point(m, arm, a) {
  return [r0 * (C(a) + m * C(arm - a)), r0 * (S(a) + m * S(arm - a))];
}
const targets = [
  [[0, 80]],
  [point(0.62, 56 * rad, 28 * rad), point(0.62, 56 * rad, 118 * rad)],
  [
    point(0.4, -86 * rad, -43 * rad),
    point(0.4, -86 * rad, 47 * rad),
    point(0.4, -86 * rad, 181 * rad),
  ],
];
// Cache the sampled polyline used for both display and scoring. Check the
// line segments, not just their endpoints, so a grazing hit is counted.
let lastTrace;
function tracing(s, t) {
  const stamp = [tier(s), s.pen, s.arm].join('/');
  if (lastTrace?.stamp !== stamp) {
    const goals = targets[tier(s)],
      radius = [13, 11, 9][tier(s)];
    const path = Array.from(
      {
        length: 361,
      },
      (_, j) => point(s.pen * 0.01, s.arm * rad, j * rad)
    );
    const first = goals.map(([x, y]) => {
      for (let j = 1; j <= 360; j++) {
        const [ax, ay] = path[j - 1],
          vx = path[j][0] - ax,
          vy = path[j][1] - ay;
        const u = ax - x,
          v = ay - y,
          len = vx * vx + vy * vy,
          b = u * vx + v * vy,
          f = u * u + v * v - radius * radius;
        if (f <= 0) return j - 1;
        if (len < 1e-14 || b >= 0) continue;
        const disc = b * b - len * f;
        if (disc < 0) continue;
        const hit = (-b - Math.sqrt(disc)) / len;
        if (hit >= 0 && hit <= 1 + 1e-10) return j - 1 + hit;
      }
      return Infinity;
    });
    lastTrace = {
      stamp,
      path,
      goals,
      radius,
      first,
    };
  }
  const { goals, radius, path, first } = lastTrace;
  const phase = s.tested ? t * 360 : 360;
  const touched = first.map((hit) => hit <= phase + 1e-8);
  return {
    goals,
    radius,
    path,
    touched,
    count: touched.filter(Boolean).length,
  };
}
function traceName(s) {
  return s.pen === 100 ? 'Line' : s.pen === 0 ? 'Circle' : 'Ellipse';
}
function tracerLive(s) {
  const { goals, count } = tracing(
    {
      ...s,
      tested: false,
    },
    1
  );
  const n = goals.length,
    deg = A(s.arm / 2);
  const kind = traceName(s),
    cw = s.arm >= 0;
  if (s.challenge === false) {
    if (s.pen === 0) return 'At the wheel center, the tracer follows a circle.';
    if (s.pen === 100 && s.arm === 0)
      return 'On the rim at this angle, the tracer moves only left and right.';
    if (s.pen === 100)
      return (
        'The line tilts ' +
        deg +
        '° ' +
        (cw ? 'clockwise' : 'counterclockwise') +
        ', half the arm angle.'
      );
    const ratio = ((100 * (100 - s.pen)) / (100 + s.pen)).toFixed(1);
    return (
      'At ' +
      s.pen +
      '% of the radius, the minor axis is ' +
      ratio +
      '% of the major axis and the tilt is ' +
      s.arm / 2 +
      '°.'
    );
  }
  return (
    'The ' +
    kind.toLowerCase() +
    ' crosses ' +
    count +
    ' of ' +
    n +
    (n === 1 ? ' target.' : ' targets.')
  );
}
// A stationary copy of the arm edits the starting vector without forcing a
// moving target. The actual tracer can also be picked at any playback phase.
const dial = {
  x: 113,
  y: 325,
  r: 79,
};
function vectorDial(c, m, arm) {
  const { x, y, r } = dial;
  c.save();
  c.translate(x, y);
  circle(c, 0, 5, r + 8, O.night);
  circle(c, 0, 0, r + 8, O.mid);
  circle(c, 0, 0, r, O.night, O.lilac, 3);
  for (let i = 0; i < 12; i++) {
    const a = (i * P) / 6;
    line(c, (r - 9) * C(a), (r - 9) * S(a), r * C(a), r * S(a), O.lilac, 3);
  }
  line(c, 0, 0, r, 0, O.grape, 2, [5, 4]);
  const px = r * m * C(arm),
    py = r * m * S(arm);
  line(c, 0, 0, px, py, O.lime, 8);
  circle(c, 0, 0, 8, O.cream);
  knob(c, px, py, 'xy', 26);
  text(c, 'Start point', 0, -137, 27, O.paper);
  text(c, Math.round(100 * m) + '%', 0, 137, 30, O.lime);
  text(c, Math.round(arm / rad) + '°', 0, 176, 28, O.paper);
  c.restore();
}
// Project the exact same path into two time traces, one per screen axis.
function components(c, path, a, p) {
  const x = 814,
    w = 153,
    q = a / T;
  for (const i of [0, 1]) {
    const y = i ? 438 : 225,
      amp = i ? 0.265 : -0.265;
    const pts = path.map((v, j) => [x + (w * j) / 360, y + amp * v[i]]);
    text(c, i ? 'Vertical' : 'Horizontal', x + 0.5 * w, y - 99, 25, O.paper);
    line(c, x, y, x + w, y, O.grape, 2.8, [5, 5]);
    curve(c, pts, O.lilac, 4);
    const now = [x + w * q, y + amp * p[i]];
    curve(c, pts.slice(0, Math.floor(q * 360) + 1).concat([now]), O.lime, 5);
    line(c, now[0], y, now[0], now[1], O.lime, 2.5);
    circle(c, now[0], now[1], 10, O.lime, O.night, 2);
  }
}
const tusi = {
  live: tracerLive,
  id: 109,
  title: 'Eight marbles',
  category: 'geometry',
  question: 'Can a single lap take the tracer through every target?',
  hint: 'Drag the lime tracer to reshape its path.',
  explain:
    'The smaller wheel has half the fixed circle’s radius. A point on the rim travels in a line. Move it inward for an ellipse. Turning the arm rotates the ellipse by half the angle. The graphs show horizontal and vertical position over time. Marbles mark points without collisions. A hit means the tracer center enters a target. The test checks every segment between one-degree samples.',
  source: ['Wolfram MathWorld · Hypotrochoid', 'https://mathworld.wolfram.com/Hypotrochoid'],
  duration: 4,
  controls: [
    {
      id: 'pen',
      label: 'Arm / wheel radius',
      min: 0,
      max: 100,
      step: 1,
      unit: '%',
      value: 100,
    },
    {
      id: 'arm',
      label: 'Starting arm angle',
      min: -180,
      max: 180,
      step: 1,
      unit: '°',
      value: 0,
    },
    {
      id: 'view',
      label: 'View',
      options: ['Marbles', 'Wheel', 'Tracer'],
      value: 1,
    },
    {
      id: 'trails',
      label: 'Trails',
      options: ['Hide', 'Preview', 'All'],
      value: 1,
    },
  ],
  game: {
    init(s) {
      s.pen = [100, 55, 70][tier(s)];
      s.arm = [0, -15, 42][tier(s)];
      clearTrial(s);
    },
    goal(s) {
      const n = tier(s) + 1;
      return n === 1
        ? 'Guide the tracer through the target.'
        : 'Pass through all ' + n + ' targets in one lap.';
    },
    action(s) {
      return 'Trace one lap';
    },
    run(s) {
      if (s.challenge === false) {
        s.tested = true;
        return attempt();
      }
      return tryIt(s);
    },
    change: clearTrial,
    won(s, t) {
      return checked(s, t) && tracing(s, t).count === tier(s) + 1;
    },
    status(s, t) {
      const ok = tracing(s, t).count === tier(s) + 1;
      if (s.tested && t < 0.9999) return 'Watch the center of the tracer cross each target.';
      if (ok)
        return checked(s, t)
          ? 'One lap reached every target.'
          : 'The preview lines up. Trace one lap.';
      if (tier(s) === 0) {
        if (A(s.arm) > 15)
          return 'Turn the arm toward 0° to bring the ellipse closer to horizontal.';
        if (s.pen < 30) return 'Move the point outward a little to narrow the ellipse vertically.';
        return 'Pull the point toward the wheel center.';
      }
      if (s.pen === 0)
        return 'A centered point always draws a circle. Move the point away from the center.';
      return 'Adjust the tilt with the arm angle and the width with its length.';
    },
    pointer(s, x, y, t, kind, previewT) {
      const free = s.challenge === false;
      const phase =
        s.hold?.phase ?? (free && Number.isFinite(previewT) ? T * previewT : s.tested ? T * t : 0);
      const [px, py] = point(s.pen * 0.01, s.arm * rad, phase);
      const dx = 500 + r0 * C(phase),
        dy = 325 + r0 * S(phase);
      const pick = () => {
        if (free) {
          const a = s.arm * rad,
            d = dial.r * s.pen * 0.01;
          if (closeTo(x, y, dial.x + d * C(a), dial.y + d * S(a), 39)) return 'dial';
          if (closeTo(x, y, dial.x, dial.y, dial.r + 11)) return 'dialSet';
        }
        if (closeTo(x, y, 500 + px, 325 + py, 56)) return 'tracer';
        if (free && s.view === 1 && closeTo(x, y, dx, dy, r0 + 6)) return 'wheelSet';
      };
      const apply = (part) => {
        const h = s.hold,
          onDial = part.startsWith('dial'),
          r = onDial ? dial.r : r0;
        const a = onDial ? 0 : h.phase,
          angle = h.arm * rad - a;
        const exact = part.endsWith('Set');
        const u = exact ? x - (onDial ? dial.x : dx) : r * h.pen * 0.01 * C(angle) + x - h.x;
        const v = exact ? y - (onDial ? dial.y : dy) : r * h.pen * 0.01 * S(angle) + y - h.y;
        s.pen = clamp(Math.round((100 * Math.hypot(u, v)) / r), 0, 100);
        if (free && s.pen < 5) s.pen = 0;
        if (free && s.pen > 97) s.pen = 100;
        if (s.pen) {
          const deg = Math.round((Math.atan2(v, u) + a) / rad);
          s.arm = ((deg + 540) % 360) - 180;
          if (s.arm === -180 && h.arm > 0) s.arm = 180;
        }
      };
      const ans = handleDrag(s, x, y, kind, pick, apply);
      if (kind === 'down' && s.hold) {
        s.hold.phase = phase;
        if (s.hold.part.endsWith('Set')) {
          apply(s.hold.part);
          s.hold.moved = true;
          s.tested = false;
          return paused();
        }
        if (s.tested && t < 0.9999) {
          s.tested = false;
          return paused();
        }
      }
      return ans;
    },
  },
  metrics(s, t) {
    const { goals, count } = tracing(s, t);
    return [
      s.challenge === false
        ? ['Path', traceName(s)]
        : [s.tested ? 'Hits' : 'Projected hits', count + ' / ' + goals.length],
      ['Axis ratio', ((100 - s.pen) / (100 + s.pen)).toFixed(2)],
    ];
  },
  draw(c, s, t) {
    const free = s.challenge === false,
      a = s.hold?.phase ?? (s.tested ? T * t : 0);
    const r = r0,
      m = s.pen * 0.01,
      dx = r * C(a),
      dy = r * S(a),
      arm = s.arm * rad;
    const [px, py] = point(m, arm, a);
    const { path, goals, radius, touched } = tracing(s, t);
    c.save();
    if (free) {
      vectorDial(c, m, arm);
      if (s.trails) components(c, path, a, [px, py]);
    }
    c.translate(500, 325);
    // The rolling wheel has a marked contact patch and asymmetric spokes.
    circle(c, 0, 9, 277, O.night);
    circle(c, 0, 0, 277, O.grape);
    circle(c, 0, 0, 267, O.mid);
    circle(c, 0, 0, 2 * r, O.night, O.lilac, 3.5);
    if (s.view === 1) {
      c.beginPath();
      c.arc(0, 0, 260, a - 0.14, a + 0.14);
      c.lineWidth = 10;
      c.strokeStyle = O.cream;
      c.stroke();
      c.save();
      c.setLineDash([6, 9]);
      circle(c, 0, 0, r, null, O.mid, 3);
      c.restore();
      line(c, 0, 0, dx, dy, O.grape, 4);
      circle(c, dx, dy, r, O.grape, O.lilac, 5);
      circle(c, dx, dy, r - 12, O.shade);
      c.save();
      c.translate(dx, dy);
      c.rotate(-a);
      for (let j = 0; j < 4; j++) {
        c.rotate(0.5 * P);
        c.beginPath();
        c.arc(0, 0, r - 18, 0.16, P / 2 - 0.16);
        c.arc(0, 0, 27, P / 2 - 0.36, 0.36, true);
        c.closePath();
        c.fillStyle = j === 3 ? O.mid : '#302441';
        c.fill();
      }
      c.rotate(arm);
      line(c, 0, 0, r, 0, O.lilac, 3, [6, 6]);
      if (m > 0) {
        shape(
          c,
          [
            [0, -11],
            [r * m, -6],
            [r * m, 6],
            [0, 11],
          ],
          O.grass,
          O.night,
          3
        );
        line(c, 0, -8, r * m, -4, O.lime, 4);
      }
      c.restore();
      circle(c, dx, dy, 13, O.lilac, O.night, 3);
      circle(c, dx, dy, 5, O.night);
    }
    if (s.view === 0 && free) {
      // A slot for each marble. Its projection along the diameter is signed.
      c.save();
      for (let i = 0; i < 8; i++) {
        const v = (i * P) / 8,
          ax = C(v),
          ay = S(v),
          extent = 2 * r - 14;
        line(c, -extent * ax, -extent * ay, extent * ax, extent * ay, O.grape, 10);
        line(c, -extent * ax, -extent * ay, extent * ax, extent * ay, O.mid, 3);
        if (i && s.trails !== 0) {
          const z = 2 * r * C(a - v),
            p = 2 * r * C(a - 0.33 - v);
          line(c, z * ax, z * ay, p * ax, p * ay, O.lilac, 8);
        }
      }
      c.restore();
    }
    if (s.trails === 2 && s.view !== 2 && !(s.view === 0 && free)) {
      for (let i = 1; i < 8; i++) {
        const angle = (i * P) / 8;
        line(
          c,
          -2 * r * C(angle),
          -2 * r * S(angle),
          2 * r * C(angle),
          2 * r * S(angle),
          O.grape,
          2.6
        );
      }
    }
    // The full curve, hit test, progress and coordinate graphs use one path.
    if (s.trails !== 0) {
      curve(c, path, O.night, 11);
      curve(c, path, s.tested ? O.lilac : O.lime, 5);
      if (s.tested) {
        const passed = path.slice(0, Math.floor(a / rad) + 1);
        passed.push([px, py]);
        curve(c, passed, O.lime, 7);
      }
    }
    if (s.view !== 2)
      for (let i = 1; i < 8; i++) {
        const q = (i * T) / 8 - a,
          u = dx + r * C(q),
          v = dy + r * S(q);
        const large = free && s.view === 0;
        circle(c, u, v, large ? 22 : 16, O.grape, O.night, 2.5);
        circle(c, u - 2, v - 3, large ? 18 : 12, O.cream);
        circle(c, u - 5, v - 7, 4, O.paper);
      }
    if (s.challenge !== false)
      for (let i = 0; i < goals.length; i++) {
        const [x, y] = goals[i],
          active = touched[i];
        circle(c, x, y, radius + 5, O.night);
        circle(c, x, y, radius, null, active ? O.lime : O.warn, 4);
        circle(c, x, y, 3.5, active ? O.lime : O.cream);
      }
    if (free || !s.tested || checked(s, t)) {
      if (!free && !s.hold) {
        line(c, px + 23, py, 316, py, O.lilac, 2, [6, 5]);
        text(c, 'Tracer', 332, py, 26, O.paper, 'left');
      }
      knob(c, px, py, 'xy', free ? 29 : 26);
    } else {
      circle(c, px, py, 17, O.lime, O.night, 3);
      circle(c, px - 4, py - 5, 6, O.paper);
    }
    const [gx, gy] = goals.reduce((a, b) => (a[0] < b[0] ? a : b));
    if (s.challenge !== false && !s.tested && !s.hold) {
      const kx = -325;
      line(c, kx, gy, gx - radius - 6, gy, O.lilac, 2, [6, 5]);
      text(c, 'Target', kx - 15, gy, 26, O.paper, 'right');
    }
    c.restore();
  },
};
export { puzzle, eclipse, tusi };
