import { circle, clamp, grad, grip, line, rect, text } from '../js/canvas.js';

const ink = '#20162d',
  white = '#fff8ef',
  gold = '#ffce72',
  blue = '#94d8ff',
  green = '#b8fa18',
  soft = '#d3c5e1';
// This fictional sequence ends exactly when the wedge first contacts the rail.
export function travel(s, frame = s.frame) {
  const first = s.catchFrame + s.pull;
  const car = Math.min(frame, first);
  const rope = Math.min(car, s.catchFrame);
  const lift = car - rope;
  return { car, rope, lift, first, gripped: frame >= first };
}
function phase(s, m) {
  if (m.gripped) return 'Rail contact';
  if (m.car < s.catchFrame) return 'Moving together';
  if (m.lift === 0) return 'Rope caught';
  return 'Lever rising';
}
function report(s) {
  const m = travel(s);
  if (m.gripped)
    return (
      'First contact at frame ' +
      m.first +
      '. The model freezes here. The real car still needs distance to slow down.'
    );
  if (m.car < s.catchFrame) return 'Both dots travel together. The lever has no pull yet.';
  return (
    'The rope dot stays put. Another ' +
    (s.pull - m.lift) +
    ' step' +
    (s.pull - m.lift === 1 ? '' : 's') +
    ' of car motion would bring the wedge to the rail.'
  );
}
function check(s) {
  const m = travel(s);
  if (s.level === 0) {
    if (s.catchFrame !== 17 || s.pull !== 10)
      return 'Set rope catch to 17 and pull needed to 10 steps.';
    if (!m.gripped) return 'Count one step for each frame after the catch.';
    if (s.frame > m.first) return 'Rewind to the very first frame of contact.';
  } else if (s.level === 1) {
    if (s.frame !== 32 || s.pull !== 9) return 'Keep frame 32 and a 9-step pull.';
    if (m.first < 32) return 'The wedge reaches the rail too soon. Catch the rope later.';
    if (m.first > 32) return 'The wedge is still short. Catch the rope earlier.';
  } else {
    if (s.frame !== 35 || s.catchFrame !== 22)
      return 'Keep the view at 35 and the rope catch at 22.';
    if (m.gripped) return 'The wedge already touches. Increase the required pull.';
    if (m.first !== 36) return 'Bring the wedge to within one step of the rail.';
  }
  return '';
}
function reset(s) {
  s.tried = false;
  return { t: 0, play: false };
}
const game = {
  init(s, trial = false) {
    s.tried = false;
    if (trial)
      Object.assign(
        s,
        [
          { frame: 22, catchFrame: 17, pull: 10 },
          { frame: 32, catchFrame: 32, pull: 9 },
          { frame: 35, catchFrame: 22, pull: 10 },
        ][s.level]
      );
  },
  goal(s) {
    return [
      'The rope catches at frame 17. Find the first frame when a 10-step pull brings the wedge to the rail.',
      'Keep the pull at 9 steps. Change when the rope catches so that contact starts exactly at frame 32.',
      'At frame 35, the rope has been held since 22. Set the pull needed so contact is just one step away.',
    ][s.level];
  },
  action() {
    return 'Track the dots';
  },
  status(s, t) {
    if (!s.tried) return 'One step per frame. Count from the moment the rope is held.';
    if (t < 1) return 'Watching for the first contact…';
    return (
      check(s) ||
      [
        'The rope stops at 17. Ten steps later, the wedge touches on frame 27.',
        'A catch at 23 leaves 9 steps before frame 32.',
        'The car gained 13 steps on the rope. With 14 steps required, one remains.',
      ][s.level]
    );
  },
  run(s) {
    s.tried = true;
    return { t: 0, play: true };
  },
  won(s, t) {
    return s.tried && t >= 1 && !check(s);
  },
  change: reset,
  pointer(s, x, y, t, kind) {
    if (kind === 'down') {
      if (y >= 536 && x > 25 && x < 975) s.grab = 'frame';
      else if (Math.hypot(x - 130, y - 93) < 105) s.grab = { y, start: s.catchFrame };
      else return;
    }
    if (!s.grab) return;
    if (s.grab === 'frame') s.frame = clamp(Math.round((x - 80) / 14), 0, 60);
    else s.catchFrame = clamp(s.grab.start + Math.round((y - s.grab.y) / 6), 4, 36);
    if (kind === 'up' || kind === 'cancel') s.grab = null;
    return { ...reset(s), seek: 1 };
  },
};
function wheel(c, x, y, r, a) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  circle(c, 0, 0, r, '#473953', gold, 6);
  circle(c, 0, 0, r - 9, ink, '#ab96ae', 3);
  for (let i = 0; i < 5; i++) {
    c.rotate((Math.PI * 2) / 5);
    line(c, 0, 0, 0, r - 11, '#927f99', 8);
  }
  circle(c, 0, 0, 10, '#e4d8d6', ink, 3);
  circle(c, 0, r - 5, 5, white);
  c.restore();
}
function rail(c, x, y, h, w) {
  rect(c, x, y, w, h, 3, grad(c, x, y, x + w, y, ['#625670', '#f8eade', '#a49ea8', '#756980']));
}
function cabin(c, s, m) {
  const top = 114 + 4.2 * m.car,
    mark = top + 87,
    ropeY = 201 + 4.2 * m.rope,
    rot = (4.2 * m.rope) / 53;
  rect(c, 28, 15, 460, 504, 25, '#2c223d', '#534363', 3);
  for (let i = 0; i < 6; i++) line(c, 49, 58 + i * 82, 466, 58 + i * 82, '#403351', 3);
  rail(c, 264, 75, 420, 16);
  rail(c, 443, 75, 420, 16);
  line(c, 77, 93, 77, 445, gold, 5);
  line(c, 183, 93, 183, 445, gold, 5);
  wheel(c, 130, 93, 53, rot);
  wheel(c, 130, 445, 53, rot);
  grip(c, 130, 93, 'y', 26);
  for (let x of [254, 430]) rect(c, x, top + 82, 39, 38, 6, m.gripped ? green : '#6e627c', ink, 3);
  const steel = grad(c, 266, top, 446, top + 100, ['#9388a3', '#e6d9db', '#a69ba5']);
  rect(c, 275, top, 170, 102, 5, steel, ink, 4);
  for (let x of [294, 360])
    rect(
      c,
      x,
      top + 12,
      65,
      90,
      2,
      grad(c, x, top, x + 65, top, ['#4b5d78', '#9fb0bd', '#55637b']),
      ink,
      3
    );
  line(c, 271, top + 102, 448, top + 102, '#cdc1bd', 8);
  line(c, 183, ropeY, 311, mark, white, 8);
  line(c, 183, ropeY, 311, mark, '#625668', 3);
  circle(c, 311, mark, 9, ink, white, 3);
  line(c, 220, mark, 275, mark, blue, 3, [5, 5]);
  circle(c, 183, ropeY, 13, gold, ink, 3);
  circle(c, 229, mark, 13, blue, ink, 3);
  if (m.lift > 0) {
    line(c, 199, ropeY, 253, ropeY, gold, 3, [4, 5]);
    line(c, 250, ropeY, 250, mark, white, 3);
  }
  if (m.car >= s.catchFrame) {
    for (let x of [153, 187]) rect(c, x, 154, 26, 20, 3, green, ink, 2);
  }
  text(c, 'Catch · ' + s.catchFrame, 455, 48, 31, gold, 'right');
  rect(c, 220, 460, 239, 42, 12, ink);
  circle(c, 248, 481, 8, blue);
  text(c, 'Car', 266, 481, 27, blue, 'left');
  circle(c, 350, 481, 8, gold);
  text(c, 'Rope', 369, 481, 27, gold, 'left');
}
function polygon(c, pts, fill) {
  c.beginPath();
  for (const [x, y] of pts) c.lineTo(x, y);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = ink;
  c.lineWidth = 3;
  c.stroke();
}
function wedge(c, s, m) {
  const rise = m.lift * 9,
    slide = rise * 0.55;
  const x = 634 + s.pull * 9 * 0.55 - slide;
  const y = 294 - rise;
  const base = 634 + s.pull * 9 * 0.55;
  const top = 254 - 9 * s.pull;
  rect(c, 505, 15, 467, 504, 25, '#302440', '#584663', 3);
  const label = phase(s, m);
  text(c, label, 738, 60, 36, m.gripped ? green : white);
  rail(c, 588, 113, 303, 46);
  for (let i = 0; i < 8; i++) {
    const y1 = 119 + ((((i * 41 - 9 * m.car) % 290) + 290) % 290);
    line(c, 592, y1, 616, y1, '#827c87', 3);
  }
  polygon(
    c,
    [
      [647, top],
      [909, top],
      [909, 402],
      [base + 94, 402],
    ],
    grad(c, 760, 136, 920, 394, ['#9c879a', '#574863'])
  );
  for (let y1 of [top + 35, 364]) circle(c, 870, y1, 11, '#847487', ink, 4);
  // The wedge follows a parallel inclined face as the linkage pulls it up.
  polygon(
    c,
    [
      [x, y],
      [x + 35, y],
      [x + 90, y + 100],
      [x, y + 100],
    ],
    grad(c, x, y, x + 90, y, [m.gripped ? green : gold, '#b67647'])
  );
  if (m.gripped) line(c, 634, y + 5, 634, y + 95, green, 7);
  if (!m.gripped) {
    line(c, x + 24, y + 65, x + 24, y + 29, ink, 6);
    line(c, x + 24, y + 29, x + 12, y + 43, ink, 5);
    line(c, x + 24, y + 29, x + 36, y + 43, ink, 5);
  }
  text(c, 'Rail', 553, 264, 26, soft);
  text(c, 'Pull · ' + m.lift + ' / ' + s.pull, 738, 467, 36, white);
}
function draw(c, s, t) {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  const f = s.tried ? Math.round(t * s.frame) : s.frame;
  const m = travel(s, f);
  cabin(c, s, m);
  wedge(c, s, m);
  text(c, '0', 80, 550, 29, soft, 'left');
  text(c, 'Frame ' + m.car + (f > m.car ? ' · frozen' : ''), 500, 550, 36, white);
  text(c, '60', 920, 550, 29, soft, 'right');
  line(c, 80, 605, 920, 605, '#93839e', 5);
  for (let i = 0; i <= 60; i++)
    line(c, 80 + i * 14, 605, 80 + i * 14, 605 + (i % 5 ? 6 : 14), soft, 2);
  const trip = 80 + 14 * s.catchFrame;
  line(c, trip, 577, trip, 627, gold, 5);
  circle(c, 80 + 14 * m.car, 605, 10, white, ink, 3);
  grip(c, 80 + 14 * s.frame, 605, 'x', 26);
  c.restore();
}
export default {
  id: 116,
  title: 'Elevator safety gear',
  category: 'mechanics',
  question: 'Which frame brings the wedge to the rail?',
  playback: { seconds: 4 },
  previewAt: 0.84,
  presets: [
    { label: 'Together', settings: { frame: 12, catchFrame: 17, pull: 10 } },
    { label: 'Rope held', settings: { frame: 24, catchFrame: 17, pull: 10 } },
    { label: 'First contact', settings: { frame: 27, catchFrame: 17, pull: 10 } },
  ],
  hint: 'Drag the green handle to pick the last frame. The white dot follows playback. Drag the top wheel vertically to move the gold mark where the rope catches.',
  explain:
    'A governor responds to speed. This fictional clip starts with both dots moving together. You choose the frame of the rope catch. The car then gains one model step per frame, pulling a wedge up an incline. The close-up moves with the car. We freeze at the first rail contact, before braking is complete. Frame counts and steps are illustrative. They do not specify real elevator settings or stopping distances.',
  source: [
    'Otis · High-rise elevator safety systems',
    'https://www.otis.com/en/us/tools-resources/high-rise-safety-systems/',
  ],
  duration: 2.8,
  controls: [
    { id: 'frame', label: 'View through frame', min: 0, max: 60, step: 1, value: 24 },
    { id: 'catchFrame', label: 'Rope caught at frame', min: 4, max: 36, step: 1, value: 17 },
    { id: 'pull', label: 'Pull needed', min: 4, max: 16, step: 1, value: 10, unit: ' steps' },
  ],
  metrics(s) {
    const m = travel(s);
    return [
      ['Relative pull', m.lift + ' steps'],
      ['Wedge', m.gripped ? 'Touching' : 'Clear'],
    ];
  },
  live: report,
  game,
  draw,
};
