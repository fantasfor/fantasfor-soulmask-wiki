// Página inicial: duas caixas acima dos "Servidores em destaque", com o mesmo card compacto dos servidores
// (ícone à esquerda, linhas curtas e selos à direita). Cada caixa mostra 1 card por vez e, a cada ~6 s, troca em
// ordem aleatória como um letreiro: o card atual sobe e sai por cima enquanto o próximo sobe de baixo.
// Pausa com o mouse em cima ou com foco; com "reduzir movimento" ligado no sistema, não troca sozinha.
// - Builds da comunidade (Firestore builds): ícone da arma, nome, autor e selos (classe, arma, data).
// - Apoiadores (Firestore supporters, gravado só pelo servidor quando o pagamento é aprovado): só quem aceitou
//   aparecer, e só o nome e a mensagem. O código lê apenas name, message e show; nada mais vai para a tela.
// Carrega em segundo plano: não atrasa o resto da home.
import { t, pick, locale } from '../i18n.js';
import { esc, loadIndex, loadData, L } from '../data.js';
import { loadFirebase } from '../cloud.js';
import { docTime } from '../social.js';
import { summarize, starsDisplay } from '../ratings.js';

const ROTATE_MS = 6000;
const ROLL_MS = 450;
const SUP_ICON = 'assets/img/home-icons/apoie.webp';
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------------------------------------------------------------- altura igual nas duas caixas
// mede o card mais alto de cada caixa (renderizando todos fora da tela) e usa o maior para as duas
function measure(box, items, render) {
  const probe = document.createElement('div');
  probe.className = 'home-rot-probe';
  probe.style.width = `${box.querySelector('[data-list]').clientWidth}px`;
  probe.innerHTML = items.slice(0, 40).map(render).join('');
  document.body.appendChild(probe);
  const h = Math.max(0, ...[...probe.children].map((c) => c.offsetHeight));
  probe.remove();
  box.dataset.rotH = String(h);
  const wrap = box.closest('.home-community');
  const all = [...wrap.querySelectorAll('[data-rot-h]')].map((b) => Number(b.dataset.rotH) || 0);
  wrap.style.setProperty('--rot-h', `${Math.max(...all)}px`);
}

// ---------------------------------------------------------------- letreiro (1 card por vez, rolando para cima)
function rotator(box, slot, items, render) {
  let i = 0;
  let paused = false;
  let busy = false;
  measure(box, items, render);
  let resizeT = null;
  const onResize = () => {
    if (!box.isConnected) { window.removeEventListener('resize', onResize); return; }
    clearTimeout(resizeT);
    resizeT = setTimeout(() => measure(box, items, render), 200);
  };
  window.addEventListener('resize', onResize);
  slot.innerHTML = `<div class="home-rot-track">${render(items[0])}</div>`;
  if (items.length < 2) return;
  const track = slot.firstElementChild;

  function next() {
    if (busy) return;
    i = (i + 1) % items.length;
    if (reducedMotion()) { track.innerHTML = render(items[i]); return; }
    busy = true;
    track.insertAdjacentHTML('beforeend', render(items[i]));
    const h = track.firstElementChild.offsetHeight;
    track.style.transition = `transform ${ROLL_MS}ms ease`;
    track.style.transform = `translateY(-${h}px)`;
    setTimeout(() => {
      track.style.transition = 'none';
      track.firstElementChild.remove();
      track.style.transform = 'translateY(0)';
      busy = false;
    }, ROLL_MS + 30);
  }
  const timer = setInterval(() => {
    if (!box.isConnected) { clearInterval(timer); return; } // saiu da home
    if (!paused && !document.hidden && !reducedMotion()) next();
  }, ROTATE_MS);
  box.addEventListener('mouseenter', () => { paused = true; });
  box.addEventListener('mouseleave', () => { paused = false; });
  box.addEventListener('focusin', () => { paused = true; });
  box.addEventListener('focusout', () => { paused = false; });
}

// ---------------------------------------------------------------- builds
async function loadBuilds() {
  const fb = await loadFirebase();
  const { collection, query, orderBy, limit, getDocs } = fb.store;
  const snap = await getDocs(query(collection(fb.db, 'builds'), orderBy('updatedAt', 'desc'), limit(100)));
  const list = shuffle(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  if (!list.length) return [];
  // só o necessário para o card: nomes das classes e das armas (sem talentos, que são pesados)
  // o código do Builder só é baixado aqui, quando há builds para mostrar (a home abre sem ele)
  const [meta, weapons, { decodeBuild }] = await Promise.all([loadData('meta').catch(() => ({})), loadIndex('weapons').catch(() => new Map()),
    import('./builder-community.js')]);
  return list.map((d) => {
    const b = decodeBuild(d.code);
    const w = (Array.isArray(b.w) ? b.w : []).map((id) => weapons.get(String(id))).find(Boolean);
    const clsId = String(d.cls || b.c || '').replace(/[^a-z]/gi, '');
    return { d, cls: L(meta.classes?.[d.cls || b.c]) || '', clsId, weapon: w || null };
  });
}

// selos no mesmo padrão dos servidores: classe e arma coloridas, data neutra
function buildCard({ d, cls, clsId, weapon }) {
  const when = docTime(d, 'createdAt');
  const r = summarize(d.ratings);
  const rating = r.count
    ? `${starsDisplay(r.avg, r.count, { compact: true })}<span class="home-build-votes">(${r.count})</span>`
    : `<span class="home-build-norate">${esc(t('home.builds.noRatings'))}</span>`;
  // abre direto no editor do Builder com a build carregada
  return `<a class="home-srv-card home-build-card" href="${d.code ? `#builder-maker?b=${encodeURIComponent(d.code)}` : `#builder-maker?aba=comunidade&build=${encodeURIComponent(d.id)}`}">
    ${weapon?.icon ? `<img class="home-srv-icon" src="${esc(weapon.icon)}" alt="" loading="lazy" />` : '<span class="home-srv-icon"></span>'}
    <span class="home-srv-body">
      <strong class="home-srv-name">${esc(d.title)}</strong>
      <span class="home-srv-meta">${esc(t('home.builds.by', { n: d.author || t('account.anonymous') }))}<span class="home-build-rating">${rating}</span></span>
      <span class="home-srv-tags">
        ${cls ? `<span class="srv-chip home-chip-cls home-chip-cls-${esc(clsId)}">${esc(cls)}</span>` : ''}
        ${weapon ? `<span class="srv-chip home-chip-weapon">${esc(pick(weapon, 'name'))}</span>` : ''}
        ${when ? `<span class="srv-chip">${esc(new Date(when).toLocaleDateString(locale()))}</span>` : ''}
      </span>
    </span>
  </a>`;
}

// ---------------------------------------------------------------- apoiadores
async function loadSupporters() {
  const fb = await loadFirebase();
  const { collection, query, orderBy, limit, getDocs } = fb.store;
  const snap = await getDocs(query(collection(fb.db, 'supporters'), orderBy('createdAt', 'desc'), limit(200)));
  // lê SÓ estes três campos de cada documento; o resto é ignorado
  const list = snap.docs.map((doc) => ({ name: doc.get('name'), message: doc.get('message'), show: doc.get('show'), hidden: doc.get('hidden') }))
    // só quem aceitou aparecer (quem não aceitou é gravado como "Anônimo", sem mensagem);
    // hidden = true (posto à mão no Console do Firebase) esconde uma mensagem imprópria
    .filter((s) => s.hidden !== true && s.show !== false && typeof s.name === 'string' && s.name.trim() && !/^an[oô]nimo$/i.test(s.name.trim()))
    .map((s) => ({ name: s.name.trim().slice(0, 60), message: typeof s.message === 'string' ? s.message.trim().slice(0, 300) : '' }));
  return shuffle(list);
}

// nome e mensagem, mais nada (sem foto, data, valor, e-mail ou link); o ícone é o mesmo do "Apoie" do site
const supporterCard = (s) => `<div class="home-srv-card home-sup-card">
    <img class="home-srv-icon home-sup-icon" src="${SUP_ICON}" alt="" aria-hidden="true" />
    <span class="home-srv-body">
      <strong class="home-srv-name">${esc(s.name)}</strong>
      ${s.message ? `<span class="home-sup-msg">“${esc(s.message)}”</span>` : ''}
      <span class="home-srv-tags"><span class="srv-chip home-srv-boost">${esc(t('home.servers.supporter'))}</span></span>
    </span>
  </div>`;

// ---------------------------------------------------------------- caixas
function fill(box, load, render, emptyKey, label) {
  const slot = box.querySelector('[data-list]');
  slot.innerHTML = `<p class="tier-muted">${esc(t('site.loading'))}</p>`;
  // sem await: a home continua carregando enquanto isto chega
  load().then((items) => {
    if (!box.isConnected) return;
    if (!items.length) { slot.innerHTML = `<p class="tier-muted">${esc(t(emptyKey))}</p>`; return; }
    rotator(box, slot, items, render);
  }).catch((e) => {
    console.warn(label, e);
    slot.innerHTML = `<p class="tier-muted">${esc(t(emptyKey))}</p>`;
  });
}

export function initHomeCommunity(root) {
  const view = root.closest('.view') || document;
  const wrap = view.querySelector('#home-community');
  if (!wrap) return;
  wrap.hidden = false;
  fill(wrap.querySelector('#home-builds'), loadBuilds, buildCard, 'home.builds.empty', 'home builds');
  fill(wrap.querySelector('#home-supporters'), loadSupporters, supporterCard, 'home.sup.empty', 'home supporters');
}
