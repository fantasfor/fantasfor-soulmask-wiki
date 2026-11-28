// Caixa de dica decorada (a mesma da dica de talentos do Builder Maker: classe .talent-tip) para qualquer ícone
// com data-tip="tipo:id". Aparece ao passar o mouse; no celular, ao tocar (some ao tocar fora ou rolar).
// Uso: bindInfoTip(container, (tipo, id) => ({ icon, name, sub, desc, color }) | null)
import { esc, escLines } from './data.js';

let tip = null;
let tipFor = null;
let timer = null;

function el() {
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'talent-tip info-tip';
    tip.setAttribute('role', 'tooltip');
    tip.hidden = true;
  }
  // o Builder Maker remove as .talent-tip antigas ao abrir: recoloca se for preciso
  if (!tip.isConnected) document.body.appendChild(tip);
  return tip;
}

export function hideInfoTip() {
  clearTimeout(timer);
  tipFor = null;
  if (tip) tip.hidden = true;
}

function place(target) {
  const r = target.getBoundingClientRect();
  const pad = 8;
  tip.style.left = '0px';
  tip.style.top = '0px';
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  let top = r.bottom + pad;                                     // embaixo do ícone...
  if (top + h > window.innerHeight - pad) top = r.top - h - pad; // ...ou em cima, se não couber
  top = Math.max(pad, Math.min(top, window.innerHeight - h - pad));
  let left = r.left + r.width / 2 - w / 2;
  left = Math.max(pad, Math.min(left, window.innerWidth - w - pad));
  tip.style.left = `${Math.round(left)}px`;
  tip.style.top = `${Math.round(top)}px`;
}

function show(target, resolve) {
  const raw = target.dataset.tip || '';
  const i = raw.indexOf(':');
  const info = i > 0 ? resolve(raw.slice(0, i), raw.slice(i + 1)) : null;
  if (!info) return;
  const box = el();
  box.style.setProperty('--tip-color', info.color || '#ecd760');
  box.innerHTML = `<div class="talent-tip-head">${info.icon ? `<img src="${esc(info.icon)}" alt="" />` : ''}<div><strong>${esc(info.name || '')}</strong>${info.sub ? `<span>${esc(info.sub)}</span>` : ''}</div></div>
    ${info.desc ? `<p>${escLines(info.desc)}</p>` : ''}`;
  box.hidden = false;
  tipFor = target;
  place(target);
}

let globalBound = false;
export function bindInfoTip(container, resolve) {
  if (!container || container.dataset.infoTip) return;
  container.dataset.infoTip = '1';
  container.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const target = e.target.closest('[data-tip]');
    if (!target || target === tipFor) return;
    clearTimeout(timer);
    timer = setTimeout(() => show(target, resolve), 60);
  });
  container.addEventListener('pointerout', (e) => {
    const target = e.target.closest('[data-tip]');
    if (target && !target.contains(e.relatedTarget)) hideInfoTip();
  });
  container.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    const target = e.target.closest('[data-tip]');
    if (target) show(target, resolve); else hideInfoTip();
  });
  if (!globalBound) {
    globalBound = true;
    window.addEventListener('scroll', () => { if (tip && !tip.hidden) hideInfoTip(); }, true);
    window.addEventListener('hashchange', hideInfoTip);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideInfoTip(); });
  }
}
