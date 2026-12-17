import { format, paint, current, fitClock } from './clock.js';
import { podiumStage, renderPodium, replayPodium } from './podium.js';
const $ = id => document.getElementById(id);
const timerId = /^\/t\/(\d+)$/.exec(location.pathname)?.[1];
const announcement = $("announcement");
if (!timerId) podiumStage(announcement);
let timer, podium, cursor, clip, generation = 0, busy = false, running = false;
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
      if (timerStyle !== JSON.stringify([timer.look, timer.state === "finished"])) {
        timerStyle = JSON.stringify([timer.look, timer.state === "finished"]);
        paint($("clock"), timer.look, timer.state === "finished");
        clockKey = "";
      }
      $('timer').hidden = false;
    } else {
      const response = await get('/api/events' + (cursor === undefined ? '' : '?after=' + cursor));
      if (!response.ok) return;
      const data = await response.json();
      if (cursor > data.sequence) reset();
      cursor = data.sequence;
      podium = data.podium;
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
        renderPodium(announcement, podium, {
          place:event.place, name:event.name, time:format(event.value, event.look)
        });
        announcement.hidden = false;
        replayPodium(announcement);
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
let clockKey, timerStyle;
function draw(now) {
  if (timer) {
    const value = format(current(timer, now), timer.look);
    const width = document.documentElement.clientWidth - 16;
    const height = window.innerHeight - 40;
    const key = JSON.stringify([value, width, height, timer.look.font, timer.look.size]);
    if (key !== clockKey) {
      clockKey = key;
      fitClock($("clock"), value, timer.look, width, height);
    }
  }
  requestAnimationFrame(draw);
}
if (timerId) requestAnimationFrame(draw);
poll();
setInterval(poll, 200);
