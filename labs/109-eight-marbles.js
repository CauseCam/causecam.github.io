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
  curve,
} from '../js/optics.js';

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
  short: 'X8R96QUvDAU',
  playback: { seconds: 5.4, loop: true },
  previewAt: 0.33,
  presets: [
    {
      label: 'Line',
      settings: {
        pen: 100,
        arm: 0,
        view: 2,
        trails: 2,
      },
    },
    {
      label: 'Ellipse',
      settings: {
        pen: 53,
        arm: 0,
        view: 2,
        trails: 2,
      },
    },
    {
      label: 'Circle',
      settings: {
        pen: 0,
        arm: 0,
        view: 2,
        trails: 2,
      },
    },
  ],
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

export default tusi;
