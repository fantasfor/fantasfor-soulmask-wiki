// Caixa de relatos (#caixa-relatos): o que chegou pelo Reportar / Sugestão dos 4 sites.
// Só o dono do site consegue ler (regras do banco: GDMbot/servidor/firestore.rules, match /reports).
// Fora do menu e fora do Google (noindex na página). Só em português: é para o dono.
import { loadFirebase, onUser, login } from '../cloud.js';
import { esc } from '../data.js';

const SITES = { soulmask: 'Soulmask', '7dtd': '7 Days', gw2: 'GW2', streamfantas: 'StreamFantas' };
const KINDS = { bug: 'Problema', idea: 'Sugestão' };

function fmtDate(ts) {
  const d = ts?.toDate ? ts.toDate() : null;
  return d ? d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
}

export function initInboxPage(root) {
  const box = root.querySelector('#inbox');
  const filters = root.querySelector('#inbox-filters');
  if (!box || !filters) return;
  let items = [];
  const state = { site: '', kind: '', status: 'new' };

  function render() {
    const list = items.filter((r) => (!state.site || r.site === state.site)
      && (!state.kind || r.kind === state.kind)
      && (!state.status || r.status === state.status));
    const counts = items.reduce((n, r) => { if (r.status === 'new') n += 1; return n; }, 0);
    root.querySelector('#inbox-count').textContent = `${counts} novo(s) · ${items.length} no total`;
    if (!list.length) { box.innerHTML = '<p class="inbox-empty">Nada aqui.</p>'; return; }
    box.innerHTML = list.map((r) => `
      <article class="inbox-item${r.status === 'done' ? ' is-done' : ''}" data-id="${esc(r.id)}">
        <header>
          <span class="inbox-tag">${esc(SITES[r.site] || r.site)}</span>
          <span class="inbox-tag inbox-${r.kind === 'idea' ? 'idea' : 'bug'}">${esc(KINDS[r.kind] || r.kind)}</span>
          ${r.page ? `<strong>${esc(r.page)}</strong>` : ''}
          <time>${esc(fmtDate(r.createdAt))}</time>
        </header>
        <p class="inbox-text">${esc(r.text)}</p>
        ${r.contact ? `<p class="inbox-contact">Contato: ${esc(r.contact)}</p>` : ''}
        <div class="inbox-actions">
          <button type="button" class="gb-btn" data-act="toggle">${r.status === 'done' ? 'Reabrir' : 'Marcar como resolvido'}</button>
          <button type="button" class="gb-btn" data-act="delete">Apagar</button>
        </div>
      </article>`).join('');
  }

  async function load(user) {
    if (!root.isConnected) return;
    if (!user) {
      box.innerHTML = '<p>Entre com a sua conta Google para ver os relatos.</p><button type="button" class="gb-btn" id="inbox-login">Entrar com Google</button>';
      box.querySelector('#inbox-login').addEventListener('click', () => login());
      return;
    }
    box.innerHTML = '<p>Carregando...</p>';
    const fb = await loadFirebase();
    const { collection, query, orderBy, limit, getDocs } = fb.store;
    try {
      const snap = await getDocs(query(collection(fb.db, 'reports'), orderBy('createdAt', 'desc'), limit(500)));
      items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      render();
    } catch (e) {
      console.warn('inbox', e);
      // ainda não liberado nas regras: mostra o código da conta para liberar
      box.innerHTML = `<p>Esta conta ainda não tem acesso à caixa de relatos.</p>
        <p>Código da sua conta (não é senha): <code class="inbox-uid">${esc(user.uid)}</code></p>`;
    }
  }

  filters.addEventListener('change', (ev) => {
    const s = ev.target.closest('select');
    if (!s) return;
    state[s.name] = s.value;
    render();
  });

  box.addEventListener('click', async (ev) => {
    const btn = ev.target.closest('[data-act]');
    if (!btn) return;
    const id = btn.closest('[data-id]')?.dataset.id;
    const item = items.find((r) => r.id === id);
    if (!item) return;
    const fb = await loadFirebase();
    const { doc, updateDoc, deleteDoc } = fb.store;
    btn.disabled = true;
    try {
      if (btn.dataset.act === 'delete') {
        if (!confirm('Apagar este relato? Não dá para desfazer.')) { btn.disabled = false; return; }
        await deleteDoc(doc(fb.db, 'reports', id));
        items = items.filter((r) => r.id !== id);
      } else {
        const status = item.status === 'done' ? 'new' : 'done';
        await updateDoc(doc(fb.db, 'reports', id), { status });
        item.status = status;
      }
      render();
    } catch (e) {
      console.warn('inbox', e);
      alert('Não foi possível salvar. Tente de novo.');
      btn.disabled = false;
    }
  });

  let off = null;
  off = onUser((u) => { if (!root.isConnected) { if (off) off(); return; } load(u); });
}
