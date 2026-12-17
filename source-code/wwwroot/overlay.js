import { format, paint, current, fitClock } from './clock.js';
import { podiumStage, renderPodium, replayPodium } from './podium.js';
const $ = id => document.getElementById(id);
const timerId = /^\/t\/(\d+)$/.exec(location.pathname)?.[1];
const announcement = $("announcement");
if (!timerId) podiumStage(announcement);
let timer, podium, cursor, clip, activeEvent, generation = 0, busy = false, running = false;
const queue = [];
const get = path => fetch(path, {cache:'no-store'});
function reset() {
  generation++;
  activeEvent = undefined;
  queue.length = 0;
  clip?.pause();
  $('announcement').hidden = true;
}
function renderFinish(event) {
  renderPodium(announcement, podium, {
    place:event.place, name:event.name, time:format(event.value, event.look)
  });
}
function correct(place, sounds) {
  for (let index = queue.length - 1; index >= 0; index--) {
    const event = queue[index];
    if (event.kind !== 'finish') continue;
    if (event.place === place) queue.splice(index, 1);
    else if (event.place > place) {
      event.place--;
      event.sound = sounds.includes(event.place) ? String(event.place) : null;
    }
  }
  if (activeEvent?.kind !== 'finish' || activeEvent.place < place) return;
  clip?.pause();
  if (activeEvent.place === place) {
    activeEvent = undefined;
    generation++;
    announcement.hidden = true;
  } else {
    activeEvent.place--;
    renderFinish(activeEvent);
  }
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
        else if (event.kind === 'correction') correct(event.place, data.correctedSounds);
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
      const event = activeEvent = queue.shift();
      const shown = generation;
      if (event.kind === 'finish') {
        renderFinish(event);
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
      activeEvent = undefined;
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
