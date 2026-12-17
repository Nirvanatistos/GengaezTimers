import { format, paint, current } from './clock.js';
const $ = id => document.getElementById(id);
const timerId = /^\/t\/(\d+)$/.exec(location.pathname)?.[1];
let timer, cursor, clip, generation = 0, busy = false, running = false;
const queue = [];
const get = path => fetch(path, {cache:'no-store'});
function reset() {
  generation++;
  queue.length = 0;
  clip?.pause();
  $('announcement').hidden = true;
}
async function poll() {
  if (busy) return;
  busy = true;
  try {
    if (timerId) {
      const start = performance.now();
      const response = await get('/api/t/' + timerId);
      if (!response.ok) { timer = undefined; $('timer').hidden = true; return; }
      timer = await response.json();
      timer.at = (start + performance.now()) / 2;
      $('nick').textContent = timer.name;
      paint($('clock'), timer.look, timer.state === 'finished');
      $('timer').hidden = false;
    } else {
      const response = await get('/api/events' + (cursor === undefined ? '' : '?after=' + cursor));
      if (!response.ok) return;
      const data = await response.json();
      if (cursor > data.sequence) reset();
      cursor = data.sequence;
      for (const event of data.events) {
        if (event.kind === 'reset') reset();
        else queue.push(event);
      }
      announce();
    }
  } catch { /* The source reconnects when the program returns. */ }
  finally { busy = false; }
}
async function announce() {
  if (running) return;
  running = true;
  try {
    while (queue.length) {
      const event = queue.shift();
      const shown = generation;
      if (event.kind === 'finish') {
        $('place').textContent = 'Puesto ' + event.place;
        $('name').textContent = event.name;
        $('result').textContent = format(event.value, event.look);
        $('announcement').hidden = false;
      }
      if (event.sound) {
        clip = new Audio('/audio/' + event.sound);
        clip.play().catch(() => {});
      }
      if (event.kind === 'finish' || event.sound) {
        const began = performance.now();
        while (shown === generation && performance.now() - began < 4500)
          await new Promise(resolve => setTimeout(resolve, 100));
      }
      $('announcement').hidden = true;
      clip?.pause();
      clip = undefined;
    }
  } finally { running = false; }
}
function draw(now) {
  if (timer) $('clock').textContent = format(current(timer, now), timer.look);
  requestAnimationFrame(draw);
}
if (timerId) requestAnimationFrame(draw);
poll();
setInterval(poll, 200);
