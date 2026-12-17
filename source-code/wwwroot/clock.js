export const fonts = ["Consolas", "Arial", "Segoe UI", "Verdana", "Georgia", "Impact",
  "Courier New", "Trebuchet MS", "Bahnschrift", "Palatino Linotype"];

export function format(value, look) {
  const n = Math.abs(Math.trunc(value));
  const pad = (v, digits = 2) => String(v).padStart(digits, '0');
  const pieces = [];
  if (look.hours) pieces.push(pad(Math.floor(n / 3600000)));
  if (look.minutes) pieces.push(pad(Math.floor(n / 60000) % (look.hours ? 60 : Infinity)));
  if (look.seconds) {
    const limit = look.minutes ? 60 : look.hours ? 3600 : Infinity;
    pieces.push(pad(Math.floor(n / 1000) % limit));
  }
  const fraction = look.decimals ? ',' + pad(n % 1000, 3).slice(0, look.decimals) : '';
  return (value < 0 ? '−' : '') + (pieces.join(':') || '0') + fraction;
}
export function paint(element, look, finished) {
  element.style.color = finished ? look.finished : look.color;
  element.style.fontFamily = '"' + look.font + '", monospace';
  element.style.fontSize = look.size + 'px';
}
const measure = document.createElement('canvas').getContext('2d');
export function fitClock(element, value, look, width, height) {
  const maxSize = Math.max(1, Math.min(look.size, height / 1.1));
  measure.font = maxSize + 'px "' + look.font + '", monospace';
  const expectedWidth = Math.max(measure.measureText(value).width, measure.measureText(value.replace(/\d/g, '8')).width);
  const size = Math.max(1, Math.floor(maxSize * Math.min(1, (width - 2) / Math.max(1, expectedWidth))));
  element.style.fontSize = size + 'px';
  element.textContent = value;
}
export function current(timer, now) {
  return timer.value + (timer.state === 'running' ? (now - timer.at) * (timer.down ? -1 : 1) : 0);
}
