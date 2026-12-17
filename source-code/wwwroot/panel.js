import { format, paint, current } from './clock.js';
const $ = id => document.getElementById(id);
const actions = { start:'Iniciar', pause:'Pausar', stop:'Detener', reset:'Reiniciar' };
const labels = { ready:'Listo', running:'En carrera', paused:'En pausa', held:'Detenido', confirm:'Por confirmar', finished:'Finalizado' };
const local = 'http://127.0.0.1:' + location.port;
const fragment = new URLSearchParams(location.hash.slice(1)).get('key');
let key = fragment || sessionStorage.getItem('raceKey');
if (fragment) {
  sessionStorage.setItem('raceKey', fragment);
  history.replaceState(null, '', location.pathname);
}
let pairing = {};
if (['127.0.0.1','localhost'].includes(location.hostname)) {
  pairing = await fetch('/api/pair').then(r => r.json()).catch(() => ({}));
  key = pairing.token || key;
}
let state, formSave;
const cards = new Map();
function notice(message) { $('notice').textContent = message; }
async function api(path, body, method = body === undefined ? 'GET' : 'POST') {
  const binary = body instanceof File;
  const response = await fetch('/api/' + path, {
    method, cache:'no-store', headers:{'X-Race-Key':key || '', 'Content-Type':binary ? 'application/octet-stream' : 'application/json'},
    body:binary ? body : body === undefined ? undefined : JSON.stringify(body)
  });
  if (!response.ok) throw new Error(response.status === 401 ? 'Abre el enlace de control desde Transmisión en el PC.' : 'No se pudo completar la operación.');
  return method === 'GET' ? response.json() : undefined;
}
async function run(work) {
  try { await work(); await refresh(); return true; }
  catch (error) { notice(error.message); return false; }
}
function button(label, click, primary = false) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.classList.toggle('primary', primary);
  b.onclick = click;
  return b;
}
const command = (id, action) => api('action', {id, action});
function controls(id) {
  return Object.entries(actions).map(([action, name]) => button(id ? name : name + ' todos', () => {
    if (!id && action === 'reset' && !confirm('¿Reiniciar toda la carrera y borrar los puestos?')) return;
    run(() => command(id, action));
  }, action === 'start'));
}
$('global').append(...controls(0));
function createCard(id) {
  const element = document.createElement('article');
  element.innerHTML = '<div class="heading"><h3></h3><span class="badge"></span></div><output class="clock"></output><div class="actions"></div><div class="actions card-links"></div>';
  const buttons = controls(id);
  element.querySelector('.actions').append(...buttons);
  element.querySelector('.card-links').append(
    button('Confirmar llegada', () => confirmFinish(id), true),
    button('Copiar URL OBS', () => copy(overlayUrl('/t/' + id))),
    button('Ajustes', () => timerSettings(id))
  );
  $('timers').append(element);
  const card = {element, buttons, name:element.querySelector('h3'), status:element.querySelector('.badge'), clock:element.querySelector('output'), finish:element.querySelector('.card-links button')};
  cards.set(id, card);
  return card;
}
function confirmFinish(id) {
  const timer = state.timers.find(t => t.id === id);
  modal('Confirmar llegada', '', null, 'finish');
  const p = document.createElement('p');
  p.textContent = '¿Dar por finalizada la carrera de ' + timer.name + '?';
  $('fields').append(p);
  $('dialog-actions').append(
    button('Dejar detenido', async () => { if (await run(() => command(id, 'cancel'))) $('modal').close(); }),
    button('Confirmar puesto', async () => { if (await run(() => command(id, 'finish'))) $('modal').close(); }, true)
  );
}
function overlayUrl(path) { return (pairing.token ? local : location.origin) + path; }
async function copy(url) {
  try { await navigator.clipboard.writeText(url); notice('Enlace copiado.'); }
  catch {
    modal('Copiar enlace', '<input readonly aria-label="Enlace">');
    const field = $('fields').querySelector('input');
    field.value = url; field.select();
  }
}
function modal(title, html, save) {
  $('modal-title').textContent = title;
  $('fields').innerHTML = html;
  $('dialog-actions').replaceChildren();
  formSave = save;
  if (save) {
    const submit = button('Guardar', null, true);
    submit.type = 'submit';
    $('dialog-actions').append(submit);
  }
  if (!$('modal').open) $('modal').showModal();
}
$('close').onclick = () => $('modal').close();
$('form').onsubmit = async event => {
  event.preventDefault();
  if (formSave && await run(() => formSave(new FormData($('form'))))) $('modal').close();
};
const checked = value => value ? ' checked' : '';
function lookFields(look) {
  return `<fieldset><legend>Aspecto y formato</legend><div class="pair">
    <label>Color normal<input name="color" type="color" value="${look.color}"></label>
    <label>Color al finalizar<input name="finished" type="color" value="${look.finished}"></label>
    <label>Tipografía<select name="font">${['Consolas','Arial','Segoe UI','Verdana','Georgia','Impact'].map(font => `<option${font === look.font ? ' selected' : ''}>${font}</option>`).join('')}</select></label>
    <label>Tamaño <output>${look.size} px</output><input type="range" name="size" min="12" max="320" value="${look.size}"></label>
    </div><div class="pair">${[['hours','Horas'],['minutes','Minutos'],['seconds','Segundos']].map(([id,label]) => `<label class="check"><input type="checkbox" name="${id}"${checked(look[id])}>${label}</label>`).join('')}
    <label>Decimales<select name="decimals">${[0,1,2,3].map(n => `<option${n === look.decimals ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    </div></fieldset>`;
}
$('fields').addEventListener('input', event => {
  if (event.target.name === 'size') event.target.previousElementSibling.value = event.target.value + ' px';
});
function readLook(form) {
  return { color:form.get('color'), finished:form.get('finished'), font:form.get('font'),
    size:+form.get('size'), decimals:+form.get('decimals'), hours:form.has('hours'), minutes:form.has('minutes'), seconds:form.has('seconds') };
}
function keyFields() {
  return '<fieldset><legend>Atajos de Windows</legend><p>Ejemplo: Ctrl+Shift+F8. Deja vacío para desactivar.</p><div class="pair">' +
    Object.entries(actions).map(([id,label]) => `<label>${label}<input name="key-${id}" maxlength="40" autocomplete="off"></label>`).join('') + '</div></fieldset>';
}
function fillKeys(keys) {
  for (const id of Object.keys(actions)) $('form').elements['key-' + id].value = keys[id] || '';
}
const readKeys = f => Object.fromEntries(Object.keys(actions).map(id => [id, f.get('key-' + id).trim()]));
$('settings').onclick = () => {
  if (!state) return;
  const { race } = state;
  modal('Configuración', `<div class="pair"><label>Cantidad mínima de participantes<input type="number" name="count" min="1" max="1000" value="${race.timers.length}" required></label>
    <label>Tema<select name="theme"><option value="oscuro">Oscuro</option><option value="claro">Claro</option><option value="bosque">Bosque</option><option value="oceano">Océano</option></select></label></div>${lookFields(race.look)}
    <label class="check"><input type="checkbox" name="applyAll">Aplicar también a los participantes personalizados</label>${keyFields()}`,
  f => api('settings', {count:+f.get('count'), theme:f.get('theme'), look:readLook(f), applyAll:f.has('applyAll'), keys:readKeys(f)}));
  $('form').elements.theme.value = race.theme;
  fillKeys(race.keys);
};
$('add').onclick = () => state && run(() => api('settings', {count:state.race.timers.length + 1}));
function timerSettings(id) {
  const timer = state.race.timers.find(t => t.id === id);
  const runtime = state.timers.find(t => t.id === id);
  const disabled = runtime.state === 'ready' ? '' : ' disabled';
  modal('Ajustes del participante', `<label>Nick<input name="nick" maxlength="80" required></label><div class="pair">
    <label>Sentido<select name="down"${disabled}><option value="0">Ascendente</option><option value="1">Regresivo</option></select></label>
    <label>Inicio regresivo (segundos)<input name="initial" type="number" min="-3599999.999" max="3599999.999" step="0.001" value="${timer.initial/1000}"${disabled}></label></div>
    <label class="check"><input name="inherit" type="checkbox"${checked(!timer.look)}>Usar aspecto general</label>${lookFields(runtime.look)}${keyFields()}`,
    f => api('settings', {id, name:f.get('nick'), down:f.has('down') ? f.get('down') === '1' : undefined,
      initial:f.has('initial') ? Math.round(+f.get('initial') * 1000) : undefined,
      inherit:f.has('inherit'), timerLook:f.has('inherit') ? undefined : readLook(f), keys:readKeys(f)}));
  $('form').elements.nick.value = timer.name;
  $('form').elements.down.value = timer.down ? '1' : '0';
  fillKeys(timer.keys);
  if (state.race.timers.length > 1) $('dialog-actions').prepend(button('Quitar participante', async () => {
    if (confirm('¿Quitar este participante? Su enlace dejará de mostrar el cronómetro.') &&
        await run(() => api('settings', {remove:id}))) $('modal').close();
  }));
}
$('broadcast').onclick = () => {
  modal('Transmisión', `<button type="button" id="podium">Copiar URL de anuncios</button><div id="links"></div>
    <fieldset><legend>Sonidos en la transmisión</legend><label>Reproducir al<select id="sound-type"><option value="start">Iniciar la carrera</option><option value="place">Confirmar un puesto</option></select></label>
    <label id="place-label" hidden>Puesto<input id="place" type="number" min="1" value="1"></label>
    <label>Archivo de audio (máx. 20 MB)<input id="sound-file" type="file" accept="audio/*"></label>
    <div class="actions"><button id="upload" type="button">Guardar sonido</button><button id="clear-sound" type="button">Quitar sonido</button></div><p id="sound-status" role="status"></p></fieldset>`);
  $('podium').onclick = () => copy(overlayUrl('/podio'));
  for (const [i, link] of (pairing.addresses || []).entries()) $('links').append(button('Copiar control móvil · red ' + (i + 1), () => copy(link)));
  if (pairing.token && !pairing.addresses?.length) $('links').textContent = 'Para controlar desde el móvil, abre el lanzador de red local.';
  $('sound-type').onchange = () => { $('place-label').hidden = $('sound-type').value === 'start'; };
  function soundKey() {
    if ($('sound-type').value === 'start') return 'start';
    if (!$('place').reportValidity()) throw new Error('Introduce un puesto válido.');
    return $('place').value;
  }
  $('upload').onclick = async () => {
    try {
      const file = $('sound-file').files[0];
      if (!file?.size || file.size > 20000000) throw new Error('Elige un archivo de hasta 20 MB.');
      await api('audio/' + soundKey(), file);
      $('sound-status').textContent = 'Sonido guardado.';
    } catch (error) { $('sound-status').textContent = error.message; }
  };
  $('clear-sound').onclick = async () => {
    try { await api('audio/' + soundKey(), undefined, 'DELETE'); $('sound-status').textContent = 'Sonido quitado.'; }
    catch (error) { $('sound-status').textContent = error.message; }
  };
};
let refreshing = false;
async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    const start = performance.now();
    state = await api('state');
    const at = (start + performance.now()) / 2;
    document.documentElement.dataset.theme = state.race.theme;
    $('summary').textContent = `${state.timers.length} participantes · ${state.timers.filter(t => t.state === 'running').length} en carrera`;
    if (state.hotkeyErrors.length) notice(state.hotkeyErrors.join(' · '));
    const available = new Set(state.timers.map(t => t.id));
    for (const [id, card] of cards) if (!available.has(id)) { card.element.remove(); cards.delete(id); }
    for (const timer of state.timers) {
      const card = cards.get(timer.id) || createCard(timer.id);
      card.timer = {...timer, at};
      card.name.textContent = timer.name;
      card.status.textContent = timer.place ? `Puesto ${timer.place}` : labels[timer.state];
      card.finish.hidden = timer.state !== 'confirm';
      card.buttons[0].disabled = ['running','finished'].includes(timer.state);
      card.buttons[1].disabled = timer.state !== 'running';
      card.buttons[2].disabled = !['running','paused','held'].includes(timer.state);
      paint(card.clock, timer.look, timer.state === 'finished', true);
    }
    const pending = state.timers.filter(t => t.state === 'confirm');
    if (pending.length === 1 && !$('modal').open && !lastPending.has(pending[0].id))
      confirmFinish(pending[0].id);
    lastPending = new Set(pending.map(t => t.id));
  } catch (error) { notice(error.message); }
  finally { refreshing = false; }
}
let lastPending = new Set();
function draw(now) {
  for (const card of cards.values()) {
    const value = format(current(card.timer, now), card.timer.look);
    if (card.clock.textContent !== value) card.clock.textContent = value;
  }
  requestAnimationFrame(draw);
}
if (!sessionStorage.getItem('splashShown')) {
  const splash = $('splash');
  const img = splash.querySelector('img');
  img.onload = () => { splash.hidden = false; setTimeout(() => { splash.hidden = true; }, 1100); };
  img.src = '/assets/splash.png';
  sessionStorage.setItem('splashShown', 'yes');
}
refresh();
setInterval(refresh, 300);
requestAnimationFrame(draw);

if (pairing.token) {
  api('update').then(({tag}) => {
    if (!tag) return;
    const update = button('Actualizar a ' + tag, async () => {
      if (!confirm('¿Instalar ' + tag + ' y volver a abrir Gengaez Timers?')) return;
      update.disabled = true;
      try {
        const response = await fetch('/api/update', {method:'POST', headers:{'X-Race-Key':key}});
        if (!response.ok) throw new Error(response.status === 409
          ? 'Reinicia la carrera antes de actualizar.' : 'La actualización no se pudo instalar.');
        notice('Actualización preparada. Se abrirá la nueva versión.');
      } catch (error) {
        notice(error.message);
        update.disabled = false;
      }
    });
    document.querySelector('nav').prepend(update);
  }).catch(() => {});
}
if (pairing.token) {
  const pin = button('Anclar ventana', async () => {
    try {
      const response = await fetch('/api/pin', {method:'POST', headers:{'X-Race-Key':key}});
      if (!response.ok) throw new Error('Activa la ventana del panel y vuelve a pulsar Anclar.');
      const {pinned} = await response.json();
      pin.textContent = pinned ? 'Desanclar ventana' : 'Anclar ventana';
    } catch (error) { notice(error.message); }
  });
  document.querySelector('nav').prepend(pin);
}
