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
export function paint(element, look, finished, inPanel = false) {
  element.style.color = finished ? look.finished : look.color;
  element.style.fontFamily = '"' + look.font + '", monospace';
  element.style.fontSize = inPanel ? `min(${look.size}px, 10vw, 7rem)` : look.size + 'px';
}
export function current(timer, now) {
  return timer.value + (timer.state === 'running' ? (now - timer.at) * (timer.down ? -1 : 1) : 0);
}
