// Ícone "?" de ajuda: as instruções de uso das páginas ("Digite o nome...", "Como funciona"...) ficam num
// balão que aparece ao passar o mouse, ao focar com o teclado (Tab) e ao tocar/clicar (abre e fecha).
//
// No HTML das páginas:
//   <button type="button" class="help-tip" data-help-key="wb.pickHint" data-i18n-aria="help.label" aria-label="Ajuda">?</button>
//   data-help-key  = chave i18n (várias separadas por espaço viram uma lista)
//   data-help-html = "1" quando a(s) chave(s) têm HTML (links, <code>, <strong>)
//   data-help      = texto já pronto (para textos com valores, montados pelo JS)
// No JS: helpTip('wb.treeHint') ou helpTip(null, { text: t('comfort.howto', {...}) }) devolve o HTML do botão.
// O texto é lido na hora de abrir, então segue o idioma escolhido (PT/EN).
import { t } from './i18n.js';
import { esc } from './data.js';

export function helpTip(keys, opts = {}) {
  const attrs = keys ? ` data-help-key="${esc(Array.isArray(keys) ? keys.join(' ') : keys)}"` : ` data-help="${esc(opts.text || '')}"`;
  return `<button type="button" class="help-tip${opts.cls ? ` ${opts.cls}` : ''}"${attrs}${opts.html ? ' data-help-html="1"' : ''}${opts.title ? ` data-help-title="${esc(opts.title)}"` : ''} aria-label="${esc(t('help.label'))}" aria-expanded="false">?</button>`;
}

let bubble = null;
let owner = null;    // botão cujo balão está aberto
let pinned = false;  // aberto por clique/toque: só fecha com outro clique, Esc ou clique fora
let hideTimer = null;

function box() {
  if (!bubble) {
    bubble = document.createElement('div');
    bubble.className = 'help-tip-bubble';
    bubble.id = 'help-tip-bubble';
    bubble.setAttribute('role', 'tooltip');
    bubble.hidden = true;
    bubble.addEventListener('pointerenter', () => clearTimeout(hideTimer));
    bubble.addEventListener('pointerleave', (e) => { if (!pinned && e.pointerType !== 'touch') hideSoon(); });
  }
  if (!bubble.isConnected) document.body.appendChild(bubble);
  return bubble;
}

function content(btn) {
  // data-help-title: chave i18n de um título opcional no balão (ex.: "Como funciona")
  const title = btn.dataset.helpTitle ? `<strong class="help-tip-title">${esc(t(btn.dataset.helpTitle))}</strong>` : '';
  if (btn.dataset.help != null && !btn.dataset.helpKey) return btn.dataset.help ? `${title}<p>${esc(btn.dataset.help)}</p>` : '';
  const keys = (btn.dataset.helpKey || '').split(/\s+/).filter(Boolean);
  const html = btn.dataset.helpHtml === '1';
  const one = (k) => (html ? t(k) : esc(t(k)));
  if (keys.length > 1) return `${title}<ul>${keys.map((k) => `<li>${one(k)}</li>`).join('')}</ul>`;
  return keys.length ? `${title}<p>${one(keys[0])}</p>` : '';
}

function place() {
  if (!owner || !bubble || bubble.hidden) return;
  const r = owner.getBoundingClientRect();
  const pad = 8;
  const vw = document.documentElement.clientWidth || window.innerWidth;
  const vh = window.innerHeight;
  bubble.style.left = '0px';
  bubble.style.top = '0px';
  const w = bubble.offsetWidth;
  const h = bubble.offsetHeight;
  let top = r.bottom + pad;                                    // embaixo do "?"...
  if (top + h > vh - pad && r.top - h - pad >= pad) top = r.top - h - pad; // ...ou em cima, se não couber
  top = Math.max(pad, Math.min(top, vh - h - pad));
  let left = r.left + r.width / 2 - w / 2;
  left = Math.max(pad, Math.min(left, vw - w - pad));
  bubble.style.left = `${Math.round(left)}px`;
  bubble.style.top = `${Math.round(top)}px`;
}

function show(btn, pin) {
  clearTimeout(hideTimer);
  if (owner && owner !== btn) hide();
  const b = box();
  if (owner !== btn || b.hidden) {
    b.innerHTML = content(btn);
    if (!b.innerHTML) return;
    b.hidden = false;
    owner = btn;
    btn.setAttribute('aria-describedby', b.id);
  }
  pinned = pinned || !!pin;
  btn.setAttribute('aria-expanded', String(pinned));
  btn.classList.add('is-open');
  place();
}

export function hideHelpTip() {
  clearTimeout(hideTimer);
  if (owner) {
    owner.removeAttribute('aria-describedby');
    owner.setAttribute('aria-expanded', 'false');
    owner.classList.remove('is-open');
  }
  owner = null;
  pinned = false;
  if (bubble) bubble.hidden = true;
}
const hide = hideHelpTip;

function hideSoon() {
  clearTimeout(hideTimer);
  hideTimer = setTimeout(hide, 150);
}

let ready = false;
export function initHelpTips() {
  if (ready) return;
  ready = true;
  const tipOf = (e) => (e.target instanceof Element ? e.target.closest('.help-tip') : null);

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const btn = tipOf(e);
    if (btn) show(btn, false);
  });
  document.addEventListener('pointerout', (e) => {
    if (e.pointerType === 'touch' || pinned) return;
    const btn = tipOf(e);
    if (btn && btn === owner && !btn.contains(e.relatedTarget)) hideSoon();
  });
  document.addEventListener('focusin', (e) => {
    const btn = tipOf(e);
    if (btn) show(btn, false);
  });
  document.addEventListener('focusout', (e) => {
    const btn = tipOf(e);
    if (btn && btn === owner && !pinned && !(bubble && bubble.contains(e.relatedTarget))) hideSoon();
  });
  // clique/toque: abre e fixa; clicar de novo fecha. Captura: o clique no "?" não chega aos
  // cliques da página (linhas de tabela, <summary>, <label>), que abririam outra coisa.
  document.addEventListener('click', (e) => {
    const btn = tipOf(e);
    if (btn) {
      e.preventDefault();
      e.stopPropagation();
      if (owner === btn && pinned) hide(); else show(btn, true);
      return;
    }
    if (owner && !(bubble && bubble.contains(e.target))) hide();
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && owner) { const b = owner; hide(); b.focus(); } });
  window.addEventListener('scroll', () => { if (owner) { if (owner.isConnected) place(); else hide(); } }, true);
  window.addEventListener('resize', () => { if (owner) place(); });
  window.addEventListener('hashchange', hide);
  window.addEventListener('langchange', hide);
}
