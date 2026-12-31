import { line, circle, rect, clamp, mix } from '../js/canvas.js';
import {
  TAU,
  atan2,
  sin,
  cos,
  max,
  abs,
  sqrt,
  round,
  ink,
  paper,
  cream,
  lilac,
  violet,
  side,
  lime,
  leaf,
  lossColor,
  fade,
  face,
  path,
  local,
  trial,
  near,
  resetTrial,
  launch,
  grip,
  flat,
  poly,
  hub,
  label,
  signal,
  gripGesture,
  circlePath,
} from '../js/mechanics.js';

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
  short: 'SxHNXTpTnHE',
  playback: { seconds: 2.55 },
  previewAt: 0.16,
  presets: [
    {
      label: 'Sharp peg',
      settings: {
        rounding: 0,
        width: 19.86,
        guide: 0,
      },
    },
    {
      label: 'Rounded peg',
      settings: {
        rounding: 4,
        width: 19.86,
        guide: 0,
      },
    },
  ],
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

export default drill;
