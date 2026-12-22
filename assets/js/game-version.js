// Página inicial: números contados dos dados do site (assets/data/stats.json, gerado por tools/build_search.py)
// e, embaixo, a versão do jogo de onde os dados saíram.
// Ao atualizar os dados para um patch novo, troque só GAME_VERSION abaixo.
// Os dados saem do Soulmask Modkit (tools/uasset.py, CONTENT_DIR): a data dos arquivos dele mostra de qual patch eles são.
import { t, getLang } from './i18n.js';
import { loadData } from './data.js';

// 2026-12-21: Modkit de 13/11 = Soulmask 1.0 Patch #25 (12/11). Os patches #26 (11/12) e #27 (17/12) só trouxeram
// correções, sem mudar números de itens, receitas ou criaturas, segundo as notas da Steam.
export const GAME_VERSION = { label: '1.0 (Patch #25)', date: '2026-12-21' };
const NOTES_URL = 'https://store.steampowered.com/news/app/2646460';

const TXT = {
  pt: {
    data: 'Dados da versão {v} do jogo',
    checked: 'conferido em {d}',
    notes: 'O que mudou no jogo',
    tip: 'Números tirados dos arquivos do jogo nesta versão. Os patches seguintes, até a data conferida, não mudaram esses dados.',
  },
  en: {
    data: 'Data from game version {v}',
    checked: 'checked on {d}',
    notes: 'What changed in the game',
    tip: 'Numbers taken from the game files of this version. Later patches, up to the checked date, did not change this data.',
  },
};

const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export async function renderHomeStats(root = document) {
  const stats = root.querySelector('#home-stats');
  if (stats) {
    try {
      const s = await loadData('stats');
      stats.textContent = t('home.stats', s);
    } catch (e) { stats.textContent = ''; }
  }
  const el = root.querySelector('#home-game-version');
  if (!el) return;
  const lang = getLang();
  const s = TXT[lang] || TXT.pt;
  const [y, m, d] = GAME_VERSION.date.split('-');
  const date = lang === 'en' ? `${m}/${d}/${y}` : `${d}/${m}/${y}`;
  el.innerHTML = `<span class="gv-tag" title="${escAttr(s.tip)}">${escAttr(s.data.replace('{v}', GAME_VERSION.label))}</span>
    <span class="gv-checked">${escAttr(s.checked.replace('{d}', date))}</span>
    <a href="${NOTES_URL}" target="_blank" rel="noopener noreferrer">${escAttr(s.notes)} ›</a>`;
}
