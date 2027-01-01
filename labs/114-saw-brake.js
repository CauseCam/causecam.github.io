import { circle, clamp, grad, grip, line, rect, text } from '../js/canvas.js';

const ink = '#21192c',
  milk = '#fff8e9',
  violet = '#d9b6fa',
  gold = '#ffcf72',
  green = '#b8fa18',
  muted = '#cdbdda';
const tau = 2 * Math.PI,
  limit = 5;
const ms = (n) => n.toFixed(2) + ' ms';
export function timing(s) {
  const frame = 1000 / s.fps,
    slice = frame / s.slices;

  return { frame, slice, shorter: s.fps * s.slices > 200 };
}
function report(s) {
  const q = timing(s);
  const size = q.shorter ? 'shorter than' : s.fps * s.slices === 200 ? 'exactly' : 'longer than';
  return (
    'One slice is ' +
    size +
    ' 5 ms. The blade stops in less than 5 ms. The exact stop time can vary.'
  );
}
function check(s) {
  if (s.level === 0) {
    if (s.fps !== 24) return 'Keep the video rate at 24 frames per second.';
    if (!timing(s).shorter) return 'Make each slice shorter by adding more slices.';
    if (s.slices > 9) return 'This works. Can you use fewer slices?';
  }
  if (s.level === 1) {
    if (s.slices !== 2) return 'Use two slices per frame.';
    if (s.fps !== 100)
      return s.fps < 100
        ? 'Shorten the frame by raising the frame rate.'
        : 'Lengthen the frame by lowering the frame rate.';
  }
  if (s.level === 2) {
    if (s.fps !== 60) return 'Keep the frame rate at 60 fps.';
    if (!s.view) return 'Inspect the spent brake to see where the teeth dug in.';
    if (s.slices !== 17)
      return s.slices < 17
        ? 'One slice still takes more than a millisecond.'
        : 'You can do it with fewer slices.';
  }
  return '';
}
function stop(s) {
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
          { fps: 24, slices: 8, view: 0 },
          { fps: 50, slices: 2, view: 0 },
          { fps: 60, slices: 10, view: 0 },
        ][s.level]
      );
  },
  goal(s) {
    return [
      'At 24 fps, split a frame into the fewest equal slices shorter than 5 ms each.',
      'Divide a frame in two. Which frame rate makes each half exactly 5 ms long?',
      'At 60 fps, inspect the spent brake. Use the fewest slices that keep each under 1 ms.',
    ][s.level];
  },
  action() {
    return 'Check timing';
  },
  status(s, t) {
    if (!s.tried) return 'The time ruler measures one camera frame. The cutaway is schematic.';
    if (t < 1) return 'Comparing frame intervals…';
    return (
      check(s) ||
      [
        'Eight slices give 5.21 ms each. Nine bring that down to 4.63 ms.',
        'At 100 fps the full frame lasts 10 ms. The blade stops in less than half that time.',
        'Each of 17 slices takes about 0.98 ms. The teeth left deep marks in the single-use brake.',
      ][s.level]
    );
  },
  run(s) {
    s.tried = true;
    return { play: true, t: 0 };
  },
  change: stop,
  won(s, t) {
    return s.tried && t >= 1 && !check(s);
  },
  pointer(s, x, y, t, kind) {
    if (kind === 'down') {
      if (y >= 563) s.grab = { id: 'slices' };
      else if (x >= 530 && y >= 24 && y <= 435) s.grab = { id: 'fps', x, start: s.fps };
      else return;
    }
    const g = s.grab;
    if (!g) return;
    if (g.id === 'slices') s.slices = 1 + clamp(Math.round((x - 65) / 30), 0, 29);
    else s.fps = clamp(g.start + Math.round((x - g.x) / 1.5), 24, 240);
    if (kind === 'up' || kind === 'cancel') s.grab = null;
    return stop(s);
  },
};

function disk(c, x, y, angle) {
  c.save();
  c.translate(x, y);
  const edge = grad(c, -106, -94, 115, 119, [
    '#868093',
    '#eeeaf1',
    '#a19cae',
    '#f7f1e5',
    '#868392',
  ]);
  c.rotate(angle);
  const n = 32;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    for (const [u, r] of [
      [0, 108],
      [0.2, 110],
      [0.7, 124],
      [0.95, 124],
      [0.95, 111],
    ]) {
      const a = ((i + u) * tau) / n;
      c.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
  }
  c.closePath();
  c.fillStyle = edge;
  c.fill();
  c.strokeStyle = ink;
  c.lineWidth = 2.2;
  c.stroke();
  circle(c, 0, 0, 98, null, '#807587', 2);
  circle(c, 0, 0, 90, null, '#eee7e1', 1.3);
  for (let k = 0; k < 4; k++) {
    c.rotate(tau / 4);
    line(c, 0, -108, 7, -78, ink, 4);
    circle(c, 7, -78, 6, ink);
  }
  line(c, -25, 0, -75, 0, '#835475', 7);
  circle(c, 0, 0, 38, '#756678', ink, 3);
  circle(c, 0, 0, 27, '#dcd4d9', milk, 2);
  circle(c, 0, 0, 11, ink);
  c.restore();
}
function block(c, depth) {
  const steel = grad(c, 0, -46, 0, 46, ['#8b889a', '#f8f5ea', '#a59da9']);
  c.beginPath();
  c.moveTo(0, -50);
  c.lineTo(47, -50);
  c.lineTo(47, 50);
  c.lineTo(0, 50);
  for (let i = 0; i < 5; i++) {
    const y = 50 - i * 20;
    c.lineTo(0, y - 2);
    c.lineTo(17 * depth, y - 9);
    c.lineTo(15 * depth, y - 15);
    c.lineTo(0, y - 16);
  }
  c.closePath();
  c.fillStyle = steel;
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = ink;
  c.stroke();
  line(c, 40, -44, 40, 43, '#777082', 3);
}
function demo(c, t) {
  // Phases show the sequence only. No mechanism position is assigned a real timestamp.
  const squeeze = clamp((t - 0.24) / 0.14),
    drop = clamp((t - 0.43) / 0.38);
  const rotation = 6 * Math.min(t, 0.32);
  c.save();
  c.translate(39, 15);
  c.scale(0.84, 0.84);
  c.save();
  c.translate(66, 238);
  c.rotate(0.63 * drop * drop * (3 - 2 * drop));
  line(c, 0, 0, 365, 0, ink, 49);
  line(c, 0, 0, 360, 0, '#6d607e', 37);
  circle(c, 0, 0, 23, '#a198b3', ink, 4);
  circle(c, 0, 0, 10, ink);
  disk(c, 187, 0, rotation);
  rect(c, 362, -52, 72, 106, 12, '#cd753d', ink, 4);
  rect(c, 368, -33, 47, 68, 7, '#64435a');
  const edge = 338 - 43 * squeeze;
  c.beginPath();
  c.moveTo(edge + 40, 0);
  for (let i = 0; i < 12; i++) c.lineTo(edge + 40 + ((410 - edge - 40) * i) / 11, i % 2 ? 21 : -21);
  c.strokeStyle = milk;
  c.lineWidth = 4;
  c.stroke();
  c.save();
  c.translate(edge, 0);
  block(c, clamp((squeeze - 0.64) / 0.36));
  c.restore();
  c.restore();
  for (const [x, w] of [
    [18, 103],
    [378, 124],
  ]) {
    rect(c, x, 180, w, 25, 5, '#a995b8', ink, 3);
    line(c, x + 6, 183, x + w - 6, 183, milk, 3);
  }
  line(c, 123, 183, 378, 183, '#928899', 2.5, [7, 8]);
  c.restore();
  text(
    c,
    t < 0.24
      ? 'Spinning'
      : t < 0.43
        ? 'Brake catches'
        : t < 0.81
          ? 'Retracting'
          : 'Below the table',
    255,
    51,
    35,
    milk
  );
}
function spent(c, t) {
  text(c, 'Single-use brake', 255, 54, 34, milk);
  c.save();
  c.translate(205, 230);
  c.scale(2.65, 2.65);
  rect(c, 22, -43, 56, 86, 7, '#af5e37', ink, 2);
  block(c, 1);
  c.restore();
  for (let i = 0; i < 5; i++) {
    const y = 230 + (40 - i * 20) * 2.65;
    line(c, 123, y, 213, y, gold, 3.5);
    circle(c, 123, y, 6 + (1 + Math.sin(t * tau)) * 0.9, gold);
  }
  text(c, 'Tooth marks', 253, 407, 31, gold);
}
function draw(c, s, t) {
  const q = timing(s),
    span = Math.max(limit, q.frame),
    w = (870 * q.frame) / span;
  c.save();
  c.lineJoin = c.lineCap = 'round';
  if (s.view) spent(c, s.tried ? t : 0);
  else demo(c, s.tried ? t : 0);
  rect(c, 532, 26, 444, 394, 26, '#302641', '#58466f', 3);
  text(c, s.fps + ' fps', 727, 80, 41, milk);
  grip(c, 901, 80, 'x', 26);
  text(c, 'One frame', 756, 155, 30, muted);
  text(c, ms(q.frame), 756, 208, 48, milk, 'center', 700);
  line(c, 568, 253, 938, 253, '#6c5881', 2);
  text(c, s.slices === 1 ? '1 slice' : s.slices + ' equal slices', 754, 300, 30, muted);
  text(c, ms(q.slice) + ' each', 754, 359, 39, q.shorter ? green : violet, 'center', 700);
  const boundary = 65 + (870 * limit) / span;
  text(c, 'Blade stop < 5 ms', 931, 460, 32, gold, 'right');
  // Draw the bound and frame to the same scale even when a frame is shorter.
  line(c, 65, 492, boundary, 492, gold, 8);
  rect(c, 65, 508, w, 41, 5, '#655280');
  rect(c, 65, 508, w / s.slices, 41, 4, q.shorter ? green : violet);
  for (let i = 1; i < s.slices; i++) {
    const x = 65 + (w * i) / s.slices;
    line(c, x, 509, x, 548, ink, 3.5);
  }
  line(c, boundary, 482, boundary, 559, gold, 4);
  if (w < 870) line(c, 65 + w, 509, 65 + w, 551, milk, 4);
  line(c, 65, 607, 935, 607, '#9688aa', 4);
  for (let i = 0; i < 30; i++) circle(c, 65 + i * 30, 607, 4, muted);
  grip(c, 65 + (s.slices - 1) * 30, 607, 'x', 25);
  c.restore();
}
const saw = {
  id: 114,
  title: 'A stop in milliseconds',
  category: 'mechanics',
  question: 'Can a saw blade stop between two video frames?',
  playback: { seconds: 4.6 },
  previewAt: 0.33,
  presets: [
    { label: '24 fps', settings: { fps: 24, slices: 8, view: 0 } },
    { label: 'Slow motion', settings: { fps: 240, slices: 1, view: 0 } },
    { label: 'Spent brake', settings: { fps: 60, slices: 6, view: 1 } },
  ],
  hint: 'Drag the lower handle to divide one frame. The gold line spans 5 ms. The cutaway shows the sequence only. Never test this on a real saw.',
  explain:
    'At 24 fps each frame lasts about 41.67 ms. The manufacturer reports a blade stop in under 5 ms. The gold line marks the upper bound. The purple bar shows one camera frame, with the first slice highlighted. Splitting a frame here compares durations without adding any recorded footage. The cutaway has no measured timing. A spring drives a sacrificial aluminum brake into the teeth. Momentum helps the blade swing down. The cartridge is spent and the blade may also need replacement. Injury is still possible.',
  source: [
    'SawStop · How the technology works',
    'https://www.sawstop.com/why-sawstop/the-technology/',
  ],
  duration: 2.8,
  controls: [
    { id: 'fps', label: 'Camera rate', min: 24, max: 240, step: 1, value: 24, unit: ' fps' },
    { id: 'slices', label: 'Slices per frame', min: 1, max: 30, step: 1, value: 8 },
    { id: 'view', label: 'Look inside', options: ['Cutaway', 'Spent brake'], value: 0 },
  ],
  metrics(s) {
    const q = timing(s);
    return [
      ['One frame', ms(q.frame)],
      ['One slice', ms(q.slice)],
    ];
  },
  live: report,
  game,
  draw,
};
export default saw;
