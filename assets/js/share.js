// Botão "Compartilhar" das builds e tier lists publicadas: monta uma mensagem pronta para o Discord
// (título, autor, detalhes, estrelas e o link direto). No celular, com navigator.share, abre o compartilhamento
// do sistema; no PC copia a mensagem e o botão mostra "Copiado!" por alguns segundos.
import { t } from './i18n.js';
import { fmtNum } from './data.js';
import { summarize } from './ratings.js';

// "★★★★☆ 4,5 (3 votos)" ou "Sem avaliações"
export function starsText(ratings) {
  const r = summarize(ratings);
  if (!r.count) return t('share.noRatings');
  const full = Math.round(r.avg);
  return `${'★'.repeat(full)}${'☆'.repeat(5 - full)} ${fmtNum(r.avg, 1)} (${t(r.count === 1 ? 'share.vote1' : 'share.votes', { n: r.count })})`;
}

// lines: linhas de texto depois do título (vazias são ignoradas)
export function shareMessage({ title, lines = [], url }) {
  return [`**${title}**`, ...lines.filter(Boolean), url].join('\n');
}

export async function shareButton(btn, { title, lines = [], url }) {
  const text = [`**${title}**`, ...lines.filter(Boolean)].join('\n');
  // celular: compartilhamento nativo (o link vai junto); se a pessoa cancelar, não faz nada
  if (navigator.share && window.matchMedia?.('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title, text, url });
      return;
    } catch (e) {
      if (e?.name === 'AbortError') return;
      // sem permissão para compartilhar: cai na cópia
    }
  }
  const msg = shareMessage({ title, lines, url });
  try { await navigator.clipboard.writeText(msg); } catch (e) { window.prompt(t('share.copyPrompt'), msg); return; }
  if (!btn) return;
  const label = btn.dataset.label || btn.textContent;
  btn.dataset.label = label;
  btn.textContent = t('share.copied');
  clearTimeout(btn._shareTimer);
  btn._shareTimer = setTimeout(() => { if (btn.isConnected) btn.textContent = label; }, 2500);
}
