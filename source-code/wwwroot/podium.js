export const podiumThemes = { campeonato:'Campeonato', neon:'Neón', editorial:'Editorial' };
export const podiumParts = { place:'Puesto', name:'Participante', time:'Tiempo' };

export function podiumStage(container) {
  container.classList.add('podium-stage');
  container.innerHTML = '<div class="podium-backdrop"></div><div class="podium-ring"></div><div class="podium-particles" aria-hidden="true"></div>';
  const particles = container.querySelector('.podium-particles');
  for (let i = 0; i < 24; i++) {
    const particle = document.createElement('i');
    const angle = i * Math.PI / 12;
    const radius = 32 + (i % 4) * 4;
    particle.style.setProperty('--x', Math.cos(angle) * radius + 'cqw');
    particle.style.setProperty('--y', Math.sin(angle) * radius * .62 + 'cqw');
    particle.style.setProperty('--delay', (i % 6) * 35 + 'ms');
    particle.style.setProperty('--spin', (i % 2 ? 420 : -380) + 'deg');
    particles.append(particle);
  }
  for (const part of Object.keys(podiumParts)) {
    const node = document.createElement('div');
    node.className = 'podium-text';
    node.dataset.part = part;
    container.append(node);
  }
}

export function renderPodium(stage, design, content) {
  stage.dataset.theme = design.theme;
  stage.style.fontFamily = '"' + design.font + '", sans-serif';
  stage.dataset.winner = String(content.place === 1);
  const label = content.place === 1 ? '1.er lugar' : content.place === 2 ? '2.º lugar' : content.place === 3 ? '3.er lugar' : 'Puesto ' + content.place;
  for (const [part, text] of Object.entries({place:label, name:content.name, time:content.time})) {
    const node = stage.querySelector('[data-part=' + part + ']');
    const {x, y, size} = design[part];
    const available = 2 * Math.min(x, 100 - x) - 2;
    node.style.left = x + '%';
    node.style.top = y + '%';
    node.style.maxWidth = available + '%';
    node.style.fontSize = 'min(' + size / 12.8 + 'cqw, ' + available / Math.max(2, [...text].length * .65) + 'cqw)';
    node.textContent = text;
  }
}

export function replayPodium(stage) {
  stage.classList.remove('playing');
  void stage.offsetWidth;
  stage.classList.add('playing');
}
