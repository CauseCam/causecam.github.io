import { line, circle, rect, text, clamp, mix, grip as drawGrip } from './canvas.js';
const TAU = Math.PI * 2,
  D = Math.PI / 180,
  { atan2, sin, cos, max, min, abs, sqrt, round } = Math;
const ink = '#1B1429',
  paper = '#FFF8F1',
  cream = '#F9EBD6',
  lilac = '#D6B2FD',
  violet = '#885ABB',
  side = '#57387D',
  shade = '#45325F',
  lime = '#B8FA18',
  leaf = '#77A80F',
  lossColor = '#FF987E';
function fade(t, a = 0, b = 1) {
  let q = clamp((t - a) / (b - a));
  return q * q * (3 - 2 * q);
}
function face(c, p, fill, stroke, w = 2) {
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.stroke(p);
  }
}
function path(points, closed = true) {
  let p = new Path2D();
  points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  if (closed) p.closePath();
  return p;
}
function local(c, x, y, a, fn) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  fn();
  c.restore();
}
function band(c, rad, width, color, a = 0, b = TAU) {
  let p = new Path2D();
  p.arc(0, 0, rad, a, b);
  face(c, p, null, color, width);
}
function teeth(n, ri, ro, width = 0.5, bev = 0.05, phase = 0) {
  let p = new Path2D(),
    pitch = TAU / n;
  for (let i = 0; i < n; i++) {
    let a = phase + i * pitch,
      h = pitch * width * 0.5,
      b = pitch * bev;
    p.arc(0, 0, ri, a - pitch * 0.5, a - h - b);
    p.lineTo(ro * cos(a - h), ro * sin(a - h));
    p.arc(0, 0, ro, a - h, a + h);
    p.lineTo(ri * cos(a + h + b), ri * sin(a + h + b));
    p.arc(0, 0, ri, a + h + b, a + pitch * 0.5);
  }
  p.closePath();
  return p;
}
const trial = (s) => (s.level || 0) % 3;
const near = (x, y, X, Y, r) => Math.hypot(x - X, y - Y) <= r;
function resetTrial(s) {
  s.attempt = false;
  s.dragging = '';
  return {
    t: 0,
    play: false,
    loop: false,
  };
}
function launch(s) {
  s.attempt = true;
  s.dragging = '';
  return {
    t: 0,
    play: true,
    loop: false,
  };
}
function grip(c, x, y, axis = 'x', r = 24) {
  drawGrip(c, x, y, axis, r);
}
function flat(c, p, top, wall = side, h = 10, rim = ink, width = 3) {
  local(c, 0, h, 0, () => face(c, p, wall, ink, width));
  face(c, p, top, rim, width);
}
function poly(c, points, fill, border, width = 2) {
  face(c, path(points), fill, border, width);
}
function hub(c, r, n = 6, color = cream) {
  const q = path(
    Array.from(
      {
        length: n,
      },
      (_, i) => [r * cos((i * TAU) / n), r * sin((i * TAU) / n)]
    )
  );
  face(c, q, color, ink, 3);
}
function ds(c, path, color, size = 3, dash = [9, 7]) {
  c.save();
  c.setLineDash(dash);
  face(c, path, null, color, size);
  c.restore();
}
function label(c, s, x, y, size = 27, color = paper, align = 'center') {
  text(c, s, x, y, size, color, align, 700);
}
function lead(c, x, y, X, Y, col = lilac) {
  line(c, x, y, X, Y, col, 2.5);
  circle(c, x, y, 5, col, ink, 2);
}
function signal(c, x, y, r = 9, col = lossColor) {
  circle(c, x, y, r + 4, ink);
  circle(c, x, y, r, col);
  line(c, x - 0.42 * r, y - 0.42 * r, x + 0.42 * r, y + 0.42 * r, ink, 2.8);
  line(c, x + 0.42 * r, y - 0.42 * r, x - 0.42 * r, y + 0.42 * r, ink, 2.8);
}
function wedge(c, x, y, a, size = 11, col = lime) {
  local(c, x, y, a, () =>
    poly(
      c,
      [
        [size, 0],
        [-0.8 * size, -size * 0.8],
        [-0.8 * size, size * 0.8],
      ],
      col
    )
  );
}
function arcArrow(c, r, a, u, col, width = 5, tip = 10) {
  band(c, r, width, col, min(a, u), max(a, u));
  wedge(c, r * cos(u), r * sin(u), u + ((u > a ? 1 : -1) * Math.PI) / 2, tip, col);
}
function gesture(s, x, y, t, kind, hit, update) {
  if (kind === 'cancel') {
    if (s.dragging) s.dragging = '';
    return;
  }
  if (kind === 'down') {
    const picked = hit();
    if (!picked) return;
    s.dragging = picked;
    s.grabX = x;
    s.grabY = y;
    s.attempt = false;
  } else if (!s.dragging) return;
  if (kind === 'move' || kind === 'up') {
    if (x !== s.grabX || y !== s.grabY) update(s.dragging);
    if (kind === 'up') s.dragging = '';
  }
  return {
    t: 0,
    play: false,
    loop: false,
  };
}
// Preserve exact backtracking to the grab point, including a final pointerup with no pointermove.
function gripGesture(s, x, y, t, kind, hit, update) {
  if ((kind === 'move' || kind === 'up') && s.dragging && x === s.grabX && y === s.grabY)
    update(s.dragging);
  return gesture(s, x, y, t, kind, hit, update);
}
const minDrive = (s) => [42, 58, 67][trial(s)];
const maxDrive = (s) => max(0, 100 - round(0.6 * s.wear) - 6 * abs(s.tilt));
const knobAngle = (s) => (135 + ((s.drive - 20) * 270) / 80) * D;
function wheelState(s, t) {
  let enough = s.drive >= minDrive(s),
    excess = s.drive > maxDrive(s),
    spins = enough && !excess;
  let progress = s.attempt ? fade(t, 0.035, 0.86) : 0;
  // The socket may rotate freely only after the remaining faces clear its roots.
  let loss = min(1, s.wear / 100 + (excess ? 0.8 * fade(progress, 0, 0.42) : 0));
  let turn = spins
    ? -1.25 * TAU * progress
    : excess
      ? -0.009 * fade(progress, 0, 0.42) - 2 * TAU * fade(progress, 0.42, 1)
      : sin(TAU * progress) * 0.009;
  return {
    angled: !!s.tilt,
    loss,
    turn,
    spins,
    slips: loss >= 2 / 3,
    excess,
  };
}
function wheelLive(s) {
  const { excess, spins } = wheelState(s, 0),
    limit = maxDrive(s),
    delta = s.drive - limit;
  if (excess)
    return (
      'Power exceeds grip by ' +
      delta +
      ' percentage points, so the socket strips the ridges and spins alone.'
    );
  if (!spins) return 'Below ' + minDrive(s) + '% power, the nut stays put.';
  return 'At this tilt, the faces grip and the nut turns with the socket.';
}
const wheelGame = {
  init(s) {
    const n = trial(s);
    Object.assign(s, {
      tilt: [9, -8, 10][n],
      drive: [55, 40, 93][n],
      wear: [12, 26, 36][n],
    });
    resetTrial(s);
  },
  goal(s) {
    let f = minDrive(s);
    return 'Loosen the nut with at least ' + f + '% power and no damage.';
  },
  status(s, t) {
    const p = wheelState(s, t),
      cap = maxDrive(s);
    if (s.attempt && t < 0.86) return 'Watch the socket and the nut together.';
    if (p.excess && s.attempt)
      return 'The drive faces stripped. Straighten the socket or reduce power.';
    if (s.attempt && !p.spins) return 'Too little torque. Raise the power and retry.';
    if (s.attempt) return 'The nut turned with the socket without added wear.';
    if (cap < minDrive(s)) return 'The faces would strip before release. Level the socket.';
    if (p.excess) return 'The socket would slip. Reduce power to the lime arc.';
    if (!p.spins) return 'The nut would stay put. Increase power to the lime arc.';
    return 'The parts should turn together. Test the release.';
  },
  won(s, t) {
    return !!s.attempt && t >= 0.86 && wheelState(s, t).spins;
  },
  action(s) {
    return s.attempt ? 'Try again' : 'Loosen nut';
  },
  run: launch,
  change: resetTrial,
  pointer(s, x, y, t, kind) {
    const a = atan2(y - 319, x - 315) / D,
      r = Math.hypot(x - 315, y - 319);
    const at = (a + 225) % 360;
    const key = () => {
      if (near(x, y, 922, 312 + s.tilt * 10, 75) || (x >= 636 && x <= 970 && y >= 207 && y <= 416))
        return 'tilt';
      if (near(x, y, 653 + s.wear * 6, 588, 60) || (x >= 634 && x <= 940 && abs(y - 588) < 44))
        return 'wear';
      if (
        (r >= 69 && r <= 234) ||
        (r >= 218 && r <= 289 && at < 282) ||
        near(x, y, 315 + 242 * cos(knobAngle(s)), 319 + 242 * sin(knobAngle(s)), 67)
      )
        return 'drive';
      return '';
    };
    const cmd = gripGesture(s, x, y, t, kind, key, (k) => {
      if (k === 'tilt') s.tilt = clamp(round(s.initialTilt + (y - s.grabY) / 10), -12, 12);
      if (k === 'wear') s.wear = clamp(round(s.initialWear + (x - s.grabX) / 6), 0, 45);
      if (k === 'drive' && r > 55) {
        const delta = ((a - s.lastAngle + 540) % 360) - 180;
        s.driveFloat = clamp(s.driveFloat + (delta * 80) / 270, 20, 100);
        s.drive = round(s.driveFloat);
        s.lastAngle = a;
      }
    });
    if (kind === 'down' && cmd) {
      s.lastAngle = a;
      s.initialTilt = s.tilt;
      s.initialWear = s.wear;
      if (
        s.dragging === 'drive' &&
        r >= 218 &&
        at <= 270 &&
        !near(x, y, 315 + 242 * cos(knobAngle(s)), 319 + 242 * sin(knobAngle(s)), 56)
      )
        s.drive = round(20 + (at * 80) / 270);
      if (s.dragging === 'wear' && abs(x - 653 - s.wear * 6) > 51) {
        s.wear = clamp(round((x - 653) / 6), 0, 45);
        s.initialWear = s.wear;
      }
      s.driveFloat = s.drive;
    }
    return cmd;
  },
};
function wheelCut(c, s, p, t) {
  const { loss, turn, spins, excess } = p;
  const travel = spins && s.attempt ? 108 * fade(t, 0.16, 0.86) : 0;
  const shake = s.attempt && !spins ? sin(t * TAU * 8) * sin(Math.PI * t) * (excess ? 3 : 6) : 0;
  const output = spins ? lime : excess ? lossColor : cream;
  const ty = s.tilt * 10;
  label(c, 'Socket tilt', 786, 55, 27, lilac);
  label(c, (s.tilt > 0 ? '+' : '') + s.tilt + '°', 786, 104, 42);
  // A fixed threaded axle. The nut and socket retreat together when torque is transmitted.
  local(c, 624, 312, 0, () => {
    line(c, -20, 0, 342, 0, lilac, 2.5, [8, 7]);
    poly(
      c,
      [
        [-14, -117],
        [21, -117],
        [37, -99],
        [37, 99],
        [21, 117],
        [-14, 117],
      ],
      violet,
      ink,
      4
    );
    rect(c, -14, -117, 21, 234, 4, lilac, ink, 3);
    for (const sign of [-1, 1]) local(c, 0, sign * 84, 0, () => hub(c, 10, 6, cream));
    rect(c, 27, -30, 121, 60, 3, lilac, ink, 3);
    rect(c, 28, 12, 119, 16, 1, violet);
    for (let i = 0; i < 9; i++) {
      const x = 33 + i * 12;
      line(c, x + 9, -28, x, 28, ink, 3);
      line(c, x + 6, -28, x + 2, 0, cream, 2);
    }
    local(c, travel, 0, 0, () => {
      const h = 52 + 23 * (1 - loss);
      rect(c, 37, -h, 72, 2 * h, 4, leaf, ink, 3);
      rect(c, 36, -53, 88, 106, 5, lime, ink, 3);
      c.save();
      c.beginPath();
      c.rect(37, -51, 86, 102);
      c.clip();
      for (let i = -2; i <= 2; i++)
        rect(c, 38, i * 48 + ((turn * 72) % 48) - 9, 83, 17, 3, leaf, ink, 2);
      c.restore();
      line(c, 44, -50, 44, 50, cream, 3);
    });
    // The sliding drive sleeve telescopes into the shaft, while its grab point stays fixed.
    const pivot = 106 + travel,
      theta = atan2(ty, 298 - 106);
    local(c, pivot, shake, theta, () => {
      const span = max(85, (298 - pivot) / cos(theta));
      rect(c, 71, -34, span - 48, 68, 4, side, ink, 4);
      rect(c, 73, -22, span - 50, 24, 3, violet);
      for (let x = 86; x < span - 20; x += 17) line(c, x, -30, x, 30, ink, 4);
      const socket = path([
        [-57, -100],
        [41, -100],
        [81, -43],
        [88, -43],
        [88, 43],
        [81, 43],
        [41, 100],
        [-57, 100],
        [-57, 76],
        [27, 76],
        [27, -76],
        [-57, -76],
      ]);
      flat(c, socket, lilac, side, 7);
      poly(
        c,
        [
          [27, -76],
          [41, -100],
          [81, -43],
          [81, 43],
          [41, 100],
          [27, 76],
        ],
        violet
      );
      poly(
        c,
        [
          [-55, -98],
          [40, -98],
          [27, -88],
          [-55, -88],
        ],
        cream
      );
      line(c, 80, -43, 80, 43, ink, 3);
      c.save();
      c.clip(socket);
      for (let i = -3; i <= 3; i++)
        rect(c, 40, i * 54 + ((turn * 62) % 54) - 8, 46, 16, 2, lilac, ink, 2);
      c.restore();
    });
    if (excess) {
      const side = s.tilt < 0 ? -1 : 1;
      signal(c, 58, side * (54 + 13 * (1 - loss)), 15);
      if (s.attempt && t > 0.08 && t < 0.78)
        for (let i = 0; i < 8; i++) {
          const u = (t * 3 + i * 0.113) % 1;
          local(c, 58 + (i - 1) * 17 * u, side * (63 + 50 * u + 4 * i * u), i + t * 14, () =>
            poly(
              c,
              [
                [-6, 5],
                [0, -8],
                [9, 0],
              ],
              lossColor,
              ink
            )
          );
        }
    }
    if (travel > 4) {
      line(c, 39, 97, 37 + travel, 97, lime, 5);
      wedge(c, 38 + travel, 97, 0, 11);
    }
    line(c, 298, -122, 298, 122, ink, 12);
    line(c, 298, -122, 298, 122, lilac, 4);
    for (let i = -2; i <= 2; i++) line(c, 285, i * 60, 311, i * 60, i ? lilac : lime, 4);
    grip(c, 298, ty, 'y', 32);
  });
  const result = spins ? 'Releases' : excess ? 'Slips' : 'Stalled';
  label(c, result, 785, 474, 36, output);
  label(c, 'Initial wear ' + s.wear + '%', 786, 533, 27, lilac);
  line(c, 653, 588, 923, 588, ink, 17);
  line(c, 653, 588, 923, 588, side, 11);
  line(c, 653, 588, 653 + s.wear * 6, 588, lossColor, 11);
  for (let i = 0; i <= 3; i++) line(c, 653 + i * 90, 577, 653 + i * 90, 599, cream, 3);
  grip(c, 653 + s.wear * 6, 588, 'x', 29);
}
const wheel = {
  game: wheelGame,
  id: 99,
  category: 'mechanics',
  duration: 2.55,
  title: 'F1 wheel nut',
  question: 'Why can a spinning wheel gun fail to loosen a wheel?',
  hint: 'Tilt the socket up or down and turn the dial to change power.',
  explain:
    'Tilting the socket concentrates force on the edges of the nut. Wear reduces the power the remaining faces can transmit. This model is inspired by the 2021 Monaco pit stop. Power and wear are illustrative. Each trial starts at the chosen initial wear.',
  source: [
    'Autosport · Monaco 2021',
    'https://www.autosport.com/f1/news/mercedes-reveals-video-of-bottas-wheel-removal/6516511/',
  ],
  controls: [
    {
      id: 'tilt',
      label: 'Socket tilt',
      min: -12,
      max: 12,
      step: 1,
      value: 9,
      unit: '°',
    },
    {
      id: 'drive',
      label: 'Gun power',
      min: 20,
      max: 100,
      step: 1,
      value: 55,
      unit: '%',
    },
    {
      id: 'wear',
      label: 'Initial wear',
      min: 0,
      max: 45,
      step: 1,
      value: 12,
      unit: '%',
    },
  ],
  metrics(s, t) {
    let { loss } = wheelState(s, t);
    return [
      ['Grip limit', maxDrive(s) + '%'],
      ['Ridge height', round((1 - loss) * 100) + '%'],
    ];
  },
  live: wheelLive,
  draw(c, s, t) {
    const p = wheelState(s, t),
      { loss, turn, spins, excess } = p;
    const load = minDrive(s),
      cap = maxDrive(s),
      color = spins ? lime : excess ? lossColor : cream;
    const angle = knobAngle(s),
      start = 135 * D,
      end = 405 * D;
    const power = (v) => (135 + ((v - 20) * 270) / 80) * D;
    c.save();
    c.lineJoin = 'round';
    local(c, 315, 319, 0, () => {
      circle(c, 0, 0, 220, ink);
      local(c, 0, 0, turn, () => {
        const socket = new Path2D(),
          profile = teeth(12, 128, 158, 0.49, 0.028);
        socket.arc(0, 0, 213, 0, TAU);
        socket.addPath(profile);
        for (let j = 9; j >= 0; j -= 3)
          local(c, 0, j, 0, () => {
            c.fillStyle = j ? side : lilac;
            c.fill(socket, 'evenodd');
          });
        band(c, 210, 6, cream, -2.75, -0.42);
        for (let i = 0; i < 6; i++)
          local(c, 0, 0, (TAU * i) / 6, () => {
            const slot = new Path2D();
            slot.arc(0, 0, 184, -0.24, 0.24);
            face(c, slot, null, violet, 24);
            face(c, slot, null, ink, 11);
          });
        face(c, profile, null, ink, 3);
        poly(
          c,
          [
            [-19, -212],
            [19, -212],
            [23, -189],
            [0, -161],
            [-23, -189],
          ],
          spins ? lime : lossColor,
          ink,
          4
        );
        band(c, 197, 9, ink, -1.4, -0.9);
        wedge(c, 197 * cos(-1.4), 197 * sin(-1.4), -2.95, 10, ink);
      });
      const h = 117 + 33 * (1 - loss);
      local(c, 0, 0, spins ? turn : 0, () => {
        flat(c, teeth(12, 117, h, 0.435, 0.018), loss >= 2 / 3 ? lossColor : lime, leaf, 6, ink, 3);
        band(c, 109, 5, leaf);
        circle(c, 0, 0, 95, leaf, ink, 3);
        hub(c, 92, 6, cream);
        poly(
          c,
          [
            [-16, -97],
            [16, -97],
            [0, -min(135, h - 3)],
          ],
          ink
        );
        if (excess && h > 128)
          for (let i = -2; i <= 2; i++)
            local(c, 0, 0, (i * TAU) / 12 - (s.tilt < 0 ? -1 : 1) * 0.09, () => {
              line(c, 124, -2, h, -2, lossColor, 9);
            });
      });
      circle(c, 0, 0, 73, ink);
      label(c, 'Power', 0, -22, 25, lilac);
      label(c, s.drive + '%', 0, 16, 38, color);
      if (excess && s.attempt && t > 0.1 && t < 0.82) {
        for (let i = 0; i < 23; i++) {
          let f = (t * 2.2 + i * 0.23) % 1;
          local(c, 0, 0, (i - 12) * 0.28 - f * 0.6, () =>
            local(c, 119 + 93 * f, 0, -i - f * 12, () => {
              poly(
                c,
                [
                  [-10, 7],
                  [-1, -8],
                  [9, 3],
                ],
                i % 2 ? lossColor : cream,
                ink,
                2
              );
            })
          );
        }
      }
      band(c, 243, 18, shade, start, end);
      band(c, 243, 14, lilac, start, angle);
      band(c, 266, 10, side, start, end);
      if (cap >= load) band(c, 266, 14, lime, power(load) - 0.014, power(cap) + 0.014);
      if (cap < 100) band(c, 266, 11, lossColor, power(max(cap, 20)) + 0.015, end);
      for (let v = 20; v <= 100; v += 10) {
        const a = power(v);
        line(c, 231 * cos(a), 231 * sin(a), 253 * cos(a), 253 * sin(a), paper, 2.4);
      }
      grip(c, 242 * cos(angle), 242 * sin(angle), 'turn', 32);
      label(c, 'Grip limit ' + cap + '%', 0, 264, 29, color);
    });
    wheelCut(c, s, p, t);
    c.restore();
  },
};

// In each direction either a vertex or an opposite circular arc supports the tool.
const R = 1 / sqrt(3);
function support(a) {
  let da = abs(a - (TAU / 3) * round(a / (TAU / 3)));
  return da <= Math.PI / 6 ? R * cos(da) : 1 - R * cos(Math.PI / 3 - da);
}
function origin(a) {
  return [0.5 - support(a), 0.5 - support(a - Math.PI * 0.5)];
}
function locus(a) {
  let [x, y] = origin(a);
  return [x + R * cos(a), y + R * sin(a)];
}
const corners = Array.from(
  {
    length: 720,
  },
  (_, i) => locus((TAU * i) / 720)
);
// The tightest clearance is slightly OFF the diagonal. For every point inside
// the sharp peg solve (r-a)^2+(r-b)^2=r^2 for the larger root, then maximize.

let priorWidth = -1,
  measured;
function clearance(w) {
  if (w === priorWidth) return measured;
  priorWidth = w;
  let radius = 0,
    point;
  for (let i = 0; i <= 1440; i++) {
    let [x, y] = locus(((Math.PI / 4) * i) / 1440),
      a = w / 2 - 20 * x,
      b = w / 2 - 20 * y;
    if (a < 0 || b < 0) continue;
    let r = a + b + Math.sqrt(2 * a * b);
    if (r > radius) {
      radius = r;
      point = [x, y];
    }
  }
  measured = {
    radii: [radius, (w / 2 - 20 * R * Math.SQRT1_2) / (1 - Math.SQRT1_2)],
    point,
  };
  return measured;
}
const radiusMin = (s) => clearance(s.width).radii[s.guide];
const allowedCut = (s) => [8, 0.4, 0.1][trial(s)];
const targetWidth = (s) => [19.3, 19.6, 19.9][trial(s)];
const drillGoal = (s) =>
  pegState(s) &&
  s.rounding - radiusMin(s) <= allowedCut(s) + 1e-8 &&
  s.width >= targetWidth(s) - 1e-8;
function drillLive(s) {
  const lim = (Math.ceil(10 * radiusMin(s)) / 10).toFixed(1),
    shape = s.guide ? 'round' : 'near-square';
  return pegState(s)
    ? 'All four peg corners clear the ' + shape + ' opening.'
    : 'At this width, the peg needs a corner setting of at least ' +
        lim +
        ' mm to clear the ' +
        shape +
        ' opening.';
}
const drillGame = {
  init(s) {
    Object.assign(s, {
      width: [19.86, 19.72, 19.92][trial(s)],
      rounding: [0, 3, 4][trial(s)],
      guide: trial(s) === 1 ? 1 : 0,
      bit: -0.46,
      dropped: false,
    });
    resetTrial(s);
  },
  goal(s) {
    if (!trial(s)) return 'Round the corners until the peg passes through.';
    let w = targetWidth(s),
      cut = allowedCut(s);
    return 'Fit a peg at least ' + w + ' mm wide, within ' + cut + ' mm of the minimum radius.';
  },
  status(s, t) {
    if (s.dragging === 'spin')
      return s.guide
        ? 'The center stays fixed and the tip traces a circle.'
        : 'The floating center keeps the tip near each square edge.';
    if (s.dragging === 'carry') return 'Drop the peg at the center of the hole.';
    if (!s.attempt) {
      if (s.challenge !== false && trial(s) && s.width < targetWidth(s) - 1e-8)
        return 'Set the peg width to at least ' + targetWidth(s) + ' mm.';
      if (!pegState(s)) return 'The corners catch. Drag the right handle down.';
      if (s.challenge !== false && !drillGoal(s))
        return 'It fits but removes too much material. Reduce the radius.';
      return 'The corners clear. Drop the peg into the hole to check.';
    }
    if (t < 0.66) return 'Checking the corner clearance.';
    if (!pegState(s)) return 'The corners hit. Increase the rounding radius.';
    if (s.challenge !== false && s.width < targetWidth(s) - 1e-8)
      return 'It fits, but the peg is too narrow. Try a wider peg.';
    if (s.challenge !== false && !drillGoal(s))
      return 'It fits, but too much was removed. Reduce the radius.';
    return 'It fits. Changing the spindle changes the required radius.';
  },
  won(s, t) {
    return !!s.attempt && t >= 0.66 && drillGoal(s);
  },
  run(s) {
    s.dropped = false;
    return launch(s);
  },
  change: resetTrial,
  action(s) {
    return 'Test peg';
  },
  pointer(s, x, y, t, kind, previewT = t) {
    const free = s.challenge === false,
      phase = free ? previewT : s.attempt ? t : 0;
    const wasSpinning = s.dragging === 'spin';
    if (kind === 'up' && s.dragging === 'carry') {
      movePeg(s, x, y);
      if (near(s.px, s.py, 319, 320, 201)) {
        if (free) {
          s.dropped = false;
          return {
            ...resetTrial(s),
            seek: 0.69,
          };
        }
        s.dropped = true;
        return launch(s);
      }
      return resetTrial(s);
    }
    const key = () => {
      if (near(x, y, 935, 136 + 39 * s.rounding, 62) || (abs(x - 935) < 46 && y > 122 && y < 426))
        return 'corner';
      if (
        near(x, y, 647 + (s.width - 19.3) * 425, 569, 62) ||
        (x > 625 && x < 958 && abs(y - 569) < 53)
      )
        return 'width';
      if (near(x, y, 74, 320, 58)) return 'spin';
      const P = pegPose(
        {
          ...s,
          attempt: phase > 0,
          dropped: !free && s.attempt && s.dropped,
        },
        phase
      );
      const stick = (x0, y0, k) => {
        s.px = s.startX = x0;
        s.py = s.startY = y0;
        s.size0 = s.pegSize = k;
        return 'carry';
      };
      if (P.scale > 0.31 && max(abs(x - P.x), abs(y - P.y)) < 0.5 * P.size * P.scale)
        return stick(P.x, P.y, P.size * P.scale);
      if (max(abs(x - 758), abs(y - 267)) < 131) return stick(758, 267, 223);
      if (near(x, y, 319, 320, 244)) return 'spin';
      return '';
    };
    const cmd = gripGesture(s, x, y, t, kind, key, (k) => {
      if (k === 'corner') s.rounding = clamp(round((s.hr + (y - s.grabY) / 39) * 10) / 10, 0, 7);
      if (k === 'width')
        s.width = clamp(round((s.hw + (x - s.grabX) / 425) * 50) / 50, 19.3, 19.98);
      if (k === 'carry') movePeg(s, x, y);
      if (k === 'spin' && !near(x, y, 319, 320, 40)) {
        const now = atan2(y - 320, x - 319);
        s.bit += atan2(sin(now - s.prevAngle), cos(now - s.prevAngle));
        s.prevAngle = now;
      }
    });
    if (kind === 'down' && cmd) {
      if (s.dragging === 'corner' && abs(y - 136 - 39 * s.rounding) > 51)
        s.rounding = clamp(round(((y - 136) * 10) / 39) / 10, 0, 7);
      if (s.dragging === 'width' && abs(x - 647 - (s.width - 19.3) * 425) > 51)
        s.width = clamp(round((19.3 + (x - 647) / 425) * 50) / 50, 19.3, 19.98);
      if (s.dragging === 'spin') s.bit = bitAngle(s, phase);
      s.hr = s.rounding;
      s.hw = s.width;
      s.prevAngle = atan2(y - 320, x - 319);
      s.dropped = false;
    }
    if (free && kind === 'up' && wasSpinning)
      return {
        ...cmd,
        seek: 0,
      };
    return cmd;
  },
};
function bitAngle(s, t) {
  return (s.bit ?? -0.46) + TAU * clamp(t / 0.395);
}
function movePeg(s, x, y) {
  const X = s.startX + x - s.grabX,
    Y = s.startY + y - s.grabY;
  const d = Math.hypot(X - 319, Y - 320),
    delta = Math.hypot(X - s.startX, Y - s.startY);
  const k = mix(s.size0, 223 + 156 * clamp(1 - d / 355), clamp(delta / 126));
  const m = k / 2 + 13;
  s.pegSize = k;
  s.px = clamp(X, m, 1000 - m);
  s.py = clamp(Y, m, 650 - m);
}
function pegPose(s, t) {
  if (s.dragging === 'carry')
    return {
      x: s.px,
      y: s.py,
      size: s.pegSize,
      scale: 1,
    };
  const dropped = s.attempt && s.dropped,
    ok = pegState(s),
    u = s.attempt ? fade(t, dropped ? 0 : 0.33, dropped ? 0.17 : 0.56) : 0;
  const land = dropped ? 0.17 : 0.56,
    rest = s.attempt ? clamp((t - land) / 0.41) : 0;
  const spring = !ok && rest > 0 ? abs(sin(TAU * rest)) * (1 - rest) : 0;
  const through = ok && s.attempt ? fade(t, land + 0.03, land + 0.32) : 0;
  return {
    x: mix(dropped ? s.px : 758, 319, u),
    y: mix(dropped ? s.py : 267, 320, u) - 36 * spring + 48 * through,
    size: mix(dropped ? s.pegSize : 223, 425, u),
    scale: 1 - 0.88 * through + 0.09 * spring,
    through,
    spring,
  };
}
function boundary(c, size, fixed, fill, stroke, w) {
  if (fixed) circle(c, 0, 0, size * R, fill, stroke, w);
  else face(c, path(corners.map(([x, y]) => [size * x, size * y])), fill, stroke, w);
}
function pegState(s) {
  return s.rounding >= radiusMin(s);
}
function drawBit(c, a, k, guide) {
  const [x, y] = guide ? [0, 0] : origin(a),
    rad = k * R;
  local(c, k * x, k * y, a, () => {
    const p = new Path2D();
    for (let i = 0; i < 3; i++) {
      const q = (i * TAU) / 3;
      p.arc(rad * cos(q), rad * sin(q), k, q + Math.PI - Math.PI / 6, q + Math.PI + Math.PI / 6);
    }
    p.closePath();
    flat(c, p, cream, violet, 8, ink, 3);
    c.save();
    c.clip(p);
    for (let i = 0; i < 3; i++)
      local(c, 0, 0, (i * TAU) / 3, () => {
        const f = new Path2D();
        f.moveTo(rad + 2, 0);
        f.bezierCurveTo(rad * 0.72, -rad * 0.17, rad * 0.33, -rad * 0.17, rad * 0.11, -rad * 0.64);
        f.lineTo(rad * 0.48, -rad * 0.7);
        f.quadraticCurveTo(rad * 0.35, -rad * 0.34, rad * 1.12, -rad * 0.2);
        f.closePath();
        face(c, f, side, ink, 3);
        const lip = new Path2D();
        lip.moveTo(rad + 3, -5);
        lip.bezierCurveTo(rad * 0.72, -rad * 0.18, rad * 0.35, -rad * 0.2, rad * 0.17, -rad * 0.62);
        lip.lineTo(rad * 0.13, -rad * 0.62);
        lip.quadraticCurveTo(rad * 0.39, -rad * 0.09, rad + 4, 6);
        lip.closePath();
        face(c, lip, lilac);
        poly(
          c,
          [
            [rad * 0.68, 0],
            [rad, 0],
            [rad * 0.96, rad * 0.18],
            [rad * 0.68, rad * 0.18],
          ],
          lime,
          ink,
          3
        );
        local(c, rad * 0.8, rad * 0.09, 0, () => hub(c, 9, 6, side));
        const flute = new Path2D();
        flute.moveTo(rad * 0.23, rad * 0.08);
        flute.quadraticCurveTo(rad * 0.39, rad * 0.05, rad * 0.57, rad * 0.18);
        flute.lineTo(rad * 0.47, rad * 0.29);
        flute.closePath();
        face(c, flute, violet);
      });
    c.restore();
    circle(c, 0, 0, 76, lilac, ink, 4);
    circle(c, 0, 0, 61, ink);
  });
  if (!guide) {
    const track = path(
      Array.from(
        {
          length: 160,
        },
        (_, i) => origin((TAU * i) / 480).map((v) => v * k)
      )
    );
    face(c, track, null, violet, 4);
  }
  const [vx, vy] = [k * (x + R * cos(a)), k * (y + R * sin(a))];
  line(c, k * x, k * y, vx, vy, ink, 3, [6, 7]);
  circle(c, k * x, k * y, 10, lime, ink, 3);
  circle(c, vx, vy, 11, lime, ink, 3);
}
function pegShape(c, k, s, handle = false) {
  const w = (k * s.width) / 20,
    r = (k * s.rounding) / 20,
    h = w / 2;
  rect(c, -h, 13 - h, w, w, r, leaf, ink, 3);
  rect(c, -h, -h, w, w, r, lime, ink, 3);
  rect(c, 12 - h, 12 - h, w - 24, w - 24, max(0, r - 12), null, leaf, 4);
  if (w > 100) {
    for (let i = 0; i < 4; i++)
      local(c, 0, 0, (i * TAU) / 4, () => {
        const a = 0.57 * h;
        poly(
          c,
          [
            [-a, -0.82 * h],
            [a, -0.82 * h],
            [0.67 * a, -0.48 * h],
            [-0.67 * a, -0.48 * h],
          ],
          leaf,
          ink,
          2
        );
        poly(
          c,
          [
            [-a, -0.82 * h],
            [a, -0.82 * h],
            [0.9 * a, -0.73 * h],
            [-0.9 * a, -0.73 * h],
          ],
          ink
        );
        line(c, -0.4 * a, -0.58 * h, 0.4 * a, -0.58 * h, lime, 3);
      });
  }
  circle(c, 0, 0, 0.25 * h, ink);
  circle(c, 0, 4, 0.2 * h, leaf);
  circle(c, 0, 0, 0.17 * h, side);
  if (handle) grip(c, 0, 0, 'xy', 32);
}
function pegContact(c, s, k, shock, handle) {
  const h = (k * s.width) / 40,
    r = (k * s.rounding) / 20;
  const z = h - r * (1 - Math.SQRT1_2);
  for (let i = 0; i < 4; i++)
    local(c, 0, 0, (i * TAU) / 4, () => {
      if (!s.guide && s.rounding > 1.8) {
        const [a, b] = clearance(s.width).point;
        signal(c, k * a, k * b, handle ? 10 : 15);
        if (abs(a - b) * k > (handle ? 23 : 36)) signal(c, k * b, k * a, handle ? 10 : 15);
      } else signal(c, z, z, handle ? 11 : 17);
      if (shock > 0)
        for (let j = 0; j < 3; j++)
          local(c, z, z, 0.33 + 0.48 * j, () => {
            line(c, 26, 0, 26 + 36 * shock, 0, ink, 10);
            line(c, 26, 0, 26 + 36 * shock, 0, lossColor, 6);
          });
    });
}
function pegStation(c, s, cleared) {
  const ok = pegState(s),
    color = ok ? lime : lossColor,
    lim = radiusMin(s);
  const y = 136 + s.rounding * 39,
    start = 647,
    X = start + (s.width - 19.3) * 425;
  label(c, 'Corner radius', 785, 49, 27, lilac);
  label(c, s.rounding.toFixed(1) + ' mm', 785, 94, 37);
  local(c, 758, 267, 0, () => {
    boundary(c, 223, s.guide, ink, lilac, 4);
    if (!cleared) {
      pegShape(c, 223, s, true);
      if (!ok) pegContact(c, s, 223, 0, true);
    }
    const r = (s.rounding * 223) / 20,
      h = (s.width * 223) / 40;
    if (!cleared && r > 3) {
      line(c, h - r, -h + r, h, -h + r, ink, 3);
      line(c, h - r, -h + r, h - r, -h, ink, 3);
      circle(c, h - r, -h + r, 5, ink);
    }
  });
  // The short crossbar is the exact minimum radius for the active spindle and width.
  line(c, 935, 136, 935, 409, ink, 20);
  line(c, 935, 136, 935, 409, side, 12);
  line(c, 935, 136 + 39 * lim, 935, 409, lime, 12);
  line(c, 916, 136 + 39 * lim, 954, 136 + 39 * lim, cream, 5);
  line(c, 896, y, 936, y, lilac, 3);
  grip(c, 935, y, 'y', 31);
  const left = Math.ceil(lim * 10) / 10;
  label(
    c,
    (ok ? 'Fits' : 'Blocked') + '  ·  ' + 'Min ' + left.toFixed(1) + ' mm',
    788,
    451,
    28,
    color
  );
  label(c, 'Width ' + s.width.toFixed(2) + ' mm', 790, 513, 29);
  line(c, start, 569, 936, 569, ink, 19);
  line(c, start, 569, 936, 569, side, 11);
  line(c, start, 569, X, 569, lilac, 11);
  for (let j = 0; j <= 34; j += 2) {
    const x = start + 8.5 * j;
    line(c, x, 560, x, 578, paper, j % 10 === 0 ? 3 : 1.6);
  }
  grip(c, X, 569, 'x', 30);
}
const drill = {
  id: 100,
  category: 'geometry',
  duration: 3.2,
  game: drillGame,
  title: 'Square-hole drill',
  question: 'Why can a smaller square peg still get stuck?',
  hint: 'Drag the right handle down to round the peg, then drop it into the hole.',
  explain:
    'A 20 mm Reuleaux triangle with a floating center traces a nearly square opening. The uncut corners stop a sharp-cornered peg. Fixing the center produces a circle. The minimum setting rounds up to a 0.1 mm increment. The cut allowance uses the unrounded limit. Cutter thickness and machining tolerances are ignored.',
  source: [
    'Mathematical Etudes · Drilling square holes',
    'https://en.etudes.ru/etudes/drilling-square-holes/',
  ],
  controls: [
    {
      id: 'rounding',
      label: 'Corner radius',
      min: 0,
      max: 7,
      step: 0.1,
      value: 0,
      unit: 'mm',
    },
    {
      id: 'width',
      label: 'Peg width',
      min: 19.3,
      max: 19.98,
      step: 0.02,
      value: 19.86,
      unit: 'mm',
    },
    {
      id: 'guide',
      label: 'Spindle',
      options: ['Floating', 'Fixed'],
      value: 0,
    },
  ],
  metrics(s, t) {
    return [
      ['Bore width', (s.guide ? 23.09 : 20) + ' mm'],
      ['Min. setting', (Math.ceil(10 * radiusMin(s)) / 10).toFixed(1) + ' mm'],
    ];
  },
  live: drillLive,
  draw(c, s, t) {
    const carry = s.dragging === 'carry',
      ok = pegState(s),
      P = pegPose(s, t);
    const x = 319,
      y = 320,
      k = 425,
      dropped = s.attempt && s.dropped;
    const bit = !carry && !dropped && (!s.attempt || t < 0.395);
    c.save();
    c.lineJoin = 'round';
    local(c, x, y, 0, () => {
      const plate = path([
        [-231, -269],
        [231, -269],
        [269, -231],
        [269, 231],
        [231, 269],
        [-231, 269],
        [-269, 231],
        [-269, -231],
      ]);
      flat(c, plate, lilac, side, 16, ink, 3);
      for (let i = 0; i < 4; i++)
        local(c, 0, 0, (i * TAU) / 4, () =>
          local(c, 230, 230, 0, () => {
            circle(c, 0, 0, 15, side);
            hub(c, 10, 6, ink);
          })
        );
      boundary(c, k, s.guide, side, ink, 4);
      const opening = s.guide ? circlePath(k * R) : path(corners.map(([a, b]) => [a * k, b * k]));
      c.save();
      c.clip(opening);
      local(c, 0, 16, 0, () => boundary(c, k, s.guide, ink, null));
      if (bit) {
        const a = bitAngle(s, s.attempt ? t : 0);
        c.globalAlpha = s.attempt ? 1 - fade(t, 0.326, 0.395) : 1;
        drawBit(c, a, k, s.guide);
        for (let i = 0; i < 3; i++) {
          let trail = new Path2D();
          for (let j = 0; j <= 48; j++) {
            const b = a + (i * TAU) / 3 + 0.92 * (j / 48 - 1);
            const [u, v] = s.guide ? [R * cos(b), R * sin(b)] : locus(b);
            if (j) trail.lineTo(k * u, k * v);
            else trail.moveTo(k * u, k * v);
          }
          face(c, trail, null, lime, 12);
        }
      }
      c.restore();
      if (carry) {
        const hit = near(P.x, P.y, x, y, 201);
        boundary(c, k, s.guide, null, hit ? lime : cream, 9);
        line(c, -68, 0, 68, 0, cream, 3);
        line(c, 0, -68, 0, 68, cream, 3);
      }
      if (ok && P.through > 0) {
        boundary(c, k, s.guide, null, lime, 7);
        for (let j = 0; j < 3; j++)
          boundary(c, k * (1 - 0.3 * (j + P.through)), s.guide, null, j ? side : violet, 5);
      }
    });
    pegStation(c, s, carry || (s.attempt && !dropped && t > 0.33 && t < 0.46));
    if (carry || (s.attempt && (dropped || t > 0.33))) {
      local(c, P.x, P.y, 0, () => {
        c.globalAlpha = 1 - (P.through || 0);
        if (P.scale > 0.18) pegShape(c, P.size * P.scale, s, P.scale > 0.32);
        if (!ok && !carry && P.size > 424) pegContact(c, s, P.size, P.spring, false);
      });
      if (P.through > 0.52)
        local(c, x, y, 0, () => {
          const z = fade(P.through, 0.52, 1);
          circle(c, 0, 0, 66 * z, lime, ink, 5);
          c.lineCap = 'round';
          line(c, -30 * z, 0, -9 * z, 23 * z, ink, 12 * z);
          line(c, -9 * z, 23 * z, 33 * z, -22 * z, ink, 12 * z);
        });
    }
    grip(c, 74, 320, 'turn', 30);
    c.restore();
  },
};
function circlePath(r) {
  let p = new Path2D();
  p.arc(0, 0, r, 0, TAU);
  return p;
}

// Turnout in plan. Drawing units, paired with a perpendicular and a longitudinal cutaway.
const transport = (s) => [1, 0, 1][trial(s)],
  flangeMin = (s) => [12, 16, 19][trial(s)];
const supportedLength = (s) => [63, 58, 53][trial(s)],
  slope = 520 / 1050,
  crossSin = Math.sin(Math.atan(slope));
const tooNarrow = (s) => s.gap < s.flange + 4,
  tooLong = (s) => s.gap / crossSin > supportedLength(s);
const suitable = (s) => !tooNarrow(s) && !tooLong(s);
const junction = 375 + (46 * (1 + Math.hypot(1, slope))) / slope;
function railPath(x, b) {
  return 319 - (b ? slope * (x < 270 ? 0 : x < 480 ? (x - 270) ** 2 / 420 : x - 375) : 0);
}
function trainState(s, t) {
  const x0 = 104,
    x1 = 836,
    at = junction - 58 - (tooNarrow(s) ? s.gap * 1.1 : 0),
    hit = (at - x0) / (x1 - x0);
  const u = s.attempt ? clamp(t) : 0,
    held = !suitable(s) && u >= hit;
  const x = held ? at : x0 + (x1 - x0) * u;
  const a = s.route ? -Math.atan(clamp((x - 270) / 210) * slope) : 0;
  const q = held ? clamp((u - hit) / 0.14) : 0;
  return {
    x,
    y: railPath(x, s.route),
    a,
    held,
    q,
    hit,
  };
}
function frogLive(s) {
  const minWidth = s.flange + 4,
    maxWidth = Math.floor(crossSin * supportedLength(s)),
    dest = s.route ? 'B' : 'A';
  if (minWidth > maxWidth)
    return (
      'This flange needs a wider gap than the rail allows. Reduce it to ' +
      (maxWidth - 4) +
      ' or less.'
    );
  if (tooNarrow(s)) return 'The flange catches the rail. Open the gap to ' + minWidth + '.';
  if (tooLong(s)) return 'The wheel loses support. Narrow the gap to ' + maxWidth + '.';
  return (
    'Between ' + minWidth + ' and ' + maxWidth + ', the wheels can pass through to ' + dest + '.'
  );
}
const frogGame = {
  init(s) {
    let n = trial(s);
    Object.assign(s, {
      flange: flangeMin(s),
      gap: [8, 30, 17][n],
      route: 1 - transport(s),
    });
    resetTrial(s);
  },
  goal(s) {
    let branch = transport(s) ? 'B' : 'A',
      w = flangeMin(s);
    return 'Move a wheel with a flange at least ' + w + ' units wide to track ' + branch + '.';
  },
  action(s) {
    return 'Dispatch train';
  },
  status(s, t) {
    let { held } = trainState(s, t);
    if (held && tooNarrow(s)) return 'The flange caught. Leave two units of clearance per side.';
    if (held) return 'The unsupported span is too long. Narrow the gap.';
    if (!s.attempt) {
      if (s.flange + 4 > Math.floor(crossSin * supportedLength(s)))
        return 'No gap works with this flange. Narrow the flange first.';
      if (tooNarrow(s)) return 'The flange will catch. Widen the gap or narrow the flange.';
      if (tooLong(s)) return 'The wheel will lose support. Reduce the gap.';
      if (s.challenge !== false && s.route !== transport(s))
        return 'The wheels can cross, but the route is wrong. Move the switch.';
      if (s.challenge !== false && s.flange < flangeMin(s))
        return 'The wheels can cross, but the flange is thinner than required.';
      return 'The route is clear. Send the wheels through.';
    }
    if (t < 0.93) return 'Watch the lime flange as it reaches the crossing.';
    if (s.challenge !== false && s.route !== transport(s))
      return 'Wrong track. Move the switch lever at the left.';
    if (s.challenge !== false && s.flange < flangeMin(s))
      return 'The flange is too thin. Try the requested width.';
    return 'The wheels cleared the crossing and reached the target.';
  },
  won(s, t) {
    return (
      !!s.attempt &&
      t >= 0.93 &&
      s.route === transport(s) &&
      s.flange >= flangeMin(s) &&
      suitable(s)
    );
  },
  run: launch,
  change: resetTrial,
  pointer(s, x, y, t, kind, phase = 0) {
    if (kind === 'cancel') {
      delete s.hold;
      return;
    }
    if (kind === 'down') {
      let part;
      const train = trainState(
        {
          ...s,
          attempt: !s.challenge || s.attempt,
        },
        s.challenge ? t : phase
      );
      if (y > 417 && x < 527) part = y < 523 ? 'flange' : 'gap';
      else if (y > 417 && x >= 527) part = 'gap';
      else if (x < 240 && y < 226) part = 'switch';
      else if (x > 890 && y < 393) part = y < 195 ? 'B' : 'A';
      else if (!s.challenge && Math.abs(x - train.x) < 116 && Math.abs(y - train.y) < 95)
        part = 'train';
      else if (x > 425 && x < 680 && y > 213 && y <= 417) part = 'gap';
      else if (
        !s.challenge &&
        Math.min(Math.abs(y - railPath(x, 0)), Math.abs(y - railPath(x, 1))) < 66
      )
        part = 'place';
      if (!part) return;
      s.hold = {
        part,
        x,
        y,
        gap: s.gap,
        flange: s.flange,
        route: s.route,
        trainX: train.x,
      };
    }
    const h = s.hold;
    if (!h) return;
    const dx = x - h.x,
      dy = y - h.y,
      dragged = Math.hypot(dx, dy) > 6;
    if (kind === 'up') delete s.hold;
    if (h.part === 'train' || h.part === 'place') {
      const sx = clamp(h.part === 'place' ? x : h.trainX + dx, 104, 836);
      // Move along the selected route. Only the lever and destinations can switch rails.
      return {
        seek: (sx - 104) / 732,
      };
    }
    if (h.part === 'switch') {
      if (dragged) s.route = +(y < 138);
      else if (kind === 'up') s.route = 1 - h.route;
    }
    if (h.part === 'A' || h.part === 'B') s.route = +(h.part === 'B');
    if (h.part === 'gap')
      s.gap = clamp(
        h.gap + round((dx * (h.x < 210 || (h.x > 530 && h.x < 765) ? -1 : 1)) / 5.8),
        4,
        32
      );
    if (h.part === 'flange')
      s.flange = clamp(h.flange + round((dx * (h.x < 210 ? -1 : 1)) / 5.8), 10, 20);
    return resetTrial(s);
  },
};
function drawJunction(c, s, t) {
  const { x, y, a, held, q } = trainState(s, t),
    clear = suitable(s),
    jam = tooNarrow(s),
    dest = s.route ? 'B' : 'A';
  const coral = lossColor,
    dim = '#715599',
    steel = '#AE89E0',
    warn = clear ? lime : coral;
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  // Each route is drawn in plan, with rails displaced along the normal.
  const track = (b, off, from = 23, to = 967) =>
    path(
      Array.from(
        {
          length: 65,
        },
        (_, j) => {
          const u = mix(from, to, j / 64),
            ang = b ? -Math.atan(clamp((u - 270) / 210) * slope) : 0;
          return [u - off * sin(ang), railPath(u, b) + off * cos(ang)];
        }
      ),
      false
    );
  for (const b of [1, 0]) {
    let low = b ? 287 : 43;
    for (let i = low; i <= 940; i += 41) {
      const ang = b ? -Math.atan(clamp((i - 270) / 210) * slope) : 0;
      local(c, i, railPath(i, b), ang, () => {
        rect(c, -9, -65, 18, 130, 2, '#49345F', ink, 2);
        for (const d of [-1, 1]) circle(c, 0, d * 57, 2.5, lilac);
      });
    }
  }
  for (const b of [1 - s.route, s.route]) {
    const sel = b === s.route;
    face(c, track(b, 0, b ? 249 : 24, 927), null, sel ? '#b8fa1826' : '#21173077', 64);
    for (const sign of [-1, 1]) {
      const off = sign * 46,
        rail = track(b, off, b ? 240 : 17, b ? 927 : 976);
      c.save();
      if (b ? sign === 1 : sign === -1) {
        const hole = new Path2D();
        hole.rect(0, 0, 1000, 650);
        const midY = 319 - 46;
        const half = (s.gap * 0.98) / crossSin;
        hole.rect(junction - half, midY - 50, 2 * half, 100);
        c.clip(hole, 'evenodd');
      }
      face(c, rail, null, ink, 20);
      face(c, rail, null, sel ? paper : dim, 13);
      face(c, rail, null, sel ? '#C0A8D6' : steel, 4);
      c.restore();
    }
  }
  // Movable point blades, selected route, and the train's travelled path.
  for (let n of [-1, 1]) {
    const dx = s.route ? 0 : 23,
      dy = s.route ? -25 : 0;
    const pts =
      n === -1
        ? [
            [223, 273 - dy],
            [359, 273],
            [444, 273],
          ]
        : [
            [223, 365 - dx],
            [337, 350],
            [464, 322],
          ];
    const p = path(pts, false);
    face(c, p, null, ink, 14);
    face(c, p, null, lilac, 9);
  }
  face(c, track(s.route, 0, 20, x), null, lime, 7);
  c.save();
  c.setLineDash([13, 12]);
  c.lineDashOffset = -t * 122;
  face(c, track(s.route, 0, x, 912), null, clear ? lime : lilac, 4);
  c.restore();
  for (const b of [0, 1]) {
    const Y = b ? 48 : 319,
      X = 940;
    const target = (s.challenge ? transport(s) : s.route) === b;
    circle(c, X, Y, 34, target ? lime : ink, target ? ink : lilac, 4);
    label(c, b ? 'B' : 'A', X, Y, 36, target ? ink : paper);
  }
  local(c, junction, 273, s.route ? -0.46 : 0, () => {
    c.save();
    c.setLineDash([6, 7]);
    circle(c, 0, 0, 33 + s.gap * 0.65, null, warn, 4);
    c.restore();
    line(c, -s.gap * 1.08, -18, -s.gap * 1.08, 18, warn, 5);
    line(c, s.gap * 1.08, -18, s.gap * 1.08, 18, warn, 5);
  });
  // A lever, connected to the blades by its linkage.
  const leverY = s.route ? 84 : 185;
  line(c, 165, 90, 165, 250, ink, 12);
  line(c, 165, 250, 220, 272, ink, 12);
  line(c, 165, leverY, 165, 250, steel, 6);
  line(c, 165, 250, 220, 272, steel, 6);
  rect(c, 130, 48, 70, 172, 34, ink, dim, 3);
  line(c, 165, 87, 165, 184, dim, 9);
  for (const b of [1, 0])
    label(c, b ? 'B' : 'A', 85, b ? 84 : 185, 35, b === s.route ? lime : lilac);
  grip(c, 165, leverY, 'y', 31);
  const fail = held && q > 0;
  const st = fail
    ? jam
      ? 'Caught'
      : 'Wheel drops'
    : clear
      ? dest + ' · Clear'
      : jam
        ? 'Too narrow'
        : 'Too wide';
  circle(c, 286, 61, 10, warn);
  label(c, st, 313, 61, 34, warn, 'left');
  label(c, 'Gap  ' + s.gap + '    ' + 'Flange  ' + s.flange, 273, 114, 25, paper, 'left');
  // Wheelsets, roof, flush windshield, livery and headlights.
  const shake = held && jam ? Math.sin(q * 17) * (1 - q) * 13 : 0;
  const fall = held && !jam ? fade(q, 0, 0.76) : 0;
  local(c, x + shake, y + fall * 14, a + fall * 0.21, () => {
    for (const wheel of [-54, 55]) {
      rect(c, wheel - 7, -42, 14, 84, 3, steel, ink, 3);
      for (const v of [-1, 1]) {
        rect(c, wheel - 21, v * 46 - 12, 42, 24, 6, ink, cream, 3);
        const r = (x / 4) % 16;
        for (let k = 0; k < 2; k++)
          line(
            c,
            wheel - 15 + r + 15 * k,
            v * 46 - 6,
            wheel - 15 + r + 15 * k,
            v * 46 + 6,
            steel,
            3
          );
        rect(
          c,
          wheel - 20,
          v * 36 - s.flange / 3,
          40,
          (s.flange * 2) / 3,
          3,
          held && wheel > 0 ? coral : lime
        );
      }
    }
    rect(c, -91, -40, 178, 84, 22, ink);
    rect(c, -88, -43, 175, 82, 21, cream, ink, 4);
    rect(c, -79, -35, 122, 66, 12, held ? coral : lime, ink, 3);
    rect(c, -64, -27, 65, 50, 7, paper, ink, 3);
    for (let i = -53; i < -5; i += 9) line(c, i, -17, i, 13, dim, 4);
    rect(c, 17, -27, 16, 50, 5, ink);
    rect(c, 44, -31, 24, 58, 10, ink);
    rect(c, 49, -25, 10, 44, 4, dim);
    line(c, 52, -21, 52, 4, '#e7d8ff', 3);
    for (const sign of [-1, 1]) circle(c, 76, sign * 18 - 2, 6, held ? coral : lime, ink, 2);
    if (fail)
      for (let j = 0; j < 5; j++) {
        const z = (j - 2) * 0.49;
        line(c, 89 + 6 * cos(z), 33 * sin(z), 89 + 30 * cos(z), 53 * sin(z), coral, 5);
      }
  });

  // Paired cutaways visually separate flange clearance from loss of tread support.
  line(c, 25, 407, 975, 407, dim, 2);
  line(c, 521, 430, 521, 629, dim, 2);
  const F = 5.8 * s.flange,
    G = 5.8 * s.gap,
    z = 240,
    H = jam ? clamp((s.flange + 4 - s.gap) / 6) * 32 : 0;
  label(c, 'Flange ' + s.flange, 28, 438, 25, cream, 'left');
  const bottom = 533;
  for (const n of [-1, 1]) {
    const X = n < 0 ? 22 : z + G,
      W = n < 0 ? z - G - 22 : 481 - z - G;
    rect(c, X, bottom, W, 49, 4, violet, ink, 3);
    rect(c, X, bottom, W, 15, 3, cream, ink, 2);
    line(c, z + n * G, bottom, z + n * G, bottom + 46, jam ? coral : lime, 5);
  }
  const tread = 526 - H;
  rect(c, z - 110, tread - 37, 220, 37, 8, lilac, ink, 3);
  rect(c, z - F, tread - 19, 2 * F, 63, 6, jam ? coral : lime, ink, 4);
  line(c, z - F + 4, tread - 9, z + F - 4, tread - 9, cream, 4);
  if (jam)
    for (const n of [-1, 1]) line(c, z + n * F, tread + 40, z + n * F, 565, coral, 3, [5, 6]);
  line(c, z + F, tread - 3, z + F + 43, 478, paper, 3);
  grip(c, z + F + 43, 478, 'x', 26);
  grip(c, z + G, 569, 'x', 26);
  label(c, 'Gap ' + s.gap, z, 619, 29, jam ? coral : paper);
  const mid = 767,
    half = (1.7 * s.gap) / crossSin;
  label(
    c,
    'Span ' + (s.gap / crossSin).toFixed(1) + ' / ' + supportedLength(s),
    mid,
    438,
    26,
    tooLong(s) ? coral : paper
  );
  for (const d of [-1, 1]) {
    const w = 206 - half;
    rect(c, d < 0 ? mid - 206 : mid + half, 569, w, 52, 4, violet, ink, 3);
    rect(c, d < 0 ? mid - 206 : mid + half, 569, w, 16, 4, cream, ink, 3);
  }
  const rad = (supportedLength(s) * 1.7) / 2;
  // Scaled cutaway, with the wheel at the throat as support runs out.
  const sideX = mid + (held ? 0 : s.attempt ? clamp((t - 0.55) * 630, -126, 126) : 0),
    edge = max(0, half - abs(sideX - mid));
  const dip = rad - sqrt(max(0, rad ** 2 - min(rad, edge) ** 2));
  const sideY = 569 - rad + (jam ? 0 : tooLong(s) ? (held ? fall : !s.attempt ? 1 : 0) * 66 : dip);
  local(c, sideX, sideY, x / 52, () => {
    circle(c, 0, 0, rad, tooLong(s) ? coral : lilac, ink, 4);
    circle(c, 0, 0, rad - 12, ink, paper, 2);
    for (let j = 0; j < 6; j++) {
      const b = (j * Math.PI) / 3;
      line(c, 0, 0, (rad - 15) * cos(b), (rad - 15) * sin(b), violet, 8);
    }
    circle(c, 0, 0, 16, cream, ink, 3);
    circle(c, 0, 0, 6, ink);
  });
  if (tooLong(s))
    for (const d of [-1, 1]) {
      const xx = mid + d * 177;
      line(c, xx, 482, xx, 541, coral, 5);
      for (let sign of [-1, 1]) line(c, xx, 541, xx + sign * 10, 526, coral, 5);
    }
  c.restore();
}
const frog = {
  id: 106,
  category: 'mechanics',
  duration: 3.4,
  game: frogGame,
  title: 'Railway turnout',
  question: 'Why leave a gap where the rails cross?',
  hint: 'Drag the train. Adjust the gap below to clear the crossing.',
  explain:
    'The wheel flange crosses a gap while the opposite check rail guides the axle. A wider gap increases the span across the oblique crossing. Dimensions are in drawing units. The clearance and span limits are for comparison only. The front and side sections are magnified. Loss of support is exaggerated.',
  source: [
    'UK MOD · Railway crossings',
    'https://assets.publishing.service.gov.uk/media/606444888fa8f515b28f4c53/MOD_UK_Rly_PW_DM_-_issue_5_final_v3.pdf#page=85',
  ],
  controls: [
    {
      id: 'route',
      label: 'Route',
      options: ['A · Main', 'B · Branch'],
      value: 0,
    },
    {
      id: 'gap',
      label: 'Gap width',
      min: 4,
      max: 32,
      step: 1,
      value: 8,
    },
    {
      id: 'flange',
      label: 'Flange width',
      min: 10,
      max: 20,
      step: 1,
      value: 12,
    },
  ],
  metrics(s, t) {
    const result = tooNarrow(s)
      ? 'Caught'
      : tooLong(s)
        ? 'Wheel drops'
        : s.route
          ? 'Clear to B'
          : 'Clear to A';
    return [
      ['Usable gap', s.flange + 4 + '–' + Math.floor(crossSin * supportedLength(s))],
      ['Crossing', result],
    ];
  },
  live: frogLive,
  draw: drawJunction,
  contact: trainState,
  passes: suitable,
  limits: (s) => [s.flange + 4, Math.floor(crossSin * supportedLength(s))],
};

// Output gear model. Offsets measured from the center of the next available gap.

// Use the same tooth flanks and bevels for contact calculations and rendering.
const toothWidth = 0.42,
  rootBevel = 0.008,
  playCache = new Map();
function gapAngle(r) {
  const a = (15 - 15 * toothWidth - 30 * rootBevel) * D,
    b = (15 - 15 * toothWidth) * D;
  const x = 160 * sin(a),
    y = 160 * cos(a),
    u = 210 * sin(b) - x,
    v = 210 * cos(b) - y;
  const h = x * u + y * v,
    k = u * u + v * v;
  const q = (sqrt(max(0, h * h + k * (r * r - 160 * 160))) - h) / k;
  return atan2(x + u * q, y + v * q) / D;
}
function pawlProfile(width) {
  if (playCache.has(width)) return playCache.get(width);
  const w = width / 2;
  const tip = [
    [-w, 54],
    [2 - w, 59],
    [w - 2, 59],
    [w, 54],
  ];
  function rotated(a) {
    return tip.map(([x, y]) => {
      const X = (231 + x) * cos(a) - 231 - y * sin(a),
        Y = 231 - (231 + x) * sin(a) - y * cos(a);
      return [Math.hypot(X, Y), atan2(X, Y) / D];
    });
  }
  let lo = -0.338,
    hi = 0;
  for (let k = 0; k < 26; k++) {
    const a = (lo + hi) / 2;
    if (rotated(a).every(([radius]) => radius >= 210)) lo = a;
    else hi = a;
  }
  const wait = lo;
  let lower = -15,
    upper = 15;
  // As the lever swings inward, its tip also shifts laterally. Include this
  // shift in the entry window, not just the clearance at the seated position.
  for (let i = 0; i <= 160; i++)
    for (let [r, q] of rotated(wait * (1 - i / 160))) {
      if (r > 210) continue;
      const half = gapAngle(r);
      lower = max(lower, q - half);
      upper = min(upper, q + half);
    }
  const play = gapAngle(Math.hypot(w, 177)) - atan2(w, 177) / D;
  const result = {
    lower,
    upper,
    play,
    wait,
  };
  playCache.set(width, result);
  return result;
}
function parkState(s, t) {
  const sign = s.direction ? -1 : 1,
    offset = s.offset * sign;
  const { lower, upper, play, wait } = pawlProfile(s.width);
  const direct = s.offset >= lower && s.offset <= upper,
    advance = direct ? 0 : offset < 0 ? -offset : 30 - offset;
  const seat = direct ? 0.08 : 0.23 + (0.3 * advance) / 30;
  const progress = s.attempt ? t : 0;
  const approach = direct ? 0 : advance * fade(progress, 0.17, seat),
    drop = fade(progress, seat, seat + 0.19);
  const takeup = (play - (direct ? offset : 0)) * fade(progress, seat + 0.19, seat + 0.39);
  const motion = approach + takeup;
  const arm = (direct ? -0.338 : mix(-0.338, wait, fade(progress, 0, 0.17))) * (1 - drop);
  return {
    angle: s.offset + sign * motion,
    motion,
    play,
    lower,
    upper,
    direct,
    arm,
    state: progress >= seat + 0.39 ? 3 : drop > 0 ? 2 : progress >= 0.17 ? 1 : 0,
  };
}
const targetTravel = (s) => [6, 3.5, 1.5][trial(s)];
function parkEnd(s) {
  return parkState(
    {
      ...s,
      attempt: true,
    },
    1
  );
}
// A few contacts miss the challenge by less than 0.005°. Never display a failed trial at the stated limit.
function parkReading(s, value) {
  const over = value > targetTravel(s) && Number(value.toFixed(2)) <= targetTravel(s);
  return value.toFixed(over ? 3 : 2) + '°';
}
function parkLive(s) {
  const p = parkEnd(s),
    value = parkReading(s, p.motion);
  return p.direct
    ? 'The pawl fits now and the gear turns another ' + value + ' before contact.'
    : 'A tooth blocks entry, so the gear travels ' +
        value +
        ' before the pawl locks in the next gap.';
}
const pawlGame = {
  init(s) {
    let n = trial(s);
    Object.assign(s, {
      offset: [-13, 11, -9][n],
      direction: n === 1 ? 1 : 0,
      width: [26, 24, 20][n],
    });
    resetTrial(s);
  },
  goal(s) {
    let v = targetTravel(s);
    return 'Limit gear rotation to ' + v + '° or less before it locks.';
  },
  status(s, t) {
    let p = parkState(s, t);
    if (!s.attempt) {
      const end = parkEnd(s);
      if (!end.direct) return 'A tooth blocks entry. Turn the gear to line up a gap.';
      if (s.challenge === false) return 'The pawl can enter now. Change the width to compare play.';
      if (end.motion > targetTravel(s))
        return 'The pawl fits, but there is too much play. Adjust its width or the starting angle.';
      return 'Travel is within the target. Drop the pawl.';
    }
    if (p.state === 1) return 'The pawl rests on a tooth until the next gap arrives.';
    if (p.state !== 3) return 'Watch the contact point in the enlarged view.';
    if (s.challenge === false) return 'The gear is locked. Try reversing the direction.';
    if (p.motion <= targetTravel(s)) return 'Locked within the target. Try the opposite direction.';
    if (!p.direct) return 'It had to wait for the next gap. Start closer to 0°.';
    return 'Widen the pawl, or start a little farther in the direction of rotation.';
  },
  action(s) {
    return 'Drop pawl';
  },
  run: launch,
  change: resetTrial,
  won(s, t) {
    let p = parkState(s, t);
    return !!s.attempt && p.state === 3 && p.motion <= targetTravel(s);
  },
  pointer(s, x, y, t, kind, previewT = t) {
    const q = atan2(y - 300, x - 290) / D,
      r = Math.hypot(x - 290, y - 300);
    const dx = x - 290,
      dy = y - 300,
      v = s.offset * 2.5 * D;
    const key = () => {
      if (
        near(x, y, 290 - 204 * sin(v), 300 + 204 * cos(v), 68) ||
        (dy > 126 && r > 174 && r < 232 && abs(dx) < 159)
      )
        return 'rim';
      if (near(x, y, 290, 300, 189)) return 'gear';
      if (
        near(x, y, 607 + 16 * s.width - 288, 474, 63) ||
        (abs(y - 474) < 45 && x >= 585 && x <= 948)
      )
        return 'width';
      if (near(x, y, 765, 223, 153)) return 'tip';
      return '';
    };
    const cmd = gripGesture(s, x, y, t, kind, key, (k) => {
      if (k === 'rim' || k === 'gear') {
        if (r < 43) return;
        const sensitivity = k === 'rim' ? 2.5 : 1;
        s.angleFloat = clamp(
          s.angleFloat + (((q - s.lastAngle + 540) % 360) - 180) / sensitivity,
          -15,
          15
        );
        s.offset = round(s.angleFloat * 2) / 2;
        s.lastAngle = q;
      } else {
        s.width = clamp(
          round(s.initialWidth + (s.hand * (x - s.grabX)) / (k === 'tip' ? 9 : 16)),
          18,
          38
        );
      }
    });
    if (kind === 'down' && cmd) {
      s.lastAngle = q;
      s.hand = s.dragging === 'tip' && x < 765 ? -1 : 1;
      if (s.dragging === 'width' && abs(x - 607 - (s.width - 18) * 16) > 45)
        s.width = clamp(round(18 + (x - 607) / 16), 18, 38);
      if (s.dragging === 'rim' && !near(x, y, 290 - 204 * sin(v), 300 + 204 * cos(v), 53))
        s.offset = clamp(round(((q - 90) * 2) / 2.5) / 2, -15, 15);
      s.angleFloat = s.offset;
      s.initialWidth = s.width;
    }
    return cmd;
  },
};
const parkLabels = ['Released', 'Waiting', 'Seating', 'Locked'];
function parkingGear(c, s, p, prediction) {
  const a = p.angle * D;
  local(c, 377, 376, 0, () => {
    const profile = teeth(12, 160, 210, toothWidth, rootBevel, TAU / 24);
    local(c, 0, 12, a, () => face(c, profile, side, ink, 4));
    local(c, 0, 5, a, () => face(c, profile, violet, ink, 2));
    local(c, 0, 0, a, () => {
      face(c, profile, lilac, ink, 3);
      for (let j = 0; j < 12; j++)
        local(c, 0, 0, (30 * j + 15) * D, () => {
          poly(
            c,
            [
              [162, -17],
              [205, -22],
              [208, -16],
              [165, -9],
            ],
            cream
          );
          poly(
            c,
            [
              [162, 17],
              [205, 22],
              [207, 16],
              [164, 11],
            ],
            violet
          );
        });
      circle(c, 0, 0, 151, violet, ink, 3);
      band(c, 147, 5, cream, -2.5, -1.1);
      for (let j = 0; j < 6; j++)
        local(c, 0, 0, (j * 60 + 15) * D, () => {
          let cut = new Path2D();
          cut.moveTo(90, -18);
          cut.quadraticCurveTo(129, -65, 132, -28);
          cut.lineTo(132, 28);
          cut.quadraticCurveTo(129, 65, 90, 18);
          cut.quadraticCurveTo(75, 0, 90, -18);
          cut.closePath();
          face(c, cut, side, lilac, 3);
          c.save();
          c.clip(cut);
          local(c, 0, 7, 0, () => face(c, cut, ink));
          c.restore();
        });
      poly(
        c,
        [
          [-14, -125],
          [14, -125],
          [0, -157],
        ],
        lime,
        ink,
        3
      );
      for (let j = -1; j <= 1; j++)
        local(c, 0, 0, (30 * j + 15) * D, () =>
          band(c, 203, 10, j === 0 ? cream : violet, -0.073, 0.073)
        );
    });
    const expected =
      s.challenge === false ? prediction.direct : prediction.motion <= targetTravel(s);
    circle(c, 0, 0, 90, lilac, ink, 4);
    circle(c, 0, 0, 79, ink);
    const measure = s.attempt ? p.motion : prediction.motion;
    label(c, s.attempt ? 'Travel' : 'Prediction', 0, -20, 28, lilac);
    label(c, parkReading(s, measure), 0, 19, 34, expected ? lime : lossColor);
    const sign = s.direction ? -1 : 1;
    const span = s.offset * 2.5 * D;
    arcArrow(
      c,
      239,
      sign > 0 ? -0.54 : Math.PI + 0.54,
      sign > 0 ? 0.54 : Math.PI - 0.54,
      cream,
      7,
      14
    );
    band(c, 243, 14, shade, 52.5 * D, 127.5 * D);
    band(c, 243, 7, lilac, 52.5 * D, 127.5 * D);
    band(
      c,
      243,
      12,
      lime,
      Math.PI / 2 + prediction.lower * 2.5 * D,
      Math.PI / 2 + prediction.upper * 2.5 * D
    );
    for (let j = -3; j <= 3; j++) {
      const a = 12.5 * j * D;
      line(c, -234 * sin(a), 234 * cos(a), -254 * sin(a), 254 * cos(a), paper, 3);
    }
    grip(c, -243 * sin(span), 243 * cos(span), 'turn', 36);
  });
}
function pawlLever(c, arm, lock, width) {
  // Anchored pivot and compressed spring.
  rect(c, 66, 91, 121, 120, 18, side, ink, 4);
  rect(c, 66, 81, 121, 119, 16, violet, ink, 4);
  for (const y of [106, 177]) local(c, 91, y, 0, () => hub(c, 10, 6, cream));
  const sy = 145 + Math.tan(arm) * 104 - 17;
  rect(c, 201, 36, 99, 17, 3, lilac, ink, 3);
  line(c, 250, 53, 250, sy, ink, 12);
  const coil = path(
    Array.from(
      {
        length: 11,
      },
      (_, i) => [250 + (i % 2 ? 20 : -20), 53 + (i * (sy - 53)) / 10]
    ),
    false
  );
  face(c, coil, null, cream, 4);
  local(c, 146, 145, arm, () => {
    const h = width / 2,
      l = 231 - h,
      r = 231 + h;
    const body = path([
      [-10, -31],
      [86, -22],
      [209, -24],
      [r - 5, -18],
      [r, -11],
      [r, 54],
      [r - 2, 59],
      [l + 2, 59],
      [l, 54],
      [l, 22],
      [90, 21],
      [-10, 31],
      [-25, 18],
      [-26, -17],
    ]);
    face(c, body, lime, ink, 3);
    poly(
      c,
      [
        [32, 15],
        [l, 12],
        [l, 21],
        [30, 26],
      ],
      leaf
    );
    poly(
      c,
      [
        [l + 1, 54],
        [l + 3, 59],
        [r - 3, 59],
        [r - 1, 54],
      ],
      lock ? cream : leaf
    );
    rect(c, 54, -9, 140, 17, 8, leaf, ink, 2);
    circle(c, 0, 0, 40, lime, ink, 3);
    circle(c, 0, 0, 29, ink);
    hub(c, 21, 6, cream);
    circle(c, 0, 0, 9, side);
  });
}
function rollCar(c, s, p, end) {
  const sign = s.direction ? -1 : 1,
    dx = sign * 12 * p.motion,
    goal = sign * 12 * end.motion;
  const ok = s.challenge === false ? end.direct : end.motion <= targetTravel(s);
  const color = ok ? lime : lossColor;
  local(c, 500, 618, 0, () => {
    line(c, -454, 0, 454, 0, ink, 16);
    line(c, -454, 0, 454, 0, lilac, 4);
    for (let i = -7; i <= 7; i++) line(c, i * 60, 0, i * 60, i ? 10 : 17, cream, i ? 3 : 5);
    if (s.challenge !== false) {
      const target = sign * 12 * targetTravel(s);
      line(c, 0, 0, target, 0, lime, 9);
      line(c, target, 0, target, 20, lime, 4);
    }
    const car = path([
      [-72, -47],
      [-48, -48],
      [-37, -69],
      [8, -69],
      [37, -50],
      [67, -45],
      [76, -33],
      [76, -16],
      [62, -12],
      [-70, -12],
      [-77, -22],
    ]);
    local(c, goal, 0, 0, () => ds(c, car, lilac, 3, [7, 5]));
    line(c, 0, 0, dx, 0, color, 6);
    line(c, goal, 0, goal, 17, color, 5);
    if (abs(goal) > 120) wedge(c, goal - 90 * sign, -35, sign < 0 ? Math.PI : 0, 10, color);
    local(c, dx, 0, 0, () => {
      face(c, car, p.state === 3 ? lime : cream, ink, 4);
      poly(
        c,
        [
          [-41, -49],
          [-33, -64],
          [-15, -64],
          [-14, -49],
        ],
        violet,
        ink,
        2
      );
      poly(
        c,
        [
          [-8, -64],
          [7, -64],
          [30, -49],
          [-8, -49],
        ],
        side,
        ink,
        2
      );
      poly(
        c,
        [
          [-72, -26],
          [73, -26],
          [71, -17],
          [-69, -17],
        ],
        leaf
      );
      rect(c, -3, -42, 14, 4, 2, ink);
      rect(c, 58, -41, 12, 8, 3, cream, ink, 2);
      rect(c, -74, -43, 11, 11, 2, lossColor, ink, 2);
      for (const x of [-48, 47])
        local(c, x, -18, dx / 18, () => {
          circle(c, 0, 0, 18, ink);
          circle(c, 0, 0, 12, lilac);
          line(c, 0, -11, 0, 11, side, 4);
          line(c, -11, 0, 11, 0, side, 4);
          circle(c, 0, 0, 4, ink);
        });
    });
  });
}
const pawl = {
  id: 108,
  category: 'mechanics',
  duration: 2.75,
  game: pawlGame,
  title: 'Parking pawl',
  question: 'Why can a car roll a little in Park?',
  hint: 'Turn the gear and adjust the pawl width to see how far the car rolls.',
  explain:
    'A spring pushes the pawl toward the gear. If a tooth is in the way, the gear can move until a gap arrives. After the small clearance is taken up, the pawl and pivot carry the load. A wider pawl leaves less play but fits fewer starting angles. The car exaggerates the rotation of this 12-tooth gear. It does not predict actual vehicle travel.',
  source: ['General Motors · US5630339A', 'https://patents.google.com/patent/US5630339A/en'],
  controls: [
    {
      id: 'offset',
      label: 'Starting angle',
      min: -15,
      max: 15,
      step: 0.5,
      value: -13,
      unit: '°',
    },
    {
      id: 'width',
      label: 'Pawl width',
      min: 18,
      max: 38,
      step: 1,
      value: 26,
    },
    {
      id: 'direction',
      label: 'Rotation',
      options: ['CW', 'CCW'],
      value: 0,
    },
  ],
  metrics(s, t) {
    const p = s.attempt ? parkState(s, t) : parkEnd(s);
    return [
      [s.attempt ? 'Gear travel' : 'Predicted travel', parkReading(s, p.motion)],
      [
        'Entry range',
        (Math.ceil(2 * p.lower) / 2).toFixed(1) +
          '° ~ ' +
          (Math.floor(2 * p.upper) / 2).toFixed(1) +
          '°',
      ],
    ];
  },
  live: parkLive,
  draw(c, s, t) {
    const p = parkState(s, t),
      end = parkEnd(s),
      lock = p.state === 3;
    const X = 146 + 232 * cos(p.arm) - 9 * sin(p.arm),
      Y = 145 + 232 * sin(p.arm) + 9 * cos(p.arm);
    c.save();
    c.lineJoin = 'round';
    local(c, 290, 300, 0, () => {
      c.scale(0.84, 0.84);
      c.translate(-377, -376);
      parkingGear(c, s, p, end);
      pawlLever(c, p.arm, lock, s.width);
      lead(c, X, Y, 943, 287, cream);
    });
    const delta = p.angle - 30 * round(p.angle / 30);
    const aligned = delta >= p.lower && delta <= p.upper;
    const state =
      p.state >= 2
        ? parkLabels[p.state]
        : aligned
          ? 'Clear to enter'
          : p.state === 1
            ? parkLabels[1]
            : 'Blocked by tooth';
    label(c, state, 765, 38, 31, lock || aligned ? lime : lossColor);
    local(c, 765, 225, 0, () => {
      const frame = circlePath(155),
        shaft = teeth(12, 432, 567, toothWidth, rootBevel, TAU / 24);
      face(c, frame, ink, side, 12);
      c.save();
      c.clip(frame);
      line(c, 0, -135, 0, 125, violet, 3, [8, 7]);
      local(c, 0, 567, delta * D, () => {
        face(c, shaft, lilac, cream, 4);
        for (let j = -1; j <= 1; j++)
          local(c, 0, 0, (30 * j + 15) * D, () => {
            band(c, 549, 14, violet, -Math.PI / 2 - 0.097, -Math.PI / 2 + 0.097);
          });
      });
      const l = 231 - s.width / 2,
        r = 231 + s.width / 2;
      const tip = path([
        [l, -96],
        [r, -96],
        [r, 54],
        [r - 2, 59],
        [l + 2, 59],
        [l, 54],
      ]);
      if (p.state < 2) {
        local(c, -231 * 2.7, -21 * 2.7, 0, () => {
          c.scale(2.7, 2.7);
          face(c, tip, null, ink, 3);
          ds(c, tip, aligned ? lime : lossColor, 1.6, [4, 3]);
        });
        if (!aligned) signal(c, 0, 43, 15);
        else wedge(c, 0, 35, Math.PI / 2, 14, lime);
      }
      local(c, -231 * 2.7, -21 * 2.7, p.arm, () => {
        c.scale(2.7, 2.7);
        face(c, tip, lime, ink, 1.3);
        poly(
          c,
          [
            [l, -90],
            [l + 4, -90],
            [l + 4, 56],
            [l + 2, 56],
            [l, 54],
          ],
          leaf
        );
        for (let i = -4; i <= 4; i++) line(c, l + 6, 15 + i * 8, r - 2, 10 + i * 8, leaf, 1.3);
      });
      if (lock) {
        const x = (s.direction ? 1 : -1) * s.width * 1.35;
        line(c, x, 60, x, 89, ink, 8);
        line(c, x, 60, x, 89, cream, 4);
        circle(c, x, 89, 9, cream, ink, 4);
        for (let i = -1; i <= 1; i++)
          local(c, x, 89, Math.PI / 2 + 0.8 * i, () => line(c, 13, 0, 26, 0, ink, 4));
      }
      c.restore();
      band(c, 155, 4, lilac);
    });
    label(c, 'Pawl width ' + s.width, 765, 421, 28);
    const Xw = 607 + 16 * (s.width - 18);
    line(c, 607, 474, 927, 474, ink, 16);
    line(c, 607, 474, 927, 474, side, 10);
    line(c, 607, 474, Xw, 474, lilac, 10);
    for (let i = 0; i <= 10; i++)
      line(c, 607 + 32 * i, 465, 607 + 32 * i, 483, paper, i % 5 ? 2 : 4);
    grip(c, Xw, 474, 'x', 31);
    rollCar(c, s, p, end);
    c.restore();
  },
};
export { wheel, drill, frog, pawl };
