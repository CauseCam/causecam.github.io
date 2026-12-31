export function grip(c, x, y, axis = 'xy', r = 23) {
  c.save();
  c.translate(x, y);
  c.scale(r / 23, r / 23);
  c.lineJoin = c.lineCap = 'round';
  c.beginPath();
  c.arc(0, 0, 23, 0, Math.PI * 2);
  c.fillStyle = '#B8FA18';
  c.strokeStyle = '#241932';
  c.lineWidth = 4;
  c.fill();
  c.stroke();
  c.lineWidth = 3.3;
  c.beginPath();
  if (axis === 'turn') {
    c.arc(0, 0, 10, -0.23, 4.5);
    c.moveTo(-9, -12);
    c.lineTo(-1, -10);
    c.lineTo(-5, -3);
  } else {
    const both = axis === 'xy',
      v = both ? 13 : 12,
      d = both ? 4.6 : 6;
    for (const vertical of both ? [false, true] : [axis === 'y']) {
      const p = (a, b) => (vertical ? [b, a] : [a, b]);
      c.moveTo(...p(-v, 0));
      c.lineTo(...p(v, 0));
      for (let k of [-1, 1]) {
        c.moveTo(...p(k * (v - d), -d));
        c.lineTo(...p(k * v, 0));
        c.lineTo(...p(k * (v - d), d));
      }
    }
  }
  c.stroke();
  c.restore();
}
export function line(c, x1, y1, x2, y2, color, width = 2, dash = []) {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.setLineDash(dash);
  c.stroke();
  c.setLineDash([]);
}
export function circle(c, x, y, r, fill, stroke = null, width = 1) {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
export function rect(c, x, y, w, h, r, fill, stroke = null, width = 1) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
export function text(c, str, x, y, size = 24, color = '#e3edf8', align = 'center', weight = 600) {
  c.font = weight + ' ' + size + 'px Paper, "Segoe UI", Arial, sans-serif';
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(str, x, y);
}
export function grad(c, x1, y1, x2, y2, colors) {
  const g = c.createLinearGradient(x1, y1, x2, y2);
  colors.forEach((a, i) => g.addColorStop(i / (colors.length - 1), a));
  return g;
}
export const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const mix = (a, b, t) => a + (b - a) * t;
