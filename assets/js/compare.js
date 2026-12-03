// Modo comparar (Armas, peças de Armaduras): escolhe 2 itens pelo botão "Comparar" do card e vê lado a lado os
// atributos em cada qualidade, com a diferença em verde (melhor) e vermelho (pior).
// Regras de cálculo da página Base de cálculos: a qualidade multiplica só os atributos de pacote (qmul);
// os fixos (nq) não mudam. Atributos sorteados não entram (o card do item mostra o sorteio).
import { t, pick } from './i18n.js';
import { esc, fmtNum, statParts, iconImg, rarityIcon, rarityName } from './data.js';

// atributos em que menos é melhor
const LOWER_BETTER = new Set(['ShengYinRatio', 'weight']);

/**
 * root: raiz da página; key: chave da sessão (ex.: 'weapons'); getItem(id) -> item; meta: meta.json.
 * Devolve { toggleHtml(id), refresh() } para a página pôr o botão nos cards e atualizar os botões.
 */
export function initCompare(root, { key, getItem, meta }) {
  const SKEY = `soulmask-compare-${key}`;
  let chosen = [];
  try { chosen = JSON.parse(sessionStorage.getItem(SKEY) || '[]').filter((id) => getItem(id)).slice(0, 2); } catch (e) { chosen = []; }
  let quality = 5;   // começa no Mítico (o maior multiplicador)

  root.querySelectorAll('.cmp-bar, .cmp-modal').forEach((n) => n.remove());
  const bar = document.createElement('div');
  bar.className = 'cmp-bar';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', t('cmp.title'));
  root.appendChild(bar);
  const modal = document.createElement('div');
  modal.className = 'cmp-modal';
  modal.hidden = true;
  root.appendChild(modal);

  const save = () => { try { sessionStorage.setItem(SKEY, JSON.stringify(chosen)); } catch (e) { /* ignora */ } };

  function toggleHtml(id) {
    const on = chosen.includes(id);
    return `<span class="cmp-toggle${on ? ' is-on' : ''}" role="button" tabindex="0" data-cmp-id="${esc(id)}" aria-pressed="${on}">${esc(on ? t('cmp.chosen') : t('cmp.compare'))}</span>`;
  }

  function refresh() {
    root.querySelectorAll('[data-cmp-id]').forEach((b) => {
      const on = chosen.includes(b.dataset.cmpId);
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
      b.textContent = on ? t('cmp.chosen') : t('cmp.compare');
    });
    bar.hidden = !chosen.length;
    bar.innerHTML = `
      <div class="cmp-bar-items">${chosen.map((id, i) => {
        const it = getItem(id);
        return `<span class="cmp-chip"><b>${i ? 'B' : 'A'}</b>${iconImg(it, 'cmp-chip-icon', '')}<span>${esc(pick(it, 'name'))}</span>
          <button type="button" class="cmp-chip-x" data-cmp-remove="${esc(id)}" aria-label="${esc(t('cmp.remove'))}">&times;</button></span>`;
      }).join('')}${chosen.length < 2 ? `<span class="cmp-bar-hint">${esc(t('cmp.pickOther'))}</span>` : ''}</div>
      <div class="cmp-bar-actions">
        <button type="button" class="map-btn primary" data-cmp-open ${chosen.length < 2 ? 'disabled' : ''}>${esc(t('cmp.compare'))}</button>
        <button type="button" class="map-btn" data-cmp-clear>${esc(t('cmp.clear'))}</button>
      </div>`;
  }

  function toggle(id) {
    const i = chosen.indexOf(id);
    if (i >= 0) chosen.splice(i, 1);
    else { if (chosen.length >= 2) chosen.shift(); chosen.push(id); }
    save();
    refresh();
  }

  // valores de um item na qualidade escolhida: chave atributo|op -> {s, v}
  function values(it) {
    const m = new Map();
    (it.stats || []).forEach((s) => {
      const k = `${s.a}|${s.op}`;
      const mult = s.nq ? 1 : ((it.qmul || [])[quality] || 1);
      const cur = m.get(k) || { s: { a: s.a, op: s.op, v: 0 } };
      cur.s = { ...cur.s, v: cur.s.v + s.v * mult };
      m.set(k, cur);
    });
    if (it.durability) m.set('durability', { s: null, v: it.durability, label: t('common.durability') });
    if (it.weight != null) m.set('weight', { s: null, v: it.weight, label: t('common.weight') });
    return m;
  }

  function openModal() {
    if (chosen.length < 2) return;
    const [a, b] = chosen.map(getItem);
    const va = values(a);
    const vb = values(b);
    const keys = [...new Set([...va.keys(), ...vb.keys()])];
    const label = (k, x) => (x?.s ? statParts(meta, x.s).label : x?.label || k);
    const show = (x) => (!x ? '—' : x.s ? statParts(meta, x.s).value : fmtNum(x.v, x.v % 1 ? 2 : 0));
    const num = (x) => (!x ? 0 : x.s ? x.s.v : x.v);
    const rows = keys.map((k) => {
      const x = va.get(k);
      const y = vb.get(k);
      const attr = x?.s?.a || y?.s?.a || k;
      const d = num(y) - num(x);
      const better = Math.abs(d) < 1e-9 ? 0 : ((d > 0) !== LOWER_BETTER.has(attr) ? 1 : -1);   // 1 = B melhor
      const dTxt = Math.abs(d) < 1e-9 ? '=' : (x?.s || y?.s)
        ? statParts(meta, { ...(x?.s || y.s), v: d }).value : `${d > 0 ? '+' : ''}${fmtNum(d, d % 1 ? 2 : 0)}`;
      return `<tr>
        <th>${esc(label(k, x || y))}</th>
        <td class="${better < 0 ? 'cmp-good' : better > 0 ? 'cmp-bad' : ''}">${esc(show(x))}</td>
        <td class="${better > 0 ? 'cmp-good' : better < 0 ? 'cmp-bad' : ''}">${esc(show(y))}</td>
        <td class="cmp-diff ${better > 0 ? 'cmp-good' : better < 0 ? 'cmp-bad' : ''}">${esc(dTxt)}</td>
      </tr>`;
    }).join('');
    const head = (it, tag) => `<div class="cmp-head-item"><b>${tag}</b>${iconImg(it, 'cmp-head-icon', '')}<span>${esc(pick(it, 'name'))}</span></div>`;
    modal.innerHTML = `
      <section class="cmp-dialog" role="dialog" aria-modal="true" aria-label="${esc(t('cmp.title'))}">
        <header class="cmp-dialog-head">
          <h2>${esc(t('cmp.title'))}</h2>
          <button type="button" class="item-modal-close" data-cmp-close aria-label="${esc(t('cmp.close'))}">&times;</button>
        </header>
        <div class="cmp-heads">${head(a, 'A')}${head(b, 'B')}</div>
        <div class="cmp-quality" role="group" aria-label="${esc(t('cmp.quality'))}">${[0, 1, 2, 3, 4, 5].map((q) =>
          `<button type="button" class="guide-chip${q === quality ? ' is-active' : ''}" data-cmp-q="${q}" aria-pressed="${q === quality}">${rarityIcon(meta, q + 1, { decorative: true })} ${esc(rarityName(meta, q + 1))}</button>`).join('')}</div>
        <div class="cmp-table-wrap"><table class="guide-table cmp-table">
          <thead><tr><th>${esc(t('cmp.attribute'))}</th><th>A</th><th>B</th><th>${esc(t('cmp.diff'))}</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
        <p class="cmp-note">${esc(t('cmp.note'))}</p>
      </section>`;
    modal.hidden = false;
  }

  root.addEventListener('click', (e) => {
    const tg = e.target.closest('[data-cmp-id]');
    if (tg) { e.preventDefault(); e.stopPropagation(); toggle(tg.dataset.cmpId); return; }
    const rm = e.target.closest('[data-cmp-remove]');
    if (rm) { toggle(rm.dataset.cmpRemove); return; }
    if (e.target.closest('[data-cmp-clear]')) { chosen = []; save(); refresh(); return; }
    if (e.target.closest('[data-cmp-open]')) { openModal(); return; }
    const q = e.target.closest('[data-cmp-q]');
    if (q) { quality = Number(q.dataset.cmpQ); openModal(); return; }
    if (e.target.closest('[data-cmp-close]') || e.target === modal) modal.hidden = true;
  }, true);
  root.addEventListener('keydown', (e) => {
    const tg = e.target.closest?.('[data-cmp-id]');
    if (tg && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); toggle(tg.dataset.cmpId); }
    if (e.key === 'Escape' && !modal.hidden) modal.hidden = true;
  }, true);

  refresh();
  return { toggleHtml, refresh };
}
