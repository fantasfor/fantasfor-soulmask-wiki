// Marcadores do jogo no mapa interativo (assets/data/map-markers.json, lidos das fases .umap por tools/build_data.py).
// - Todos os ícones (cerca de 14 mil) são desenhados numa única camada <canvas>: leve mesmo com tudo ligado.
// - Filtros por categoria com caixas de seleção (locais, baús, recursos, cada animal e cada inimigo).
// - Busca por item, lugar, inimigo ou animal.
// - "Visitados": marque lugares por save (vários saves), guardados no navegador e na conta.
// Formato do ponto: [categoria, x, y, z, ...] com x/y em 0..1024 sobre o desenho do mapa.
import { t, tLang, pick } from '../i18n.js';
import { helpTip } from '../help-tip.js';
import { esc, normalize, loadData, loadIndex, L as Lbl, rarityIcon } from '../data.js';
import { fuzzyQuery, fuzzyText, fuzzyScore } from '../fuzzy.js';

// nomes oficiais das qualidades (tooltip do ícone de raridade); carrega à parte, sem atrasar o mapa
let qualityMeta = null;
loadData('meta').then((m) => { qualityMeta = m; }).catch(() => {});
const rarityOf = (it) => (it?.quality ? `${rarityIcon(qualityMeta, it.quality)} ` : '');

const SIZE = 1024;
const VISITED_KEY = 'soulmask-map-visited';
const FILTER_KEY = 'map_filters_v2';

// categorias de lugares/recursos: tamanho do ícone e se começa ligada
const CATS = {
  teleport: { size: 26, on: true, group: 'places' },
  tabletAncient: { size: 22, on: true, group: 'places' },
  tabletDivine: { size: 22, on: true, group: 'places' },
  pyramid: { size: 34, on: true, group: 'places' },
  dungeon: { size: 30, on: true, group: 'places' },
  ruinDungeon: { size: 26, on: true, group: 'places' },
  palace: { size: 26, on: true, group: 'places' },
  ruin: { size: 22, on: true, group: 'places' },
  bigRuin: { size: 24, on: true, group: 'places' },
  holyRuin: { size: 28, on: true, group: 'places' },
  mystRuin: { size: 24, on: true, group: 'places' },
  maskAltar: { size: 24, on: true, group: 'places' },
  tribe: { size: 26, on: true, group: 'places' },
  camp: { size: 22, on: true, group: 'places' },
  barrack: { size: 26, on: true, group: 'places' },
  fortress: { size: 30, on: true, group: 'places' },
  shipCamp: { size: 26, on: true, group: 'places' },
  lair: { size: 22, on: true, group: 'places' },
  beast: { size: 22, on: true, group: 'places' },
  bossAltar: { size: 30, on: true, group: 'places' },
  arena: { size: 28, on: true, group: 'places' },
  mineL: { size: 26, on: true, group: 'places' },
  mineM: { size: 22, on: true, group: 'places' },
  mineS: { size: 20, on: true, group: 'places' },
  cave: { size: 22, on: true, group: 'places' },
  island: { size: 30, on: true, group: 'places' },
  floatIsland: { size: 30, on: true, group: 'places' },
  respawn: { size: 22, on: true, group: 'places' },   // fogueira na moldura dos lugares (mesmo tamanho das ruínas)
  firefly: { size: 18, on: false, group: 'other' },
  iron: { size: 20, on: false, group: 'resources' },
  copper: { size: 20, on: false, group: 'resources' },
  tin: { size: 20, on: false, group: 'resources' },
  coal: { size: 20, on: false, group: 'resources' }
};
// baús e invasões são separados por tipo: "c:<nome do baú>" e "i:<tipo de invasão>"
const GROUPS = ['bosses', 'places', 'chests', 'resources', 'deposits', 'collectibles', 'animals', 'babies', 'enemies', 'mechanical', 'events', 'other'];
// inimigos nomeados que são chefes (reis, líderes de tribo, chefe exilado)
const BOSS_RE = /(^|[^a-zà-ú])(rei|l[ií]der|chefe|king|leader|boss|chief)([^a-zà-ú]|$)/i;
// inimigos mecânicos (núcleos, matadores etc.): grupo próprio no filtro
const MECH_RE = /mec[aâ]nic|mechanic|^(matador|slayer)\b|n[uú]cleo|\bcore\b/i;
const isMech = (l) => MECH_RE.test(l.pt || '') || MECH_RE.test(l.en || '');
// condições dos grupos de drop que dependem do modo de jogo ou do mapa (o resto vira aviso no grupo)
const MODE_COND = {
  IsNotSurvival: (s) => s.mode !== 'survival',
  IsPVP: (s) => s.mode === 'pvp',
  IsNotPVP: (s) => s.mode !== 'pvp',
  'PVP_1Day+': (s) => s.mode === 'pvp',
  'PVP_3Day+': (s) => s.mode === 'pvp',
  'PVP_7Day+': (s) => s.mode === 'pvp',
  IsActionMode: (s) => s.mode === 'warrior',
  IsManagementMode: (s) => s.mode === 'tribe',
  IsCreativeMode: (s) => s.mode === 'casual',
  Map_IsOnly_DLCLevel01_Main: (s) => s.map === 'dlc',
  Map_Is_Level01_Main: (s) => s.map === 'main'
};
const ORE = ['iron', 'copper', 'tin', 'coal'];
// locais que mostram os baús que existem por perto (com a chance de drop)
const NEAR_CATS = ['ruin', 'bigRuin', 'holyRuin', 'mystRuin', 'dungeon', 'ruinDungeon', 'palace', 'maskAltar', 'pyramid',
  'camp', 'barrack', 'fortress', 'shipCamp', 'lair', 'cave', 'island', 'floatIsland', 'bossAltar',
  'mineS', 'mineM', 'mineL', 'arena', 'beast'];
const MINE_CATS = ['mineS', 'mineM', 'mineL'];
// raio (no desenho 0..1024, ~8 m por unidade) em que contam feras, inimigos e recursos "do local"
const NEAR_R = { lair: 7, beast: 7, mineS: 8, mineM: 10, mineL: 13, camp: 9, barrack: 11, fortress: 14 };

const readJSON = (k, f) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? f; } catch (e) { return f; } };
const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignora */ } };

const MODE_KEY = 'map_game_mode';
// bolsa de esquartejar de animal ("cr:" = banco de criaturas, "hv:" = animal fora da enciclopédia)
const isHarvestBag = (b) => /^(cr|hv):/.test(b || '');

export async function initGameLayers(L, map, root, mapId = 'main', startQuery = '', params = null) {
  const panel = root.querySelector('#map-layers');
  const visitEl = root.querySelector('#map-visits');
  const modeEl = root.querySelector('#map-mode');
  let data; let creatures; let items; let bosses; let mapPoints;
  // aviso enquanto os dados do mapa chegam (no celular pode levar alguns segundos)
  if (panel && !panel.childElementCount) panel.innerHTML = `<p class="map-hint map-loading">${esc(t('site.loading'))}</p>`;
  const lootBox = root.querySelector('#map-loot');
  if (lootBox && !lootBox.childElementCount) lootBox.innerHTML = `<p class="map-hint map-loading">${esc(t('site.loading'))}</p>`;
  try {
    // os pontos de cada mapa ficam em arquivo próprio: baixa só os do mapa aberto
    const pointsId = mapId === 'dlc' ? 'dlc' : 'main';
    [data, mapPoints, creatures, items, bosses] = await Promise.all([
      loadData('map-markers'), loadData(`map-points-${pointsId}`), loadIndex('creatures'), loadIndex('items'), loadData('bosses').catch(() => [])
    ]);
    if (data.maps?.[pointsId] && !data.maps[pointsId].points) data.maps[pointsId].points = mapPoints;
  } catch (e) {
    panel.innerHTML = `<p class="map-hint">${esc(t('common.errorLoading', { msg: e.message }))}</p>`;
    if (lootBox) lootBox.innerHTML = '';
    return;
  }
  const m = data.maps[mapId] || data.maps.main;
  const [QX, QY, WSIZE] = m.world || [-408028, -408144, 816100];
  // banco único de criaturas: as bolsas "cr:<id>" vêm de creatures.json (loot), não do map-markers.json
  data.bags = data.bags || {};
  creatures.forEach((c) => {
    if (!c.loot?.harvest && !c.loot?.extra) return;
    if (data.creatureBags?.[c.id] && !data.creatureBags[c.id].startsWith('cr:')) return;
    data.bags[`cr:${c.id}`] = [...(c.loot.harvest?.rows || []),
      ...(c.loot.extra?.rows || []).map((r) => [...r.slice(0, 5), r[5] + 1000, ...r.slice(6)])];
  });

  // ---------------------------------------------------------------- modo de jogo (multiplicadores de drop)
  const modes = data.modes || [];
  const modeState = readJSON(MODE_KEY, { mode: 'survival' });
  if (modeEl && modes.length) {
    modeEl.innerHTML = modes.map((md) => `<option value="${esc(md.id)}">${esc(t(`map.mode.${md.id}`))}</option>`).join('');
    modeEl.value = modes.some((md) => md.id === modeState.mode) ? modeState.mode : 'survival';
    modeEl.addEventListener('change', () => {
      modeState.mode = modeEl.value;
      writeJSON(MODE_KEY, modeState);
      if (selected) openSide(selected);   // painel aberto: refaz com as quantidades do novo modo
      renderModeNote();
    });
  }
  // PvP só existe em servidor: usa a tabela de servidor dedicado; os outros modos usam a do jogo solo
  // (nos dados do jogo, só o PvP muda entre as duas: ×1 solo, ×1,5 servidor)
  const modeRates = () => {
    const md = modes.find((x) => x.id === modeState.mode) || modes[0] || {};
    return (md.id === 'pvp' ? md.server : md.solo) || {};
  };
  // tipo do ponto -> multiplicador de quantidade do modo atual
  function multOf(o) {
    const r = modeRates();
    if (o.creature || isHarvestBag(o.bag)) return r.DongWuShiTiDiaoLuoRatio ?? 1;
    if (o.npcBoss || (o.boss && !o.bag)) return r.BossRenDiaoLuoRatio ?? 1;
    if (o.k?.startsWith('e:') || o.k?.startsWith('m:')) return r.PuTongRenDiaoLuoRatio ?? 1;
    if (o.cat === 'chest' || o.cat === 'maskChest' || NEAR_CATS.includes(o.cat)) return r.BaoXiangDropRatio ?? 1;
    return 1;
  }
  function renderModeNote() {
    const el = root.querySelector('#map-mode-note');
    if (!el) return;
    const r = modeRates();
    const parts = [['chest', r.BaoXiangDropRatio], ['enemy', r.PuTongRenDiaoLuoRatio], ['boss', r.BossRenDiaoLuoRatio], ['animal', r.DongWuShiTiDiaoLuoRatio]]
      .map(([k, v]) => `${t(`map.modeRate.${k}`)} ×${Number(v ?? 1).toLocaleString()}`);
    el.textContent = parts.join(' · ');
  }
  renderModeNote();
  const bossById = new Map(bosses.map((b) => [b.id, b]));
  const lab = (i) => (i >= 0 && m.labels[i] ? Lbl(m.labels[i]) : '');
  const typeKey = (o) => (o.k.startsWith('a:') ? 'animal' : o.k.startsWith('e:') ? (isHarvestBag(o.bag) ? 'animal' : 'npc') : o.k.startsWith('n:') ? 'npcBoss'
    : o.k.startsWith('b:') ? 'worldBoss' : o.k.startsWith('m:') ? 'mech'
      : o.k.startsWith('c:') ? o.cat : o.k.startsWith('i:') ? 'invasion' : o.k.startsWith('y:') ? 'baby'
      : o.k.startsWith('f:') ? (o.fol?.g === 'collect' ? 'collect' : 'deposit') : o.k);

  // filhotes e ovos: nome e ícone vêm do animal (ovo -> animal adulto; Kurma -> animal comum)
  const babyBase = (id) => id.replace(/_Egg$/, '').replace(/^BP_Kurma_/, 'BP_DongWu_').replace(/_Child$/, '');
  const babyIcon = (id) => data.creatureIcons?.[id] || data.creatureIcons?.[babyBase(id)] || data.icons?.creature;
  const babyName = (id) => (data.babyNames?.[id] ? pick({ name_pt: data.babyNames[id].pt, name_en: data.babyNames[id].en }, 'name')
    : pick(creatures.get(id), 'name') || id);

  // tipo de conteúdo do baú pelo nome dele no jogo (cores em build_data.py CHEST_TINT)
  function chestKind(labelIdx, cat) {
    const en = m.labels[labelIdx]?.en || '';
    if (cat === 'maskChest' || /holy|legend/i.test(en)) return 'holy';
    if (/engine core/i.test(en)) return 'core';
    if (/relic/i.test(en)) return 'relic';
    if (/suppl/i.test(en)) return 'supply';
    if (/^storage box$/i.test(en)) return 'junk';
    if (/storage/i.test(en)) return 'storage';
    return 'relic';
  }
  const chestIcon = (labelIdx, cat) => data.icons?.chestTint?.[chestKind(labelIdx, cat)] || data.icons?.chest;

  // ---------------------------------------------------------------- pontos normalizados
  // k = chave do filtro (categoria, "a:<criatura>" ou "e:<inimigo>"), icon = url do ícone do jogo
  const points = m.points.map((p, idx) => {
    const [cat, x, y, z] = p;
    const o = { idx, cat, x, y, z, raw: p };
    if (cat === 'creature') {
      o.k = `a:${p[4]}`; o.creature = p[4]; o.lo = p[5]; o.hi = p[6]; o.bag = p[7] || data.creatureBags?.[p[4]];
      // no mapa: bolinha azul; na janela e no painel: ícone do animal
      o.popIcon = data.creatureIcons?.[p[4]] || data.icons?.creature;
      o.icon = data.icons?.animalDot || o.popIcon; o.size = data.icons?.animalDot ? 14 : 22;
    } else if (cat === 'npc') {
      o.label = p[4]; o.lo = p[5]; o.hi = p[6]; o.bag = p[7];
      o.eq = p[8] ?? null;   // índice em data.npcEquip (armaduras/armas que veste e pode soltar)
      const l = m.labels[p[4]];
      // bolinhas: vermelha = chefe de tribo, verde = mecânico, amarela = inimigo
      if (l && BOSS_RE.test(`${l.pt} ${l.en}`)) { o.k = `n:${p[4]}`; o.icon = data.icons?.boss; o.size = 18; o.npcBoss = true; }
      else if (l && isMech(l)) { o.k = `m:${p[4]}`; o.icon = data.icons?.mech || data.icons?.npc; o.size = 14; o.mech = true; }
      // animal fora da enciclopédia (ex.: Jacaré (Ruínas)): bolinha azul de animal
      else { o.k = `e:${p[4]}`; o.icon = (isHarvestBag(p[7]) && data.icons?.animalDot) || data.icons?.npc; o.size = 14; }
    } else if (cat === 'fol') {
      // depósito de recurso ou coletável (vegetação do jogo): ícone do item que ele dá
      const ft = data.foliage?.[p[4]];
      if (!ft) return o;
      o.fol = ft; o.k = `f:${p[4]}`; o.bag = ft.bag;
      o.icon = items.get(ft.item)?.icon || data.icons?.ore; o.size = ft.g === 'collect' ? 24 : 18;
    } else if (cat === 'baby') {
      // filhote ou ovo: ícone do animal adulto
      o.k = `y:${p[4]}`; o.baby = p[4]; o.lo = p[5]; o.hi = p[6];
      o.icon = babyIcon(p[4]); o.size = 20;
    } else if (cat === 'invasion') {
      o.k = `i:${p[4] || 'base'}`; o.inv = p[4] || 'base'; o.lo = p[5]; o.hi = p[6];
      o.icon = data.icons?.invasion; o.size = 22;
    } else if (cat === 'chest' || cat === 'maskChest') {
      o.k = `c:${p[4]}`; o.label = p[4]; o.level = p[5]; o.bag = p[6]; o.boss = p[7];
      // mesmo ícone para todos os baús, pintado por tipo de conteúdo
      o.icon = chestIcon(p[4], cat); o.size = 16;
    } else if (cat === 'summon') {
      // altar de invocação dos chefes da DLC (Sobek, Escaravelho, Anúbis), ao lado da pirâmide deles
      o.boss = p[4]; o.k = `b:${p[4]}`; o.summon = true;
      o.icon = data.bossIcons?.[p[4]] || bossById.get(p[4])?.photo || data.icons?.boss; o.size = 38;
    } else if (cat === 'ore') {
      o.k = p[4]; o.icon = data.icons?.ore; o.size = CATS[p[4]]?.size || 20;
    } else {
      o.k = cat; o.label = p[4]; o.icon = data.icons?.[cat]; o.size = CATS[cat]?.size || 22;
      if (cat === 'dungeon') o.dg = data.dungeons?.[p[5]];   // masmorra: entrada, inimigos e baús
      if (cat === 'pyramid') {
        o.boss = p[5];
        // a pirâmide continua em "Locais" (a janela mostra o chefe dela); o chefe fica no altar de invocação
        if (o.boss) o.size = 30;
      }
    }
    // id dos "visitados": baús e invasões mantêm o id antigo (categoria), para não perder o que já foi marcado
    const idKey = (cat === 'chest' || cat === 'maskChest' || cat === 'invasion') ? cat : o.k;
    o.id = `${mapId === 'main' ? '' : `${mapId}:`}${idKey}@${x},${y}`;
    return o;
  }).filter((o) => o.icon);

  // ---------------------------------------------------------------- filtros
  const animals = {}; const enemies = {}; const bossKeys = {}; const mechs = {}; const fols = {};
  const chestKeys = {}; const chestMask = {}; const invKeys = {}; const babyKeys = {};
  points.forEach((o) => {
    if (o.k.startsWith('y:')) babyKeys[o.k] = (babyKeys[o.k] || 0) + 1;
    if (o.k.startsWith('c:')) { chestKeys[o.k] = (chestKeys[o.k] || 0) + 1; if (o.cat === 'maskChest') chestMask[o.k] = (chestMask[o.k] || 0) + 1; }
    if (o.k.startsWith('i:')) invKeys[o.k] = (invKeys[o.k] || 0) + 1;
    if (o.k.startsWith('a:')) animals[o.creature] = (animals[o.creature] || 0) + 1;
    if (o.k.startsWith('e:')) enemies[o.label] = (enemies[o.label] || 0) + 1;
    if (o.k.startsWith('m:')) mechs[o.label] = (mechs[o.label] || 0) + 1;
    if (o.k.startsWith('f:')) fols[o.k] = (fols[o.k] || 0) + 1;
    if (o.k.startsWith('b:') || o.k.startsWith('n:')) bossKeys[o.k] = (bossKeys[o.k] || 0) + 1;
  });
  const catCount = {};
  points.forEach((o) => { if (CATS[o.k]) catCount[o.k] = (catCount[o.k] || 0) + 1; });
  const saved = readJSON(FILTER_KEY, {});
  const on = {};
  Object.keys(CATS).forEach((k) => { on[k] = saved[k] ?? CATS[k].on; });
  Object.keys(animals).forEach((id) => { on[`a:${id}`] = saved[`a:${id}`] ?? false; });
  Object.keys(enemies).forEach((l) => { on[`e:${l}`] = saved[`e:${l}`] ?? false; });
  Object.keys(mechs).forEach((l) => { on[`m:${l}`] = saved[`m:${l}`] ?? false; });
  // coletáveis começam ligados (são poucos); depósitos de recurso desligados (são milhares)
  Object.keys(fols).forEach((k) => { on[k] = saved[k] ?? (data.foliage?.[k.slice(2)]?.g === 'collect'); });
  Object.keys(bossKeys).forEach((k) => { on[k] = saved[k] ?? true; });
  // tipo de baú que é, na maioria, baú de máscara: começa ligado (como antes); os outros e as invasões, desligados
  Object.keys(chestKeys).forEach((k) => { chestMask[k] = (chestMask[k] || 0) * 2 > chestKeys[k]; });
  Object.keys(chestKeys).forEach((k) => { on[k] = saved[k] ?? chestMask[k]; });
  Object.keys(invKeys).forEach((k) => { on[k] = saved[k] ?? false; });
  Object.keys(babyKeys).forEach((k) => { on[k] = saved[k] ?? false; });
  const regions = m.regions || [];
  on.regions = saved.regions ?? true;
  const saveFilters = () => writeJSON(FILTER_KEY, on);

  const creatureName = (id) => pick(creatures.get(id), 'name') || id;
  const enemyName = (l) => lab(Number(l)) || t('map.game.npc');
  function groupEntries(g) {
    if (g === 'bosses') {
      const world = Object.keys(bossKeys).filter((k) => k.startsWith('b:')).map((k) => {
        const b = bossById.get(k.slice(2));
        return { k, name: b ? pick(b, 'name') : k, n: bossKeys[k], icon: data.bossIcons?.[k.slice(2)] || b?.photo };
      }).sort((a, b) => a.name.localeCompare(b.name));
      const named = Object.keys(bossKeys).filter((k) => k.startsWith('n:'))
        .map((k) => ({ k, name: enemyName(k.slice(2)), n: bossKeys[k], icon: data.icons?.boss }))
        .sort((a, b) => a.name.localeCompare(b.name));
      return [...world, ...named];
    }
    if (g === 'animals') {
      return Object.keys(animals).sort((a, b) => creatureName(a).localeCompare(creatureName(b)))
        .map((id) => ({ k: `a:${id}`, name: creatureName(id), n: animals[id], icon: data.creatureIcons?.[id] || data.icons?.creature }));
    }
    if (g === 'enemies') {
      return Object.keys(enemies).sort((a, b) => enemyName(a).localeCompare(enemyName(b)))
        .map((l) => ({ k: `e:${l}`, name: enemyName(l), n: enemies[l], icon: data.icons?.npc }));
    }
    if (g === 'mechanical') {
      return Object.keys(mechs).sort((a, b) => enemyName(a).localeCompare(enemyName(b)))
        .map((l) => ({ k: `m:${l}`, name: enemyName(l), n: mechs[l], icon: data.icons?.mech || data.icons?.npc }));
    }
    if (g === 'chests') {
      return Object.keys(chestKeys)
        .map((k) => ({ k, name: lab(Number(k.slice(2))) || t('map.game.chest'), n: chestKeys[k], icon: chestIcon(Number(k.slice(2)), chestMask[k] ? 'maskChest' : 'chest') }))
        .sort((a, b) => a.name.localeCompare(b.name));
    }
    if (g === 'babies') {
      return Object.keys(babyKeys)
        .map((k) => ({ k, name: babyName(k.slice(2)), n: babyKeys[k], icon: babyIcon(k.slice(2)) }))
        .sort((a, b) => a.name.localeCompare(b.name));
    }
    if (g === 'events') {
      return Object.keys(invKeys)
        .map((k) => ({ k, name: pick(data.invasionTypes?.[k.slice(2)], 'name') || t('map.game.invasion'), n: invKeys[k], icon: data.icons?.invasion }))
        .sort((a, b) => a.name.localeCompare(b.name));
    }
    if (g === 'deposits' || g === 'collectibles') {
      const want = g === 'deposits' ? 'deposit' : 'collect';
      const list = Object.keys(fols).filter((k) => data.foliage?.[k.slice(2)]?.g === want)
        .map((k) => { const ft = data.foliage[k.slice(2)]; return { k, ft, name: pick(ft, 'name'), n: fols[k], icon: items.get(ft.item)?.icon || data.icons?.ore }; });
      // dois tipos com o mesmo nome no jogo (ex.: "Mina de Sal" e a de sal bruto): usa o nome do item que dão
      const seen = {};
      list.forEach((e) => { seen[e.name] = (seen[e.name] || 0) + 1; });
      list.forEach((e) => { if (seen[e.name] > 1 && items.get(e.ft.item)) e.name = pick(items.get(e.ft.item), 'name'); });
      return list.sort((a, b) => a.name.localeCompare(b.name));
    }
    const list = Object.keys(CATS).filter((k) => CATS[k].group === g && catCount[k])
      .map((k) => ({ k, name: t(`map.game.${k}`), n: catCount[k], icon: data.icons?.[ORE.includes(k) ? 'ore' : k] }));
    // nomes das regiões (como no mapa do jogo: "Olho das Areias / (Cânion) / Nível 41–50")
    if (g === 'places' && regions.length) list.unshift({ k: 'regions', name: t('map.game.regions'), n: regions.length });
    return list;
  }
  const openGroups = new Set(readJSON('map_groups_open', ['places']));
  function renderPanel() {
    panel.innerHTML = GROUPS.map((g) => {
      const entries = groupEntries(g);
      if (!entries.length) return '';
      const nOn = entries.filter((e) => on[e.k]).length;
      return `
        <details class="map-group" data-group="${g}" ${openGroups.has(g) ? 'open' : ''}>
          <summary>
            <label class="map-check map-group-check">
              <input type="checkbox" data-group-all="${g}" ${nOn === entries.length ? 'checked' : ''} />
              <span>${esc(t(`map.group.${g}`))}</span>
            </label>
            <small>${nOn}/${entries.length}</small>
          </summary>
          <div class="map-group-list">${entries.map((e) => `
            <label class="map-check">
              <input type="checkbox" data-k="${esc(e.k)}" ${on[e.k] ? 'checked' : ''} />
              ${e.icon ? `<img src="${esc(e.icon)}" alt="" />` : ''}
              <span>${esc(e.name)}</span><small>${e.n}</small>
            </label>`).join('')}</div>
        </details>`;
    }).join('');
    // estado "indeterminado" das caixas de grupo
    panel.querySelectorAll('[data-group-all]').forEach((cb) => {
      const entries = groupEntries(cb.dataset.groupAll);
      const n = entries.filter((e) => on[e.k]).length;
      cb.indeterminate = n > 0 && n < entries.length;
    });
  }
  // clicar na caixa do grupo não abre/fecha o grupo (antes era onclick no HTML, que a CSP bloqueia)
  panel.addEventListener('click', (e) => {
    if (e.target.closest('.map-group-check')) e.stopPropagation();
  }, true);
  panel.addEventListener('change', (e) => {
    const cb = e.target;
    if (cb.dataset.groupAll) {
      groupEntries(cb.dataset.groupAll).forEach((en) => { on[en.k] = cb.checked; });
    } else if (cb.dataset.k) {
      on[cb.dataset.k] = cb.checked;
    } else return;
    saveFilters();
    renderPanel();
    layer.redraw();
  });
  panel.addEventListener('toggle', (e) => {
    const d = e.target.closest?.('[data-group]');
    if (!d) return;
    if (d.open) openGroups.add(d.dataset.group); else openGroups.delete(d.dataset.group);
    writeJSON('map_groups_open', [...openGroups]);
  }, true);

  // ---------------------------------------------------------------- visitados (por save)
  let visits = readJSON(VISITED_KEY, null);
  if (!visits || typeof visits !== 'object' || !visits.saves) visits = { current: 'Save 1', saves: { 'Save 1': [] } };
  let visited = new Set(visits.saves[visits.current] || []);
  let hideVisited = Boolean(visits.hide);
  const saveVisits = () => { visits.saves[visits.current] = [...visited]; visits.hide = hideVisited; writeJSON(VISITED_KEY, visits); };
  function renderVisits() {
    visitEl.innerHTML = `
      <div class="map-visit-row">
        <select class="map-input" data-visit-save aria-label="${esc(t('map.visitSave'))}">
          ${Object.keys(visits.saves).map((s) => `<option ${s === visits.current ? 'selected' : ''}>${esc(s)}</option>`).join('')}
        </select>
        <button type="button" class="map-btn map-btn-sm" data-visit-act="new" title="${esc(t('map.visitNew'))}">${esc(t('map.visitNewShort'))}</button>
        <button type="button" class="map-btn map-btn-sm" data-visit-act="rename" title="${esc(t('map.visitRename'))}">${esc(t('map.visitRenameShort'))}</button>
        <button type="button" class="map-btn map-btn-sm" data-visit-act="delete" title="${esc(t('map.visitDelete'))}">&times;</button>
      </div>
      <label class="map-check"><input type="checkbox" data-visit-hide ${hideVisited ? 'checked' : ''} /> <span>${esc(t('map.visitHide'))}</span><small>${visited.size}</small></label>
      <p class="map-hint">${esc(t('map.visitRightClick'))}</p>`;
  }
  visitEl.addEventListener('change', (e) => {
    if (e.target.matches('[data-visit-save]')) {
      saveVisits();
      visits.current = e.target.value;
      visited = new Set(visits.saves[visits.current] || []);
      saveVisits();
    }
    if (e.target.matches('[data-visit-hide]')) { hideVisited = e.target.checked; saveVisits(); }
    renderVisits();
    layer.redraw();
  });
  visitEl.addEventListener('click', (e) => {
    const act = e.target.closest('[data-visit-act]')?.dataset.visitAct;
    if (!act) return;
    if (act === 'new') {
      const name = (window.prompt(t('map.visitNewPrompt'), `Save ${Object.keys(visits.saves).length + 1}`) || '').trim().slice(0, 40);
      if (!name || visits.saves[name]) return;
      saveVisits();
      visits.saves[name] = [];
      visits.current = name;
      visited = new Set();
    } else if (act === 'rename') {
      const name = (window.prompt(t('map.visitRenamePrompt'), visits.current) || '').trim().slice(0, 40);
      if (!name || name === visits.current || visits.saves[name]) return;
      visits.saves[name] = visits.saves[visits.current];
      delete visits.saves[visits.current];
      visits.current = name;
    } else if (act === 'delete') {
      if (Object.keys(visits.saves).length < 2 || !window.confirm(t('map.visitDeleteConfirm', { name: visits.current }))) return;
      delete visits.saves[visits.current];
      visits.current = Object.keys(visits.saves)[0];
      visited = new Set(visits.saves[visits.current]);
    }
    saveVisits();
    renderVisits();
    layer.redraw();
  });

  // ---------------------------------------------------------------- busca
  // tira da URL a busca que veio por link (q, item, creature) sem recarregar a página;
  // assim, ao apagar a busca, recarregar ou compartilhar o link não volta para o resultado antigo
  function cleanUrl() {
    const [route, qs] = location.hash.split('?');
    if (!qs) return;
    const p = new URLSearchParams(qs);
    if (!['q', 'item', 'creature'].some((k) => p.has(k))) return;
    ['q', 'item', 'creature'].forEach((k) => p.delete(k));
    const rest = p.toString();
    try { history.replaceState(history.state, '', `${location.pathname}${location.search}${route}${rest ? `?${rest}` : ''}`); } catch (e) { /* ignora */ }
  }
  const nameHay = (o) => normalize([
    o.label >= 0 ? m.labels[o.label]?.pt : '', o.label >= 0 ? m.labels[o.label]?.en : '',
    o.creature ? creatures.get(o.creature)?.name_pt : '', o.creature ? creatures.get(o.creature)?.name_en : '',
    o.fol?.name_pt, o.fol?.name_en, o.baby ? babyName(o.baby) : '',
    o.boss ? bossById.get(o.boss)?.name_pt : '', o.boss ? bossById.get(o.boss)?.name_en : '',
    o.dg?.title_pt, o.dg?.title_en,
    ORE.includes(o.k) ? t('src.veinOf', { name: t(`map.game.${o.k}`) }) : '',
    // lugar sem nome próprio (ex.: ponto de renascimento): acha pelo nome da categoria
    CATS[o.k] && !(o.label >= 0) ? t(`map.game.${o.k}`) : ''
  ].filter(Boolean).join(' '));

  // ---------------------------------------------------------------- procurar loot (item -> onde se obtém)
  // itens que cada ponto pode dar: bolsa de drop do ponto, recompensas do chefe, inimigos e baús da masmorra
  const bagSets = {};
  const bagSet = (b) => {
    if (!b || !data.bags?.[b]) return null;
    if (!bagSets[b]) bagSets[b] = new Set(data.bags[b].map((r) => r[0]));
    return bagSets[b];
  };
  function pointItems(o) {
    if (o._items !== undefined) return o._items;
    const s = new Set();
    bagSet(o.bag)?.forEach((id) => s.add(id));
    if (o.k.startsWith('b:')) {
      (bossById.get(o.boss)?.tiers || []).forEach((ti) => {
        [...(ti.drops || []), ...(ti.final || [])].forEach((d) => s.add(d.id));
        (ti.groups || []).forEach((r) => s.add(r[0]));
      });
    }
    if (o.dg) [...(o.dg.enemies || []), ...(o.dg.chests || [])].forEach((e) => bagSet(e.bag)?.forEach((id) => s.add(id)));
    const eq = o.eq != null ? data.npcEquip?.[o.eq] : null;
    if (eq) [...Object.values(eq.slots || {}).flat(), ...(eq.weapons || [])].forEach((id) => s.add(id));
    o._items = s.size ? s : null;
    return o._items;
  }
  let lootIndex = null;   // item -> Map(chave do filtro -> nº de pontos)
  function buildLootIndex() {
    if (lootIndex) return lootIndex;
    lootIndex = new Map();
    points.forEach((o) => {
      pointItems(o)?.forEach((id) => {
        if (!items.get(id)) return;
        if (!lootIndex.has(id)) lootIndex.set(id, new Map());
        const mk = lootIndex.get(id);
        mk.set(o.k, (mk.get(o.k) || 0) + 1);
      });
    });
    return lootIndex;
  }
  let entryByK = null;   // chave do filtro -> nome e ícone (os mesmos da lista de filtros)
  const entryOf = (k) => {
    if (!entryByK) entryByK = new Map(GROUPS.flatMap((g) => groupEntries(g)).map((e) => [e.k, e]));
    return entryByK.get(k) || { k, name: t(`map.game.${k}`), icon: data.icons?.[k] };
  };

  // foco: só os pontos dessas chaves (e, se houver itens, só os que dão algum deles)
  let focusKeys = null;
  let focusItems = null;
  let focusPts = null;   // lugares com nome escolhidos na busca (só esses pontos)
  let focusAll = [];   // fontes encontradas: [{ k, n }]
  const hasAnyItem = (o) => { const s = pointItems(o); return !!s && [...focusItems].some((id) => s.has(id)); };
  const lootEl = root.querySelector('#map-loot');
  let lootFilter = '';
  let lootSel = null;   // item escolhido na lista

  // ---------------------------------------------------------------- busca única (tudo do mapa)
  // itens e loot, criaturas e inimigos, chefes e líderes, lugares e pontos e regiões, pelo nome em PT e EN,
  // com a busca tolerante dos servidores (fuzzy.js: sem acento, palavras em qualquer ordem, erros pequenos)
  const FIND_GROUPS = ['places', 'bosses', 'creatures', 'regions', 'items'];
  const FIND_MAX = { items: 80 };
  const both = (key) => `${tLang('pt', key)} ${tLang('en', key)}`;
  let findIdx = null;
  function buildFindIdx() {
    if (findIdx) return findIdx;
    findIdx = [];
    const add = (grp, e, text) => findIdx.push({ ...e, grp, hay: fuzzyText(text) });
    const firstOf = new Map();
    points.forEach((o) => { if (!firstOf.has(o.k)) firstOf.set(o.k, o); });
    // tipos do filtro (cada animal, inimigo, chefe, tipo de baú, recurso, categoria de lugar...)
    GROUPS.forEach((g) => groupEntries(g).forEach((e) => {
      if (e.k === 'regions') return;
      const grp = g === 'bosses' ? 'bosses' : ['animals', 'babies', 'enemies', 'mechanical'].includes(g) ? 'creatures' : 'places';
      const o = firstOf.get(e.k);
      const inv = e.k.startsWith('i:') ? data.invasionTypes?.[e.k.slice(2)] : null;
      const extra = CATS[e.k] ? both(`map.game.${e.k}`)
        : `${o ? `${nameHay(o)} ${both(`map.game.${typeKey(o)}`)}` : ''} ${inv ? `${inv.name_pt || ''} ${inv.name_en || ''}` : ''}`;
      add(grp, { type: 'key', k: e.k, name: e.name, icon: e.icon, n: e.n }, `${e.name} ${extra}`);
    }));
    // lugares com nome próprio (ruínas, masmorras, pirâmides, tribos...): um resultado por nome
    const named = new Map();
    points.forEach((o) => {
      if (!CATS[o.k] || ORE.includes(o.k)) return;
      const nm = o.label >= 0 ? lab(o.label) : o.dg ? pick(o.dg, 'title') : '';
      if (!nm) return;
      const key = `${o.k}|${nm}`;
      if (!named.has(key)) named.set(key, { type: 'pts', name: nm, icon: o.icon, sub: t(`map.game.${o.k}`), pts: [], text: `${nameHay(o)} ${both(`map.game.${o.k}`)}` });
      named.get(key).pts.push(o);
    });
    named.forEach((e) => add('places', { ...e, n: e.pts.length }, e.text));
    regions.forEach((r) => add('regions', { type: 'region', r, name: Lbl(r.name), sub: [r.type ? Lbl(r.type) : '', r.lv ? t('map.regionLevel', { lv: r.lv }) : ''].filter(Boolean).join(' · ') },
      `${r.name?.pt || ''} ${r.name?.en || ''} ${r.type?.pt || ''} ${r.type?.en || ''} ${both('map.game.regions')}`));
    buildLootIndex().forEach((_, id) => {
      const it = items.get(id);
      add('items', { type: 'item', id, it, name: pick(it, 'name'), icon: it.icon }, `${it.name_pt} ${it.name_en}`);
    });
    return findIdx;
  }
  function runFind(text) {
    const q = fuzzyQuery(text);
    if (!q.length || normalize(text).replace(/\s/g, '').length < 2) return null;
    const res = {};
    buildFindIdx().forEach((e) => {
      const s = fuzzyScore(q, e.hay);
      if (s) (res[e.grp] = res[e.grp] || []).push({ e, s });
    });
    Object.values(res).forEach((l) => l.sort((a, b) => b.s - a.s || a.e.name.localeCompare(b.e.name)));
    return res;
  }
  let findRows = [];   // resultados na lista (índice = data-find)
  const itemRow = (id, it) => `<li><button type="button" class="map-loot-item" data-loot-item="${esc(id)}" aria-pressed="${id === lootSel}">
        ${it.icon ? `<img src="${esc(it.icon)}" alt="" loading="lazy" />` : '<i></i>'}<span>${rarityOf(it)}${esc(pick(it, 'name'))}</span></button></li>`;
  function findRow(e) {
    if (e.type === 'item') return itemRow(e.id, e.it);
    findRows.push(e);
    const n = e.type === 'pts' ? e.pts.length : e.n;
    return `<li><button type="button" class="map-loot-item" data-find="${findRows.length - 1}" aria-pressed="false">
        ${e.icon ? `<img src="${esc(e.icon)}" alt="" loading="lazy" />` : `<i class="map-find-ico map-find-${e.type}"></i>`}<span>${esc(e.name)}${e.sub ? ` <small>${esc(e.sub)}</small>` : ''}${n > 1 ? ` <small>[${n}]</small>` : ''}</span></button></li>`;
  }

  function renderLootItems() {
    if (!lootEl) return;
    const list = lootEl.querySelector('[data-loot-items]');
    findRows = [];
    // enquanto digita, só a lista muda: o mapa filtra/destaca ao clicar num resultado
    const res = runFind(lootFilter);
    if (!res) {
      // sem texto: todos os itens que o mapa dá, em ordem alfabética (como antes)
      const ids = [...buildLootIndex().keys()].map((id) => ({ id, it: items.get(id) }))
        .sort((a, b) => pick(a.it, 'name').localeCompare(pick(b.it, 'name')));
      list.innerHTML = ids.length ? ids.map(({ id, it }) => itemRow(id, it)).join('') : `<li class="map-hint">${esc(t('map.loot.noItems'))}</li>`;
      return;
    }
    const html = FIND_GROUPS.filter((g) => res[g]?.length).map((g) => {
      const l = res[g]; const max = FIND_MAX[g] || 40;
      return `<li class="map-find-head">${esc(t(`map.find.${g}`))} <small>${l.length}</small></li>${l.slice(0, max).map(({ e }) => findRow(e)).join('')}${l.length > max ? `<li class="map-hint map-find-more">${esc(t('map.find.more', { n: l.length - max }))}</li>` : ''}`;
    }).join('');
    list.innerHTML = html || `<li class="map-hint">${esc(t('map.find.none'))}</li>`;
  }
  function renderLootSources(note = '') {
    if (!lootEl) return;
    const box = lootEl.querySelector('[data-loot-srcs]');
    if (!focusKeys && !focusPts) { box.innerHTML = `<p class="map-hint">${esc(t('map.loot.pick'))}</p>`; return; }
    box.innerHTML = (note ? `<p class="map-loot-note">${note}</p>` : '') + (focusAll.length ? focusAll.map(({ k, n }) => {
      const e = entryOf(k);
      return `<label class="map-check">
        <input type="checkbox" data-loot-k="${esc(k)}" ${focusKeys.has(k) ? 'checked' : ''} />
        ${e.icon ? `<img src="${esc(e.icon)}" alt="" />` : ''}<span title="${esc(e.name)}">${esc(e.name)}</span><small>[${n}]</small></label>`;
    }).join('') : '');
  }
  function fitTo(list) {
    if (!list.length) return;
    const ys = list.map((o) => SIZE - o.y); const xs = list.map((o) => o.x);
    map.fitBounds([[Math.min(...ys) - 8, Math.min(...xs) - 8], [Math.max(...ys) + 8, Math.max(...xs) + 8]], { maxZoom: 2, animate: false });
  }
  const otherMap = mapId === 'dlc' ? 'main' : 'dlc';
  const otherMapLink = (param) => `<a href="#mapa?map=${otherMap}&${param}">${esc(t(otherMap === 'dlc' ? 'map.mapDlc' : 'map.mapMain'))}</a>`;
  // mostra no mapa só os pontos que dão algum destes itens
  function focusOnItems(ids, { fit = true, note = '' } = {}) {
    focusPts = null;
    focusItems = new Set(ids);
    const count = new Map();
    const hits = points.filter((o) => hasAnyItem(o));
    hits.forEach((o) => count.set(o.k, (count.get(o.k) || 0) + 1));
    focusAll = [...count.entries()].map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n || entryOf(a.k).name.localeCompare(entryOf(b.k).name));
    focusKeys = new Set(count.keys());
    let msg = note;
    if (!hits.length) msg = `${note ? `${note} ` : ''}${esc(t('map.loot.noneHere'))} ${otherMapLink(`item=${encodeURIComponent(ids.join(','))}`)}`;
    renderLootSources(msg);
    if (fit) fitTo(hits);
    layer.redraw();
  }
  // mostra no mapa só os pontos destas chaves (ex.: uma criatura vinda da página Criaturas)
  function focusOnKeys(keys, otherParam) {
    focusItems = null; focusPts = null;
    const hits = points.filter((o) => keys.includes(o.k));
    const count = new Map();
    hits.forEach((o) => count.set(o.k, (count.get(o.k) || 0) + 1));
    focusAll = keys.filter((k) => count.has(k)).map((k) => ({ k, n: count.get(k) }));
    focusKeys = new Set(focusAll.map((e) => e.k));
    renderLootSources(hits.length ? '' : `${esc(t('map.loot.noneHere'))} ${otherMapLink(otherParam)}`);
    fitTo(hits);
    layer.redraw();
  }
  // só estes pontos (um lugar com nome achado na busca); um só: já abre a janela dele
  function focusOnPts(pts, name) {
    focusKeys = null; focusItems = null; focusAll = [];
    focusPts = new Set(pts);
    renderLootSources(`${esc(t('map.loot.showing'))} <strong>${esc(name)}</strong>${pts.length > 1 ? ` [${pts.length}]` : ''}`);
    fitTo(pts);
    layer.redraw();
    if (pts.length === 1) setTimeout(() => openSide(pts[0]), 0);
  }
  function clearFocus() {
    focusKeys = null; focusItems = null; focusPts = null; focusAll = []; lootSel = null;
    renderLootSources();
    lootEl?.querySelectorAll('[aria-pressed="true"]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    layer.redraw();
  }
  if (lootEl) {
    lootEl.innerHTML = `
      <input type="search" class="map-input" data-loot-filter placeholder="${esc(t('map.loot.filter'))}" aria-label="${esc(t('map.loot.filter'))}" />
      <div class="map-loot-cols">
        <ul class="map-loot-list" data-loot-items></ul>
        <div class="map-loot-srcs" data-loot-srcs></div>
      </div>
      <button type="button" class="map-btn map-btn-sm" data-loot-clear>${esc(t('map.loot.clear'))}</button>`;
    renderLootItems();
    renderLootSources();
    let findTimer;
    lootEl.querySelector('[data-loot-filter]').addEventListener('input', (e) => {
      lootFilter = e.target.value.trim();
      clearTimeout(findTimer);
      findTimer = setTimeout(() => {
        // o texto mudou: sai do resultado escolhido e a URL perde a busca antiga;
        // texto apagado: o mapa volta aos filtros de categoria do usuário (on[], que a busca não altera)
        if (focusKeys || focusPts) clearFocus();
        cleanUrl();
        renderLootItems();
        layer.redraw();
      }, 150);
    });
    const press = (b) => lootEl.querySelectorAll('[data-loot-item], [data-find]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    lootEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-loot-item]');
      if (b) {
        lootSel = b.dataset.lootItem;
        press(b);
        cleanUrl();   // outro item escolhido: a busca que veio pelo link não vale mais
        focusOnItems([lootSel]);
        return;
      }
      const f = e.target.closest('[data-find]');
      if (f) {
        const r = findRows[Number(f.dataset.find)];
        if (!r) return;
        press(f);
        cleanUrl();
        lootSel = null;
        if (r.type === 'key') focusOnKeys([r.k], `q=${encodeURIComponent(r.name)}`);
        else if (r.type === 'pts') focusOnPts(r.pts, r.name);
        else if (r.type === 'region') {
          // região: enquadra o nome dela no mapa, com os filtros do usuário
          focusKeys = null; focusItems = null; focusPts = null; focusAll = [];
          renderLootSources();
          if (!on.regions) { on.regions = true; saveFilters(); renderPanel(); }
          map.fitBounds([[SIZE - r.r.y - 45, r.r.x - 45], [SIZE - r.r.y + 45, r.r.x + 45]], { maxZoom: 1.5, animate: false });
          layer.redraw();
        }
        return;
      }
      if (e.target.closest('[data-loot-clear]')) {
        // "Limpar busca": apaga a busca e volta aos filtros de categoria do usuário
        clearTimeout(findTimer);
        clearFocus();
        lootFilter = '';
        lootEl.querySelector('[data-loot-filter]').value = '';
        cleanUrl();
        renderLootItems();
        layer.redraw();
      }
    });
    lootEl.addEventListener('change', (e) => {
      const cb = e.target.closest('[data-loot-k]');
      if (!cb || !focusKeys) return;
      if (cb.checked) focusKeys.add(cb.dataset.lootK); else focusKeys.delete(cb.dataset.lootK);
      layer.redraw();
    });
  }
  const isVisible = (o) => (focusPts ? focusPts.has(o)
    : focusKeys ? focusKeys.has(o.k) && (!focusItems || hasAnyItem(o))
      : on[o.k])
    && !(hideVisited && visited.has(o.id));

  // ---------------------------------------------------------------- camada de ícones (canvas)
  const images = {};
  function img(url) {
    if (!images[url]) {
      images[url] = new Image();
      images[url].onload = () => layer.redraw();
      images[url].src = url;
    }
    return images[url];
  }
  let drawn = [];
  let selected = null;   // marcador aberto no painel da direita (ganha um anel no mapa)
  const IconLayer = L.Layer.extend({
    onAdd(mp) {
      this._canvas = L.DomUtil.create('canvas', 'map-icon-layer');
      mp.getPanes().overlayPane.appendChild(this._canvas);
      mp.on('moveend zoomend resize', this.redraw, this);
      mp.on('zoomstart', this._hide, this);
      this.redraw();
    },
    onRemove(mp) {
      L.DomUtil.remove(this._canvas);
      mp.off('moveend zoomend resize', this.redraw, this);
      mp.off('zoomstart', this._hide, this);
    },
    _hide() { if (this._canvas) this._canvas.style.visibility = 'hidden'; },
    redraw() {
      if (!this._map || !this._canvas) return;
      const mp = this._map;
      const size = mp.getSize();
      const dpr = window.devicePixelRatio || 1;
      const cv = this._canvas;
      cv.style.visibility = 'visible';
      L.DomUtil.setPosition(cv, mp.containerPointToLayerPoint([0, 0]));
      cv.width = size.x * dpr;
      cv.height = size.y * dpr;
      cv.style.width = `${size.x}px`;
      cv.style.height = `${size.y}px`;
      const ctx = cv.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const zoomScale = Math.max(0.7, Math.min(1.6, 1 + mp.getZoom() * 0.2));
      drawn = [];
      const searching = !!(focusKeys || focusPts);
      points.forEach((o) => {
        if (!isVisible(o)) return;
        const pt = mp.latLngToContainerPoint([SIZE - o.y, o.x]);
        const s = o.size * zoomScale * (searching ? 1.15 : 1);
        if (pt.x < -s || pt.y < -s || pt.x > size.x + s || pt.y > size.y + s) return;
        const im = img(o.icon);
        if (!im.complete || !im.naturalWidth) return;
        ctx.globalAlpha = visited.has(o.id) ? 0.35 : 1;
        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = 4;
        ctx.drawImage(im, pt.x - s / 2, pt.y - s / 2, s, s);
        drawn.push({ o, x: pt.x, y: pt.y, r: s / 2 + 3 });
      });
      // procurar loot com poucos resultados: anel em volta de cada lugar para achar fácil
      if ((focusKeys || focusPts) && drawn.length && drawn.length <= 20) {
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 6;
        ctx.shadowColor = 'rgba(0,0,0,0.9)';
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#1aecec';
        drawn.forEach((d) => { ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 7, 0, Math.PI * 2); ctx.stroke(); });
      }
      if (selected) {
        const pt = mp.latLngToContainerPoint([SIZE - selected.y, selected.x]);
        const r = (selected.size * zoomScale) / 2 + 6;
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ecb43c';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      // nomes das regiões por cima dos ícones, no estilo do mapa do jogo (texto claro com contorno escuro)
      if (on.regions && !searching) {
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        const z = mp.getZoom();
        // mapa afastado: só o nome, menor; aproximado: nome, tipo e nível
        const full = z >= 0.5;
        const big = full ? Math.min(26, 15 * (1 + (z - 0.5) * 0.3)) : 10;
        const small = Math.max(9, big * 0.62);
        regions.forEach((r) => {
          const pt = mp.latLngToContainerPoint([SIZE - r.y, r.x]);
          if (pt.x < -200 || pt.y < -60 || pt.x > size.x + 200 || pt.y > size.y + 60) return;
          const lines = [[Lbl(r.name), `600 ${big}px Cinzel, serif`, '#F3EFE8', big]];
          if (full && r.type) lines.push([`(${Lbl(r.type)})`, `${small}px Spectral, serif`, '#e6dccb', small]);
          if (full && r.lv) lines.push([t('map.regionLevel', { lv: r.lv }), `${small}px Spectral, serif`, '#e6dccb', small]);
          const total = lines.reduce((a, l) => a + l[3] * 1.15, 0);
          let y = pt.y - total / 2;
          lines.forEach(([txt, font, color, h]) => {
            y += (h * 1.15) / 2;
            ctx.font = font;
            ctx.lineWidth = Math.max(2.5, h * 0.22);
            ctx.strokeStyle = 'rgba(10, 9, 8, 0.9)';
            ctx.strokeText(txt, pt.x, y);
            ctx.fillStyle = color;
            ctx.fillText(txt, pt.x, y);
            y += (h * 1.15) / 2;
          });
        });
      }
    }
  });
  const layer = new IconLayer();
  layer.addTo(map);

  // aberto com #mapa?q=<nome> (ex.: vindo da Bancada de trabalho): o texto vai para a busca única e
  // o melhor resultado já fica escolhido (como se a pessoa tivesse clicado nele)
  if (startQuery && lootEl) {
    lootFilter = startQuery.trim();
    lootEl.querySelector('[data-loot-filter]').value = lootFilter;
    renderLootItems();
    const res = runFind(lootFilter);
    let best = null;
    if (res) FIND_GROUPS.forEach((g) => { const top = res[g]?.[0]; if (top && (!best || top.s > best.s)) best = top; });
    const btn = !best ? null : best.e.type === 'item'
      ? lootEl.querySelector(`[data-loot-item="${CSS.escape(best.e.id)}"]`)
      : lootEl.querySelector(`[data-find="${findRows.indexOf(best.e)}"]`);
    btn?.click();
  }
  // aberto com #mapa?creature=<id> (página Criaturas) ou #mapa?item=<id>[,<id>...] (Máscaras, itens)
  const startCreature = params?.get('creature');
  const startItems = (params?.get('item') || '').split(',').filter((id) => items.get(id));
  if (startCreature) {
    focusOnKeys([`a:${startCreature}`], `creature=${encodeURIComponent(startCreature)}`);
  } else if (startItems.length) {
    lootSel = startItems[0];
    const it = items.get(lootSel);
    focusOnItems(startItems, { note: `${esc(t('map.loot.showing'))} <strong>${esc(pick(it, 'name'))}</strong>` });
    const btn = lootEl?.querySelector(`[data-loot-item="${CSS.escape(lootSel)}"]`);
    if (btn) {
      btn.setAttribute('aria-pressed', 'true');
      const list = btn.closest('[data-loot-items]');
      list.scrollTop = btn.offsetTop - list.offsetTop - list.clientHeight / 2;   // sem rolar a página
    }
    // poucos lugares (ex.: o baú de uma máscara): já abre a janela do primeiro
    const hits = points.filter((o) => focusKeys?.has(o.k) && hasAnyItem(o));
    if (hits.length && hits.length <= 3) setTimeout(() => openSide(hits[0]), 0);
  }
  // aberto com #mapa?at=<x>,<y> (página Chefes): enquadra o inimigo desse ponto e abre a janela dele
  const startAt = (params?.get('at') || '').split(',').map(Number);
  if (startAt.length === 2 && startAt.every(Number.isFinite)) {
    let best = null;
    points.forEach((o) => {
      if (!o.k) return;
      const d = (o.x - startAt[0]) ** 2 + (o.y - startAt[1]) ** 2 - (o.cat === 'npc' ? 0.01 : 0);
      if (!best || d < best.d) best = { o, d };
    });
    if (best && best.d < 4) {
      map.setView([SIZE - best.o.y, best.o.x], 2, { animate: false });
      setTimeout(() => openSide(best.o), 0);
    }
  }

  // coordenadas do jogo onde o mouse está, na mesma unidade do comando de teleporte (gm Go X Y Z).
  // A altura (Z) do chão não existe no desenho do mapa: aqui só X e Y. Clicar num lugar vazio fixa o
  // valor no canto, com o botão de copiar.
  if (map._coordCtl) map.removeControl(map._coordCtl);
  const CoordCtl = L.Control.extend({
    onAdd() {
      const div = L.DomUtil.create('div', 'map-coords-hover');
      div.hidden = true;
      L.DomEvent.disableClickPropagation(div);
      return div;
    }
  });
  map._coordCtl = new CoordCtl({ position: 'bottomleft' });
  map._coordCtl.addTo(map);
  const coordEl = map._coordCtl.getContainer();
  let coordPin = null;
  const worldXY = (latlng) => {
    const x = latlng.lng; const y = SIZE - latlng.lat;
    if (x < 0 || y < 0 || x > SIZE || y > SIZE) return null;
    return [Math.round((x / SIZE) * WSIZE + QX), Math.round((y / SIZE) * WSIZE + QY)];
  };
  const coordText = ([wx, wy]) => `<span>X ${wx}</span><span>Y ${wy}</span>`;
  function pinCoords(xy) {
    coordPin = xy;
    if (!xy) { coordEl.hidden = true; coordEl.classList.remove('is-pinned'); return; }
    coordEl.classList.add('is-pinned');
    coordEl.innerHTML = `${coordText(xy)}<button type="button" class="map-btn map-btn-sm" data-coord-copy="${xy.join(' ')}">${esc(t('map.copyXY'))}</button><button type="button" class="map-coords-x" data-coord-close aria-label="${esc(t('common.close'))}">&times;</button>`;
    coordEl.hidden = false;
  }
  coordEl.addEventListener('click', async (e) => {
    const cp = e.target.closest('[data-coord-copy]');
    if (cp) {
      try { await navigator.clipboard.writeText(cp.dataset.coordCopy); } catch (err) { /* ignora */ }
      cp.textContent = t('map.copied');
      setTimeout(() => { if (cp.isConnected) cp.textContent = t('map.copyXY'); }, 1500);
    } else if (e.target.closest('[data-coord-close]')) pinCoords(null);
  });
  if (map._coordMove) map.off('mousemove', map._coordMove);
  if (map._coordOut) map.off('mouseout', map._coordOut);
  map._coordMove = (e) => {
    if (coordPin) return;
    const xy = worldXY(e.latlng);
    if (!xy) { coordEl.hidden = true; return; }
    coordEl.innerHTML = coordText(xy);
    coordEl.hidden = false;
  };
  map._coordOut = () => { if (!coordPin) coordEl.hidden = true; };
  map.on('mousemove', map._coordMove);
  map.on('mouseout', map._coordOut);

  // clique num ícone: abre a janela de informações (o mais próximo do clique)
  function hitAt(px, py) {
    let best = null; let bd = Infinity;
    drawn.forEach((d) => {
      const dist = (d.x - px) ** 2 + (d.y - py) ** 2;
      // ícones sobrepostos: vale o maior (ex.: a pirâmide antes do baú dela), depois o mais próximo
      const score = dist - d.o.size * 40;
      if (dist <= d.r * d.r && score < bd) { best = d; bd = score; }
    });
    return best?.o || null;
  }
  map.on('click', (e) => {
    if (root.querySelector('#map-add')?.getAttribute('aria-pressed') === 'true') return;
    const o = hitAt(e.containerPoint.x, e.containerPoint.y);
    if (o) openSide(o);
    else pinCoords(worldXY(e.latlng));
  });
  // botão direito (ou toque longo) num marcador: marca / desmarca como visitado, sem o menu do navegador
  const toast = L.DomUtil.create('div', 'map-toast', map.getContainer());
  toast.hidden = true;
  let toastTimer;
  if (map._ctxMenu) map.getContainer().removeEventListener('contextmenu', map._ctxMenu);
  map._ctxMenu = (e) => {
    const r = map.getContainer().getBoundingClientRect();
    const o = hitAt(e.clientX - r.left, e.clientY - r.top);
    if (!o) return;
    e.preventDefault();
    const now = !visited.has(o.id);
    if (now) visited.add(o.id); else visited.delete(o.id);
    saveVisits();
    renderVisits();
    const sw = side.querySelector(`[data-visit-id="${CSS.escape(o.id)}"]`);
    if (sw) sw.checked = now;
    toast.textContent = t(now ? 'map.visitMarked' : 'map.visitUnmarked', { save: visits.current });
    toast.style.left = `${e.clientX - r.left}px`;
    toast.style.top = `${e.clientY - r.top}px`;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 1300);
    layer.redraw();
  };
  map.getContainer().addEventListener('contextmenu', map._ctxMenu);

  // painel de informações fixo no canto superior direito do mapa
  if (map._sidePanel) map._sidePanel.remove();
  const side = L.DomUtil.create('aside', 'map-info', map.getContainer());
  side.hidden = true;
  side.setAttribute('aria-live', 'polite');
  map._sidePanel = side;
  L.DomEvent.disableClickPropagation(side);
  L.DomEvent.disableScrollPropagation(side);
  function openSide(o, tierIdx = 0) {
    selected = o;
    side.innerHTML = `<button type="button" class="map-info-close" data-side-close aria-label="${esc(t('common.close'))}">&times;</button>${popupHtml(o, tierIdx)}`;
    side.hidden = false;
    side.scrollTop = 0;
    layer.redraw();
  }
  function closeSide() {
    side.hidden = true;
    selected = null;
    layer.redraw();
  }
  side.addEventListener('click', (e) => { if (e.target.closest('[data-side-close]')) closeSide(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !side.hidden) closeSide(); });
  map.getContainer().addEventListener('mousemove', (e) => {
    const r = map.getContainer().getBoundingClientRect();
    const x = e.clientX - r.left; const y = e.clientY - r.top;
    const hit = drawn.some((d) => (d.x - x) ** 2 + (d.y - y) ** 2 <= d.r * d.r);
    map.getContainer().classList.toggle('map-hover-icon', hit);
  });

  // ---------------------------------------------------------------- janela de informações (visual próprio do site)
  const fmtPct = (v) => `${Number(v).toLocaleString(undefined, { maximumFractionDigits: 1 })}%`;
  const qty = (lo, hi) => (lo === hi ? `${lo}` : `${lo}–${hi}`);
  const fmtTime = (s) => (s >= 3600 ? `${Math.round((s / 3600) * 10) / 10} h` : `${Math.round(s / 60)} min`);
  const itemOf = (id) => items.get(id);
  // "espaço de inventário": ícone + quantidade, nome embaixo
  function slots(list) {
    return `<div class="mp-slots">${list.map(({ id, n }) => {
      const it = itemOf(id);
      const name = it ? pick(it, 'name') : id;
      return `<a class="mp-slot" href="#itens?item=${encodeURIComponent(id)}" title="${esc(name)}">
        <span class="mp-slot-box">${it?.icon ? `<img src="${esc(it.icon)}" alt="" />` : ''}<b>×${esc(n)}</b></span>
        <span class="mp-slot-name">${rarityOf(it)}${esc(name)}</span></a>`;
    }).join('')}</div>`;
  }
  // recompensa: barra de chance + ícone + nome + quantidade
  // mult = multiplicador de quantidade do modo de jogo (a chance não muda com o modo)
  function rewardRows(rows, mult = 1) {
    if (!rows.length) return '';
    const scale = (n) => Math.max(n ? 1 : 0, Math.round(n * mult));
    return `<ul class="mp-drops">
      <li class="mp-drops-head"><span></span><span>${esc(t('map.colItem'))}</span><span>${esc(t('map.colChance'))} · ${esc(t('map.colQty'))}</span></li>
      ${rows.map((r) => {
    const it = itemOf(r.id);
    const name = it ? pick(it, 'name') : r.id;
    const total = r.total ?? r.chance;
    return `<li>
        <span class="mp-drop-icon">${it?.icon ? `<img src="${esc(it.icon)}" alt="" />` : ''}</span>
        <span class="mp-drop-main">
          <a href="#itens?item=${encodeURIComponent(r.id)}">${rarityOf(it)}${esc(name)}</a>
          <span class="mp-bar" title="${esc(t('map.chanceTitle', { p: fmtPct(total) }))}"><i style="width:${Math.max(3, Math.min(100, total))}%"></i></span>
        </span>
        <span class="mp-drop-side"><strong title="${esc(t('map.chanceTitle', { p: fmtPct(total) }))}">${esc(fmtPct(total))}</strong><small>×${esc(qty(scale(r.lo), scale(r.hi)))}</small>${r.detail ? `<em title="${esc(t('map.chanceDetail'))}">${esc(r.detail)}</em>` : ''}</span>
      </li>`;
  }).join('')}</ul>
      ${mult !== 1 ? `<p class="mp-mode-note">${esc(t('map.modeApplied', { m: Number(mult).toLocaleString(), mode: t(`map.mode.${modeState.mode}`) }))}</p>` : ''}`;
  }
  // tabela de drop agrupada como no jogo: 1ª coluna = chance do grupo (o jogo sorteia cada grupo),
  // 2ª = chance do item dentro do grupo, depois quantidade e o item.
  // rows: [item, mín, máx, chance do grupo, chance no grupo, chave do grupo]
  // condição do grupo ("A&B|C"): as de modo/mapa decidem se o grupo cai; as outras viram aviso
  const condState = () => ({ mode: modeState.mode, map: mapId });
  function condOk(cond) {
    if (!cond) return true;
    const s = condState();
    return cond.split('&').every((block) => block.split('|').some((tk) => (MODE_COND[tk] ? MODE_COND[tk](s) : true)));
  }
  function condNote(cond) {
    if (!cond) return '';
    const notes = cond.split('&').map((block) => block.split('|')
      .filter((tk) => !MODE_COND[tk] || /^PVP_\dDay\+$/.test(tk))
      .map((tk) => t(`map.cond.${tk}`) === `map.cond.${tk}` ? t('map.cond.other') : t(`map.cond.${tk}`))
      .join(` ${t('map.cond.or')} `)).filter(Boolean);
    return notes.join(' · ');
  }
  function groupTable(rows, mult = 1) {
    if (!rows?.length) return '';
    const hidden = rows.filter((r) => !condOk(r[6])).length;
    rows = rows.filter((r) => condOk(r[6]));
    if (!rows.length) return `<p class="mp-gt-hint">${esc(t('map.condNoneInMode'))}</p>`;
    const scale = (n) => Math.max(n ? 1 : 0, Math.round(n * mult));
    const groups = new Map();
    rows.forEach((r, i) => {
      const key = r[5] ?? `x${i}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    });
    const body = [...groups.values()].map((list) => {
      const note = condNote(list[0][6]);
      return (note ? `<tr class="mp-gt-cond"><td colspan="4">${esc(t('map.cond.only'))} ${esc(note)}</td></tr>` : '') + list.map((r, i) => {
        const it = itemOf(r[0]);
        const name = it ? pick(it, 'name') : r[0];
        const total = (r[3] * r[4]) / 100;
        return `<tr class="${i === 0 ? 'mp-gt-first' : ''}">
        ${i === 0 ? `<td class="mp-gt-g" rowspan="${list.length}">${esc(fmtPct(r[3]))}</td>` : ''}
        <td class="mp-gt-p" title="${esc(t('map.chanceTitle', { p: fmtPct(total) }))}">${esc(fmtPct(r[4]))}</td>
        <td class="mp-gt-q">${esc(qty(scale(r[1]), scale(r[2])))}</td>
        <td class="mp-gt-i"><a href="#itens?item=${encodeURIComponent(r[0])}">${it?.icon ? `<img src="${esc(it.icon)}" alt="" />` : ''}<span>${rarityOf(it)}${esc(name)}</span></a></td>
      </tr>`;
      }).join('');
    }).join('');
    return `<table class="mp-gt">
      <thead><tr><th>${esc(t('map.colGroup'))}${helpTip('map.groupHint')}</th><th>${esc(t('map.colChance'))}</th><th>${esc(t('map.colQty'))}</th><th>${esc(t('map.colItem'))}</th></tr></thead>
      <tbody>${body}</tbody></table>
      ${hidden ? `<p class="mp-gt-hint">${esc(t('map.condHidden', { n: hidden, mode: t(`map.mode.${modeState.mode}`) }))}</p>` : ''}
      ${mult !== 1 ? `<p class="mp-mode-note">${esc(t('map.modeApplied', { m: Number(mult).toLocaleString(), mode: t(`map.mode.${modeState.mode}`) }))}</p>` : ''}`;
  }

  const dropRows = (list) => (list || []).map((d) => ({ id: d.id, lo: d.n[0], hi: d.n[1], total: d.chance }));
  const block = (title, html) => (html ? `<section class="mp-block"><h4>${esc(title)}</h4><div class="mp-scroll">${html}</div></section>` : '');

  const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
  function bossBlock(b, tierIdx) {
    const tier = b.tiers?.[tierIdx] || b.tiers?.[0];
    if (!tier) return '';
    const chips = [tier.level ? `${t('common.level')} ${tier.level}` : '', tier.exp ? `EXP ${tier.exp}` : ''].filter(Boolean);
    return `
      ${b.tiers.length > 1 ? `<div class="mp-tiers" role="tablist">${b.tiers.map((ti, i) => `<button type="button" role="tab" class="mp-tier" data-tier="${i}" aria-selected="${i === tierIdx}" title="${esc(pick(ti, 'name'))}"><span>${ROMAN[i] || i + 1}</span></button>`).join('')}</div>` : ''}
      <div class="mp-hero">
        ${b.photo ? `<img src="${esc(b.photo)}" alt="" />` : ''}
        <div><strong>${esc(pick(tier, 'name'))}</strong><div class="mp-chips">${chips.map((x) => `<span>${esc(x)}</span>`).join('')}</div></div>
      </div>
      ${tier.summon?.length ? block(t('map.summon'), slots(tier.summon.map((s) => ({ id: s.ids[0], n: s.n })))) : ''}
      ${block(t('map.rewards'), tier.groups?.length
    ? groupTable(tier.groups, modeRates().BossRenDiaoLuoRatio ?? 1)
    : rewardRows(dropRows([...(tier.drops || []), ...(tier.final || [])]), modeRates().BossRenDiaoLuoRatio ?? 1))}`;
  }
  function locFooter(o) {
    const wx = Math.round((o.x / SIZE) * WSIZE + QX);
    const wy = Math.round((o.y / SIZE) * WSIZE + QY);
    // mesma unidade do teleporte (gm Go X Y Z); sem altura nos dados: só X e Y
    const hasZ = Number.isFinite(o.z);
    const xyz = hasZ ? `${wx} ${wy} ${Math.round(o.z)}` : `${wx} ${wy}`;
    const cmd = hasZ ? `gm Go ${wx} ${wy} ${Math.round(o.z) + 100}` : '';
    return `<footer class="mp-foot">
      <div class="mp-coords"><span>X ${wx}</span><span>Y ${wy}</span>${hasZ ? `<span>Z ${Math.round(o.z)}</span>` : ''}</div>
      <div class="mp-coords mp-coords-btns">
        <button type="button" class="map-btn map-btn-sm" data-copy="${esc(xyz)}" data-copy-label="map.${hasZ ? 'copyXYZ' : 'copyXY'}" title="${esc(xyz)}">${esc(t(hasZ ? 'map.copyXYZ' : 'map.copyXY'))}</button>
        ${cmd ? `<button type="button" class="map-btn map-btn-sm" data-copy="${esc(cmd)}" title="${esc(cmd)}">${esc(t('map.copyGm'))}</button>` : ''}</div>
      <label class="mp-switch"><input type="checkbox" data-visit-id="${esc(o.id)}" ${visited.has(o.id) ? 'checked' : ''} /><i></i><span>${esc(t('map.visited'))} · ${esc(visits.current)}</span></label>
    </footer>`;
  }
  const near = (o, r = 9) => points.filter((q) => (q.cat === 'chest' || q.cat === 'maskChest') && (q.x - o.x) ** 2 + (q.y - o.y) ** 2 <= r * r);

  // linha que abre para mostrar a tabela de drop (masmorras)
  function dgRow(name, icon, meta, bag, mult, what) {
    const rows = data.bags?.[bag] ? data.bags[bag].map((x) => [...x.slice(0, 5), `${bag}:${x[5]}`, x[6]]) : [];
    const head = `${icon ? `<img src="${esc(icon)}" alt="" />` : '<i></i>'}<span title="${esc(name)}">${esc(name)}</span><small>${esc(meta)}</small>`;
    if (!rows.length) return `<div class="mp-here mp-here-flat"><div class="mp-here-row">${head}</div></div>`;
    return `<details class="mp-here"><summary>${head}</summary>
      <div class="mp-here-body"><h5>${esc(t(what))}</h5>${groupTable(rows, mult)}</div></details>`;
  }

  // feras, inimigos e recursos em volta de um local: uma linha por tipo (abre para ver o drop)
  function whoIsHere(o) {
    const r = NEAR_R[o.cat] || 9;
    const around = points.filter((q) => q !== o && (q.x - o.x) ** 2 + (q.y - o.y) ** 2 <= r * r);
    const groupBy = (list, keyOf) => {
      const m = new Map();
      list.forEach((q) => {
        const k = keyOf(q);
        if (!m.has(k)) m.set(k, { q, n: 0, lo: Infinity, hi: 0, bags: new Set() });
        const g = m.get(k);
        g.n += 1;
        if (q.lo) g.lo = Math.min(g.lo, q.lo);
        if (q.hi) g.hi = Math.max(g.hi, q.hi);
        if (q.bag && data.bags?.[q.bag]) g.bags.add(q.bag);
      });
      return [...m.values()].sort((a, b) => b.n - a.n);
    };
    const row = (g, name, icon, mult, what) => {
      const lv = g.hi ? `${t('common.level')} ${g.lo === g.hi || g.lo === Infinity ? g.hi : `${g.lo}–${g.hi}`}` : '';
      const rows = [...g.bags].flatMap((bg) => data.bags[bg].map((x) => [...x.slice(0, 5), `${bg}:${x[5]}`, x[6]]));
      const eqHtml = equipHtml(g.q.eq);   // NPC humano: armaduras/armas que veste e pode soltar
      if (!rows.length && !eqHtml) {
        // sem tabela de drop (ex.: veio de minério): só a linha, sem abrir
        return `<div class="mp-here mp-here-flat"><div class="mp-here-row">${icon ? `<img src="${esc(icon)}" alt="" />` : '<i></i>'}<span>${esc(name)}</span><small>${esc([lv, `×${g.n}`].filter(Boolean).join(' · '))}</small></div></div>`;
      }
      return `<details class="mp-here">
        <summary>${icon ? `<img src="${esc(icon)}" alt="" />` : '<i></i>'}<span>${esc(name)}</span><small>${esc([lv, `×${g.n}`].filter(Boolean).join(' · '))}</small></summary>
        <div class="mp-here-body">${rows.length ? `<h5>${esc(t(what))}</h5>${groupTable(rows, mult)}` : ''}${eqHtml ? `<h5>${esc(t('map.eq.title'))}</h5>${eqHtml}` : ''}</div>
      </details>`;
    };
    let html = '';
    let beastPts = around.filter((q) => q.creature);
    // covil / fera: a criatura às vezes nasce um pouco fora do raio; usa a mais próxima (até ~110 m)
    if (!beastPts.length && (o.cat === 'lair' || o.cat === 'beast')) {
      let best = null; let bd = 14 * 14;
      points.forEach((q) => {
        if (!q.creature) return;
        const d = (q.x - o.x) ** 2 + (q.y - o.y) ** 2;
        if (d <= bd) { best = q; bd = d; }
      });
      if (best) beastPts = points.filter((q) => q.creature === best.creature && (q.x - best.x) ** 2 + (q.y - best.y) ** 2 <= 9);
    }
    const beasts = groupBy(beastPts, (q) => q.creature);
    // covil / fera: foto da criatura principal e link para a enciclopédia
    if (beasts.length && (o.cat === 'lair' || o.cat === 'beast')) {
      const c = creatures.get(beasts[0].q.creature);
      if (c?.photo) html += `<div class="mp-hero mp-hero-solo"><img src="${esc(c.photo)}" alt="" /></div>`;
      if (c) html += `<a class="mp-link" href="#criaturas?q=${encodeURIComponent(pick(c, 'name'))}">${esc(t('map.seeCreature'))}</a>`;
    }
    // animais fora da enciclopédia (ex.: Jacaré (Ruínas)) entram junto com os animais
    const wild = groupBy(around.filter((q) => q.k?.startsWith('e:') && isHarvestBag(q.bag)), (q) => q.label);
    if (beasts.length || wild.length) {
      html += block(t(o.cat === 'lair' || o.cat === 'beast' ? 'map.beastsHere' : 'map.animalsHere'),
        beasts.map((g) => row(g, creatureName(g.q.creature), g.q.popIcon, multOf(g.q), 'map.harvest')).join('')
        + wild.map((g) => row(g, enemyName(g.q.label), creatures.get(g.q.bag.slice(3))?.photo || g.q.icon, multOf(g.q), 'map.cr.harvest')).join(''));
    }
    const foes = groupBy(around.filter((q) => (q.k?.startsWith('e:') && !isHarvestBag(q.bag)) || q.k?.startsWith('n:') || q.k?.startsWith('m:')), (q) => q.label);
    if (foes.length) {
      html += block(t('map.enemiesHere'), foes.map((g) => row(g, enemyName(g.q.label), g.q.icon, multOf(g.q), 'map.drops')).join(''));
    }
    if (MINE_CATS.includes(o.cat)) {
      const res = groupBy(around.filter((q) => (q.fol && q.fol.g === 'deposit') || ORE.includes(q.k)), (q) => q.k);
      if (res.length) {
        html += block(t('map.resourcesHere'), res.map((g) => {
          const q = g.q;
          const name = q.fol ? pick(q.fol, 'name') : t('src.veinOf', { name: t(`map.game.${q.k}`) });
          const icon = q.fol ? (items.get(q.fol.item)?.icon || q.icon) : q.icon;
          return row({ ...g, hi: 0 }, name, icon, modeRates().CaiKuangDiaoLuoRatio ?? 1, 'map.harvest');
        }).join(''));
      }
    }
    return html;
  }

  // equipamento que o NPC veste e pode soltar ao morrer (data.npcEquip, das tabelas de equipamento do clã)
  const EQ_SLOTS = ['0', '1', '2', '3', '4', '5', '6', 'w'];
  function equipHtml(idx) {
    const eq = idx != null ? data.npcEquip?.[idx] : null;
    if (!eq) return '';
    const parts = EQ_SLOTS.map((s) => {
      const ids = s === 'w' ? [...(eq.weapons || []), ...(eq.slots?.w || [])] : (eq.slots?.[s] || []);
      const chance = s === 'w' ? eq.weaponDrop : eq.drop?.[s];
      return ids.length ? { s, ids: [...new Set(ids)], chance } : null;
    }).filter(Boolean);
    if (!parts.length) return '';
    return `<table class="mp-gt mp-eq">
      <thead><tr><th>${esc(t('map.eq.part'))}</th><th>${esc(t('map.colChance'))}</th><th>${esc(t('map.colItem'))}</th></tr></thead>
      <tbody>${parts.map((p) => `<tr>
        <td class="mp-eq-part">${esc(t(`map.eq.slot.${p.s}`))}</td>
        <td class="mp-gt-p">${p.chance != null ? esc(fmtPct(p.chance)) : '?'}</td>
        <td class="mp-gt-i">${p.ids.map((id) => {
    const it = itemOf(id);
    return `<a href="#itens?item=${encodeURIComponent(id)}">${it?.icon ? `<img src="${esc(it.icon)}" alt="" />` : ''}<span>${rarityOf(it)}${esc(it ? pick(it, 'name') : id)}</span></a>`;
  }).join('')}</td></tr>`).join('')}</tbody></table>
      <p class="mp-gt-hint">${esc(t('map.eq.hint'))}</p>`;
  }

  // tabelas de uma criatura do banco (creatures.json "loot"): esquartejar, outros recursos e filhote
  function lootTables(c, mult) {
    const L2 = c.loot;
    if (!L2) return `<p class="mp-note">${esc(t('map.cr.noLoot'))}</p>`;
    const knife = Math.max(...Object.values(L2.toolMult || { x: 1 }));
    return (L2.confirmed ? '' : `<p class="mp-unconfirmed">${esc(t('map.cr.unconfirmed'))}</p>`)
      + (L2.harvest ? block(t('map.cr.harvest'), groupTable(L2.harvest.rows, mult)) : '')
      + (L2.extra ? block(t('map.cr.extra'), groupTable(L2.extra.rows, mult)) : '')
      + (L2.young ? block(t('map.cr.young'), groupTable(L2.young.rows, mult)) : '')
      + (knife > 1 ? `<p class="mp-note">${esc(t('map.cr.knife', { m: knife.toLocaleString() }))}</p>` : '');
  }
  // só a tabela da versão que o bicho realmente é (comum, elite ou chefe), com a etiqueta da versão
  function creatureLootHtml(c, mult) {
    return `<p class="mp-variant"><span>${esc(t(`map.cr.variant.${c.variant || 'normal'}`))}</span></p>${lootTables(c, mult)}`;
  }

  function popupHtml(o, tierIdx = 0) {
    const typeName = t(`map.game.${typeKey(o)}`);
    let title = typeName;
    let sub = '';
    let body = '';
    let tone = 'place';
    const lv = o.lo ? `${t('common.level')} ${o.lo}${o.hi && o.hi !== o.lo ? `–${o.hi}` : ''}` : '';
    if (o.creature) {
      const c = creatures.get(o.creature);
      title = creatureName(o.creature);
      sub = [typeName, lv].filter(Boolean).join(' · ');
      tone = 'animal';
      if (c?.photo) body = `<div class="mp-hero mp-hero-solo"><img src="${esc(c.photo)}" alt="" /></div>`;
      body += c ? creatureLootHtml(c, multOf(o)) : block(t('map.harvest'), groupTable(data.bags?.[o.bag], multOf(o)));
      if (c) body += `<a class="mp-link" href="#criaturas?q=${encodeURIComponent(title)}">${esc(t('map.seeCreature'))}</a>`;
    } else if (o.fol) {
      title = pick(o.fol, 'name');
      sub = typeName;
      tone = o.fol.g === 'collect' ? 'chest' : 'ore';
      const chips = [o.fol.tool ? t('map.toolTier', { n: o.fol.tool }) : '', o.fol.respawn ? t('map.respawn', { t: fmtTime(o.fol.respawn) }) : ''].filter(Boolean);
      body = (chips.length ? `<div class="mp-chips mp-chips-pad">${chips.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : '')
        + block(t(o.fol.g === 'collect' ? 'map.rewards' : 'map.harvest'), groupTable(data.bags?.[o.bag], o.fol.g === 'deposit' ? (modeRates().CaiKuangDiaoLuoRatio ?? 1) : 1));
    } else if (o.baby) {
      title = babyName(o.baby);
      sub = [typeName, lv].filter(Boolean).join(' · ');
      tone = 'animal';
      const c = creatures.get(o.baby) || creatures.get(babyBase(o.baby));
      body = `<p class="mp-note">${esc(t(/_Egg$/.test(o.baby) ? 'map.eggHint' : 'map.babyHint'))}</p>`
        + (c ? `<a class="mp-link" href="#criaturas?q=${encodeURIComponent(pick(c, 'name'))}">${esc(t('map.seeCreature'))}</a>` : '');
    } else if (o.inv) {
      const it = data.invasionTypes?.[o.inv];
      title = pick(it, 'name') || typeName;
      sub = [typeName, lv].filter(Boolean).join(' · ');
      tone = 'boss';
      body = `<p class="mp-note">${esc(t(o.inv === 'base' ? 'map.baseRaidHint' : 'map.squadHint'))}</p>`
        + (o.inv === 'base' || it?.sched ? `<a class="mp-link" href="#eventos">${esc(t('map.seeEvents'))}</a>` : '');
    } else if (o.k.startsWith('e:') || o.k.startsWith('n:') || o.k.startsWith('m:')) {
      title = enemyName(o.label);
      sub = [typeName, lv].filter(Boolean).join(' · ');
      tone = o.npcBoss ? 'boss' : 'enemy';
      // animal fora da enciclopédia (ex.: Jacaré (Ruínas)): o que dá ao esquartejar, da tabela do banco de criaturas
      const cr = o.bag?.startsWith('cr:') ? creatures.get(o.bag.slice(3)) : null;
      body = cr ? creatureLootHtml(cr, multOf(o))
        : block(t(isHarvestBag(o.bag) ? 'map.cr.harvest' : 'map.drops'), groupTable(data.bags?.[o.bag], multOf(o)));
      body += block(t('map.eq.title'), equipHtml(o.eq));
    } else if (o.boss && bossById.get(o.boss)) {
      const b = bossById.get(o.boss);
      title = pick(b, 'name');
      sub = o.k.startsWith('b:') ? t('map.pyramidSub') : typeName;
      tone = 'boss';
      body = bossBlock(b, tierIdx) + (o.bag ? block(t('map.chestLoot'), groupTable(data.bags[o.bag], modeRates().BaoXiangDropRatio ?? 1)) : '');
    } else if (o.cat === 'chest' || o.cat === 'maskChest') {
      title = lab(o.label) || typeName;
      sub = [typeName, o.level ? `${t('common.level')} ${o.level}` : ''].filter(Boolean).join(' · ');
      tone = 'chest';
      body = block(t('map.rewards'), groupTable(data.bags?.[o.bag], multOf(o)));
    } else if (o.dg) {
      // masmorra: o portal leva a uma masmorra montada ao acaso com salas prontas
      const dg = o.dg;
      title = pick(dg, 'title') || typeName;
      sub = [typeName, dg.level ? `${t('common.level')} ${dg.level}` : ''].filter(Boolean).join(' · ');
      tone = 'boss';
      const chips = [dg.level ? `${t('common.level')} ${dg.level}` : '', dg.time ? t('map.dg.time', { t: fmtTime(dg.time) }) : '',
        dg.players ? t('map.dg.players', { n: dg.players }) : ''].filter(Boolean);
      const extra = [dg.awareness ? t('map.dg.awareness', { n: dg.awareness }) : '', dg.mask ? t('map.dg.mask', { n: dg.mask }) : ''].filter(Boolean);
      body = (pick(dg, 'desc') ? `<p class="mp-note"><em>${esc(pick(dg, 'desc'))}</em></p>` : '')
        + `<div class="mp-chips mp-chips-pad">${chips.map((x) => `<span>${esc(x)}</span>`).join('')}</div>`
        + block(t('map.dg.cost'), (dg.cost?.length ? slots(dg.cost) : '')
          + (extra.length ? `<div class="mp-chips mp-chips-pad">${extra.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : ''))
        + `<p class="mp-note">${esc(t('map.dg.hint'))}</p>`;
      // inimigos com a mesma bolsa de drop ficam numa linha só (ex.: os 5 tipos de Matador guarda)
      const byBag = new Map();
      (dg.enemies || []).forEach((e) => {
        const k = `${e.role}|${e.bag || pick(e, 'name')}`;
        if (!byBag.has(k)) byBag.set(k, { ...e, names: [] });
        byBag.get(k).names.push(pick(e, 'name'));
      });
      const ROLE_ORDER = { boss: 0, elite: 1, guard: 2 };
      const foes = [...byBag.values()].sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);
      const r = modeRates();
      if (foes.length) {
        body += block(t('map.enemiesHere'), foes.map((e) => dgRow(e.names.join(', '), e.role === 'boss' ? data.icons?.boss : data.icons?.mech,
          [t(`map.dg.role.${e.role}`), e.hi ? `${t('common.level')} ${e.hi}` : ''].filter(Boolean).join(' · '),
          e.bag, e.role === 'boss' ? (r.BossRenDiaoLuoRatio ?? 1) : (r.PuTongRenDiaoLuoRatio ?? 1), 'map.drops')).join(''));
      }
      if (dg.chests?.length) {
        body += block(t('map.dg.chests'), dg.chests.map((c) => dgRow(pick(c, 'name') || t('map.game.chest'), data.icons?.chest, '',
          c.bag, r.BaoXiangDropRatio ?? 1, 'map.rewards')).join(''));
      }
    } else if (NEAR_CATS.includes(o.cat)) {
      title = lab(o.label) || typeName;
      sub = typeName;
      const ch = near(o);
      // quem está no local (feras / inimigos) e, nas minas, os recursos que dá para tirar
      body = whoIsHere(o);
      if (ch.length) {
        const lvls = ch.map((q) => q.level).filter(Boolean);
        sub += ` · ${t('map.chestsNear', { n: ch.length })}${lvls.length ? ` · ${t('common.level')} ${Math.min(...lvls)}–${Math.max(...lvls)}` : ''}`;
        // baús diferentes por perto: cada bolsa entra uma vez, com os grupos dela
        const bags = [...new Set(ch.map((q) => q.bag).filter((b) => data.bags?.[b]))];
        const rows = bags.flatMap((bg) => data.bags[bg].map((r) => [...r.slice(0, 5), `${bg}:${r[5]}`]));
        body += block(t('map.rewardsNear'), groupTable(rows, multOf(o)));
      }
    } else {
      title = lab(o.label) || typeName;
      sub = typeName === title ? '' : typeName;
      if (ORE.includes(o.k)) { title = typeName; sub = t('map.oreVein'); tone = 'ore'; }
    }
    return `<div class="mp mp-tone-${tone}" data-point="${o.idx}">
      <header class="mp-head">
        <span class="mp-diamond">${o.popIcon || o.icon ? `<img src="${esc(o.popIcon || o.icon)}" alt="" />` : ''}</span>
        <div><strong>${esc(title)}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</div>
      </header>
      ${body}
      ${locFooter(o)}
    </div>`;
  }
  // ações dentro da janela: trocar chefe 1/2/3, copiar comando, marcar visitado
  side.addEventListener('click', async (e) => {
    const box = e.target.closest('.mp');
    if (!box) return;
    const o = points.find((p) => p.idx === Number(box.dataset.point));
    const tab = e.target.closest('[data-tier]');
    if (tab && o) { box.outerHTML = popupHtml(o, Number(tab.dataset.tier)); return; }
    const cp = e.target.closest('[data-copy]');
    if (cp) {
      try { await navigator.clipboard.writeText(cp.dataset.copy); } catch (err) { /* ignora */ }
      cp.textContent = t('map.copied');
      setTimeout(() => { if (cp.isConnected) cp.textContent = t(cp.dataset.copyLabel || 'map.copyGm'); }, 1500);
    }
  });
  side.addEventListener('change', (e) => {
    const cb = e.target.closest('[data-visit-id]');
    if (!cb) return;
    if (cb.checked) visited.add(cb.dataset.visitId); else visited.delete(cb.dataset.visitId);
    saveVisits();
    renderVisits();
    layer.redraw();
  });

  renderPanel();
  renderVisits();
}
