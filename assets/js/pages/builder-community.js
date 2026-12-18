// Aba "Comunidade" do Builder Maker: builds publicadas pelos jogadores (Firestore builds/{uid_timestamp}).
// Cada build guarda o mesmo código do "Copiar link" do Builder (compact + base64url), então abrir uma build
// da comunidade é só ir para #builder-maker?b=CÓDIGO. Estrelas, comentários e resposta do autor: social.js.
// Regras de acesso: GDMbot/servidor/firestore.rules (match /builds/{id}).
// Não mexe no editor, nas builds salvas nem na exportação para o GDMbot (builder.js).
import { t, pick } from '../i18n.js';
import { helpTip } from '../help-tip.js';
import { loadData, loadIndex, esc, escLines, normalize, L } from '../data.js';
import { loadFirebase, getUser, onUser, requireUser, publicName, publicPhoto, freeSlotId } from '../cloud.js';
import { summarize, starsDisplay } from '../ratings.js';
import { reviewsHtml, bindReviews, cardStats, score, docTime, dateLine } from '../social.js';
import { favButton, bindFavButtons } from '../favorites.js';
import { bindInfoTip, hideInfoTip } from '../info-tip.js';
import { shareButton, starsText } from '../share.js';
import { compact, toBase64Url, fromBase64Url } from './builder.js';

const DRAFT_KEY = 'soulmask_builder_draft_v3'; // build aberta no editor (gravada pelo builder.js)
const SAVED_KEY = 'soulmask_builder_builds_v3'; // builds salvas (builder.js; acompanham a conta pelo cloud.js)
// ligação build salva -> publicação: { idDaBuildSalva: idDoDocumento } (acompanha a conta pelo cloud.js)
export const PUB_KEY = 'soulmask_builder_published_v1';
const MAX_PER_USER = 20;

const readJSON = (key, fallback) => {
  try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v ?? fallback; } catch (e) { return fallback; }
};
const savedBuilds = () => (Array.isArray(readJSON(SAVED_KEY, [])) ? readJSON(SAVED_KEY, []) : []).filter((b) => b && b.id);
const pubMap = () => { const m = readJSON(PUB_KEY, {}); return m && typeof m === 'object' && !Array.isArray(m) ? m : {}; };
const setPub = (savedId, docId) => {
  const m = pubMap();
  if (docId) m[savedId] = docId; else delete m[savedId];
  try { localStorage.setItem(PUB_KEY, JSON.stringify(m)); } catch (e) { /* ignora */ }
};
// código da build (o mesmo do "Copiar link"); '' se a build estiver vazia
const buildCode = (b) => {
  if (!b) return '';
  const c = compact({ optionalGroups: [], ...b });
  const empty = !(c.t || []).some(Boolean) && !Object.keys(c.a || {}).length && !(c.w || []).some(Boolean) && !c.m;
  return empty ? '' : toBase64Url(JSON.stringify(c));
};
const CODE_MAX = 6000;

// lê o código de uma build publicada -> objeto compacto { n, c, t, a, w, m, f, ... }
export function decodeBuild(code) {
  try { return JSON.parse(fromBase64Url(code)) || {}; } catch (e) { return {}; }
}

// dados do jogo para mostrar a build (ícones e nomes)
let catalog = null;
export function loadBuildCatalog() {
  if (!catalog) {
    catalog = Promise.all([
      loadData('talents'), loadIndex('masks'), loadIndex('weapons'), loadIndex('armor-pieces'), loadData('meta'),
      loadIndex('foods').catch(() => new Map()), loadData('mastery').catch(() => ({ skills: [] }))
    ])
      .then(([talents, masks, weapons, pieces, meta, foods, mastery]) => ({
        talents: new Map(talents.map((x) => [String(x.id), x])), masks, weapons, pieces, meta, foods,
        mastery: new Map((mastery.skills || []).map((s) => [String(s.idx), s]))
      }))
      .catch((e) => { catalog = null; throw e; });
  }
  return catalog;
}

const icon = (x, cls = '') => (x?.icon ? `<img class="${cls}" src="${esc(x.icon)}" alt="${esc(pick(x, 'name'))}" title="${esc(pick(x, 'name'))}" loading="lazy" />` : '');

// miniatura: classe, máscara, armas e talentos
export function buildPreview(cat, code, { full = false } = {}) {
  const b = decodeBuild(code);
  const talents = (Array.isArray(b.t) ? b.t : []).map((id) => cat.talents.get(String(id))).filter(Boolean);
  const weapons = (Array.isArray(b.w) ? b.w : []).map((id) => cat.weapons.get(String(id))).filter(Boolean);
  const mask = cat.masks.get(String(b.m));
  const armor = Object.values(b.a && typeof b.a === 'object' ? b.a : {}).map((id) => cat.pieces.get(String(id))).filter(Boolean);
  const cls = L(cat.meta.classes?.[b.c]);
  if (!full) {
    return `<span class="bc-mini">
      ${cls ? `<span class="srv-chip">${esc(cls)}</span>` : ''}
      <span class="bc-mini-icons">${icon(mask)}${weapons.map((w) => icon(w)).join('')}${armor.slice(0, 6).map((p) => icon(p)).join('')}</span>
      <span class="bc-mini-icons bc-mini-talents">${talents.slice(0, 10).map((x) => icon(x)).join('')}</span>
    </span>`;
  }
  // janela da build: quadrados com os ícones; o nome e a descrição aparecem na caixa de dica (info-tip.js)
  const foods = (Array.isArray(b.f) ? b.f : []).map((id) => cat.foods?.get(String(id))).filter(Boolean);
  const mastery = Object.values(b.z && typeof b.z === 'object' ? b.z : {}).flat().map((i) => cat.mastery?.get(String(i))).filter(Boolean);
  const square = (kind, x, id) => `<span class="bc-icon" tabindex="0" data-tip="${kind}:${esc(id)}" aria-label="${esc(pick(x, 'name'))}">${x.icon ? `<img src="${esc(x.icon)}" alt="" loading="lazy" />` : esc(pick(x, 'name'))}</span>`;
  const block = (title, list) => (list.length ? `<h3 class="bc-full-title">${esc(title)}</h3><div class="bc-icons">${list.join('')}</div>` : '');
  return `<div class="bc-full">
    ${cls ? `<p class="bc-full-class"><strong>${esc(t('builder.class'))}:</strong> ${esc(cls)}</p>` : ''}
    ${block(t('bc.gear'), [
      ...(mask ? [square('mask', mask, mask.id)] : []),
      ...weapons.map((w) => square('weapon', w, w.id)),
      ...armor.map((p) => square('piece', p, p.id))
    ])}
    ${block(t('bc.talents'), talents.map((x) => square('talent', x, x.id)))}
    ${block(t('builder.masteryTitle'), mastery.map((s) => square('mastery', s, s.idx)))}
    ${block(t('bc.foods'), foods.map((f) => square('food', f, f.id)))}
  </div>`;
}

// mensagem do botão "Compartilhar" (Discord): título, autor, classe, arma principal, estrelas e link da build
export function buildShare(cat, d) {
  const b = decodeBuild(d.code);
  const cls = L(cat.meta.classes?.[d.cls || b.c]) || '';
  const weapon = (Array.isArray(b.w) ? b.w : []).map((id) => cat.weapons.get(String(id))).find(Boolean);
  return {
    title: d.title,
    lines: [
      [t('share.by', { n: d.author || t('account.anonymous') }), cls, weapon ? pick(weapon, 'name') : ''].filter(Boolean).join(' · '),
      starsText(d.ratings)
    ],
    url: `${location.origin}${location.pathname}#builder-maker?aba=comunidade&build=${encodeURIComponent(d.id)}`
  };
}

// conteúdo da caixa de dica para os quadrados da build (data-tip="tipo:id")
export function buildTipResolver(cat) {
  const TALENT_COLORS = { positive: '#90d1ee', negative: '#e63946', title: '#ecb43c', preference: '#b07cff', tribe: '#39d98a' };
  return (kind, id) => {
    if (kind === 'talent') {
      const x = cat.talents.get(String(id));
      if (!x) return null;
      return { icon: x.icon, name: pick(x, 'name'), sub: pick(x, 'type'), desc: pick(x.levels?.[x.levels.length - 1], 'desc') || pick(x, 'desc'), color: TALENT_COLORS[x.type] };
    }
    const src = { mask: cat.masks, weapon: cat.weapons, piece: cat.pieces, food: cat.foods, mastery: cat.mastery }[kind];
    const x = src?.get(String(id));
    if (!x) return null;
    const sub = { mask: t('bc.tipMask'), weapon: t('bc.tipWeapon'), piece: t('bc.tipArmor'), food: t('bc.foods'), mastery: t('builder.masteryTitle') }[kind];
    return { icon: x.icon, name: pick(x, 'name'), sub, desc: pick(x, 'desc'), color: '#ecd760' };
  };
}

export async function initBuilderCommunity(root, params) {
  const tabs = root.querySelector('#builder-tabs');
  const shell = root.querySelector('.builder-shell');
  const panel = root.querySelector('#builder-community');
  if (!tabs || !shell || !panel) return;

  let docs = [];
  let loaded = false;
  let openDoc = null;
  let view = 'editor';

  panel.innerHTML = `
    <form class="tier-publish" id="bc-publish">
      <h2>${esc(t('bc.publishTitle'))}${helpTip('bc.publishHint')}</h2>
      <select class="tier-entry-input" name="saved" id="bc-saved" aria-label="${esc(t('bc.pickSaved'))}"></select>
      <p class="tier-muted bc-pub-info" data-pubinfo hidden></p>
      <input class="tier-entry-input" name="title" maxlength="80" required placeholder="${esc(t('bc.titlePh'))}" />
      <textarea class="tier-entry-input tier-textarea" name="note" maxlength="1000" rows="3" placeholder="${esc(t('bc.notePh'))}"></textarea>
      <div class="tier-publish-actions">
        <button type="submit" class="tier-btn primary" data-pubbtn>${esc(t('tier.publish'))}</button>
        <span class="tier-muted" data-status aria-live="polite"></span>
      </div>
    </form>
    <div class="tier-community-bar bc-bar">
      <input type="search" class="tier-entry-input" id="bc-search" placeholder="${esc(t('bc.search'))}" aria-label="${esc(t('bc.search'))}" />
      <select class="tier-entry-input" id="bc-class" aria-label="${esc(t('builder.class'))}"><option value="">${esc(t('bc.allClasses'))}</option></select>
      <select class="tier-entry-input" id="bc-sort" aria-label="${esc(t('tier.sort'))}">
        <option value="rating">${esc(t('tier.sortRating'))}</option>
        <option value="recent">${esc(t('tier.sortRecent'))}</option>
        <option value="votes">${esc(t('tier.sortVotes'))}</option>
        <option value="mine">${esc(t('bc.mine'))}</option>
      </select>
    </div>
    <div class="tier-community-grid" id="bc-grid"></div>
    <div class="tier-viewer" id="bc-viewer" hidden>
      <section class="tier-viewer-dialog" role="dialog" aria-modal="true" aria-labelledby="bc-viewer-title">
        <button type="button" class="tier-viewer-close" data-close aria-label="${esc(t('common.close'))}">&times;</button>
        <div id="bc-viewer-body"></div>
      </section>
    </div>`;
  const pubForm = panel.querySelector('#bc-publish');
  const pubStatus = pubForm.querySelector('[data-status]');
  const savedSel = pubForm.querySelector('#bc-saved');
  const pubInfo = pubForm.querySelector('[data-pubinfo]');
  const pubBtn = pubForm.querySelector('[data-pubbtn]');
  const grid = panel.querySelector('#bc-grid');
  const search = panel.querySelector('#bc-search');
  const clsSel = panel.querySelector('#bc-class');
  const sortSel = panel.querySelector('#bc-sort');
  const viewer = panel.querySelector('#bc-viewer');
  const viewerBody = panel.querySelector('#bc-viewer-body');

  let cat;
  try {
    cat = await loadBuildCatalog();
  } catch (e) {
    grid.innerHTML = `<p class="tier-muted">${esc(t('common.errorLoading', { msg: e.message }))}</p>`;
    return;
  }
  clsSel.innerHTML += Object.entries(cat.meta.classes || {}).map(([k, c]) => `<option value="${esc(k)}">${esc(L(c))}</option>`).join('');

  const draft = () => {
    try { return JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null'); } catch (e) { return null; }
  };
  const draftCode = () => {
    const d = draft();
    if (!d) return '';
    const c = compact({ optionalGroups: [], ...d });
    const empty = !(c.t || []).some(Boolean) && !Object.keys(c.a || {}).length && !(c.w || []).some(Boolean) && !c.m;
    return empty ? '' : toBase64Url(JSON.stringify(c));
  };

  // ---------------------------------------------------------------- escolher a build salva
  // publicação ligada a esta build salva (só se ainda existir e for da conta logada)
  const linkedDoc = (savedId) => {
    const id = pubMap()[savedId];
    const u = getUser();
    return id ? docs.find((d) => d.id === id && (!u || d.uid === u.uid)) || null : null;
  };
  function fillSaved(preferId, force = false) {
    const list = savedBuilds();
    const keep = preferId || savedSel.value;
    savedSel.innerHTML = list.length
      ? `<option value="">${esc(t('bc.pickPh'))}</option>${list.map((b) => `<option value="${esc(b.id)}">${esc(b.name || t('builder.unnamed'))}${pubMap()[b.id] ? ' ★' : ''}</option>`).join('')}`
      : `<option value="">${esc(t('bc.pickPh'))}</option>`;
    savedSel.disabled = !list.length;
    const before = savedSel.dataset.cur || '';
    savedSel.value = list.some((b) => b.id === keep) ? keep : '';
    savedSel.dataset.cur = savedSel.value;
    // troca título/descrição só quando a build escolhida mudou (não apaga o que a pessoa digitou)
    onPick(force || savedSel.value !== before);
  }
  // ao escolher: preenche título/descrição (da publicação, se já existe; senão da build) e mostra se vai atualizar
  function onPick(force) {
    const b = savedBuilds().find((x) => x.id === savedSel.value);
    const pub = b ? linkedDoc(b.id) : null;
    const none = !savedBuilds().length;
    pubInfo.hidden = !pub && !none;
    pubInfo.textContent = pub ? t('bc.alreadyPub') : (none ? t('bc.noSaved') : '');
    pubBtn.textContent = t(pub ? 'bc.republish' : 'tier.publish');
    if (!b) return;
    if (force || !pubForm.elements.title.value) pubForm.elements.title.value = (pub?.title || b.name || '').slice(0, 80);
    if (force || !pubForm.elements.note.value) pubForm.elements.note.value = (pub ? pub.note : b.description) || '';
  }
  savedSel.addEventListener('change', () => { pubStatus.textContent = ''; savedSel.dataset.cur = savedSel.value; onPick(true); });

  // ---------------------------------------------------------------- abas
  function setView(v, { pick: pickId } = {}) {
    view = v;
    tabs.querySelectorAll('[data-btab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.btab === v)));
    shell.hidden = v !== 'editor';
    panel.hidden = v !== 'community';
    if (v === 'community') {
      fillSaved(pickId || savedSel.value || draft()?.id || '', Boolean(pickId));
      if (!loaded) fetchDocs(); else renderGrid();
    }
  }

  // botão "Publicar" do editor: salva (o mesmo "Salvar build") e publica/atualiza ali mesmo, sem trocar de aba;
  // título e descrição vêm do nome e da descrição da build; a confirmação aparece no aviso do editor
  const editorStatus = root.querySelector('#buildSaveStatus');
  let statusTimer = null;
  const sayEditor = (msg) => {
    if (!editorStatus) return;
    editorStatus.textContent = msg;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { if (editorStatus.textContent === msg) editorStatus.textContent = ''; }, 4000);
  };
  const pubEditorBtn = root.querySelector('#actionPublishBuild');
  pubEditorBtn?.addEventListener('click', async () => {
    root.querySelector('#actionSaveBuild')?.click();
    const id = draft()?.id || '';
    const b = savedBuilds().find((x) => x.id === id);
    if (!b) { sayEditor(t('tier.saveError')); return; }
    pubEditorBtn.disabled = true;
    try {
      await publishSaved(b, (b.name || t('builder.unnamed')).trim().slice(0, 80), b.description, sayEditor);
    } finally {
      pubEditorBtn.disabled = false;
    }
  });
  tabs.addEventListener('click', (e) => {
    const b = e.target.closest('[data-btab]');
    if (b) setView(b.dataset.btab);
  });

  // ---------------------------------------------------------------- lista
  async function fetchDocs() {
    grid.innerHTML = `<p class="tier-muted">${esc(t('site.loading'))}</p>`;
    try {
      const fb = await loadFirebase();
      const { collection, query, orderBy, limit, getDocs } = fb.store;
      const snap = await getDocs(query(collection(fb.db, 'builds'), orderBy('updatedAt', 'desc'), limit(150)));
      docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      loaded = true;
      renderGrid();
      onPick(false); // agora dá para saber se a build escolhida já está publicada
    } catch (e) {
      console.warn('builds', e);
      grid.innerHTML = `<p class="tier-muted">${esc(t('bc.loadError'))}</p>`;
    }
  }

  function renderGrid() {
    if (!loaded) return;
    const q = normalize(search.value);
    const u = getUser();
    const sort = sortSel.value;
    const list = docs
      .filter((d) => !clsSel.value || d.cls === clsSel.value)
      .filter((d) => sort !== 'mine' || (u && d.uid === u.uid))
      .filter((d) => !q || normalize(`${d.title} ${d.author} ${d.note || ''}`).includes(q))
      .map((d) => ({ d, r: summarize(d.ratings) }));
    list.sort((a, b) => {
      if (sort === 'recent' || sort === 'mine') return docTime(b.d) - docTime(a.d);
      if (sort === 'votes') return b.r.count - a.r.count || b.r.avg - a.r.avg;
      return score(b.d) - score(a.d);
    });
    grid.innerHTML = list.length ? list.map(({ d }) => `
      <button type="button" class="tier-card bc-card" data-doc="${esc(d.id)}">
        <span class="tier-card-head">
          <strong class="tier-card-title">${esc(d.title)}</strong>
          <span class="social-card-stats">${cardStats(d)}</span>
        </span>
        <span class="tier-card-meta">${d.photo ? `<img src="${esc(d.photo)}" alt="" referrerpolicy="no-referrer" />` : ''}${esc(d.author)}</span>
        ${dateLine(d)}
        ${buildPreview(cat, d.code)}
        ${d.note ? `<span class="tier-card-note">${esc(d.note)}</span>` : ''}
      </button>`).join('')
      : `<p class="tier-muted">${esc(t(sort === 'mine' ? 'bc.mineEmpty' : 'bc.empty'))}</p>`;
  }

  // ---------------------------------------------------------------- janela de uma build
  function renderViewer() {
    const d = openDoc;
    if (!d) { viewer.hidden = true; viewerBody.innerHTML = ''; return; }
    const u = getUser();
    const own = u && u.uid === d.uid;
    const r = summarize(d.ratings);
    viewerBody.innerHTML = `
      <header class="tier-viewer-head">
        <span class="tier-list-eyebrow">${esc(t('nav.builder'))}</span>
        <h2 id="bc-viewer-title">${esc(d.title)}</h2>
        <p class="tier-card-meta">${d.photo ? `<img src="${esc(d.photo)}" alt="" referrerpolicy="no-referrer" />` : ''}${esc(d.author)}</p>
        ${dateLine(d, { tag: 'p' })}
        ${starsDisplay(r.avg, r.count)}
      </header>
      ${d.note ? `<div class="tier-note"><strong>${esc(t('tier.authorNote'))}</strong><p>${escLines(d.note)}</p></div>` : ''}
      ${buildPreview(cat, d.code, { full: true })}
      <div class="tier-viewer-actions">
        <a class="tier-btn primary bc-open" href="#builder-maker?b=${esc(d.code)}">${esc(t('bc.open'))}</a>
        <button type="button" class="tier-btn" data-act="share">${esc(t('share.button'))}</button>
        <button type="button" class="tier-btn" data-act="link">${esc(t('social.copyLink'))}</button>
        ${favButton(`post:builds/${d.id}`)}
        ${own ? `<button type="button" class="tier-btn" data-act="update">${esc(t('bc.updateFromEditor'))}</button>
          <button type="button" class="tier-btn danger" data-act="delete">${esc(t('tier.delete'))}</button>` : ''}
      </div>
      <p class="tier-muted" data-act-status aria-live="polite"></p>
      ${reviewsHtml(d, { title: t('bc.rateTitle'), ownText: t('bc.ownBuild'), placeholder: t('bc.commentPh') })}`;
    viewer.hidden = false;
  }
  function openViewer(id) {
    openDoc = docs.find((d) => d.id === id) || null;
    renderViewer();
    viewer.querySelector('.tier-viewer-close')?.focus();
  }
  const closeViewer = () => { openDoc = null; hideInfoTip(); renderViewer(); };

  bindReviews(viewer, { coll: 'builds', getDoc: () => openDoc, onChange: () => { renderViewer(); renderGrid(); } });
  bindInfoTip(viewer, buildTipResolver(cat));
  bindFavButtons(viewer);

  // ---------------------------------------------------------------- publicar / atualizar / apagar
  // Cada publicação é um documento próprio (builds/{uid}_{data}); publicar de novo a mesma build salva
  // atualiza o documento ligado a ela. As regras do Firestore só deixam o dono criar/mudar/apagar a sua.
  // formulário da aba Comunidade: escolhe a build salva, título e descrição
  async function publish() {
    const b = savedBuilds().find((x) => x.id === savedSel.value);
    if (!b) { pubStatus.textContent = t(savedBuilds().length ? 'bc.pickFirst' : 'bc.noSaved'); savedSel.focus(); return; }
    const title = pubForm.elements.title.value.trim().slice(0, 80);
    if (!title) { pubForm.elements.title.focus(); return; }
    const ok = await publishSaved(b, title, pubForm.elements.note.value, (msg) => { pubStatus.textContent = msg; });
    if (ok) fillSaved(b.id, true);
  }

  // publica (ou atualiza a publicação ligada a) uma build salva; say(msg) mostra o andamento
  async function publishSaved(b, title, noteText, say) {
    const u = await requireUser();
    if (!u) return false;
    const code = buildCode(b);
    if (!code) { say(t('bc.emptyBuild')); return false; }
    if (code.length > CODE_MAX) { say(t('bc.tooBig')); return false; }
    const note = String(noteText || '').trim().slice(0, 1000);
    const cls = String(b.tribe || '').slice(0, 40);
    say(t('account.syncing'));
    try {
      const fb = await loadFirebase();
      const { doc, setDoc, updateDoc, getDoc, serverTimestamp } = fb.store;
      // publicação já ligada a esta build? (confere no banco: pode ter sido apagada ou ser de outra conta)
      let existing = null;
      const linkedId = pubMap()[b.id];
      if (linkedId) {
        existing = docs.find((d) => d.id === linkedId) || null;
        if (!existing) {
          const snap = await getDoc(doc(fb.db, 'builds', linkedId)).catch(() => null);
          if (snap?.exists()) existing = { id: snap.id, ...snap.data() };
        }
        if (!existing || existing.uid !== u.uid) { existing = null; setPub(b.id, null); }
      }
      if (existing) {
        await updateDoc(doc(fb.db, 'builds', existing.id), { title, note, cls, code, author: publicName(u), updatedAt: serverTimestamp() });
        say(t('bc.republished'));
      } else {
        if (loaded && docs.filter((d) => d.uid === u.uid).length >= MAX_PER_USER) { say(t('bc.maxReached', { n: MAX_PER_USER })); return false; }
        // id com vaga (uid_1 a uid_20): as regras do banco limitam quantas builds cada conta publica
        const id = await freeSlotId('builds', u.uid, MAX_PER_USER);
        if (!id) { say(t('bc.maxReached', { n: MAX_PER_USER })); return false; }
        await setDoc(doc(fb.db, 'builds', id), {
          uid: u.uid, author: publicName(u), photo: publicPhoto(u), title, note, cls, code,
          ratings: {}, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        setPub(b.id, id);
        say(t('bc.publishedShort'));
      }
      // a lista continua mostrando todas as builds (antes ela trocava para "Minhas publicações",
      // e parecia que as builds dos outros tinham sumido)
      await fetchDocs();
      return true;
    } catch (e) {
      console.warn('publish build', e);
      say(t('tier.saveError'));
      return false;
    }
  }
  pubForm.addEventListener('submit', (e) => { e.preventDefault(); publish(); });

  viewer.addEventListener('click', async (e) => {
    if (e.target === viewer || e.target.closest('[data-close]')) { closeViewer(); return; }
    if (e.target.closest('.bc-open')) { openDoc = null; return; } // segue o link (abre no editor)
    const btn = e.target.closest('[data-act]');
    const act = btn?.dataset.act;
    const d = openDoc;
    if (!act || !d) return;
    const st = viewer.querySelector('[data-act-status]');
    if (act === 'share') { shareButton(btn, buildShare(cat, d)); return; }
    if (act === 'link') {
      const url = `${location.origin}${location.pathname}#builder-maker?aba=comunidade&build=${encodeURIComponent(d.id)}`;
      try { await navigator.clipboard.writeText(url); } catch (err) { window.prompt('URL', url); }
      btn.textContent = t('map.copied');
      return;
    }
    if (act === 'update') {
      const code = draftCode();
      if (!code) { st.textContent = t('bc.emptyBuild'); return; }
      if (!window.confirm(t('bc.updateConfirm', { n: d.title }))) return;
      try {
        const fb = await loadFirebase();
        const fields = { code, cls: String(draft()?.tribe || '').slice(0, 40), updatedAt: fb.store.serverTimestamp() };
        await fb.store.updateDoc(fb.store.doc(fb.db, 'builds', d.id), fields);
        Object.assign(d, fields, { updatedAt: { seconds: Math.floor(Date.now() / 1000) } });
        renderViewer();
        renderGrid();
        viewer.querySelector('[data-act-status]').textContent = t('bc.updated');
      } catch (err) {
        console.warn('update build', err);
        st.textContent = t('tier.saveError');
      }
      return;
    }
    if (act === 'delete' && window.confirm(t('bc.confirmDelete'))) {
      try {
        const fb = await loadFirebase();
        await fb.store.deleteDoc(fb.store.doc(fb.db, 'builds', d.id));
        docs = docs.filter((x) => x.id !== d.id);
        Object.entries(pubMap()).forEach(([sid, did]) => { if (did === d.id) setPub(sid, null); });
        if (view === 'community') fillSaved();
        closeViewer();
        renderGrid();
      } catch (err) {
        st.textContent = t('tier.saveError');
      }
    }
  });
  grid.addEventListener('click', (e) => {
    const c = e.target.closest('[data-doc]');
    if (c) openViewer(c.dataset.doc);
  });
  [search, clsSel, sortSel].forEach((x) => x.addEventListener('input', renderGrid));
  const onKey = (e) => {
    if (!root.isConnected) { document.removeEventListener('keydown', onKey); return; }
    if (e.key === 'Escape' && !viewer.hidden) closeViewer();
  };
  document.addEventListener('keydown', onKey);
  const unsub = onUser(() => {
    if (!root.isConnected) { unsub(); return; }
    renderGrid();
    if (openDoc) renderViewer();
  });

  // link direto: #builder-maker?aba=comunidade&build=ID (usado também pela página Comunidade)
  if (params?.get('aba') === 'comunidade') {
    setView('community');
    const linked = params.get('build');
    if (linked) {
      await fetchDocs();
      if (!docs.some((d) => d.id === linked)) {
        try {
          const fb = await loadFirebase();
          const snap = await fb.store.getDoc(fb.store.doc(fb.db, 'builds', linked));
          if (snap.exists()) docs.push({ id: snap.id, ...snap.data() });
        } catch (e) { /* apagada */ }
      }
      openViewer(linked);
    }
  }
}
