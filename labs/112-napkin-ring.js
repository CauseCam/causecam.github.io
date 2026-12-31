import { circle, clamp, grad, grip, line, rect, text } from '../js/canvas.js';

const pi = Math.PI,
  tau = pi * 2,
  ink = '#211832',
  white = '#fff8e8',
  pale = '#d8cae5',
  lime = '#b8fa18',
  lilac = '#d6b3ff',
  brass = '#ffce85';
const centerY = 285,
  K = 17.9,
  xs = [207, 553, 875];
const tilt = (23 * pi) / 180,
  sn = Math.sin(tilt),
  cs = Math.cos(tilt);
const number = (n) => (+n.toFixed(2)).toString();
const unit = (v, slice) => v.toFixed(2) + (slice ? ' cm²' : ' cm³');

// The bore cancels out of the slice area. Integrating over h gives πh³/6.
export function section(R, h, z) {
  const bore = Math.sqrt(R * R - (h * h) / 4);
  const area = pi * Math.max(0, (h * h) / 4 - z * z);
  return {
    R,
    h,
    bore,
    outer: area > 0 ? Math.sqrt(R * R - z * z) : 0,
    area,
    volume: (pi * h * h * h) / 6,
  };
}
export const model = (s) => [section(5, s.a, s.z), section(10, s.b, s.z), section(3, 6, s.z)];

function report(s) {
  const [a, b, ball] = model(s);
  if (s.view) {
    const side = s.z > 0 ? 'above' : 'below';
    const where = s.z ? `${number(Math.abs(s.z))} cm ${side} center` : 'At the equator';
    if (!a.area && !b.area && !ball.area)
      return 'Move the slice closer to the center to see the metal.';
    if (a.area === b.area && a.area === ball.area)
      return `${where}, all three slices have an area of ${unit(a.area, true)}.`;
    return `${where}, the solid sphere has a cross section of ${unit(ball.area, true)}.`;
  }
  if (s.a === s.b) {
    if (s.a === 6)
      return 'Both rings and the solid sphere hold 36π cm³ of brass each. All three weigh the same.';
    return `The two rings weigh the same. The solid sphere still holds ${unit(ball.volume, false)}.`;
  }
  const [heavy, light] = s.a > s.b ? ['A', 'B'] : ['B', 'A'];
  const ratio = Math.max(a.volume, b.volume) / Math.min(a.volume, b.volume);
  return `Ring ${heavy} has ${number(ratio)} times as much metal as ${light}. Volume changes with the cube of height.`;
}

function check(s) {
  if (s.level === 0) {
    if (s.a !== 6 || s.b !== 6)
      return 'Compare each ring with the solid sphere. Its diameter is 6 cm.';
  } else if (s.level === 1) {
    if (s.a !== 6 || s.b !== 6) return 'Set both ring heights to 6 cm first.';
    if (!s.view) return 'Switch to Slices to measure area.';
    if (s.z <= 0) return 'Move the slice above the equator.';
    if (s.z !== 2)
      return s.z < 2 ? 'Too much area. Raise the slice.' : 'Too little area. Lower the slice.';
  } else {
    if (s.a !== 4) return 'Keep ring A at 4 cm.';
    if (s.b !== 8)
      return s.b < 8
        ? 'B is too light. Try a taller ring.'
        : 'B is too heavy. Shorten it a little.';
  }
  return '';
}
const stop = (s) => {
  s.tried = false;
  return { play: false, t: 0 };
};
const game = {
  init(s, trial = false) {
    s.tried = false;
    if (trial && !s.level) s.b = 8;
    if (s.level === 1) s.view = 1;
    if (s.level === 2) Object.assign(s, { a: 4, b: 4 });
  },
  goal(s) {
    return [
      'Match both rings to the weight of the solid 6 cm sphere.',
      'Keep both rings 6 cm tall. Find the slice above center with 15.71 cm² in each shape.',
      'Keep A at 4 cm. Make B weigh exactly eight times as much as A.',
    ][s.level];
  },
  status(s, t) {
    if (!s.tried)
      return [
        'The rings and sphere are all made of the same metal.',
        'Move the slice line, then check the areas.',
        'Compare the volumes of the two rings.',
      ][s.level];
    if (t < 1) return 'Comparing the three shapes…';
    return (
      check(s) ||
      [
        'Different holes, equal weight. All three volumes are 36π cm³.',
        'At 2 cm above center, both annuli and the disk have area 5π cm².',
        'Doubling the height from 4 to 8 cm multiplies the volume by eight.',
      ][s.level]
    );
  },
  change: stop,
  action(s) {
    return s.level === 1 ? 'Check the slice' : 'Compare weights';
  },
  run(s) {
    s.tried = true;
    return { play: true, t: 0 };
  },
  won(s, t) {
    return s.tried && t >= 1 && !check(s);
  },
  pointer(s, x, y, t, kind) {
    if (kind === 'down') {
      const zHit = x < 95 && y >= 100 && y <= 453;
      const id = zHit
        ? 'z'
        : y >= 105 && y <= 550 && x >= 95 && x < 766
          ? x < 342
            ? 'a'
            : 'b'
          : null;
      if (!id) return;
      const rail = id === 'z' && Math.abs(y - (centerY - 33 * s.z)) > 32;
      if (rail) s.z = clamp(Math.round(((centerY - y) / 33) * 10) / 10, -4.5, 4.5);
      s.grab = { id, start: s[id], y };
      return stop(s);
    }
    const g = s.grab;
    if (!g) return;
    const delta = (g.y - y) / 33;
    s[g.id] =
      g.id === 'z'
        ? clamp(Math.round((g.start + delta) * 10) / 10, -4.5, 4.5)
        : clamp(Math.round((g.start + delta) * 2) / 2, 2, 9);
    if (kind === 'up' || kind === 'cancel') s.grab = null;
    return stop(s);
  },
};

// Moving the slice doesn't change the metal surface.
const metalCache = new Map();
function surface(m) {
  const key = m.R + '/' + m.h;
  if (metalCache.has(key)) return metalCache.get(key);
  const px = K * 1.6;
  const half = Math.ceil(px * m.R) + 2,
    n = half * 2;
  let sheet;
  if (typeof OffscreenCanvas !== 'undefined') sheet = new OffscreenCanvas(n, n);
  else if (typeof document !== 'undefined') {
    sheet = document.createElement('canvas');
    sheet.width = sheet.height = n;
  } else return null;
  const c = sheet.getContext('2d');
  const im = c.createImageData(n, n);
  if (!im?.data) return null;
  const data = im.data,
    r2 = m.R * m.R,
    b2 = m.bore * m.bore;
  const outer = [234, 210, 175];
  for (let j = 0; j < n; j++) {
    const v = (j + 0.5 - half) / px;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5 - half) / px,
        d2 = r2 - x * x - v * v;
      if (d2 <= 0) continue;
      const depth = Math.sqrt(d2);
      let y = v * sn + depth * cs,
        z = -v * cs + depth * sn;
      const wall = x * x + y * y < b2;
      let nx, ny, nz;
      if (wall) {
        y = -Math.sqrt(Math.max(0, b2 - x * x));
        const q = (y - v * sn) / cs;
        if (q < -depth) continue;
        z = -v * cs + q * sn;
        nx = -x / m.bore;
        ny = -y / m.bore;
        nz = 0;
      } else {
        nx = x / m.R;
        ny = y / m.R;
        nz = z / m.R;
      }
      const normal = ny * cs + nz * sn;
      const right = nx * normal * 2,
        up = 2 * normal * (nz * cs - ny * sn);
      const keyLight = Math.max(0, 0.53 * ny + 0.68 * nz - 0.48 * nx);
      const soft = Math.max(0, 1 - 2.8 * Math.abs(right + 0.61));
      const strip = Math.max(0, 1 - 8 * Math.abs(right - 0.78));
      const horizon = Math.max(0, 1 - 5 * Math.abs(up - 0.26));
      const edge = Math.max(0, 1 - normal * 3);
      const shine = 0.42 * soft * soft + 0.55 * strip * strip + 0.15 * horizon + 0.36 * edge;
      const shade = wall ? 0.24 + 0.24 * keyLight + (0.14 * z) / m.h : 0.32 + 0.64 * keyLight;
      const k = 4 * (j * n + i);
      data[k] = outer[0] * shade + 228 * shine;
      data[k + 1] = outer[1] * shade + 230 * shine;
      data[k + 2] = outer[2] * shade + 248 * shine + 23 * (1 - keyLight);
      data[k + 3] = 255;
    }
  }
  c.putImageData(im, 0, 0);
  const entry = { sheet, size: n / 1.6 };
  if (metalCache.size >= 8) metalCache.delete(metalCache.keys().next().value);
  metalCache.set(key, entry);
  return entry;
}
function ellipse(c, x, y, rx, ry, start, end, color, width = 2) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, start, end);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function solid(c, m, x, s, u) {
  const image = surface(m);
  if (image) {
    const size = image.size;
    c.drawImage(image.sheet, x - size / 2, centerY - size / 2, size, size);
  }
  if (m.bore)
    ellipse(
      c,
      x,
      centerY - ((K * m.h) / 2) * cs,
      K * m.bore,
      K * m.bore * sn,
      0,
      tau,
      '#fff3d5ca',
      2
    );
  if (!m.area) return;
  const y = centerY - K * s.z * cs,
    r = K * m.outer;
  const start = Math.asin(clamp((-s.z * sn) / (m.outer * cs), -1, 1));
  c.setLineDash([8, 9]);
  ellipse(c, x, y, r, r * sn, pi - start, tau + start, '#f1ffce8f', 2.5);
  c.setLineDash([]);
  ellipse(c, x, y, r, r * sn, start, pi - start, '#221832cc', 8);
  ellipse(c, x, y, r, r * sn, start, pi - start, lime, 4);
  if (start < pi / 2) {
    const a = start + (pi - 2 * start) * u;
    circle(c, x + r * Math.cos(a), y + r * sn * Math.sin(a), 6, white, ink, 2);
  }
}
function disk(c, m, x, u) {
  const y = centerY,
    r = K * m.outer,
    b = K * m.bore;
  c.setLineDash([6, 8]);
  circle(c, x, y, m.R * K, null, '#867791', 2);
  c.setLineDash([]);
  if (!m.area) {
    text(c, 'No area', x, y, 26, pale);
    return;
  }
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  if (b) {
    c.moveTo(x + b, y);
    c.arc(x, y, b, 0, tau, true);
  }
  c.fillStyle = grad(c, x - r, y - r, x + r, y + r, ['#f0ffad', lime, '#84d232']);
  c.fill('evenodd');
  c.save();
  c.clip('evenodd');
  line(c, x, y, x + Math.cos(u * tau) * r, y + Math.sin(u * tau) * r, '#fffce8b0', 10);
  c.restore();
  if (b > 47) {
    text(c, 'Hole r', x, y - 15, 23, pale);
    text(c, number(m.bore) + ' cm', x, y + 16, 25, white);
  }
}
function draw(c, s, t) {
  const q = model(s),
    u = s.tried ? t : 0;
  c.save();
  rect(c, 0, 0, 1000, 650, 22, grad(c, 0, 0, 950, 640, ['#281c39', '#3b2b4c', '#271c36']));
  c.lineCap = 'round';
  for (const x of [344, 768]) line(c, x, 28, x, 551, '#64537177', 2);
  const railY = centerY - 33 * s.z,
    sliceY = centerY - s.z * K * cs;
  line(c, 48, centerY - 148.5, 48, centerY + 148.5, '#9c88af', 5);
  for (let i = -4; i <= 4; i++)
    line(c, 35, centerY - i * 33, 61, centerY - i * 33, i === 0 ? white : '#bfa5d1', 3);
  if (!s.view) {
    line(c, 48, railY, 95, sliceY, '#b8fa1890', 3, [7, 6]);
    line(c, 95, sliceY, 966, sliceY, '#b8fa1880', 2.5, [7, 8]);
  }
  grip(c, 48, railY, 'y', 28);
  q.forEach((m, i) => {
    const x = xs[i],
      label = i === 2 ? 'Solid sphere' : 'Ring ' + (i ? 'B' : 'A');
    text(c, label, x, 42, 33, i === 2 ? lilac : brass, 'center', 700);
    text(c, i === 2 ? '6 cm across' : 'Radius ' + m.R + ' cm', x, 78, 26, pale);
    if (s.view) disk(c, m, x, u);
    else solid(c, m, x, s, (1 - Math.cos(tau * u)) / 2);
    if (i !== 2) {
      grip(c, x - 68, 519, 'y', 23);
      text(c, 'h = ' + number(m.h) + ' cm', x + 22, 520, 27, white);
    } else text(c, s.view ? 'Disk' : 'Sphere', x, 520, 26, lilac);
  });
  rect(c, 28, 568, 944, 62, 15, '#22172f');
  text(c, 'Slice', 49, 29, 25, pale);
  text(c, (s.z > 0 ? '+' : '') + number(s.z), 49, 61, 31, lime);
  text(c, 'cm', 49, 89, 22, pale);
  q.forEach((m, i) =>
    text(c, unit(s.view ? m.area : m.volume, s.view), xs[i], 599, 31, i === 2 ? lilac : white)
  );
  c.restore();
}

const rings = {
  id: 112,
  category: 'geometry',
  title: 'Napkin ring paradox',
  playback: { seconds: 5, loop: true },
  presets: [
    { label: 'Equal heights', settings: { a: 6, b: 6, z: 0, view: 0 } },
    { label: 'Slice at 2 cm', settings: { a: 6, b: 6, z: 2, view: 1 } },
    { label: 'Half height', settings: { a: 6, b: 3, z: 0, view: 0 } },
  ],
  question: 'Which ring has more metal left?',
  hint: 'Drag either ring up or down to change its height. Move the left handle, then compare Slices.',
  explain:
    'A starts as a ball with a 5 cm radius. B starts with twice that radius. Drill straight through each center and compare slices at the same height. The wider ring has a thinner wall. At any level z inside a ring of height h, the brass covers π × (h²/4 − z²). Stack the slices and you get πh³/6, the volume of a solid ball of diameter h.',
  source: [
    'Wolfram MathWorld · Spherical ring',
    'https://mathworld.wolfram.com/SphericalRing.html',
  ],
  duration: 1.7,
  controls: [
    { id: 'a', label: 'Ring A height', min: 2, max: 9, step: 0.5, value: 6, unit: ' cm' },
    { id: 'b', label: 'Ring B height', min: 2, max: 9, step: 0.5, value: 6, unit: ' cm' },
    { id: 'z', label: 'Slice position', min: -4.5, max: 4.5, step: 0.1, value: 0, unit: ' cm' },
    { id: 'view', label: 'Compare', options: ['Volume', 'Slices'], value: 0 },
  ],
  metrics(s) {
    const [a, b] = model(s);
    return [a, b].map((m, i) => [
      'Ring ' + (i ? 'B' : 'A') + (s.view ? ' area' : ' volume'),
      unit(s.view ? m.area : m.volume, s.view),
    ]);
  },
  live: report,
  game,
  draw,
};
export default rings;
