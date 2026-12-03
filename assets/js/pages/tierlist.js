import { t } from '../i18n.js';
import { loadData, loadIndex, esc, normalize } from '../data.js';
import { loadFirebase, getUser, onUser, requireUser, publicName } from '../cloud.js';
import { summarize } from '../ratings.js';
import { bindReviews, score } from '../social.js';
import { bindFavButtons } from '../favorites.js';
import { bindInfoTip, hideInfoTip } from '../info-tip.js';
// card, janela de detalhe e catálogos: os mesmos da página Comunidade (tier-shared.js)
import {
  RANKS, RANK_NAMES, CATEGORY_LABEL, loadTierCatalog, tierTile, rankHead, tierCardHtml, tierViewerHtml, tierLink, tierShare
} from '../tier-shared.js';
import { shareButton } from '../share.js';

const KEYS = {
  lists: 'soulmask-tier-lists',
  armadura: 'soulmask-tier-armor-v2',
  arma: 'soulmask-tier-weapon-v2',
  mascaras: 'soulmask-tier-mask-v2',
  talentos: 'soulmask-tier-talent-v1' // antes: nomes em soulmask-tier-lists.talentos (convertidos para ids ao abrir)
};
const OLD_KEYS = {
  armadura: 'soulmask-tier-armor-placements',
  arma: 'soulmask-tier-weapon-placements',
  mascaras: 'soulmask-tier-mask-placements'
};
// nomes antigos das armas (PT) -> tipo de arma do jogo
const OLD_WEAPON_NAMES = {
  'Lâmina de Duas Mãos': 'shuangdao', Martelo: 'chui', 'Lâmina de Uma Mão': 'dao', 'Espada Grande': 'jian',
  Manoplas: 'quantao', 'Arco Longo': 'gong', Arco: 'gong', Lança: 'mao', 'Chicote de Espinhos': 'bian', Escudo: 'dun'
};

function readJSON(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : fallback;
  } catch (e) { return fallback; }
}
function writeJSON(key, v) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* ignora */ }
}

export async function initTierListPage(root, params) {
  const board = root.querySelector('#tier-list-board');
  const pools = {
    armadura: root.querySelector('#tier-list-armor-pool'),
    arma: root.querySelector('#tier-list-weapon-pool'),
    mascaras: root.querySelector('#tier-list-mask-pool'),
    talentos: root.querySelector('#tier-list-talent-pool')
  };
  const catButtons = [...root.querySelectorAll('.tier-category')];
  const tabButtons = [...root.querySelectorAll('.tier-tab')];
  const mine = root.querySelector('#tier-mine');
  const community = root.querySelector('#tier-community');
  const grid = root.querySelector('#tier-community-grid');
  const viewer = root.querySelector('#tier-viewer');
  const viewerBody = root.querySelector('#tier-viewer-body');
  const pubForm = root.querySelector('#tier-publish');
  const pubTitle = root.querySelector('#tier-publish-title');
  const pubNote = root.querySelector('#tier-publish-note');
  const pubStatus = root.querySelector('#tier-publish-status');
  const cSearch = root.querySelector('#tier-community-search');
  const cSort = root.querySelector('#tier-community-sort');

  let category = 'armadura';
  let view = 'mine';
  let selected = null;
  const lists = readJSON(KEYS.lists, {});

  let legacy = {}; let pieces; let tc;
  try {
    [tc, legacy, pieces] = await Promise.all([
      loadTierCatalog(), loadData('legacy-ids').catch(() => ({})), loadIndex('armor-pieces')
    ]);
  } catch (e) {
    board.innerHTML = `<p>${esc(t('common.errorLoading', { msg: e.message }))}</p>`;
    return;
  }
  // catálogos (id, nome, ícone), conversão de nomes antigos e caixa de dica: tier-shared.js
  const { catalogs, catalogIdx, idsOf, tipInfo } = tc;
  bindInfoTip(root, tipInfo);

  // posições salvas (com migração do formato antigo)
  const placements = {};
  Object.keys(catalogs).forEach((cat) => {
    let p = readJSON(KEYS[cat], null);
    if (!p) {
      p = {};
      const old = readJSON(OLD_KEYS[cat], {});
      Object.entries(old).forEach(([oldId, rank]) => {
        let nid = null;
        if (cat === 'armadura') nid = pieces.get(legacy.armor?.[oldId])?.set;
        if (cat === 'arma') nid = OLD_WEAPON_NAMES[oldId];
        if (cat === 'mascaras') nid = legacy.mask?.[oldId];
        if (nid) p[String(nid)] = rank;
      });
      // talentos: a lista de texto antiga (nomes) vira ids
      if (cat === 'talentos') {
        RANK_NAMES.forEach((r) => idsOf('talentos', lists.talentos?.[r]).forEach((id) => { if (!p[id]) p[id] = r; }));
      }
      if (Object.keys(p).length) writeJSON(KEYS[cat], p);
    }
    placements[cat] = p;
  });

  // ---------------------------------------------------------------- minha tier list
  const tile = (entry) => tierTile(entry, category, { draggable: true, selected: selected === entry.id });

  function renderPoolBoard() {
    const cat = category;
    const catList = catalogs[cat];
    const place = placements[cat];
    const poolLabel = { armadura: 'tier.armorPool', arma: 'tier.weaponPool', mascaras: 'tier.maskPool', talentos: 'tier.talentPool' }[cat];
    pools[cat].innerHTML = `<h2>${esc(t(poolLabel))}</h2><div class="tier-armor-grid" data-pool="1">${catList.filter((e) => !place[e.id]).map((e) => tile(e)).join('')}</div>`;
    board.innerHTML = RANKS.map(({ name, color }) => `
      <section class="tier-row" data-rank="${name}" style="--tier-color:${color}">
        ${rankHead(name)}
        <div class="tier-content">${catList.filter((e) => place[e.id] === name).map((e) => tile(e)).join('')}</div>
      </section>`).join('');
  }

  function renderTextBoard() {
    board.innerHTML = RANKS.map(({ name, color }) => {
      const entries = lists[category]?.[name] || [];
      return `
        <section class="tier-row" style="--tier-color:${color}">
          ${rankHead(name)}
          <div class="tier-content">
            <form class="tier-entry-form" data-rank="${name}">
              <input class="tier-entry-input" name="entry" type="text" maxlength="80" placeholder="${esc(t('tier.addIn', { rank: name }))}" />
              <button class="tier-entry-submit" type="submit" aria-label="${esc(t('tier.addIn', { rank: name }))}">+</button>
            </form>
            ${entries.map((entry, i) => `<div class="tier-entry"><span class="tier-entry-name">${esc(entry)}</span><button class="tier-entry-remove" type="button" data-rank="${name}" data-index="${i}" aria-label="×">×</button></div>`).join('')}
          </div>
        </section>`;
    }).join('');
  }

  function renderMine() {
    Object.entries(pools).forEach(([k, p]) => { p.hidden = k !== category; });
    if (catalogs[category]) renderPoolBoard(); else renderTextBoard();
  }

  function place(id, rank) {
    if (rank) placements[category][id] = rank; else delete placements[category][id];
    writeJSON(KEYS[category], placements[category]);
    selected = null;
    renderMine();
  }

  // ranks atuais da categoria: { A: [ids ou textos], ... }
  function currentRanks(cat = category) {
    const out = {};
    RANK_NAMES.forEach((r) => { out[r] = []; });
    if (catalogs[cat]) {
      Object.entries(placements[cat]).forEach(([id, r]) => { if (out[r] && catalogIdx[cat].has(id)) out[r].push(id); });
    } else {
      RANK_NAMES.forEach((r) => { out[r] = (lists[cat]?.[r] || []).slice(0, 60).map((s) => String(s).slice(0, 80)); });
    }
    return out;
  }

  // ---------------------------------------------------------------- comunidade (Firebase)
  let communityDocs = [];
  let communityLoaded = false;
  let openDoc = null;

  async function fetchCommunity() {
    grid.innerHTML = `<p class="tier-muted">${esc(t('site.loading'))}</p>`;
    try {
      const fb = await loadFirebase();
      const { collection, query, orderBy, limit, getDocs } = fb.store;
      const snap = await getDocs(query(collection(fb.db, 'tierlists'), orderBy('updatedAt', 'desc'), limit(100)));
      communityDocs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      communityLoaded = true;
      renderCommunity();
    } catch (e) {
      console.warn('tierlists', e);
      grid.innerHTML = `<p class="tier-muted">${esc(t('tier.communityError'))}</p>`;
    }
  }

  // card e janela de detalhe: os mesmos da página Comunidade (tier-shared.js)
  function renderCommunity() {
    if (!communityLoaded) return;
    const q = normalize(cSearch.value);
    const list = communityDocs
      .filter((d) => d.category === category)
      .filter((d) => !q || normalize(`${d.title} ${d.author} ${d.note || ''}`).includes(q))
      .map((d) => ({ d, r: summarize(d.ratings) }));
    const sort = cSort.value;
    list.sort((a, b) => {
      if (sort === 'recent') return (b.d.updatedAt?.seconds || 0) - (a.d.updatedAt?.seconds || 0);
      if (sort === 'votes') return b.r.count - a.r.count || b.r.avg - a.r.avg;
      return score(b.d) - score(a.d);
    });
    grid.innerHTML = list.length ? list.map(({ d }) => tierCardHtml(tc, d)).join('') : `<p class="tier-muted">${esc(t('tier.communityEmpty'))}</p>`;
  }

  function renderViewer() {
    const doc = openDoc;
    if (!doc) { viewer.hidden = true; return; }
    const u = getUser();
    viewerBody.innerHTML = tierViewerHtml(tc, doc, { own: Boolean(u && u.uid === doc.uid) });
    viewer.hidden = false;
  }
  bindReviews(viewer, { coll: 'tierlists', getDoc: () => openDoc, onChange: () => { renderViewer(); renderCommunity(); } });
  bindFavButtons(viewer);

  // copia uma lista publicada para a "Minha tier list" da categoria dela (converte nomes antigos de talentos)
  function loadIntoMine(doc) {
    const cat = doc.category;
    if (catalogs[cat]) {
      placements[cat] = {};
      RANK_NAMES.forEach((r) => idsOf(cat, doc.ranks?.[r]).forEach((id) => { if (!placements[cat][id]) placements[cat][id] = r; }));
      writeJSON(KEYS[cat], placements[cat]);
    } else {
      lists[cat] = {};
      RANK_NAMES.forEach((r) => { lists[cat][r] = [...(doc.ranks?.[r] || [])]; });
      writeJSON(KEYS.lists, lists);
    }
  }
  function selectCategory(cat) {
    const btn = catButtons.find((b) => b.dataset.category === cat);
    if (!btn) return;
    category = cat;
    catButtons.forEach((x) => { x.classList.toggle('is-active', x === btn); x.setAttribute('aria-pressed', String(x === btn)); });
  }

  function openViewer(id) {
    openDoc = communityDocs.find((d) => d.id === id) || null;
    renderViewer();
    viewer.querySelector('.tier-viewer-close')?.focus();
  }

  async function publish() {
    const u = await requireUser();
    if (!u) return;
    const ranks = currentRanks();
    if (!Object.values(ranks).some((x) => x.length)) { pubStatus.textContent = t('tier.publishEmpty'); return; }
    const title = pubTitle.value.trim().slice(0, 80);
    if (!title) { pubTitle.focus(); return; }
    pubStatus.textContent = t('account.syncing');
    try {
      const fb = await loadFirebase();
      const { doc, getDoc, setDoc, updateDoc, serverTimestamp } = fb.store;
      const ref = doc(fb.db, 'tierlists', `${u.uid}_${category}`);
      const fields = {
        uid: u.uid, author: publicName(u), photo: (u.photoURL || '').slice(0, 500), title,
        note: pubNote.value.trim().slice(0, 1000), category, ranks, updatedAt: serverTimestamp()
      };
      const snap = await getDoc(ref);
      if (snap.exists()) await updateDoc(ref, fields);
      else await setDoc(ref, { ...fields, createdAt: serverTimestamp(), ratings: {} });
      pubStatus.textContent = t('tier.published');
      communityLoaded = false;
    } catch (e) {
      console.warn('publish', e);
      pubStatus.textContent = t('tier.saveError');
    }
  }

  // preenche o formulário com a lista já publicada (se houver)
  async function fillPublishForm() {
    const u = getUser();
    pubStatus.textContent = '';
    if (!u) { pubTitle.value = ''; pubNote.value = ''; return; }
    try {
      const fb = await loadFirebase();
      const snap = await fb.store.getDoc(fb.store.doc(fb.db, 'tierlists', `${u.uid}_${category}`));
      if (snap.exists()) {
        pubTitle.value = snap.data().title || '';
        pubNote.value = snap.data().note || '';
        pubStatus.textContent = t('tier.alreadyPublished');
      } else {
        pubTitle.value = '';
        pubNote.value = '';
      }
    } catch (e) { /* sem acesso: o envio mostra o erro */ }
  }

  // ---------------------------------------------------------------- navegação
  function render() {
    tabButtons.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.view === view)));
    mine.hidden = view !== 'mine';
    community.hidden = view !== 'community';
    if (view === 'mine') renderMine();
    else if (!communityLoaded) fetchCommunity();
    else renderCommunity();
  }

  tabButtons.forEach((b) => b.addEventListener('click', () => { view = b.dataset.view; render(); }));
  catButtons.forEach((b) => b.addEventListener('click', () => {
    category = b.dataset.category;
    selected = null;
    catButtons.forEach((x) => { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    render();
    fillPublishForm();
  }));
  cSearch.addEventListener('input', renderCommunity);
  cSort.addEventListener('change', renderCommunity);
  grid.addEventListener('click', (e) => {
    const c = e.target.closest('[data-doc]');
    if (c) openViewer(c.dataset.doc);
  });
  pubForm.addEventListener('submit', (e) => { e.preventDefault(); publish(); });

  viewer.addEventListener('click', async (e) => {
    if (e.target === viewer || e.target.closest('[data-close]')) { openDoc = null; hideInfoTip(); renderViewer(); return; }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'share' && openDoc) { shareButton(e.target.closest('[data-act]'), tierShare(openDoc)); return; }
    if (act === 'link' && openDoc) {
      const url = tierLink(openDoc);
      try { await navigator.clipboard.writeText(url); } catch (err) { window.prompt('URL', url); }
      e.target.closest('[data-act]').textContent = t('map.copied');
      return;
    }
    if (act === 'copy' && openDoc) {
      loadIntoMine(openDoc);
      openDoc = null;
      hideInfoTip();
      renderViewer();
      view = 'mine';
      render();
    }
    if (act === 'delete' && openDoc && window.confirm(t('tier.confirmDelete'))) {
      try {
        const fb = await loadFirebase();
        await fb.store.deleteDoc(fb.store.doc(fb.db, 'tierlists', openDoc.id));
        communityDocs = communityDocs.filter((d) => d.id !== openDoc.id);
        openDoc = null;
        renderViewer();
        renderCommunity();
      } catch (err) {
        alert(t('tier.saveError'));
      }
    }
  });
  const onKey = (e) => {
    if (!root.isConnected) { document.removeEventListener('keydown', onKey); return; }
    if (e.key === 'Escape' && !viewer.hidden) { openDoc = null; renderViewer(); }
  };
  document.addEventListener('keydown', onKey);

  // minha tier list: clique para escolher e clique na linha para posicionar, ou arrastar
  mine.addEventListener('click', (e) => {
    if (!catalogs[category]) return;
    const item = e.target.closest('[data-entry]');
    if (item) {
      const id = item.dataset.entry;
      if (placements[category][id]) { place(id, null); return; }
      selected = selected === id ? null : id;
      renderMine();
      return;
    }
    const row = e.target.closest('.tier-row');
    if (row && selected) place(selected, row.dataset.rank);
  });
  mine.addEventListener('dragstart', (e) => {
    const item = e.target.closest('[data-entry]');
    if (item) e.dataTransfer.setData('text/plain', `${category}:${item.dataset.entry}`);
  });
  mine.addEventListener('dragover', (e) => {
    if (e.target.closest('.tier-row, [data-pool]')) e.preventDefault();
  });
  mine.addEventListener('drop', (e) => {
    const target = e.target.closest('.tier-row, [data-pool]');
    if (!target) return;
    e.preventDefault();
    const [cat, id] = e.dataTransfer.getData('text/plain').split(':');
    if (cat !== category || !catalogs[cat]?.some((x) => x.id === id)) return;
    place(id, target.dataset.rank || null);
  });
  board.addEventListener('submit', (e) => {
    const form = e.target.closest('.tier-entry-form');
    if (!form) return;
    e.preventDefault();
    const v = form.elements.entry.value.trim();
    if (!v) return;
    lists[category] ||= {};
    (lists[category][form.dataset.rank] ||= []).push(v);
    writeJSON(KEYS.lists, lists);
    const rank = form.dataset.rank;
    renderMine();
    board.querySelector(`[data-rank="${rank}"] .tier-entry-input`)?.focus();
  });
  board.addEventListener('click', (e) => {
    const rm = e.target.closest('.tier-entry-remove');
    if (!rm) return;
    lists[category]?.[rm.dataset.rank]?.splice(Number(rm.dataset.index), 1);
    writeJSON(KEYS.lists, lists);
    renderMine();
  });

  const unsub = onUser(() => {
    if (!root.isConnected) { unsub(); return; }
    fillPublishForm();
    if (openDoc) renderViewer();
  });

  // "Abrir na Tier List": #tier-list?editar=ID abre a lista na aba "Minha tier list", na categoria dela
  // (pergunta antes de substituir uma lista sua que já tenha itens nessa categoria)
  const toEdit = params?.get?.('editar');
  if (toEdit) {
    let doc = null;
    try {
      const fb = await loadFirebase();
      const snap = await fb.store.getDoc(fb.store.doc(fb.db, 'tierlists', toEdit));
      if (snap.exists()) doc = { id: snap.id, ...snap.data() };
    } catch (e) { /* lista apagada ou sem acesso */ }
    if (doc && catButtons.some((b) => b.dataset.category === doc.category)) {
      selectCategory(doc.category);
      const mineNow = catalogs[doc.category] ? Object.keys(placements[doc.category] || {}).length : 0;
      const label = t(CATEGORY_LABEL[doc.category] || 'tier.title');
      if (!mineNow || window.confirm(t('tier.openReplace', { cat: label }))) loadIntoMine(doc);
    }
    view = 'mine';
    render();
    fillPublishForm();
    history.replaceState(null, '', '#tier-list'); // recarregar a página não substitui de novo
    return;
  }

  // link direto para uma lista da comunidade: #tier-list?lista=ID (usado também pela página Comunidade)
  const linked = params?.get?.('lista');
  if (linked) {
    view = 'community';
    const cat = linked.split('_').pop();
    const btn = catButtons.find((b) => b.dataset.category === cat);
    if (btn) {
      category = cat;
      catButtons.forEach((x) => { x.classList.toggle('is-active', x === btn); x.setAttribute('aria-pressed', String(x === btn)); });
    }
    render();
    await fetchCommunity();
    if (!communityDocs.some((d) => d.id === linked)) {
      try {
        const fb = await loadFirebase();
        const snap = await fb.store.getDoc(fb.store.doc(fb.db, 'tierlists', linked));
        if (snap.exists()) communityDocs.push({ id: snap.id, ...snap.data() });
      } catch (e) { /* lista apagada ou sem acesso */ }
    }
    openViewer(linked);
    return;
  }
  render();
}
