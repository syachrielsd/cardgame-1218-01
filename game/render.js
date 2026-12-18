// render.js — DOM building blocks: card faces, hearts, tide pips, floating FX.

export function cardElement(card, cls = '') {
  const el = document.createElement('div');
  el.className = `card ${card.suit} ${cls}`;
  el.dataset.cardId = card.id;
  el.dataset.glyph = card.glyph;
  el.innerHTML =
    `<span class="cost" title="Tide cost">${card.cost}</span>` +
    `<span class="power" title="Power">${card.power}</span>` +
    `<div class="suit-glyph">${card.glyph}</div>` +
    `<div class="card-name">${card.name}</div>` +
    (card.text ? `<div class="card-text">${card.text}</div>` : '');
  return el;
}

export function heartsFor(life) {
  const full = Math.max(0, Math.min(10, Math.round(life / 2)));
  return '♥'.repeat(full) + '<span style="color:#5a7180">' + '♥'.repeat(10 - full) + '</span>';
}

export function tidePips(tide, maxTide) {
  return '●'.repeat(Math.max(0, tide)) +
    '<span style="color:#33525f">' + '●'.repeat(Math.max(0, maxTide - tide)) + '</span>';
}

export function floater(layer, x, y, text, colour) {
  const el = document.createElement('div');
  el.className = 'floater';
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.color = colour;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1300);
}

/** Win flourish: a burst of lantern sparks from a point on the stage. */
export function sparkBurst(layer, x, y, count = 26) {
  const glyphs = ['✦', '🏮', '✧', '●'];
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'spark';
    el.textContent = glyphs[i % glyphs.length];
    const ang = (i / count) * Math.PI * 2;
    const dist = 130 + (i % 5) * 55;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.setProperty('--dx', `${Math.cos(ang) * dist}px`);
    el.style.setProperty('--dy', `${Math.sin(ang) * dist - 90}px`);
    el.style.animationDelay = `${(i % 7) * 45}ms`;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 2100);
  }
}
