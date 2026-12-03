// Tier lists: catálogos (Armadura, Arma, Máscaras, Talentos), card da lista e janela de detalhe.
// Usado pela página Tier List (aba Comunidade e "Minha tier list") e pela página Comunidade,
// para as duas mostrarem exatamente a mesma coisa.
import { t, pick } from './i18n.js';
import { loadData, esc, escLines, normalize, L } from './data.js';
import { summarize, starsDisplay } from './ratings.js';
import { reviewsHtml, cardStats, dateLine } from './social.js';
import { favButton } from './favorites.js';
import { starsText } from './share.js';

export const RANKS = [
  { name: 'A', color: '#e5c85c' },
  { name: 'B', color: '#7ebf79' },
  { name: 'C', color: '#78a9d1' },
  { name: 'D', color: '#b28acb' },
  { name: 'E', color: '#d98972' }
];
export const RANK_NAMES = RANKS.map((r) => r.name);
export const CATEGORY_LABEL = { armadura: 'tier.armor', arma: 'tier.weapon', mascaras: 'tier.masks', talentos: 'tier.talents' };
const TALENT_COLORS = { positive: '#90d1ee', negative: '#e63946', title: '#ecb43c', preference: '#b07cff', tribe: '#39d98a' };
const normName = (s) => normalize(String(s || '')).replace(/\s+/g, ' ').trim();

// ---------------------------------------------------------------- catálogos
let catalogPromise = null;
export function loadTierCatalog() {
  if (!catalogPromise) {
    catalogPromise = Promise.all([
      loadData('armor-sets'), loadData('weapons'), loadData('masks'), loadData('meta'), loadData('talents').catch(() => [])
    ]).then(([sets, weapons, masks, meta, talents]) => buildCatalog(sets, weapons, masks, meta, talents))
      .catch((e) => { catalogPromise = null; throw e; });
  }
  return catalogPromise;
}

function buildCatalog(sets, weapons, masks, meta, talents) {
  // um ícone por tipo de arma: a versão aprimorada do jogo
  const bestWeapon = {};
  weapons.filter((w) => w.enhanced && w.wtype).forEach((w) => { if (w.icon) bestWeapon[w.wtype] ||= w; });
  const catalogs = {
    // armaduras de chefe: só as avançadas (2xxx) + as de ruínas/Dungeon (3xxx)
    armadura: sets.filter((s) => Number(s.id) >= 2000).map((s) => ({ id: String(s.id), name: pick(s, 'name'), icon: s.icon })),
    arma: Object.keys(bestWeapon).map((k) => ({ id: k, name: L(meta.weaponTypes?.[k]) || k, icon: bestWeapon[k].icon })),
    mascaras: masks.map((m) => ({ id: m.id, name: pick(m, 'name'), icon: m.icon })),
    // talentos positivos (os que se escolhem na build), com ícone
    talentos: talents.filter((x) => x.type === 'positive').map((x) => ({ id: String(x.id), name: pick(x, 'name'), icon: x.icon }))
  };
  const catalogIdx = Object.fromEntries(Object.entries(catalogs).map(([k, v]) => [k, new Map(v.map((x) => [x.id, x]))]));

  // listas antigas de talentos guardavam nomes (PT ou EN): nome -> id (o primeiro talento com esse nome)
  const talentById = new Map(talents.map((x) => [String(x.id), x]));
  const talentByName = new Map();
  catalogs.talentos.forEach((c) => {
    const x = talentById.get(c.id);
    [x?.name_pt, x?.name_en].forEach((n) => { if (n && !talentByName.has(normName(n))) talentByName.set(normName(n), c.id); });
  });
  // entradas de uma publicação -> ids do catálogo (converte nomes antigos; ignora o que não achar)
  function idsOf(cat, entries) {
    const idx = catalogIdx[cat];
    if (!idx) return [];
    return (entries || []).map((e) => (idx.has(String(e)) ? String(e) : (cat === 'talentos' ? talentByName.get(normName(e)) : null))).filter(Boolean);
  }
  // caixa de dica dos ícones (data-tip="categoria:id")
  const setById = new Map(sets.map((s) => [String(s.id), s]));
  const maskById = new Map(masks.map((m) => [String(m.id), m]));
  function tipInfo(cat, id) {
    const e = catalogIdx[cat]?.get(id);
    if (!e) return null;
    if (cat === 'talentos') {
      const x = talentById.get(id);
      return { icon: e.icon, name: e.name, sub: pick(x, 'type'), desc: pick(x?.levels?.[x.levels.length - 1], 'desc') || pick(x, 'desc'), color: TALENT_COLORS[x?.type] };
    }
    if (cat === 'armadura') return { icon: e.icon, name: e.name, sub: t('tier.armorSet'), desc: pick(setById.get(id), 'desc') };
    if (cat === 'mascaras') return { icon: e.icon, name: e.name, sub: t('tier.masks'), desc: pick(maskById.get(id), 'desc') };
    return { icon: e.icon, name: e.name, sub: t('tier.weaponType'), desc: pick(bestWeapon[id], 'desc') };
  }
  return { catalogs, catalogIdx, idsOf, tipInfo };
}

// ---------------------------------------------------------------- pedaços de HTML
export function tierTile(entry, cat, { draggable = false, selected = false } = {}) {
  return `<button type="button" class="tier-armor-item${selected ? ' is-selected' : ''}" ${draggable ? 'draggable="true"' : ''} data-entry="${esc(entry.id)}" data-tip="${esc(cat)}:${esc(entry.id)}" aria-label="${esc(entry.name)}">
      ${entry.icon ? `<img src="${esc(entry.icon)}" alt="${esc(entry.name)}" loading="lazy" />` : esc(entry.name)}
    </button>`;
}

export function rankHead(name) {
  return `<div class="tier-rank" aria-label="${esc(t('tier.level', { rank: name }))}">${name}</div>`;
}

// miniatura do card: até 8 ícones por nível
function miniBoard(tc, doc) {
  const idx = tc.catalogIdx[doc.category];
  return `<div class="tier-mini">${RANKS.map(({ name, color }) => {
    const entries = doc.ranks?.[name] || [];
    if (!entries.length) return '';
    const content = idx
      ? tc.idsOf(doc.category, entries).slice(0, 8).map((id) => idx.get(id)).filter(Boolean).map((e) => `<img src="${esc(e.icon)}" alt="${esc(e.name)}" title="${esc(e.name)}" loading="lazy" />`).join('')
      : `<span class="tier-mini-text">${esc(entries.slice(0, 4).join(', '))}</span>`;
    return `<div class="tier-mini-row" style="--tier-color:${color}"><span>${name}</span><div>${content}</div></div>`;
  }).join('')}</div>`;
}

// níveis A–E montados com os ícones (janela de detalhe)
export function tierFullBoard(tc, doc) {
  const idx = tc.catalogIdx[doc.category];
  return RANKS.map(({ name, color }) => {
    const entries = doc.ranks?.[name] || [];
    const content = idx
      ? tc.idsOf(doc.category, entries).map((id) => idx.get(id)).filter(Boolean).map((e) => tierTile(e, doc.category)).join('')
      : entries.map((s) => `<div class="tier-entry"><span class="tier-entry-name">${esc(s)}</span></div>`).join('');
    return `<section class="tier-row" style="--tier-color:${color}">${rankHead(name)}<div class="tier-content">${content}</div></section>`;
  }).join('');
}

// card da lista (o mesmo na Tier List e na Comunidade); attrs: atributos extras do botão (ex.: data-open)
export function tierCardHtml(tc, d, { attrs = '' } = {}) {
  const r = summarize(d.ratings);
  return `
      <button type="button" class="tier-card" data-doc="${esc(d.id)}" ${attrs}>
        <span class="tier-card-head">
          <strong class="tier-card-title">${esc(d.title)}</strong>
          <span class="social-card-stats">${cardStats(d)}</span>
        </span>
        <span class="tier-card-meta">${d.photo ? `<img src="${esc(d.photo)}" alt="" referrerpolicy="no-referrer" />` : ''}${esc(d.author)} · ${esc(t('tier.reviewsN', { n: r.count }))}</span>
        ${dateLine(d)}
        ${miniBoard(tc, d)}
        ${d.note ? `<span class="tier-card-note">${esc(d.note)}</span>` : ''}
      </button>`;
}

// conteúdo da janela de detalhe (cabeçalho, nota, níveis, botões e avaliações)
// botões: data-act="copy" (abrir na Minha tier list), "link", favorito e, para o dono, "delete"
export function tierViewerHtml(tc, doc, { own = false, titleId = 'tier-viewer-title' } = {}) {
  const r = summarize(doc.ratings);
  return `
      <header class="tier-viewer-head">
        <span class="tier-list-eyebrow">${esc(t(CATEGORY_LABEL[doc.category] || 'tier.title'))}</span>
        <h2 id="${esc(titleId)}">${esc(doc.title)}</h2>
        <p class="tier-card-meta">${doc.photo ? `<img src="${esc(doc.photo)}" alt="" referrerpolicy="no-referrer" />` : ''}${esc(doc.author)}</p>
        ${dateLine(doc, { tag: 'p' })}
        ${starsDisplay(r.avg, r.count)}
      </header>
      ${doc.note ? `<div class="tier-note"><strong>${esc(t('tier.authorNote'))}</strong><p>${escLines(doc.note)}</p></div>` : ''}
      <div class="tier-list-board tier-viewer-board">${tierFullBoard(tc, doc)}</div>
      <div class="tier-viewer-actions">
        <button type="button" class="tier-btn" data-act="copy">${esc(t('tier.copyToMine'))}</button>
        <button type="button" class="tier-btn" data-act="share">${esc(t('share.button'))}</button>
        <button type="button" class="tier-btn" data-act="link">${esc(t('social.copyLink'))}</button>
        ${favButton(`post:tierlists/${doc.id}`)}
        ${own ? `<button type="button" class="tier-btn danger" data-act="delete">${esc(t('tier.delete'))}</button>` : ''}
      </div>
      ${reviewsHtml(doc, { title: t('tier.rateTitle'), ownText: t('tier.ownList'), placeholder: t('tier.commentPlaceholder') })}`;
}

// link "Copiar link" da lista (abre a janela dela na aba Comunidade da Tier List)
export const tierLink = (doc) => `${location.origin}${location.pathname}#tier-list?lista=${encodeURIComponent(doc.id)}`;

// mensagem do botão "Compartilhar" (Discord): título, categoria, autor, estrelas e link da lista
export function tierShare(doc) {
  return {
    title: doc.title,
    lines: [
      `${t('share.tierOf', { cat: t(CATEGORY_LABEL[doc.category] || 'tier.title') })} · ${t('share.by', { n: doc.author || t('account.anonymous') })}`,
      starsText(doc.ratings)
    ],
    url: tierLink(doc)
  };
}
