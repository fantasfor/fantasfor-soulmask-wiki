// Busca geral da barra lateral: acha itens, receitas, criaturas, chefes, máscaras, talentos, conquistas, comandos
// e páginas do menu. Índice compacto gerado no build (assets/data/search-index.json, tools/build_search.py),
// baixado só quando a pessoa começa a digitar. Tolerante: sem acento, palavras fora de ordem e pequenos erros.
import { t, getLang } from './i18n.js';
import { loadData, esc, normalize } from './data.js';

// ordem dos grupos e quantos de cada aparecem
const GROUPS = [
  ['p', 'search.kind.page', 4], ['i', 'search.kind.item', 6], ['r', 'search.kind.recipe', 6], ['m', 'search.kind.mask', 4],
  ['b', 'search.kind.boss', 5], ['c', 'search.kind.creature', 5], ['t', 'search.kind.talent', 5],
  ['a', 'search.kind.achievement', 4], ['k', 'search.kind.command', 4],
];
const LIMIT = new Map(GROUPS.map(([k, , n]) => [k, n]));

let index = null;      // [{ type, target, pt, en, icon, words: [...] }]
let loading = null;

function words(s) {
  return normalize(s).split(/[^a-z0-9]+/).filter(Boolean);
}

async function loadIndex() {
  if (index) return index;
  if (!loading) {
    loading = loadData('search-index').then((rows) => {
      index = rows.map(([type, target, pt, en, icon, kw]) => ({
        type, target, pt, en, icon: icon ? `assets/img/${icon}${icon.includes('.') ? '' : '.webp'}` : '',
        words: [...new Set(words(`${pt} ${en} ${kw || ''}`))], full: normalize(`${pt} ${en}`),
      }));
      return index;
    }).catch(() => { loading = null; return []; });
  }
  return loading;
}

// páginas do menu lateral, no idioma atual
function pageEntries() {
  return [...document.querySelectorAll('#site-sidebar .nav-link[data-page]')].map((a) => ({
    type: 'p', target: a.dataset.page === 'home' ? 'home' : a.dataset.page, pt: a.textContent.trim(), en: a.textContent.trim(),
    icon: '', words: words(a.textContent), full: normalize(a.textContent),
  }));
}

// distância de edição com no máximo `max` erros (troca, falta, sobra ou inversão de letras)
function within(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return false;
  const prev2 = []; let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < best) best = v;
    }
    if (best > max) return false;
    prev2.splice(0, prev2.length, ...prev);
    prev = cur;
  }
  return prev[b.length] <= max;
}

// nota de uma palavra digitada contra as palavras do nome (0 = não bate)
function tokenScore(tok, ws) {
  let best = 0;
  const max = tok.length >= 7 ? 2 : tok.length >= 4 ? 1 : 0;
  for (const w of ws) {
    if (w === tok) return 10;
    if (w.startsWith(tok)) best = Math.max(best, 7);
    else if (tok.length >= 3 && w.includes(tok)) best = Math.max(best, 4);
    else if (max && within(tok, w.slice(0, tok.length + 1), max)) best = Math.max(best, 2);
    else if (max && within(tok, w, max)) best = Math.max(best, 2);
  }
  return best;
}

function search(q, list) {
  const qn = normalize(q).trim();
  const toks = words(qn);
  if (!toks.length) return [];
  const out = [];
  for (const e of list) {
    let s = 0;
    for (const tok of toks) {
      const v = tokenScore(tok, e.words);
      if (!v) { s = 0; break; }
      s += v;
    }
    if (!s) continue;
    if (e.full.startsWith(qn)) s += 6;
    else if (e.full.includes(qn)) s += 3;
    s -= Math.min(4, e.full.length / 30);   // nomes curtos primeiro quando empatam
    out.push({ e, s });
  }
  return out.sort((a, b) => b.s - a.s);
}

export function setupSiteSearch(goTo) {
  const input = document.querySelector('.sidebar-search');
  const wrapper = document.querySelector('.sidebar-search-wrapper');
  if (!input || !wrapper || wrapper.dataset.searchReady === 'true') return;
  wrapper.dataset.searchReady = 'true';
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('aria-expanded', 'false');
  const results = document.createElement('div');
  results.className = 'sidebar-search-results';
  results.setAttribute('role', 'listbox');
  results.hidden = true;
  wrapper.appendChild(results);

  const clear = () => { results.innerHTML = ''; results.hidden = true; input.setAttribute('aria-expanded', 'false'); };
  const name = (e) => (getLang() === 'en' ? e.en || e.pt : e.pt || e.en);
  let seq = 0;
  async function render() {
    const q = input.value.trim();
    const my = ++seq;
    if (normalize(q).replace(/\s/g, '').length < 2) { clear(); return; }
    if (!index) {
      results.innerHTML = `<div class="sidebar-search-empty">${esc(t('site.loading'))}</div>`;
      results.hidden = false;
    }
    const list = await loadIndex();
    if (my !== seq) return;
    const hits = search(q, pageEntries().concat(list));
    const byType = new Map();
    hits.forEach(({ e }) => {
      const arr = byType.get(e.type) || [];
      if (arr.length < (LIMIT.get(e.type) || 4)) { arr.push(e); byType.set(e.type, arr); }
    });
    const html = GROUPS.filter(([k]) => byType.has(k)).map(([k, label]) => `
      <div class="ss-group" role="group" aria-label="${esc(t(label))}">
        <div class="ss-group-title">${esc(t(label))}</div>
        ${byType.get(k).map((e) => `<button type="button" class="sidebar-search-result" role="option" data-target="${esc(e.target)}">
          ${e.icon ? `<img src="${esc(e.icon)}" alt="" loading="lazy" />` : '<span class="ss-ico" aria-hidden="true"></span>'}
          <strong>${esc(name(e))}</strong><span>${esc(t(label))}</span></button>`).join('')}
      </div>`).join('');
    results.innerHTML = html || `<div class="sidebar-search-empty">${esc(t('site.noResults'))}</div>`;
    results.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }

  const open = (btn) => {
    input.value = '';
    clear();
    goTo(btn.dataset.target);
  };
  input.addEventListener('focus', () => { loadIndex(); }, { once: true });
  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    const btns = [...results.querySelectorAll('.sidebar-search-result')];
    if (e.key === 'Escape') { input.value = ''; clear(); return; }
    if (e.key === 'Enter' && btns[0]) { e.preventDefault(); open(btns[0]); return; }
    if (e.key === 'ArrowDown' && btns[0]) { e.preventDefault(); btns[0].focus(); }
  });
  results.addEventListener('keydown', (e) => {
    const btns = [...results.querySelectorAll('.sidebar-search-result')];
    const i = btns.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); btns[Math.min(btns.length - 1, i + 1)]?.focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); if (i <= 0) input.focus(); else btns[i - 1].focus(); }
    if (e.key === 'Escape') { input.focus(); clear(); }
  });
  results.addEventListener('click', (e) => {
    const r = e.target.closest('.sidebar-search-result');
    if (r) open(r);
  });
  document.addEventListener('click', (e) => { if (!wrapper.contains(e.target)) clear(); });
}
