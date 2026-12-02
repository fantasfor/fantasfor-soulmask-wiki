// Eventos de invasão: linha do tempo de 24 h com o horário de cada esquadrão por mapa, modo de jogo e região,
// convertida para o fuso de quem visita. Dados: assets/data/events.json ("triggers", lido dos atores
// BP_SpecialTriggerEventManager de cada modo nas fases GamePlay3; horários em UTC; ver tools/build_guides.py).
import { t, pick, locale } from '../i18n.js';
import { loadData, esc, moreBlock } from '../data.js';
import { bindInfoTip } from '../info-tip.js';

const LS_KEY = 'events_tl_v2';
// modo do jogo -> botão da página (mesmos nomes do mapa interativo)
const MODES = [['Default', 'survival'], ['PVP', 'pvp'], ['Management', 'tribe'], ['Action', 'warrior'], ['Creative', 'casual']];
const MAPS = [['main', 'map.mapMain'], ['dlc', 'map.mapDlc']];

const tzOffset = () => -new Date().getTimezoneOffset() / 60; // horas

// deslocamento (em horas) de um fuso IANA agora, já contando horário de verão
function zoneOffset(tz, date = new Date()) {
  try {
    const p = {};
    new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).formatToParts(date).forEach(({ type, value }) => { p[type] = value; });
    const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute);
    const base = Math.floor(date.getTime() / 60000) * 60000;
    return Math.round((asUtc - base) / 60000) / 60;
  } catch (e) { return null; }
}
const fmtOff = (off) => {
  const s = off < 0 ? '-' : '+'; const a = Math.abs(off); const h = Math.floor(a); const m = Math.round((a - h) * 60);
  return `UTC${s}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};
// todos os fusos que o navegador conhece, ordenados pelo deslocamento
function allZones() {
  let list = [];
  try { list = Intl.supportedValuesOf('timeZone'); } catch (e) { list = []; }
  if (!list.length) {
    list = ['Pacific/Honolulu', 'America/Anchorage', 'America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/New_York',
      'America/Caracas', 'America/Sao_Paulo', 'America/Noronha', 'Atlantic/Azores', 'Europe/London', 'Europe/Paris', 'Europe/Athens',
      'Europe/Moscow', 'Asia/Dubai', 'Asia/Karachi', 'Asia/Kolkata', 'Asia/Dhaka', 'Asia/Bangkok', 'Asia/Shanghai', 'Asia/Tokyo',
      'Australia/Sydney', 'Pacific/Auckland'];
  }
  const now = new Date();
  return list.map((z) => ({ z, off: zoneOffset(z, now) }))
    .filter((x) => x.off !== null)
    .sort((a, b) => a.off - b.off || a.z.localeCompare(b.z));
}

// cidade principal de cada deslocamento (o seletor mostra só um fuso por horário, sem repetições)
const MAIN_ZONES = ['Pacific/Pago_Pago', 'Pacific/Honolulu', 'America/Anchorage', 'America/Los_Angeles', 'America/Denver',
  'America/Mexico_City', 'America/Chicago', 'America/New_York', 'America/Caracas', 'America/Halifax', 'America/St_Johns',
  'America/Sao_Paulo', 'America/Noronha', 'Atlantic/Azores', 'Europe/London', 'Europe/Paris', 'Europe/Athens', 'Europe/Moscow',
  'Asia/Tehran', 'Asia/Dubai', 'Asia/Kabul', 'Asia/Karachi', 'Asia/Kolkata', 'Asia/Kathmandu', 'Asia/Dhaka', 'Asia/Yangon',
  'Asia/Bangkok', 'Asia/Shanghai', 'Asia/Tokyo', 'Australia/Darwin', 'Australia/Adelaide', 'Australia/Sydney', 'Pacific/Noumea',
  'Pacific/Auckland', 'Pacific/Chatham', 'Pacific/Tongatapu', 'Pacific/Kiritimati'];
function mainZones() {
  const byOff = new Map();
  allZones().forEach((x) => { if (!byOff.has(x.off)) byOff.set(x.off, []); byOff.get(x.off).push(x.z); });
  return [...byOff].sort((a, b) => a[0] - b[0]).map(([off, zs]) => {
    const z = MAIN_ZONES.find((m) => zs.includes(m)) || zs.find((m) => /^(America|Europe|Asia|Africa|Australia|Pacific|Atlantic)\//.test(m)) || zs[0];
    return { z, off, all: zs };
  });
}
const cityOf = (z) => z.split('/').pop().replace(/_/g, ' ');
const mod24 = (h) => ((h % 24) + 24) % 24;
const fmtH = (h) => { const x = mod24(h); const hh = Math.floor(x); const mm = Math.round((x - hh) * 60); return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; };

// intervalo [a,b) em horas (pode virar o dia) -> pedaços dentro de 0..24
function pieces(a, b) {
  let len = b - a;
  if (len <= 0) len += 24;          // ex.: 22h - 2h
  if (len >= 24) return [[0, 24]];
  const s = mod24(a);
  return s + len <= 24 ? [[s, s + len]] : [[s, 24], [0, s + len - 24]];
}

export async function initEventsPage(root) {
  const regionEl = root.querySelector('#ev-region');
  const tzEl = root.querySelector('#ev-tz');
  const mapEl = root.querySelector('#ev-map');
  const modeEl = root.querySelector('#ev-mode');
  const sqEl = root.querySelector('#ev-squads');
  const sqNextEl = root.querySelector('#ev-squads-next');
  const noteEl = root.querySelector('#ev-mode-note');
  let data;
  try {
    data = await loadData('events');
  } catch (e) {
    sqEl.innerHTML = `<div class="items-error">${esc(t('common.errorLoading', { msg: e.message }))}</div>`;
    return;
  }
  const triggers = data.triggers || {};
  // preenche o seletor com todos os fusos (depois de "Meu fuso horário" e "UTC")
  const frag = document.createDocumentFragment();
  const zones = mainZones();
  zones.forEach(({ z, off }) => {
    const o = document.createElement('option');
    o.value = z;
    o.textContent = `(${fmtOff(off)}) ${cityOf(z)}`;
    frag.appendChild(o);
  });
  tzEl.appendChild(frag);

  let st = {};
  try { st = JSON.parse(localStorage.getItem(LS_KEY) || localStorage.getItem('events_tl_v1') || '{}') || {}; } catch (e) { st = {}; }
  if (st.region) regionEl.value = st.region;
  if (!regionEl.value) regionEl.value = 'SouthAmerica';
  let mapId = triggers[st.map] ? st.map : 'main';
  let mode = MODES.some(([m]) => m === st.mode) ? st.mode : 'Default';
  const chips = (el, list, cur, attr) => {
    el.innerHTML = list.map(([v, key]) => `<button type="button" class="guide-chip" data-${attr}="${v}" aria-pressed="${v === cur}">${esc(t(key))}</button>`).join('');
  };
  const paintChips = () => {
    chips(mapEl, MAPS, mapId, 'map');
    chips(modeEl, MODES.map(([m, k]) => [m, `map.mode.${k}`]), mode, 'mode');
  };
  paintChips();
  if (st.tz) {
    // fuso salvo antes (lista completa) -> a cidade principal do mesmo horário
    const off = ['local', 'utc'].includes(st.tz) ? null : zoneOffset(st.tz);
    const rep = zones.find((x) => x.z === st.tz || x.all.includes(st.tz)) || (off !== null ? zones.find((x) => x.off === off) : null);
    tzEl.value = rep ? rep.z : st.tz;
  }
  if (!tzEl.value) tzEl.value = 'local';

  // eventos do mapa e modo escolhidos; nome repetido (ex.: Expedição dos Saqueadores) ganha "dia N+"
  const rowsOf = () => {
    const list = triggers[mapId]?.[mode] || [];
    const seen = {};
    list.forEach((e) => { const n = pick(e, 'name'); seen[n] = (seen[n] || 0) + 1; });
    return list.map((e) => ({ ...e, label: pick(e, 'name') || e.key, dup: seen[pick(e, 'name')] > 1 }));
  };
  const chanceTxt = (e) => t('events.chance', { p: e.pct, m: e.every });
  const dayTxt = (e) => (e.day ? t('events.fromDay', { n: e.day }) : t('events.fromStart'));

  // o que cada evento traz: um cartão por tipo de evento, com os números do jogo
  const infoEl = root.querySelector('#ev-info');
  function renderInfo() {
    if (!infoEl) return;
    const groups = new Map();
    rowsOf().forEach((e) => { if (!groups.has(e.key)) groups.set(e.key, []); groups.get(e.key).push(e); });
    infoEl.innerHTML = [...groups].map(([key, list]) => {
      const span = (k) => { const v = list.map((e) => e[k]); const a = Math.min(...v); const b = Math.max(...v); return a === b ? `${a}` : `${a}–${b}`; };
      const pills = [
        t('events.chance', { p: span('pct'), m: span('every') }),
        t('events.maxDay', { n: span('max') }),
        list.every((e) => !e.day) ? t('events.fromStart') : t('events.fromDay', { n: span('day') }),
      ];
      const long = t(`events.more.${key}`);
      return `<article class="ev-info-card">
        <h3>${esc(list[0].label)}</h3>
        <p>${esc(t(`events.desc.${key}`))}</p>
        <div class="ev-pills">${pills.map((p) => `<span class="ev-pill">${esc(p)}</span>`).join('')}</div>
        ${long && long !== `events.more.${key}` ? moreBlock(`<p>${esc(long)}</p>`) : ''}
      </article>`;
    }).join('');
  }

  // caixa de dica decorada nas barras da linha do tempo
  let current = [];
  bindInfoTip(sqEl, (kind, idx) => {
    const e = current[Number(idx)];
    if (kind !== 'ev' || !e) return null;
    const lines = [e.win || t('events.allDay'), chanceTxt(e), t('events.maxDay', { n: e.max }), dayTxt(e)];
    return { name: e.label, sub: t(`map.mode.${MODES.find(([m]) => m === mode)[1]}`), desc: lines.join('\n'), color: '#90d1ee' };
  });

  function render() {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ ...st, region: regionEl.value, tz: tzEl.value, map: mapId, mode })); } catch (e) { /* ignora */ }
    const tz = tzEl.value;
    const off = tz === 'utc' ? 0 : (tz === 'local' ? tzOffset() : (zoneOffset(tz) ?? tzOffset()));
    const now = new Date();
    const nowH = mod24(now.getUTCHours() + now.getUTCMinutes() / 60 + off);
    const list = rowsOf();
    const allDay = list.every((e) => !e.times);
    regionEl.disabled = allDay;
    if (noteEl) noteEl.textContent = allDay ? t('events.allDayNote') : t('events.timedNote');
    const rows = list.map((e) => {
      const span = e.times ? e.times[regionEl.value] : null;
      const tagKey = `events.tag.${e.key}`;
      const tag = t(tagKey) !== tagKey ? t(tagKey) : `${t('events.dayTag', { n: e.day })} · ${e.pct}%`;
      return { ...e, label: e.dup ? `${e.label} · ${tag}` : e.label, spans: span ? [span] : [], all: !e.times };
    });
    current = rows.map((r) => ({ ...r, win: r.all ? '' : r.spans.map(([a, b]) => `${fmtH(a + off)} - ${fmtH(b + off)}`).join(', ') }));
    const hours = Array.from({ length: 25 }, (_, h) => h);
    sqEl.innerHTML = `
      <div class="ev-axis">${hours.filter((h) => h % 3 === 0).map((h) => `<span style="left:${(h / 24) * 100}%">${String(h).padStart(2, '0')}h</span>`).join('')}</div>
      ${rows.map((r, i) => `
        <div class="ev-row ev-row-squad">
          <span class="ev-label">${esc(r.label)}</span>
          <div class="ev-track">
            ${hours.slice(0, 24).map((h) => `<i class="ev-tick" style="left:${(h / 24) * 100}%"></i>`).join('')}
            ${r.all ? `<span class="ev-bar ev-bar-all" style="left:0;width:100%" tabindex="0" data-tip="ev:${i}">${esc(t('events.allDay'))}</span>` : ''}
            ${r.spans.flatMap(([a, b]) => pieces(a + off, b + off).map(([x, y]) => {
    const label = `${fmtH(a + off)} - ${fmtH(b + off)}`;
    return `<span class="ev-bar" style="left:${(x / 24) * 100}%;width:${((y - x) / 24) * 100}%" tabindex="0" data-tip="ev:${i}">${y - x >= 2 ? esc(label) : ''}</span>`;
  })).join('')}
            <i class="ev-now" style="left:${(nowH / 24) * 100}%" title="${esc(t('events.now'))}"></i>
          </div>
        </div>`).join('')}
      <p class="ev-legend">${esc(t('events.nowIs', { h: fmtH(nowH), tz: tz === 'utc' ? 'UTC' : fmtOff(off) }))}</p>`;

    // agora / próximo de cada esquadrão
    const dur = (h) => t('events.inHours', { h: Math.floor(h), m: String(Math.round((h % 1) * 60)).padStart(2, '0') });
    sqNextEl.innerHTML = rows.map((r) => {
      let best = null; let active = null;
      r.spans.forEach(([a, b]) => {
        const inside = pieces(a + off, b + off).some(([x, y]) => nowH >= x && nowH < y);
        // termina no fim real do intervalo (mesmo quando ele vira o dia)
        if (inside) active = { left: mod24(b + off - nowH) };
        const start = mod24(a + off - nowH);
        if (!inside && (best === null || start < best)) best = start;
      });
      const txt = r.all ? t('events.anyTime')
        : active ? t('events.activeEnds', { d: dur(active.left) })
          : (best !== null ? t('events.startsIn', { d: dur(best) }) : t('events.off'));
      if (r.all) active = { left: 0 };
      return `<div class="ev-next-item${active ? ' is-active' : ''}"><strong>${esc(r.label)}</strong><span>${esc(txt)}</span></div>`;
    }).join('');
  }

  // relógio: segue o fuso escolhido em "Mostrar horários em"
  const clockTime = root.querySelector('#ev-clock-time');
  const clockDate = root.querySelector('#ev-clock-date');
  const clockZone = root.querySelector('#ev-clock-zone');
  function tickClock() {
    if (!clockTime) return;
    const tz = tzEl.value;
    const zone = tz === 'utc' ? 'UTC' : (tz === 'local' ? undefined : tz);
    const now = new Date();
    let timeStr; let dateStr;
    try {
      timeStr = new Intl.DateTimeFormat(locale(), { timeZone: zone, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(now);
      dateStr = new Intl.DateTimeFormat(locale(), { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long' }).format(now);
    } catch (e) {
      timeStr = now.toLocaleTimeString(); dateStr = now.toLocaleDateString();
    }
    const off = tz === 'utc' ? 0 : (tz === 'local' ? tzOffset() : (zoneOffset(tz) ?? tzOffset()));
    const name = tz === 'utc' ? 'UTC' : (tz === 'local' ? t('events.tzLocal') : cityOf(tz));
    clockTime.textContent = timeStr;
    clockDate.textContent = dateStr;
    clockZone.textContent = tz === 'utc' ? 'UTC+00:00' : `${name} · ${fmtOff(off)}`;
  }

  [regionEl, tzEl].forEach((el) => el.addEventListener('input', () => { render(); tickClock(); }));
  [mapEl, modeEl].forEach((el) => el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-map], [data-mode]');
    if (!b) return;
    if (b.dataset.map) mapId = b.dataset.map;
    if (b.dataset.mode) mode = b.dataset.mode;
    paintChips();
    render();
    renderInfo();
  }));
  render();
  renderInfo();
  tickClock();
  let lastMin = new Date().getMinutes();
  const timer = setInterval(() => {
    if (!sqEl.isConnected) { clearInterval(timer); return; }
    tickClock();
    const m = new Date().getMinutes();
    if (m !== lastMin) { lastMin = m; render(); } // a linha do tempo atualiza a cada minuto
  }, 1000);
}
