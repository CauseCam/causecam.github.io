import { circle, rect, text, clamp, line, grip as knob } from '../js/canvas.js';
import {
  P,
  T,
  A,
  radial,
  shape,
  tier,
  closeTo,
  paused,
  clearTrial,
  tryIt,
  checked,
  handleDrag,
  O,
  smooth,
} from '../js/optics.js';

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
  short: 'ZCCdJa566Ns',
  presets: [
    {
      label: 'Partial',
      settings: {
        position: 87,
        offset: 0,
        moon: 100,
        town: 0,
      },
    },
    {
      label: 'Annular',
      settings: {
        position: 0,
        offset: 0,
        moon: 90,
        town: 0,
      },
    },
    {
      label: 'Total',
      settings: {
        position: 0,
        offset: 0,
        moon: 110,
        town: 0,
      },
    },
  ],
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

export default eclipse;
