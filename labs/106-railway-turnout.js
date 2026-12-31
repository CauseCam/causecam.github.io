import { line, circle, rect, clamp, mix } from '../js/canvas.js';
import {
  sin,
  cos,
  max,
  min,
  abs,
  sqrt,
  round,
  ink,
  paper,
  cream,
  lilac,
  violet,
  lime,
  lossColor,
  fade,
  face,
  path,
  local,
  trial,
  resetTrial,
  launch,
  grip,
  label,
} from '../js/mechanics.js';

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
  short: 'H1AWiMMmv-Y',
  playback: { seconds: 3.15 },
  previewAt: 0.44,
  presets: [
    {
      label: 'Caught',
      settings: {
        gap: 8,
      },
    },
    {
      label: 'Clear',
      settings: {
        gap: 25,
      },
    },
    {
      label: 'Drop',
      settings: {
        gap: 32,
      },
    },
  ],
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

export default frog;
