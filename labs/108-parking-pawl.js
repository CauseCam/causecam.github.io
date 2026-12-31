import { line, circle, rect, clamp, mix } from '../js/canvas.js';
import {
  TAU,
  D,
  atan2,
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
  side,
  shade,
  lime,
  leaf,
  lossColor,
  fade,
  face,
  path,
  local,
  band,
  teeth,
  trial,
  near,
  resetTrial,
  launch,
  grip,
  poly,
  hub,
  ds,
  label,
  lead,
  signal,
  wedge,
  arcArrow,
  gripGesture,
  circlePath,
} from '../js/mechanics.js';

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
  short: 'ueNuEq1mq2Y',
  playback: { seconds: 2.65 },
  presets: [
    {
      label: 'Centered',
      settings: {
        offset: 0,
        width: 26,
        direction: 0,
      },
    },
    {
      label: 'Over tooth',
      settings: {
        offset: 14,
        width: 26,
        direction: 0,
      },
    },
  ],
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

export default pawl;
