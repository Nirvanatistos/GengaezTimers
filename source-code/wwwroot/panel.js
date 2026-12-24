import { format, paint, current, fitClock, fonts } from './clock.js';
import { podiumStage, renderPodium, replayPodium, podiumParts, podiumThemes } from './podium.js';
const $ = id => document.getElementById(id);
const actions = { start:'Iniciar', pause:'Pausar', stop:'Detener', reset:'Reiniciar' };
const themes = { claro:'Claro', oscuro:'Oscuro', bosque:'Bosque', oceano:'Océano',
  crepusculo:'Crepúsculo', lavanda:'Lavanda', terracota:'Terracota', arena:'Arena',
  grafito:'Grafito', aurora:'Aurora' };
const alignmentOptions = `<option value="left">Izquierda</option><option value="center">Centro</option><option value="right">Derecha</option>`;
const labels = { ready:'Listo', running:'En carrera', paused:'En pausa', held:'Detenido', confirm:'Por confirmar', finished:'Finalizado', dnf:'Abandono (DNF)', dns:'Ausente (DNS)' };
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
async function api(path, body, method = body === undefined ? 'GET' : 'POST', download = false) {
  const binary = body instanceof File;
  const response = await fetch('/api/' + path, {
    method, cache:'no-store', headers:{'X-Race-Key':key || '', 'Content-Type':binary ? 'application/octet-stream' : 'application/json'},
    body:binary ? body : body === undefined ? undefined : JSON.stringify(body)
  });
  if (!response.ok) {
    const message = response.status === 401 ? 'Abre el enlace de control desde Transmisión en el PC.' :
      response.status === 409 ? 'La operación ya no está disponible o entra en conflicto con el estado actual.' : 'No se pudo completar la operación.';
    throw new Error(message);
  }
  if (download) return response.blob();
  return method === 'GET' ? response.json() : undefined;
}
async function run(work) {
  try { await work(); await activeRefresh; await refresh(); return true; }
  catch (error) { showError(error.message); return false; }
}
function showError(message) {
  notice(message);
  if ($('modal').open) $('dialog-error').textContent = message;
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
function control(id, action) {
  const label = actions[action] + (id ? '' : ' todos');
  const b = button(label, () => {
    if (action === 'reset') {
      const name = state?.timers.find(t => t.id === id)?.name;
      confirmAction(label, id ? '¿Reiniciar el cronómetro de ' + name + '?' :
        '¿Reiniciar todos los cronómetros y borrar los puestos?', () => command(id, action));
      return;
    }
    run(() => command(id, action));
  });
  b.classList.add('action-' + action);
  return b;
}
$('global').append(...['start','stop','pause','reset'].map(action => control(0, action)));
function ask(title, message, accept, danger = false) {
  modal(title, '');
  const text = document.createElement('p');
  text.textContent = message;
  $('fields').append(text);
  const safe = button('Cancelar', () => $('modal').close());
  const response = button(title, async () => {
    response.disabled = true;
    try { await accept(); }
    finally { response.disabled = false; }
  }, !danger);
  if (danger) response.classList.add('action-reset');
  $('dialog-actions').append(safe, response);
  safe.focus();
}
function confirmAction(title, message, work) {
  ask(title, message, async () => {
    if (await run(work)) $('modal').close();
  }, true);
}
function createCard(id) {
  const element = document.createElement('article');
  element.className = 'timer-card';
  element.innerHTML = '<div class="timer-heading"><span class="badge"></span><button class="remove-timer" type="button">×</button></div><div class="nick-row" data-alignment="center"><h3 tabindex="0"></h3></div><div class="clock-slot"><output class="clock"></output></div><div class="card-controls"></div><p class="finish-place" hidden></p>';
  const controls = Object.fromEntries(Object.keys(actions).map(action => [action, control(id, action)]));
  const finish = button('Confirmar llegada', () => confirmFinish(id), true);
  finish.classList.add('confirm-timer');
  const undo = button('Deshacer llegada', () => raceDecision(card.timer, 'undo'));
  undo.classList.add('undo-finish');
  undo.hidden = true;
  element.querySelector('.card-controls').append(controls.start, controls.pause,
    button('Copiar URL OBS', event => copyTimerUrl(id, event.currentTarget)),
    controls.stop, controls.reset, button('Ajustes', () => timerSettings(id)), finish, undo);
  const card = {element, controls, name:element.querySelector('h3'), status:element.querySelector('.badge'),
    clock:element.querySelector('output'), place:element.querySelector('.finish-place'), finish, undo, remove:element.querySelector('.remove-timer'),
    nickRow:element.querySelector('.nick-row'), width:0, height:0};
  card.remove.onclick = () => confirmAction('Eliminar participante',
    '¿Eliminar a ' + card.timer.name + '? Su enlace dejará de mostrar el cronómetro.',
    () => api('settings', {remove:id}));
  attachNameControls(card, id);
  cards.set(id, card);
  $('timers').append(element);
  slotCards.set(card.clock.parentElement, card);
  clockObserver.observe(card.clock.parentElement);
  return card;
}
function attachNameControls(card, id) {
  const {name, nickRow} = card;
  name.title = 'Doble clic para editar. Arrastra para alinear.';
  function edit() {
    if (card.editing) return;
    const form = document.createElement('form');
    const input = document.createElement('input');
    input.value = card.timer.name;
    input.required = true;
    input.maxLength = 80;
    input.setAttribute('aria-label','Nombre del participante');
    form.append(input);
    card.editing = true;
    name.hidden = true;
    nickRow.append(form);
    let ended = false;
    function done(save) {
      if (ended) return;
      ended = true;
      const value = input.value.trim();
      form.remove();
      name.hidden = false;
      card.editing = false;
      if (save && value && value !== card.timer.name) run(() => api('settings', {id, name:value}));
    }
    form.onsubmit = event => { event.preventDefault(); done(true); name.focus(); };
    input.onblur = () => done(true);
    input.onkeydown = event => { if (event.key === 'Escape') { done(false); name.focus(); } };
    input.focus();
    input.select();
  }
  name.ondblclick = edit;
  name.onkeydown = event => {
    if (event.key === 'Enter' || event.key === 'F2') { event.preventDefault(); edit(); }
    if (event.altKey && ['ArrowLeft','ArrowDown','ArrowRight'].includes(event.key)) {
      event.preventDefault();
      const alignment = {ArrowLeft:'left', ArrowDown:'center', ArrowRight:'right'}[event.key];
      run(() => api('settings', {id, alignment}));
    }
  };
  function zone(x) {
    const rect = nickRow.getBoundingClientRect();
    const ratio = (x - rect.left) / rect.width;
    return ratio < 1/3 ? 'left' : ratio > 2/3 ? 'right' : 'center';
  }
  name.onpointerdown = event => {
    if (event.button !== 0 || !event.isPrimary) return;
    const controller = new AbortController();
    const {signal} = controller;
    const start = event.clientX;
    const idToTrack = event.pointerId;
    let dragging = false;
    window.addEventListener('pointermove', move => {
      if (move.pointerId !== idToTrack) return;
      if (!dragging && Math.abs(move.clientX - start) > 7) {
        dragging = true;
        nickRow.classList.add('aligning');
      }
      if (dragging) nickRow.dataset.alignment = zone(move.clientX);
    }, {signal});
    const stop = end => {
      if (end.pointerId !== idToTrack) return;
      controller.abort();
      nickRow.classList.remove('aligning');
      if (dragging && end.type === 'pointerup') {
        const alignment = zone(end.clientX);
        run(() => api('settings', {id, alignment}));
      } else {
        nickRow.dataset.alignment = card.timer.alignment;
      }
    };
    window.addEventListener('pointerup', stop, {signal});
    window.addEventListener('pointercancel', stop, {signal});
    window.addEventListener('blur', () => {
      controller.abort();
      nickRow.classList.remove('aligning');
      nickRow.dataset.alignment = card.timer.alignment;
    }, {signal});
  };
}
function confirmFinish(id) {
  const timer = state.timers.find(t => t.id === id);
  modal('Confirmar llegada', '');
  const p = document.createElement('p');
  p.textContent = '¿Dar por finalizada la carrera de ' + timer.name + '?';
  $('fields').append(p);
  $('dialog-actions').append(
    button('Marcar abandono', () => raceDecision(timer, 'dnf')),
    button('Dejar detenido', async () => { if (await run(() => command(id, 'cancel'))) $('modal').close(); }),
    button('Confirmar puesto', async () => { if (await run(() => command(id, 'finish'))) $('modal').close(); }, true)
  );
}
function overlayUrl(path) { return (pairing.token ? local : location.origin) + path; }
async function copyTimerUrl(id, control) {
  control.disabled = true;
  notice('Conectando a Cloudflare…');
  try {
    const current = await api('live-studio');
    let address = current.address;
    if (!address && pairing.token) {
      const response = await fetch('/api/live-studio', {method:'POST', cache:'no-store', headers:{'X-Race-Key':key}});
      if (!response.ok) throw new Error(response.status === 503 ? await response.text() : 'No se pudo abrir el enlace HTTPS.');
      ({address} = await response.json());
    }
    if (!address) throw new Error('Espera a que se abra el enlace HTTPS en el PC de la carrera.');
    await copy(new URL('/t/' + id, address).href);
  } catch (error) { notice(error.message); }
  finally { control.disabled = false; }
}
async function copy(url) {
  try { await navigator.clipboard.writeText(url); notice('Enlace copiado.'); }
  catch {
    modal('Copiar enlace', '<input readonly aria-label="Enlace">');
    const field = $('fields').querySelector('input');
    field.value = url; field.select();
  }
}
function modal(title, html, save) {
  $('modal').classList.toggle('wide', title === 'Diseñar anuncio');
  $('modal-title').textContent = title;
  $('fields').innerHTML = html;
  $('dialog-error').textContent = '';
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
  const save = formSave;
  const submit = $('dialog-actions').querySelector('[type=submit]');
  if (!save || !submit || submit.disabled) return;
  submit.disabled = true;
  try { if (await run(() => save(new FormData($('form'))))) $('modal').close(); }
  finally { submit.disabled = false; }
};
const checked = value => value ? ' checked' : '';
function lookFields(look) {
  return `<fieldset><legend>Aspecto y formato</legend><div class="pair">
    <label>Color normal<input name="color" type="color" value="${look.color}"></label>
    <label>Color al finalizar<input name="finished" type="color" value="${look.finished}"></label>
    <label>Tipografía<select name="font">${fonts.map(font => `<option${font === look.font ? ' selected' : ''}>${font}</option>`).join('')}</select></label>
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
  modal('Configuración', `<div class="pair"><label>Cantidad mínima de participantes<input type="number" name="count" min="0" max="1000" value="${race.timers.length}" required></label>
    <label>Tema<select name="theme">${Object.entries(themes).map(([id,name]) => `<option value="${id}">${name}</option>`).join('')}</select></label></div>
    <label>Alineación general de nombres<select name="defaultAlignment">${alignmentOptions}</select></label>${lookFields(race.look)}
    <label class="check"><input type="checkbox" name="applyAll">Aplicar también a los participantes personalizados</label>${keyFields()}`,
  f => api('settings', {count:+f.get('count'), theme:f.get('theme'), defaultAlignment:f.get('defaultAlignment'), look:readLook(f), applyAll:f.has('applyAll'), keys:readKeys(f)}));
  $('form').elements.theme.value = race.theme;
  $('form').elements.defaultAlignment.value = race.defaultAlignment;
  fillKeys(race.keys);
};
$('add').onclick = async () => {
  if (!state || $('add').disabled) return;
  $('add').disabled = true;
  if (await run(() => api('settings', {count:state.race.timers.length + 1}))) {
    page = Math.ceil(state.timers.length / pageSize) - 1;
    layout();
    showPage();
  }
  $('add').disabled = state.race.timers.length >= 1000;
};
$('clear').onclick = () => confirmAction('Vaciar participantes',
  'Esta acción eliminará todos los participantes y sus tiempos y puestos. ¿Quieres continuar?',
  () => command(0, 'clear'));
function raceDecision(timer, action) {
  const decision = {
    undo:['Deshacer llegada', 'Volverá a correr y se corregirán los lugares posteriores.'],
    dnf:['Marcar abandono', 'Su tiempo quedará detenido y no se le asignará lugar.'],
    dns:['Marcar ausencia', 'El participante quedará como ausente y no se le asignará lugar.']
  }[action];
  confirmAction(decision[0], timer.name + '. ' + decision[1], () => command(timer.id, action));
}
function timerSettings(id) {
  const timer = state.race.timers.find(t => t.id === id);
  const runtime = state.timers.find(t => t.id === id);
  const disabled = runtime.state === 'ready' ? '' : ' disabled';
  modal('Ajustes del participante', `<label>Nick<input name="nick" maxlength="80" required></label>
    <label>Alinear nombre<select name="alignment"><option value="inherit">Usar alineación general</option>${alignmentOptions}</select></label><div class="pair">
    <label>Sentido<select name="down"${disabled}><option value="0">Ascendente</option><option value="1">Regresivo</option></select></label>
    <label>Inicio regresivo (segundos)<input name="initial" type="number" min="-3599999.999" max="3599999.999" step="0.001" value="${timer.initial/1000}"${disabled}></label></div>
    <label class="check"><input name="inherit" type="checkbox"${checked(!timer.look)}>Usar aspecto general</label>${lookFields(runtime.look)}${keyFields()}`,
    f => api('settings', {id, name:f.get('nick'), alignment:f.get('alignment'), down:f.has('down') ? f.get('down') === '1' : undefined,
      initial:f.has('initial') ? Math.round(+f.get('initial') * 1000) : undefined,
      inherit:f.has('inherit'), timerLook:f.has('inherit') ? undefined : readLook(f), keys:readKeys(f)}));
  $('form').elements.nick.value = timer.name;
  $('form').elements.alignment.value = timer.alignment ?? 'inherit';
  $('form').elements.down.value = timer.down ? '1' : '0';
  fillKeys(timer.keys);
  const decisions = { ready:['dns','Marcar ausencia'] };
  const decision = decisions[runtime.state] ||
    (['running','paused','held','confirm'].includes(runtime.state) ? ['dnf','Marcar abandono'] : null);
  if (decision) $('fields').prepend(button(decision[1], () => raceDecision(runtime, decision[0])));
}
$('broadcast').onclick = () => {
  modal('Transmisión', `<div class="actions"><button type="button" id="podium">Copiar URL de anuncios</button><button type="button" id="edit-podium">Diseñar anuncio</button></div><div id="links"></div>
    <fieldset><legend>Sonidos en la transmisión</legend><label>Reproducir al<select id="sound-type"><option value="start">Iniciar la carrera</option><option value="place">Confirmar un puesto</option></select></label>
    <label id="place-label" hidden>Puesto<input id="place" type="number" min="1" value="1"></label>
    <label>Archivo de audio (máx. 20 MB)<input id="sound-file" type="file" accept="audio/*"></label>
    <div class="actions"><button id="upload" type="button">Guardar sonido</button><button id="clear-sound" type="button">Quitar sonido</button></div><p id="sound-status" role="status"></p></fieldset>`);
  if (pairing.token) addLiveStudioControls();
  $('edit-podium').onclick = editPodium;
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
function addLiveStudioControls() {
  const group = document.createElement('fieldset');
  group.innerHTML = '<legend>TikTok LIVE Studio</legend><p>El enlace HTTPS temporal comparte la fuente de transmisión mientras mantengas el túnel activo.</p><label>Fuente<select></select></label><div class="actions"></div><p role="status"></p><input aria-label="Enlace HTTPS de LIVE Studio" readonly hidden>';
  $('fields').append(group);
  const select = group.querySelector('select');
  for (const timer of state?.timers ?? []) select.add(new Option(timer.name, '/t/' + timer.id));
  const status = group.querySelector('[role=status]');
  let address;
  const link = group.querySelector('input');
  const render = () => {
    stop.disabled = !address;
    copyLink.disabled = !select.value;
    link.hidden = !address || !select.value;
    link.value = address ? address + select.value : '';
  };
  select.onchange = render;
  async function change(method) {
    copyLink.disabled = stop.disabled = select.disabled = true;
    status.textContent = method === 'POST' ? 'Creando enlace HTTPS…' : '';
    try {
      const response = await fetch('/api/live-studio', {method, cache:'no-store', headers:{'X-Race-Key':key}});
      if (!response.ok) throw new Error(response.status === 503 ? await response.text() : 'No se pudo cambiar el estado del enlace.');
      address = method === 'DELETE' ? null : (await response.json()).address;
      status.textContent = '';
      return true;
    } catch (error) { status.textContent = error.message; return false; }
    finally { select.disabled = false; render(); }
  }
  const stop = button('Cerrar enlace', () => change('DELETE'));
  const copyLink = button('Copiar enlace HTTPS', async () => {
    if (!address && !await change('POST')) return;
    try { await navigator.clipboard.writeText(link.value); status.textContent = 'Enlace copiado.'; }
    catch { link.focus(); link.select(); }
  });
  group.querySelector('.actions').append(copyLink, stop);
  render();
  copyLink.disabled = true;
  api('live-studio').then(result => { address = result.address; }).catch(() => {}).finally(render);
}
const resultFormat = {hours:true, minutes:true, seconds:true, decimals:3};
function eventTabs(mode) {
  const links = document.createElement('div');
  links.className = 'actions';
  for (const [id,label] of [['templates','Plantillas'],['results','Resultados']]) {
    const tab = button(label, () => openEvents(id), mode === id);
    tab.disabled = mode === id;
    links.append(tab);
  }
  $('fields').prepend(links);
}
async function openEvents(mode = 'templates') {
  const heading = mode === 'templates' ? 'Plantillas de evento' : 'Resultados guardados';
  const form = mode === 'templates'
    ? '<label>Nombre para guardar la configuración actual<input name="templateName" required maxlength="80"></label>'
    : '';
  modal(heading, form + '<div id="event-list" class="event-list"><p>Cargando…</p></div>',
    mode === 'templates' ? values => api('templates', {name:values.get('templateName')}) : undefined);
  if (mode === 'templates') $('dialog-actions').querySelector('[type=submit]').textContent = 'Guardar plantilla';
  eventTabs(mode);
  const list = $('event-list');
  try {
    const records = await api(mode);
    if (!list.isConnected) return;
    list.replaceChildren();
    if (!records.length) {
      const message = document.createElement('p');
      message.textContent = mode === 'templates' ? 'Aún no hay plantillas.' : 'Los resultados se guardan cuando todos tienen un estado final.';
      list.append(message);
    }
    for (const record of records) {
      const row = document.createElement('article');
      row.className = 'event-entry';
      const label = document.createElement('strong');
      label.textContent = record.name + (mode === 'templates'
        ? ' · ' + record.count + ' participantes' : ' · ' + new Date(record.date).toLocaleString());
      const actions = document.createElement('div');
      actions.className = 'actions';
      row.append(label, actions);
      list.append(row);
      if (mode === 'templates') {
        const load = button('Cargar', () => confirmAction('Cargar plantilla',
          'Se reemplazará la lista actual y se generarán nuevos enlaces de OBS. Termina o reinicia la carrera antes de cargarla.',
          () => api('templates/' + record.id + '/load', {})));
        actions.append(load, button('Eliminar', () => confirmAction('Eliminar plantilla', 'Eliminar ' + record.name + '?',
          () => api('templates/' + record.id, undefined, 'DELETE'))));
      } else {
        actions.append(button('Ver resultados', () => showResult(record)),
          button('Exportar CSV', () => exportResult(record)));
      }
    }
  } catch (error) {
    if (list.isConnected) { list.replaceChildren(); showError(error.message); }
  }
}
function showResult(record) {
  modal('Resultados', '<div class="result-scroll"><table class="result-table"><thead><tr><th>Lugar</th><th>Participante</th><th>Estado</th><th>Tiempo</th></tr></thead><tbody></tbody></table></div>');
  const table = $('fields').querySelector('tbody');
  for (const entry of record.entries) {
    const row = table.insertRow();
    for (const value of [entry.place ?? '—', entry.name, labels[entry.state],
      entry.elapsed === null ? '—' : format(entry.elapsed, resultFormat)])
      row.insertCell().textContent = value;
  }
  $('dialog-actions').append(button('Volver al historial', () => openEvents('results')),
    button('Exportar CSV', () => exportResult(record), true));
}
async function exportResult(record) {
  try {
    const blob = await api('results/' + record.id + '/csv', undefined, 'GET', true);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gengaez-resultados-' + record.date.slice(0,16).replace('T','-').replace(':','') + '.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) { showError(error.message); }
}
$('events').onclick = () => openEvents();

function editPodium() {
  if (!state) return;
  const design = structuredClone(state.race.podium);
  const sample = {place:1, name:state.timers[0]?.name || 'Participante', time:'00:24:06'};
  modal('Diseñar anuncio', `<div id="podium-preview" class="podium-preview" aria-label="Vista previa de 1280 × 720"></div>
    <div class="section podium-toolbar"><span>1280 × 720 · Arrastra el texto para moverlo.</span><button id="replay" type="button">Reproducir</button></div>
    <div class="pair"><label>Tema<select name="podium-theme">${Object.entries(podiumThemes).map(([id,name]) => `<option value="${id}">${name}</option>`).join('')}</select></label>
    <label>Tipografía<select name="podium-font">${fonts.map(font => `<option>${font}</option>`).join('')}</select></label></div>
    <div class="podium-controls">${Object.entries(podiumParts).map(([part,label]) => `<fieldset><legend>${label}</legend>
      <div class="podium-axis"><label>X (%)<input type="number" name="${part}-x" min="8" max="92" required></label>
      <label>Y (%)<input type="number" name="${part}-y" min="8" max="92" required></label></div>
      <label>Tamaño (px)<input type="number" name="${part}-size" min="20" max="144" required></label></fieldset>`).join('')}</div>`,
    () => api('settings', {podium:design}));
  const stage = $('podium-preview');
  const fields = $('form').elements;
  podiumStage(stage);
  fields['podium-theme'].value = design.theme;
  fields['podium-font'].value = design.font;
  const draw = () => renderPodium(stage, design, sample);
  for (const part of Object.keys(podiumParts)) {
    const item = stage.querySelector('[data-part=' + part + ']');
    for (const prop of ['x','y','size']) {
      const input = fields[part + '-' + prop];
      input.value = design[part][prop];
      input.oninput = () => {
        if (!input.validity.valid) return;
        design[part][prop] = +input.value;
        draw();
      };
    }
    let drag;
    item.onpointerdown = event => {
      if (event.button !== 0) return;
      const rect = stage.getBoundingClientRect();
      drag = { id:event.pointerId, x:event.clientX, y:event.clientY, width:rect.width,
        height:rect.height, startX:design[part].x, startY:design[part].y };
      item.setPointerCapture(event.pointerId);
    };
    item.onpointermove = event => {
      if (drag?.id !== event.pointerId) return;
      const x = drag.startX + (event.clientX - drag.x) / drag.width * 100;
      const y = drag.startY + (event.clientY - drag.y) / drag.height * 100;
      for (const [prop,value] of Object.entries({x,y})) {
        design[part][prop] = Math.round(Math.max(8, Math.min(92, value)));
        fields[part + '-' + prop].value = design[part][prop];
      }
      draw();
    };
    item.onlostpointercapture = () => { drag = undefined; };
  }
  fields['podium-theme'].onchange = event => { design.theme = event.target.value; draw(); };
  fields['podium-font'].onchange = event => { design.font = event.target.value; draw(); };
  $('replay').onclick = () => replayPodium(stage);
  draw();
  replayPodium(stage);
}

let page = 0, pageSize = 1;
function showPage() {
  if (!state) return;
  const total = Math.max(1, Math.ceil(state.timers.length / pageSize));
  page = Math.max(0, Math.min(total - 1, page));
  $('pages').hidden = total === 1;
  $('page-number').textContent = (page + 1) + ' / ' + total;
  $('prev-page').disabled = page === 0;
  $('next-page').disabled = page === total - 1;
  state.timers.forEach((timer, index) => {
    const card = cards.get(timer.id);
    if (card) card.element.hidden = Math.floor(index / pageSize) !== page;
  });
}
function layout() {
  if (!state) return;
  const grid = $('timers');
  const width = grid.clientWidth;
  const height = grid.clientHeight;
  const columns = Math.max(1, Math.min(state.timers.length, Math.floor((width + 8) / 250)));
  const rows = Math.max(1, Math.floor((height + 8) / (matchMedia('(pointer: coarse)').matches ? 180 : 166)));
  pageSize = columns * rows;
  grid.style.setProperty('--columns', columns);
  grid.style.setProperty('--rows', Math.max(1, Math.min(rows, Math.ceil(state.timers.length / columns))));
  showPage();
}
$('prev-page').onclick = () => { page--; showPage(); };
$('next-page').onclick = () => { page++; showPage(); };
new ResizeObserver(layout).observe($('timers'));
const slotCards = new WeakMap();
const clockObserver = new ResizeObserver(entries => {
  for (const entry of entries) {
    const card = slotCards.get(entry.target);
    if (!card) continue;
    card.width = entry.contentRect.width;
    card.height = entry.contentRect.height;
    card.drawKey = '';
  }
});

let activeRefresh;
function refresh() {
  if (!activeRefresh) activeRefresh = loadState().finally(() => { activeRefresh = undefined; });
  return activeRefresh;
}
async function loadState() {
  try {
    const start = performance.now();
    state = await api('state');
    const at = (start + performance.now()) / 2;
    document.documentElement.dataset.theme = state.race.theme;
    $('summary').textContent = `${state.timers.length} participantes · ${state.timers.filter(t => t.state === 'running').length} en carrera`;
    if (state.hotkeyErrors.length) notice(state.hotkeyErrors.join(' · '));
    const empty = state.timers.length === 0;
    $('clear').disabled = empty;
    $('empty-timers').hidden = !empty;
    for (const button of $('global').querySelectorAll('button')) button.disabled = empty;
    const available = new Set(state.timers.map(t => t.id));
    for (const [id, card] of cards) if (!available.has(id)) { clockObserver.unobserve(card.clock.parentElement); card.element.remove(); cards.delete(id); }
    for (const timer of state.timers) {
      const card = cards.get(timer.id) || createCard(timer.id);
      card.timer = {...timer, at};
      if (card.name.textContent !== timer.name) card.name.textContent = timer.name;
      if (!card.nickRow.classList.contains('aligning')) card.nickRow.dataset.alignment = timer.alignment;
      card.remove.disabled = state.timers.length === 1;
      card.remove.setAttribute('aria-label', 'Eliminar a ' + timer.name);
      card.remove.title = card.remove.disabled ? 'Debe quedar al menos un participante' : 'Eliminar a ' + timer.name;
      const ranked = timer.state === 'finished' && timer.place >= 1 && timer.place <= 8;
      card.status.textContent = labels[timer.state];
      card.place.hidden = !ranked;
      card.place.textContent = ranked ? `${timer.place}° lugar` : '';
      card.place.dataset.place = ranked ? timer.place : '';
      card.finish.hidden = timer.state !== 'confirm';
      const finished = timer.state === 'finished';
      card.undo.hidden = !finished;
      card.controls.start.hidden = finished;
      card.controls.pause.hidden = finished;
      card.element.classList.toggle('awaiting-finish', !card.finish.hidden);
      card.controls.start.disabled = !['ready','paused','held','confirm'].includes(timer.state);
      card.controls.pause.disabled = timer.state !== 'running';
      card.controls.stop.disabled = !['running','paused','held'].includes(timer.state);
      const appearance = JSON.stringify([timer.look, timer.state === 'finished']);
      if (appearance !== card.appearance) {
        paint(card.clock, timer.look, timer.state === 'finished');
        card.appearance = appearance;
        card.drawKey = '';
      }
    }
    layout();
    const pending = state.timers.filter(t => t.state === 'confirm');
    if (pending.length === 1 && !$('modal').open && !lastPending.has(pending[0].id))
      confirmFinish(pending[0].id);
    lastPending = new Set(pending.map(t => t.id));
  } catch (error) { notice(error.message); }

}
let lastPending = new Set();
function draw(now) {
  for (const card of cards.values()) {
    const value = format(current(card.timer, now), card.timer.look);
    if (card.element.hidden || !card.width || value === card.drawKey) continue;
    fitClock(card.clock, value, card.timer.look, card.width, card.height);
    card.drawKey = value;
  }
  requestAnimationFrame(draw);
}
if (!sessionStorage.getItem('splashShown')) {
  const splash = $('splash');
  const img = splash.querySelector('img');
  img.onload = () => { splash.hidden = false; setTimeout(() => { splash.hidden = true; }, 1100); };
  img.src = '/startup-logo.png';
  sessionStorage.setItem('splashShown', 'yes');
}
const logo = $('brand-logo');
logo.onload = () => { logo.hidden = false; };
logo.src = '/brand-logo.png';
refresh();
setInterval(refresh, 300);
requestAnimationFrame(draw);

if (pairing.token) {
  const pin = button('Anclar', async () => {
    try {
      const response = await fetch('/api/pin', {method:'POST', headers:{'X-Race-Key':key}});
      if (!response.ok) throw new Error('Activa la ventana del panel y vuelve a pulsar Anclar.');
      const {pinned} = await response.json();
      pin.textContent = pinned ? 'Desanclar' : 'Anclar';
    } catch (error) { notice(error.message); }
  });
  document.querySelector('nav').prepend(pin);
}
