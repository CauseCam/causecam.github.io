import { circle, line, text, clamp, grip, mix } from '../js/canvas.js';
const PI = Math.PI,
  TAU = 2 * PI;
const X = 385,
  Y = 316,
  P = 216,
  fitEnd = 0.27;
const pitch = 2 * P,
  cageRate = (s) => 0.5 * (1 - s.d / pitch);
const rev = (q) => (Math.abs(q) < 0.005 ? 0 : q).toFixed(2);
const goalN = (s) => 7 + ((s.level || 0) % 3),
  minD = (s) => [80, 82, 74][(s.level || 0) % 3];
const ballStep = (s) => 2 * Math.asin(s.d / pitch),
  capacity = (s) => Math.floor(PI / ballStep(s));
const maxD = (s) => Math.floor(pitch * Math.sin(PI / (2 * goalN(s))));
const closeEnough = (s) => s.offset < 1,
  wide = (s) => 64 + s.offset >= s.d;
function rotation(s, t) {
  if (!s.locked) return 0;
  const delay = s.fitting ? fitEnd : 0;
  if (s.coast) return (s.startTurn || 0) + s.coast * (1 - (1 - clamp(t)) ** 3);
  return (s.startTurn || 0) + 3 * clamp((t - delay) / (1 - delay));
}
function won(s, t) {
  return (
    !!s.locked &&
    closeEnough(s) &&
    s.count === goalN(s) &&
    s.count <= capacity(s) &&
    s.d >= minD(s) &&
    (!s.fitting || t >= fitEnd)
  );
}
const place = (i, n, spacing, keepOpen) => {
  // Fill from the sides to keep room at the loading slot.
  if (!keepOpen) return (i - (n - 1) / 2) * spacing;
  return (i < Math.ceil(n / 2) ? i - Math.ceil(n / 2) : i - Math.ceil(n / 2) + 1) * spacing;
};
// Balls share the midline between the two race shoulders while loading.
// When the ring recenters the whole group moves with it, keeping the full
// chord distance between centers even at maximum eccentricity.
function ballPose(i, s, t) {
  const n = s.count,
    step = ballStep(s),
    slot = Math.floor(n / 2);
  const entry = !s.locked && s.loading ? 1 - (1 - clamp(t)) ** 3 : 1;
  const compact = place(i, n, step, n < goalN(s) && n < capacity(s));
  const prior = i === slot ? 0 : place(i > slot ? i - 1 : i, n - 1, step, true);
  const spread = s.locked ? (s.fitting ? clamp(t * 5) : 1) : 0;
  const rot = rotation(s, t) * TAU * cageRate(s);
  const a = mix(mix(prior, compact, entry), ((i - (n - 1) / 2) * TAU) / n, spread) + rot;
  // At the fixed outer race the orbital velocity P*omega and the surface
  // velocity (d/2)*spin cancel. This is spin in the stationary frame.
  return {
    x: X - s.offset / 2 + P * Math.cos(a),
    y: Y + P * Math.sin(a),
    spin: (-rot * pitch) / s.d,
  };
}
function load(s) {
  if (s.locked) return;
  s.loading = false;
  s.held = null;
  s.grip = null;
  if (!wide(s)) {
    s.msg = 'jam';
    return {
      t: 0,
      play: false,
    };
  }
  if (s.count >= capacity(s)) {
    s.msg = 'full';
    return {
      t: 0,
      play: false,
    };
  }
  if (s.count >= goalN(s)) {
    s.msg = 'ready';
    return;
  }
  s.count++;
  s.loading = true;
  s.msg = '';
  return {
    t: 0,
    play: true,
    duration: 0.34,
    brief: true,
  };
}
function despin(s, t) {
  s.startTurn = rotation(s, t);
  s.coast = 0;
  s.fitting = false;
}
const paper = '#fff8f1',
  plum = '#302441',
  deep = '#181126',
  mid = '#885abb',
  light = '#D6B2FD',
  lime = '#b8fa18',
  rose = '#ff947f';
function ring(c, x, y, r, i, color) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.moveTo(x + i, y);
  c.arc(x, y, i, 0, TAU, true);
  c.fillStyle = color;
  c.fill('evenodd');
}
function bearingRing(c, x, y, r, i, moving) {
  const top = moving ? paper : light,
    side = moving ? '#c7acc9' : '#8053ae';
  ring(c, x, y + 13, r, i, deep);
  ring(c, x, y + 10, r, i, side);
  ring(c, x, y, r, i, top);
  ring(c, x, y, r - 7, r - 10, moving ? '#dec9e3' : '#a373d6');
  ring(c, x, y, i + 5, i, moving ? '#f1d8bd' : '#ab80e0');
  c.beginPath();
  c.arc(x, y, r - 3, PI, PI * 1.64);
  c.strokeStyle = paper;
  c.lineWidth = 4;
  c.stroke();
}
function bead(c, x, y, r, a, track) {
  circle(c, x, y, r, mid, deep, 3);
  circle(c, x - r * 0.1, y - r * 0.1, r * 0.86, light);
  c.beginPath();
  c.ellipse(x - r * 0.34, y - r * 0.41, 0.35 * r, 0.2 * r, -0.56, 0, TAU);
  c.fillStyle = paper;
  c.fill();
  if (track)
    circle(c, x + r * 0.55 * Math.cos(a), y + r * 0.55 * Math.sin(a), r * 0.14, deep, lime, 2);
}
function paintBearing(c, s, t) {
  const ix = X - s.offset,
    turn = rotation(s, t) * TAU,
    spin = turn * cageRate(s);
  const { d, count: n } = s,
    assembling = s.locked && s.fitting && t < fitEnd,
    ready = s.locked && !assembling;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  circle(c, X, Y, 295, deep);
  circle(c, ix, Y, 125, plum);
  bearingRing(c, X, Y, 296, 248, false);
  bearingRing(c, ix, Y, 184, 120, true);
  for (let j = 0; j < 48; j++) {
    const a = turn + (j * TAU) / 48,
      x = Math.cos(a),
      y = Math.sin(a);
    line(
      c,
      ix + x * 175,
      Y + y * 175,
      ix + x * (j % 4 ? 170 : 160),
      Y + y * (j % 4 ? 170 : 160),
      '#90789c',
      j % 4 ? 2 : 4
    );
  }
  if (s.locked) {
    const fit = s.fitting ? clamp((t - 0.18) / 0.09) : 1;
    c.save();
    c.globalAlpha = fit;
    ring(c, X, Y, P + 26, P - 26, '#9765cb');
    for (let j = 0; j < n; j++) {
      const a = spin + (TAU * (j - (n - 2) / 2)) / n;
      circle(c, X + P * Math.cos(a), Y + P * Math.sin(a), 6, paper);
    }
    c.restore();
  }
  for (let i = 0; i < n; i++) {
    const p = ballPose(i, s, t);
    bead(c, p.x, p.y, d / 2, p.spin, i === 0);
  }
  if (ready) {
    grip(c, ix + 150 * Math.sin(turn), Y - 150 * Math.cos(turn), 'turn', 24);
    text(c, 'Ratio', X, Y - 35, 24, light);
    text(c, (cageRate(s) * 100).toFixed(1) + '%', X, Y + 13, 47, paper, 'center', 780);
    const x = 841,
      y = 240;
    text(c, 'Rotation', x, 63, 29, paper);
    for (const [r, a, col] of [
      [102, turn, lime],
      [70, spin, light],
    ]) {
      ring(c, x, y, r, r - 3, '#60516e');
      line(c, x, y, x + r * Math.sin(a), y - r * Math.cos(a), col, 5);
      circle(c, x + r * Math.sin(a), y - r * Math.cos(a), 10, col, deep, 2);
    }
    circle(c, x, y, 11, paper);
    text(c, 'Inner ring', x, 409, 25, lime);
    text(c, rev(turn / TAU) + ' rev', x, 450, 34, paper);
    text(c, 'Cage', x, 518, 25, light);
    text(c, rev(spin / TAU) + ' rev', x, 560, 34, paper);
  } else {
    const can = n < goalN(s) && n < capacity(s) && !s.locked,
      gap = X + P - s.offset / 2,
      open = wide(s);
    if (!s.locked) {
      text(c, 'Inner ring', ix, Y - 59, 27, paper);
      line(c, ix - 77, Y, ix + 77, Y, '#846ca3', 3);
      const zone = wide(s) ? lime : rose;
      for (const side of [-1, 1]) {
        const edge = side === 1 ? X + 248 : ix + 184;
        line(c, edge, Y + 42, edge, Y + 87, zone, 4);
      }
      line(c, ix + 184, Y + 79, X + 248, Y + 79, zone, 4);
      grip(c, ix, Y, 'x', 33);
      text(c, ((64 + s.offset) / 10).toFixed(1) + ' mm', ix, Y + 63, 26, paper);
      if (can && (!s.loading || t >= 0.95)) {
        c.setLineDash([8, 6]);
        circle(c, gap, Y, d / 2, null, open ? lime : rose, 4);
        c.setLineDash([]);
        line(c, gap - 8, Y, gap + 8, Y, open ? lime : rose, 3);
        line(c, gap, Y - 8, gap, Y + 8, open ? lime : rose, 3);
        if (open) {
          line(c, 797, 218, gap + 60, Y - 22, lime, 3, [6, 7]);
          line(c, gap + 60, Y - 22, gap + 69, Y - 37, lime, 3);
          line(c, gap + 60, Y - 22, gap + 78, Y - 21, lime, 3);
        }
      }
    }
    const bx = 849;
    text(c, 'Steel ball', bx, 65, 28, paper);
    circle(c, bx, 208, 81, '#453453', can ? lime : '#6d5a84', 3);
    if (can && !s.held) {
      bead(c, bx, 208, d / 2, 0, false);
      for (const dy of [-1, 1]) {
        const y = 208 + (dy * (64 + s.offset)) / 2;
        line(c, bx - 69, y, bx - 44, y, open ? lime : rose, 4);
        line(c, bx + 44, y, bx + 69, y, open ? lime : rose, 4);
      }
    } else text(c, n + ' / ' + goalN(s), bx, 208, 33, paper);
    text(c, (d / 10).toFixed(1) + ' mm', bx, 330, 29, paper);
    for (let i = 0; i < goalN(s); i++) {
      const row = Math.floor(i / 3),
        col = i % 3,
        slots = Math.min(3, goalN(s) - 3 * row);
      const fx = bx + (col - (slots - 1) / 2) * 76,
        fy = 405 + row * 70;
      if (i < n) {
        circle(c, fx, fy, 21, lime);
        line(c, fx - 10, fy, fx - 3, fy + 7, deep, 4);
        line(c, fx - 3, fy + 7, fx + 11, fy - 8, deep, 4);
      } else {
        circle(c, fx, fy, d * 0.34, deep, light, 2.6);
        circle(c, fx - 3, fy - 4, d * 0.25, '#61467e');
      }
    }
    text(c, n + ' / ' + goalN(s), bx, 609, 29, paper);
    if (assembling) text(c, 'Fitting', X, Y, 32, paper);
    if (s.held) bead(c, s.held.x, s.held.y, d / 2, 0, false);
  }
  c.restore();
}
function guide(s) {
  if (s.locked)
    return 'For one inner turn, the cage moves ' + (360 * cageRate(s)).toFixed(1) + '°.';
  if (!s.count && wide(s))
    return (
      'The gap clears the ball by ' +
      ((64 + s.offset - s.d) / 10).toFixed(1) +
      ' mm. Drag it in from the right.'
    );
  return game.status(s, 1);
}
const run = (s, t) => {
  s.msg = '';
  s.grip = null;
  s.held = null;
  s.angle = null;
  if (s.locked) {
    if (s.fitting && t < fitEnd)
      return {
        play: true,
        resume: true,
      };
    despin(s, t);
    return {
      t: 0,
      play: true,
      duration: 7 * (1 - fitEnd),
    };
  }
  if (s.count < goalN(s)) {
    if (s.count >= capacity(s)) {
      s.msg = 'full';
      return;
    }
    return load(s);
  }
  if (!closeEnough(s)) {
    s.msg = 'align';
    return;
  }
  if (s.challenge && s.d < minD(s)) {
    s.msg = 'small';
    return;
  }
  s.coast = 0;
  s.loading = false;
  s.locked = 1;
  s.fitting = true;
  s.startTurn = 0;
  return {
    t: 0,
    play: true,
  };
};
const game = {
  init(s) {
    s.d = [84, 90, 84][s.level % 3];
    s.count = 0;
    s.offset = 0;
    s.locked = 0;
    s.msg = '';
    s.held = null;
    s.grip = null;
    s.loading = false;
    s.startTurn = 0;
    s.fitting = false;
    s.angle = null;
  },
  goal(s) {
    const n = goalN(s),
      d = (minD(s) / 10).toFixed(1);
    return `Fit ${n} balls at least ${d} mm across and spin the bearing.`;
  },
  action(s) {
    return s.locked
      ? 'Spin 3 more turns'
      : s.count === goalN(s)
        ? 'Fit cage and spin'
        : s.count >= capacity(s)
          ? 'Check diameter limit'
          : 'Insert one ball';
  },
  status(s, t) {
    if (s.locked) {
      if (s.fitting && t < fitEnd) return 'Spacing the balls evenly before fitting the cage.';
      const turns = rotation(s, t),
        ratio = cageRate(s);
      if (t > 0 && t < 1) return 'Compare both pointers. Drag the inner ring to reverse it.';
      return (
        'The inner ring turned ' +
        rev(turns) +
        ' times and the cage ' +
        rev(turns * ratio) +
        ' times.'
      );
    }
    if (s.msg === 'jam' && !wide(s)) return 'The ball is stuck. Slide the inner ring farther left.';
    if (s.msg === 'align' && !closeEnough(s))
      return 'The rings are off center. Set displacement to zero.';
    if (s.msg === 'drop') return 'Drop the ball on the target in the right-hand gap.';
    if (s.challenge && s.d < minD(s))
      return 'Below the specified diameter. Changing the size empties the ring.';
    if (s.count === goalN(s))
      return closeEnough(s)
        ? 'Centered. Fit the cage to lock in the spacing.'
        : 'All balls loaded. Slide the inner ring back to the center.';
    if (s.count >= capacity(s)) {
      const d = (maxD(s) / 10).toFixed(1);
      if (s.msg === 'full')
        return 'The largest diameter that fits is ' + d + ' mm. Changing it clears the ring.';
      return 'Only ' + capacity(s) + ' fit in the half ring. Try a smaller diameter.';
    }
    if (!wide(s)) {
      const need = ((s.d - 64 - s.offset) / 10).toFixed(1);
      return `The gap is ${need} mm too narrow. Drag the center handle left.`;
    }
    return 'Gap open. Drag the ball from the tray to the opening on the right.';
  },
  won,
  run,
  pointer(s, x, y, t, k) {
    if (s.locked) {
      if (s.fitting && t < fitEnd) return;
      const r = Math.hypot(x - X, y - Y),
        a = Math.atan2(y - Y, x - X);
      if (k === 'down' && r > 40 && r < 194) {
        despin(s, t);
        s.angle = a;
        s.grip = true;
        s.momentum = 0;
        s.lastGrab = performance.now();
        return {
          play: false,
          t: 0,
        };
      }
      if (k === 'cancel') {
        s.angle = null;
        s.grip = null;
        return;
      }
      if ((k === 'move' || k === 'up') && s.grip === true) {
        // Crossing the axis has no defined direction. Rebase the pointer instead
        // of inventing half a revolution. Include the last position on release.
        if (r <= 36) s.angle = null;
        else {
          if (s.angle != null) {
            const delta = a - s.angle;
            const step = Math.atan2(Math.sin(delta), Math.cos(delta)) / TAU;
            const now = performance.now(),
              elapsed = Math.max(12, now - s.lastGrab);
            if (Math.abs(step) > 0.0001) {
              s.momentum = 0.35 * s.momentum + (0.65 * step * 1000) / elapsed;
              s.lastGrab = now;
            }
            s.startTurn += step;
          }
          s.angle = a;
        }
        if (k === 'up') {
          s.angle = null;
          s.grip = null;
          if (!s.challenge && Math.abs(s.momentum) > 0.08 && performance.now() - s.lastGrab < 110) {
            s.coast = clamp(s.momentum, -3, 3) * 0.7;
            return {
              play: true,
              t: 0,
              duration: 2.1,
            };
          }
        }
        return {
          play: false,
          t: 0,
        };
      }
      return;
    }
    if (k === 'down') {
      if (Math.hypot(x - X + s.offset, y - Y) < 177) {
        s.grip = x + s.offset;
        s.msg = '';
      } else if (Math.hypot(x - 849, y - 208) < 85 && s.count < goalN(s) && s.count < capacity(s))
        s.held = {
          x,
          y,
        };
      else if (
        Math.hypot(x - X - P + s.offset / 2, y - Y) < 52 &&
        s.count < goalN(s) &&
        s.count < capacity(s)
      )
        return load(s);
    }
    if (k === 'move' && s.held)
      s.held = {
        x,
        y,
      };
    if ((k === 'move' || k === 'up') && s.grip != null) {
      s.msg = '';
      s.offset = clamp(Math.round(s.grip - x), 0, 56);
      if (s.offset < 4) s.offset = 0;
    }
    if (k === 'up' || k === 'cancel') {
      if (k === 'up' && s.held) {
        if (
          Math.hypot(x - X - P + s.offset / 2, y - Y) < 104 ||
          Math.hypot(x - 849, y - 208) < 65
        ) {
          s.held = null;
          s.grip = null;
          return load(s);
        } else s.msg = 'drop';
      }
      s.grip = null;
      s.held = null;
    }
  },
  change(s, key) {
    s.loading = false;
    s.held = null;
    s.grip = null;
    s.angle = null;
    if (key === 'd' && !s.challenge) {
      s.msg = '';
      if (s.locked) return;
      return {
        play: false,
        t: 0,
      };
    }
    if (key === 'd') {
      s.coast = 0;
      s.count = 0;
      s.locked = 0;
      s.fitting = false;
      s.startTurn = 0;
      s.angle = null;
    } else if (s.locked) {
      s.offset = 0;
      return;
    }
    s.msg = '';
    return {
      play: false,
      t: 0,
    };
  },
};
export default {
  id: 102,
  title: 'Ball bearing',
  short: 'BTuREjRQrks',
  category: 'mechanics',
  question: 'Can you fit a ball through a gap smaller than itself?',
  hint: 'Slide the inner ring to the left.',
  explain:
    'Shift the inner ring sideways to open a gap. Group the balls in one half so the ring can return to center. Our simplified model allows a total angle of 180°, with 2 × asin(ball diameter / 43.2 mm) per ball. The balls follow a simplified centerline between the rings. Groove geometry and tolerances also matter in real bearings. With a fixed outer ring, zero contact angle and ideal rolling, the speed ratio is (1 − ball diameter / 43.2 mm) / 2. The marked ball spins opposite the inner ring.',
  source: ['Robert Conrad · US822723A', 'https://patents.google.com/patent/US822723A/en'],
  duration: 7,
  controls: [
    {
      id: 'offset',
      label: 'Ring displacement',
      min: 0,
      max: 56,
      step: 1,
      value: 0,
      unit: ' mm',
      scale: 0.1,
    },
    {
      id: 'd',
      label: 'Ball diameter',
      min: 68,
      max: 96,
      step: 1,
      value: 84,
      unit: ' mm',
      scale: 0.1,
    },
  ],
  metrics(s, t) {
    if (s.locked && (!s.fitting || t >= 0.27)) {
      const q = rotation(s, t);
      return [
        ['Inner ring', rev(q) + ' rev'],
        ['Cage', rev(q * cageRate(s)) + ' rev'],
      ];
    }
    return [
      ['Balls inserted', s.count + ' / ' + goalN(s)],
      ['Right gap', ((64 + s.offset) / 10).toFixed(1) + ' mm'],
    ];
  },
  draw: paintBearing,
  game,
  live: guide,
};
