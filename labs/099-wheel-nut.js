import { line, circle, rect, clamp } from '../js/canvas.js';
import {
  TAU,
  D,
  atan2,
  sin,
  cos,
  max,
  min,
  abs,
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
  flat,
  poly,
  hub,
  label,
  signal,
  wedge,
  gripGesture,
} from '../js/mechanics.js';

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
  short: 'zkKEnYoEmXU',
  playback: { seconds: 2.25 },
  presets: [
    {
      label: 'Slip',
      settings: {
        tilt: 12,
        drive: 80,
        wear: 30,
      },
    },
    {
      label: 'Level socket',
      settings: {
        tilt: 0,
        drive: 53,
        wear: 0,
      },
    },
  ],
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

export default wheel;
