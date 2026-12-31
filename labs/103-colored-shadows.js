import { line, circle, rect, text, clamp, grip } from '../js/canvas.js';
const PI = Math.PI,
  TAU = 2 * PI,
  cream = '#FFF8F1',
  plum = '#302441',
  dark = '#1b132a';
const lamps = ['#ff655f', '#5ce59a', '#739eff'],
  bits = [4, 2, 1];
const names = ['Red', 'Green', 'Blue'];
const hue = ['Black', 'Blue', 'Green', 'Cyan', 'Red', 'Magenta', 'Yellow', 'White'];
const palette = [
  '#171328',
  '#3263ff',
  '#24c968',
  '#19dadb',
  '#ff3938',
  '#ed3ee9',
  '#ffe026',
  '#fffdf3',
];
const screenY = 312,
  sourceY = 550,
  middle = 180,
  scale = 1.36,
  keyScale = 1.3;
const norm = (v) => Math.round(v * 10) / 10;
const px = (x) => 500 + x * scale;
const profile = [
  [-8, -9],
  [8, -9],
  [8, 20],
  [24, 20],
  [24, 30],
  [16, 30],
  [16, 38],
  [24, 38],
  [24, 49],
  [8, 49],
  [8, 58],
  [-8, 58],
];
function key(c, x, y, z, fill) {
  c.save();
  c.translate(x, y);
  c.scale(z, z);
  c.beginPath();
  c.moveTo(-8, 58);
  c.lineTo(-8, -9);
  const a = Math.atan2(25, -8);
  c.arc(0, -34, Math.sqrt(689), a, Math.PI - a + TAU);
  for (const [u, v] of profile.slice(2)) c.lineTo(u, v);
  c.closePath();
  c.moveTo(12, -34);
  c.arc(0, -34, 12, 0, TAU);
  c.closePath();
  c.fillStyle = fill;
  c.fill('evenodd');
  c.restore();
}
function hit(x, y) {
  const r = x * x + (y + 34) ** 2;
  return (
    (r <= 689 && r >= 144 && y <= -9) ||
    (y >= -9 && y <= 58 && x >= -8 && x <= (y >= 20 && y < 49 ? (y >= 30 && y < 38 ? 16 : 24) : 8))
  );
}
const target = (s) => [3, 1, 4][s.level];
const lampOn = (s, i) => !!(s.lights & bits[i]);
function trace(s) {
  const f = s.gap / 100,
    k = 1 / (1 - f),
    X = px(s.slide),
    Y = screenY + f * (sourceY - screenY);
  const origins = [px(-268 + s.shift), px(s.green || 0), px(268 + (s.blue || 0))];
  const shadows = origins.map((x) => X + (X - x) * f * k);
  const sample = s.sample || [px(56), middle + 12];
  const mask = shadows.map((x) =>
    hit((sample[0] - x) / (k * keyScale), (sample[1] - middle) / (k * keyScale))
  );
  const color = bits.reduce((sum, b, i) => sum | (!mask[i] && s.lights & b ? b : 0), 0);
  const spread = (shadows[0] - shadows[2]) / (10 * scale);
  return {
    X,
    Y,
    origins,
    shadows,
    k,
    mask,
    color,
    sample,
    spread,
  };
}
const fmt = (d) => norm(d).toFixed(1) + ' cm';
function report(s, prior) {
  const { color, spread } = trace(s);
  if (!s.lights) return 'All lamps are off. Turn on a lamp below.';
  if (s.sample || s.challenge) {
    if (s.lights === 7 && color === 3)
      return 'Red is blocked. Green and blue reach this spot and make cyan.';
    if (s.lights === 7 && color === 5)
      return 'Green is blocked. Red and blue meet here to make magenta.';
    if (s.lights === 7 && color === 6)
      return 'Blue is blocked. Red and green meet here to make yellow.';
    return [
      'No light reaches this spot, so it looks black.',
      'Only blue reaches this spot.',
      'Only green reaches this spot.',
      'Green and blue make cyan here.',
      'Only red reaches this spot.',
      'Red and blue make magenta here.',
      'Red and green make yellow here.',
      'All three lights reach this spot, making white.',
    ][color];
  }
  if (s.lights !== 7) {
    const n = bits.filter((b) => s.lights & b).length;
    return n === 1
      ? 'With one lamp left, its shadow is black.'
      : 'The two remaining lamps mix to make the wall ' + hue[s.lights].toLowerCase() + '.';
  }
  if (s.gap === 0)
    return 'The key touches the wall. All three lights are blocked in the same place.';
  if (s.last === 'slide' && s.slide === 0)
    return 'The key is centered again. The spacing stays the same.';
  if (s.slide && s.last === 'slide') return 'Moving the key shifts all three shadows together.';
  if (s.last === 'green') return 'The magenta shadow moves opposite the green lamp.';
  if (s.last === 'blue') return 'The yellow shadow moves opposite the blue lamp.';
  if (s.last === 'shift') return 'Only the cyan shadow moves, opposite to the red lamp.';
  if (s.last === 'gap' && prior && prior.gap > s.gap)
    return 'The key moved toward the wall. The shadows shrank and moved closer.';
  if (s.last === 'gap')
    return spread < 6
      ? 'Near the wall, the shadows shrink. Where all three overlap, they turn black.'
      : 'Farther from the wall, the shadows grow and spread apart.';
  if (spread < 6) return 'Overlapping shadows block more than one light and look darker.';
  return 'Only red light is missing from the cyan shadow on the right.';
}
const game = {
  init(s) {
    s.gap = [28, 25, 18][s.level];
    s.slide = [0, -24, 8][s.level];
    s.lights = 7;
    s.green = 0;
    s.blue = 0;
    s.sample = null;
    s.tested = false;
    s.rays = true;
  },
  change(s, key) {
    s.last = key;
    s.tested = false;
    return {
      t: 0,
      play: false,
    };
  },
  goal(s) {
    return 'Make the target ' + hue[target(s)].toLowerCase() + '.';
  },
  won(s, t) {
    return s.tested && t >= 1 && s.lights === 7 && trace(s).color === target(s);
  },
  status(s, t) {
    if (s.lights !== 7) return 'Use all three lamps for this challenge.';
    if (trace(s).color === target(s)) return 'The target matches.';
    return [
      'Move the cyan shaft over the target.',
      'Bring the key close to the wall to block red and green together.',
      'Overlap the shadows blocking green and blue.',
    ][s.level];
  },
  action(s) {
    return 'Check target';
  },
  run(s) {
    s.tested = true;
    return {
      t: 1,
      play: false,
    };
  },
  pointer(s, x, y, t, kind) {
    const a = trace(s);
    if (kind === 'cancel') {
      delete s.held;
      return;
    }
    if (kind === 'down') {
      let part;
      if (Math.hypot(x - a.X, y - a.Y - 35) < 69 && y >= screenY - 2) part = 'key';
      else if (y >= 505 && y <= 645) {
        const dist = a.origins.map((p) => Math.abs(x - p)),
          i = dist.indexOf(Math.min(...dist));
        if (dist[i] < 76) part = i;
      } else if (!s.challenge && x > 42 && x < 958 && y > 18 && y < screenY - 15) part = 'spot';
      if (part == null) return;
      const onKey =
        part === 'spot' &&
        a.shadows.some(
          (p, i) => lampOn(s, i) && hit((x - p) / (a.k * keyScale), (y - middle) / (a.k * keyScale))
        );
      s.held = {
        x,
        y,
        part,
        slide: s.slide,
        gap: s.gap,
        shift: s.shift,
        green: s.green,
        blue: s.blue,
        k: a.k,
        onKey,
        previous: s.sample,
      };
    }
    const h = s.held;
    if (!h) return;
    const dx = x - h.x,
      dy = y - h.y;
    if (Math.hypot(dx, dy) > 5) h.moved = true;
    if (h.onKey && h.moved) {
      s.sample = h.previous;
      s.slide = clamp(h.slide + Math.round(dx / scale / h.k), -86, 86);
      s.gap = clamp(h.gap + Math.round(dy / 5), 0, 35);
      s.last = Math.abs(dy) > Math.abs(dx) ? 'gap' : 'slide';
    } else if (h.part === 'spot') s.sample = [clamp(x, 42, 958), clamp(y, 20, screenY - 17)];
    else if (h.part === 'key' && h.moved) {
      s.slide = clamp(h.slide + Math.round(dx / scale), -86, 86);
      s.gap = clamp(h.gap + Math.round((dy * 100) / (sourceY - screenY)), 0, 35);
      s.last = Math.abs(dy) > Math.abs(dx) ? 'gap' : 'slide';
    } else if (h.part === 0 && h.moved) {
      s.shift = clamp(h.shift + Math.round(dx / scale), -40, 132);
      s.last = 'shift';
    } else if (h.moved && h.part === 1 && !s.challenge) {
      s.green = clamp(h.green + Math.round(dx / scale), -52, 52);
      s.last = 'green';
    } else if (h.moved && h.part === 2 && !s.challenge) {
      s.blue = clamp(h.blue + Math.round(dx / scale), -132, 40);
      s.last = 'blue';
    } else if (typeof h.part === 'number' && !h.moved && kind === 'up') {
      s.lights ^= bits[h.part];
      s.last = 'lights';
    }
    if (kind === 'up') delete s.held;
    if (h.moved || kind === 'up' || h.part === 'spot') {
      s.tested = false;
      return {
        t: 0,
        play: false,
      };
    }
  },
};
function projector(c, x, y, i, on) {
  const color = on ? lamps[i] : '#90869f';
  c.save();
  c.translate(x, y);
  rect(c, -49, 3, 98, 52, 12, dark, '#8f7da6', 2);
  rect(c, -51, -7, 102, 22, 9, color, dark, 4);
  rect(c, -37, -1, 74, 6, 3, on ? cream : '#504462');
  circle(c, 0, 35, 8, on ? color : '#504462');
  if (!on) line(c, -22, 51, 22, 16, cream, 3);
  else
    for (const side of [-1, 1]) {
      line(c, side * 16, 35, side * 35, 35, cream, 3);
      for (const v of [-1, 1]) line(c, side * 35, 35, side * 28, 35 + v * 6, cream, 3);
    }
  text(c, names[i], 0, 82, 26, on ? color : '#ada0ba', 'center', 740);
  c.restore();
}
function draw(c, s, t, clock = null) {
  const { X, Y, origins, shadows, k, sample, mask, color, spread } = trace(s);
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // Cyan, magenta and yellow are the complements of the three primaries.
  rect(c, 30, 12, 940, 303, 13, '#b89bd9');
  rect(c, 30, 8, 940, 298, 12, cream);
  c.save();
  rect(
    c,
    40,
    18,
    920,
    279,
    5,
    ['#171328', '#0000ff', '#00ff00', '#00ffff', '#ff0000', '#ff00ff', '#ffff00', '#ffffff'][
      s.lights
    ]
  );
  c.clip();
  for (let i = 0; i < 3; i++)
    if (lampOn(s, i)) {
      c.globalCompositeOperation = 'multiply';
      key(c, shadows[i], middle, k * keyScale, ['#00ffff', '#ff00ff', '#ffff00'][i]);
    }
  c.globalCompositeOperation = 'source-over';
  if (s.challenge || s.sample) {
    circle(c, ...sample, 16, null, cream, 7);
    circle(c, ...sample, 16, null, dark, 3);
    circle(c, ...sample, 4, null, dark, 1.6);
  }
  if (!s.sample && !s.challenge && s.lights === 7 && ['gap', 'shift', 'slide'].includes(s.last)) {
    const left = shadows[2],
      right = shadows[0],
      y = 38,
      wide = right - left > 142;
    const labelX = wide ? (right + left) / 2 : right + 79;
    if (s.gap) {
      for (const [ink, w] of [
        ['#fff', 6],
        [plum, 2.5],
      ]) {
        line(c, left, y, right, y, ink, w);
        for (const x of [left, right]) line(c, x, y - 8, x, y + 8, ink, w);
      }
    } else circle(c, left, y, 5, plum);
    rect(c, labelX - 59, y - 17, 118, 34, 5, '#fff');
    text(c, fmt(spread), labelX, y, 26, plum, 'center', 760);
  }
  c.restore();
  const top = screenY;
  function travel(ax, bx, by, i) {
    if (clock == null) return;
    const length = Math.hypot(bx - ax, by - sourceY),
      shift = (clock * 0.32) % 94;
    for (let d = shift; d < length; d += 94) {
      const f = d / length;
      circle(c, ax + (bx - ax) * f, sourceY + (by - sourceY) * f, 5.1, cream, lamps[i], 2.5);
    }
  }
  // Cross-section. Light hits the wall along the same line through the obstruction.
  for (let i = 0; i < 3; i++) {
    const ax = origins[i],
      sx = shadows[i];
    if (!lampOn(s, i) || !s.rays) continue;
    c.beginPath();
    c.moveTo(ax, sourceY);
    c.lineTo(sx - 12 * k, top);
    c.lineTo(sx + 12 * k, top);
    c.closePath();
    c.fillStyle = lamps[i] + '42';
    c.fill();
    line(c, ax, sourceY, X, Y, lamps[i], 4);
    if (!s.sample && !s.challenge) travel(ax, X, Y, i);
    line(c, X, Y, sx, top, lamps[i], 3.5, [8, 7]);
    circle(c, sx, top, 6, lamps[i], dark, 2);
  }
  if ((s.sample || s.challenge) && s.rays) {
    const x = sample[0];
    for (let i = 0; i < 3; i++)
      if (lampOn(s, i)) {
        const x0 = origins[i],
          stop = mask[i] ? Y : top,
          xx = x + ((x0 - x) * (stop - top)) / (sourceY - top);
        line(c, x0, sourceY, xx, stop, lamps[i], 2.8, [4, 6]);
        travel(x0, xx, stop, i);
        if (mask[i]) circle(c, xx, stop, 6, lamps[i], dark, 2);
      }
    line(c, x, top, x, top + 12, cream, 3);
  }
  // On-stage ruler gives the dragged key an unambiguous distance to the wall.
  const right = 963;
  line(c, right, top + 2, right, Y + 1, '#d6b2fd', 3);
  for (const y of [top + 2, Y + 1]) line(c, right - 9, y, right + 9, y, '#d6b2fd', 3);
  line(c, X + 45, Y, right - 18, Y, '#ede4f358', 1.6, [5, 7]);
  const cy = Math.max(screenY + 32, Y + 29);
  text(c, s.gap + ' cm', 970, cy, 27, cream, 'right', 710);
  line(c, 70, top + 1, 70, top + 26, '#d6b2fd', 2);
  text(c, 'Wall', 70, top + 51, 25, '#d6b2fd');
  for (let i = 0; i < 3; i++) projector(c, origins[i], sourceY, i, lampOn(s, i));
  // The key has a cut brass shoulder and a single two-axis handle.
  key(c, X + 3, Y + 40, 1.07, dark);
  key(c, X, Y + 36, 1.07, '#ffcb64');
  circle(c, X, Y, 20, null, '#fff1c0', 4);
  grip(c, X, Y + 43, 'xy', 25);
  c.restore();
}
const lab = {
  id: 103,
  title: 'Colored shadows',
  short: '-X2XRw14HkA',
  presets: [
    {
      label: 'Merge',
      settings: {
        gap: 0,
        slide: 0,
        shift: 0,
      },
    },
    {
      label: 'Overlap',
      settings: {
        gap: 5,
        slide: 0,
        shift: 0,
      },
    },
    {
      label: 'Separate',
      settings: {
        gap: 34,
        slide: 0,
        shift: 0,
      },
    },
  ],
  category: 'light',
  question: 'Why does blocking red make cyan?',
  hint: 'Drag the key or a lamp. Tap a shadow to sample its color.',
  explain:
    'The wall is shown face-on above and the lights from overhead below. Follow a line from a lamp through the key to locate its shadow. With red blocked, green and blue make cyan. Touching the wall brings all three shadows together. The lamps are 100 cm from the wall. This point-source model omits softness and falloff.',
  source: [
    'Exploratorium · Colored Shadows',
    'https://www.exploratorium.edu/exhibits/colored-shadows',
  ],
  duration: 1,
  controls: [
    {
      id: 'gap',
      label: 'Key to wall',
      min: 0,
      max: 35,
      value: 28,
      step: 1,
      unit: ' cm',
    },
    {
      id: 'slide',
      label: 'Key position',
      min: -86,
      max: 86,
      value: 0,
      step: 1,
      scale: 0.1,
      unit: ' cm',
    },
    {
      id: 'shift',
      label: 'Red lamp shift',
      min: -40,
      max: 132,
      value: 0,
      step: 1,
      scale: 0.1,
      unit: ' cm',
    },
  ],
  metrics(s, t) {
    const a = trace(s),
      two = s.lights === 7;
    return [
      two ? ['Outer spacing', fmt(a.spread)] : ['Wall color', hue[s.lights]],
      s.sample || s.challenge
        ? ['Sample', hue[a.color]]
        : ['Lamps on', bits.filter((b) => s.lights & b).length + ' / 3'],
    ];
  },
  live: report,
  trace,
  hue,
  palette,
  game,
  draw,
};
export default lab;
