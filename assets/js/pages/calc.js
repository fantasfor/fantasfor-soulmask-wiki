// Base de cálculos: como o jogo calcula os atributos, a partir dos arquivos do jogo (Modkit).
// Dados: assets/data/calc.json (tools/builder_calc.py: atributos base, tabelas de qualidade e grupos de alimento),
//        meta.json (nomes dos atributos), foods.json (nomes dos alimentos de cada grupo).
// Cada seção diz se o que está escrito foi lido dos arquivos (confirmado), deduzido (inferido) ou se fica no código
// compilado do jogo e não aparece nos arquivos (não disponível).
import { getLang } from '../i18n.js';
import { loadData, loadIndex, esc, fmtNum, rarityName, rarityIcon } from '../data.js';

const TAG = {
  ok: { pt: 'Confirmado nos dados', en: 'Confirmed in the data' },
  inf: { pt: 'Inferido', en: 'Inferred' },
  na: { pt: 'Não está nos arquivos', en: 'Not in the files' }
};

// nomes dos atributos primários (não estão no meta.json)
const PRIMARY = {
  LiLiang: { pt: 'Força', en: 'Strength' },
  MinJie: { pt: 'Agilidade', en: 'Agility' },
  ZhiHui: { pt: 'Sabedoria', en: 'Wisdom' },
  TiZhi: { pt: 'Constituição', en: 'Constitution' },
  NaiLi: { pt: 'Resistência', en: 'Endurance' },
  MaxHuXi: { pt: 'Fôlego Máximo', en: 'Max Breath' }
};

const GROUP_NAME = {
  staple: { pt: 'Alimento básico', en: 'Staple food' },
  drink: { pt: 'Bebida', en: 'Drink' },
  meat: { pt: 'Carne', en: 'Meat' },
  veg: { pt: 'Frutas e vegetais', en: 'Fruits and vegetables' },
  hobby: { pt: 'Predileção (bebidas alcoólicas)', en: 'Recreational (alcohol)' },
  'ge:GE_Food_JuanYan_2': { pt: 'Fumo (Charuto e Incenso)', en: 'Smoking (Cigar and Incense)' }
};

// seções do texto: título, etiqueta (ok/inf/na), parágrafos, fórmula e exemplo. "{table:...}" = tabela gerada dos dados.
const SECTIONS = [
  {
    id: 'ler', tag: null,
    title: { pt: 'Como ler esta página', en: 'How to read this page' },
    body: {
      pt: ['Tudo aqui foi tirado dos arquivos do jogo (Modkit): tabelas de atributos, blueprints de itens, efeitos (GameplayEffects) e receitas. Cada seção tem uma etiqueta:',
        '<b>Confirmado nos dados</b>: o valor ou a regra está escrito nos arquivos. <b>Inferido</b>: dedução a partir dos dados ou do funcionamento padrão da Unreal Engine (sistema GAS), sem o número final escrito. <b>Não está nos arquivos</b>: a conta fica no código compilado do jogo; nada é inventado aqui.',
        'O Builder Maker usa exatamente estas regras.'],
      en: ['Everything here comes from the game files (Modkit): attribute tables, item blueprints, effects (GameplayEffects) and recipes. Each section has a label:',
        '<b>Confirmed in the data</b>: the value or rule is written in the files. <b>Inferred</b>: deduced from the data or from the default Unreal Engine (GAS) behavior, with no final number written down. <b>Not in the files</b>: the math lives in the compiled game code; nothing is made up here.',
        'The Build Maker uses exactly these rules.']
    }
  },
  {
    id: 'base', tag: 'ok',
    title: { pt: 'Atributos base do personagem (nível 1)', en: 'Character base attributes (level 1)' },
    body: {
      pt: ['Valores iniciais de um humano (tabela DT_Attr_ManRen_1). Todo bônus de equipamento, talento e alimento parte daqui.', '{table:base}'],
      en: ['Starting values of a human (table DT_Attr_ManRen_1). Every gear, talent and food bonus starts from here.', '{table:base}']
    }
  },
  {
    id: 'primarios', tag: 'na',
    title: { pt: 'Atributos primários e nível', en: 'Primary attributes and level' },
    body: {
      pt: ['O personagem começa com 5 pontos em cada atributo primário (Força, Agilidade, Sabedoria, Constituição e Resistência) e ganha pontos ao subir de nível. O jogo guarda a lista de pontos (ShuXingDianList), mas <b>quanto cada ponto dá</b> de ATQ, PV, Vigor ou carga é calculado no código compilado e não aparece nos arquivos.',
        'Por isso o Builder mostra os <b>bônus</b> (equipamento, conjunto, talentos e alimentos), não o valor final da ficha do personagem.'],
      en: ['The character starts with 5 points in each primary attribute (Strength, Agility, Wisdom, Constitution and Endurance) and earns points when leveling up. The game stores the point list (ShuXingDianList), but <b>how much each point gives</b> in ATK, HP, Stamina or load is computed in compiled code and is not in the files.',
        'That is why the Build Maker shows the <b>bonuses</b> (gear, set, talents and food), not the final character sheet value.']
    }
  },
  {
    id: 'soma', tag: 'inf',
    title: { pt: 'Como os bônus fixos e de % se somam', en: 'How flat and % bonuses add up' },
    body: {
      pt: ['Cada bônus é um modificador com operação <b>Additive</b> (valor fixo) ou <b>Multiplicitive</b> (%), lido de cada item e efeito (confirmado). O jogo usa o sistema de atributos da Unreal (GAS); nele, os fixos somam no valor base e os % do mesmo atributo somam entre si antes de multiplicar:',
        '<code class="calc-formula">Final = (Base + soma dos fixos) × (1 + soma dos %)</code>',
        'Exemplo: ATQ base 10, +180 de equipamento, +10% do conjunto e +9% do talento Ataque Poderoso: (10 + 180) × (1 + 0,10 + 0,09) = 226,1.',
        'Atributos que já são porcentagem (Crít., Aumento de Dano, Redução de Dano, Resistência a Crít., Velocidade de Ataque) somam direto: Crít. = 5% base + soma dos bônus.'],
      en: ['Each bonus is a modifier with an <b>Additive</b> (flat) or <b>Multiplicitive</b> (%) operation, read from each item and effect (confirmed). The game uses Unreal\'s attribute system (GAS); there, flat values add to the base and the % bonuses of the same attribute add together before multiplying:',
        '<code class="calc-formula">Final = (Base + sum of flat) × (1 + sum of %)</code>',
        'Example: base ATK 10, +180 from gear, +10% from the set and +9% from the Powerful Attack talent: (10 + 180) × (1 + 0.10 + 0.09) = 226.1.',
        'Attributes that are already percentages (Crit, DMG Increase, DMG Reduction, Crit Resist, Attack Speed) add directly: Crit = 5% base + sum of bonuses.']
    }
  },
  {
    id: 'dano', tag: 'na',
    title: { pt: 'Dano, crítico e redução de dano', en: 'Damage, crit and damage reduction' },
    body: {
      pt: ['Os atributos que entram no dano estão nos dados: Dano da Arma, Bônus de Dano da Arma, ATQ, Aumento de Dano, Crít. e Aumento de Dano Crít.; do lado de quem apanha, DEF, Redução de Dano, Resistência a Crít. e Redução de Dano Crít. A <b>fórmula que junta tudo</b> fica no código compilado.',
        'O que dá para afirmar pelos dados: talentos como <b>Mestre das Armas</b> (Aumento de Dano +10%, geral) e <b>Aumento de Dano da Espada Gigante</b> (+9%, só com espada grande) mexem em atributos diferentes, então os dois valem ao mesmo tempo. Se os dois % se somam ou se multiplicam no golpe final não está nos arquivos.'],
      en: ['The attributes that go into damage are in the data: Weapon Damage, Weapon DMG Bonus, ATK, DMG Increase, Crit and Crit DMG Increase; on the receiving side, DEF, DMG Reduction, Crit Resist and Crit DMG Reduction. The <b>formula that combines them</b> lives in compiled code.',
        'What the data does show: talents like <b>Weapon Master</b> (DMG Increase +10%, general) and <b>Greatsword Damage Increase</b> (+9%, greatsword only) change different attributes, so both apply at the same time. Whether the two % add or multiply in the final hit is not in the files.']
    }
  },
  {
    id: 'qualidade', tag: 'ok',
    title: { pt: 'Qualidade (raridade) do equipamento', en: 'Gear quality (rarity)' },
    body: {
      pt: ['Os atributos de uma peça vêm de dois lugares. <b>Pacotes</b> (PropPackID na tabela DT_ZhuangBeiPropTable) têm uma tabela de qualidade e são multiplicados por ela. <b>Atributos fixos</b> (DefaultZhuangBeiProp) não têm tabela e não mudam com a qualidade.',
        '<code class="calc-formula">Atributo de pacote = valor × multiplicador da qualidade</code>',
        '{table:quality}',
        'Exemplo: Espada Grande Aprimorada tem Dano da Arma 133 (pacote): no Mítico vira 133 × 1,25 = 166,25. O +30% de Bônus de Dano da Arma dela é fixo e continua +30%.'],
      en: ['A piece\'s attributes come from two places. <b>Packs</b> (PropPackID in DT_ZhuangBeiPropTable) have a quality table and are multiplied by it. <b>Fixed attributes</b> (DefaultZhuangBeiProp) have no table and do not change with quality.',
        '<code class="calc-formula">Pack attribute = value × quality multiplier</code>',
        '{table:quality}',
        'Example: the Enhanced Greatsword has 133 Weapon Damage (pack): at Mythic it becomes 133 × 1.25 = 166.25. Its +30% Weapon DMG Bonus is fixed and stays +30%.']
    }
  },
  {
    id: 'heranca', tag: 'inf',
    title: { pt: 'Herança de atributos na fabricação', en: 'Attribute inheritance when crafting' },
    body: {
      pt: ['Confirmado: a receita das peças "Aprimoradas" consome uma peça de Aço, e a das armaduras de chefe "Avançadas" consome uma peça de Aço ou uma Aprimorada. O próprio jogo descreve: "herda e melhora os atributos do material do equipamento".',
        'Inferido: a peça nova soma aos seus atributos os atributos fixos e de pacote da peça consumida, em cadeia (Aço → Aprimorada → chefe Avançada). Se os atributos sorteados também passam adiante não está nos arquivos, então o Builder não os conta.',
        'Exemplo (armadura do conjunto Mamute Avançado, melhor caso): própria PV +30, DEF +3, +1% PV, +1% DEF, Resistência a Crít. +1%; da Armadura Aprimorada +10% DEF e +5% PV; do Traje de Aço PV +440, DEF +27,5, +5% PV, +5% DEF, Resistência a Crít. +5% e Coeficiente de Som +20%.'],
      en: ['Confirmed: the recipe for "Enhanced" pieces consumes a Steel piece, and the "Advanced" boss armor recipe consumes a Steel or Enhanced piece. The game itself says it "inherits and improves the attributes of the equipment material".',
        'Inferred: the new piece adds the fixed and pack attributes of the consumed piece to its own, in a chain (Steel → Enhanced → Advanced boss armor). Whether rolled attributes are passed on is not in the files, so the Build Maker does not count them.',
        'Example (Advanced Mammoth set body armor, best case): its own HP +30, DEF +3, +1% HP, +1% DEF, Crit Resist +1%; from the Enhanced Armor +10% DEF and +5% HP; from the Steel Suit HP +440, DEF +27.5, +5% HP, +5% DEF, Crit Resist +5% and Sound Coefficient +20%.']
    }
  },
  {
    id: 'conjunto', tag: 'ok',
    title: { pt: 'Bônus de conjunto', en: 'Set bonus' },
    body: {
      pt: ['Cada conjunto tem bônus com 2, 4 e 6 peças (TaoZhuang). Os níveis acumulam: com 6 peças valem os bônus de 2, 4 e 6. O efeito especial do conjunto (texto) só vale com as 6. Os bônus de conjunto não têm tabela de qualidade, então não mudam com a raridade.'],
      en: ['Each set has bonuses at 2, 4 and 6 pieces (TaoZhuang). Tiers stack: with 6 pieces the 2, 4 and 6 bonuses all apply. The special set effect (text) only applies at 6. Set bonuses have no quality table, so they do not change with rarity.']
    }
  },
  {
    id: 'talentos', tag: 'ok',
    title: { pt: 'Talentos', en: 'Talents' },
    body: {
      pt: ['Regra do jogo: 1 talento de tribo, 1 título e 6 talentos positivos. Cada talento tem até 3 níveis (ex.: 3%, 6% e 9%); o Builder usa o nível máximo.',
        'Tipos de efeito (tabela DT_GiftZongBiao): <b>AttrInc</b> soma direto num atributo (ex.: Alívio de Lesão, Redução de Dano +9%); <b>efeito permanente</b> aplica modificadores (ex.: Ataque Poderoso ATQ ×1,09; Mestre das Armas Aumento de Dano +10% e Velocidade de Ataque +10%); <b>dano com arma</b> vale só com aquele tipo de arma (ex.: Espada Gigante +9%); <b>dano condicional</b> depende de distância, Vigor ou alvo (ex.: Força Esmagadora +15%); os demais são chances e reações em combate.',
        'Os talentos de tribo da DLC (Lobo Selvagem, Chifre Selvagem) recebem o valor pelo código, então o número só aparece no texto do talento.'],
      en: ['Game rule: 1 tribe talent, 1 title and 6 positive talents. Each talent has up to 3 levels (e.g. 3%, 6% and 9%); the Build Maker uses the max level.',
        'Effect types (table DT_GiftZongBiao): <b>AttrInc</b> adds directly to an attribute (e.g. Injury Relief, DMG Reduction +9%); <b>permanent effect</b> applies modifiers (e.g. Powerful Attack ATK ×1.09; Weapon Master DMG Increase +10% and Attack Speed +10%); <b>weapon damage</b> only with that weapon type (e.g. Greatsword +9%); <b>conditional damage</b> depends on distance, Stamina or target (e.g. Crushing Force +15%); the rest are combat chances and reactions.',
        'DLC tribe talents (Wildwolf, Savagehorn) get their value from code, so the number only shows in the talent text.']
    }
  },
  {
    id: 'alimentos', tag: 'ok',
    title: { pt: 'Alimentos: grupos que se substituem', en: 'Food: groups that replace each other' },
    body: {
      pt: ['Cada alimento aplica um efeito com uma etiqueta de grupo (Gameplay.Food.*) e remove o efeito anterior do mesmo grupo. Então só vale 1 alimento por grupo: comer outro do mesmo grupo troca o efeito. Charuto e Incenso usam o mesmo efeito de fumo, então também se substituem. O Builder tira o alimento antigo quando você escolhe outro do mesmo grupo.',
        '{table:food}'],
      en: ['Each food applies an effect with a group tag (Gameplay.Food.*) and removes the previous effect of the same group. So only 1 food per group counts: eating another one of the same group swaps the effect. Cigar and Incense share the same smoking effect, so they replace each other too. The Build Maker removes the old food when you pick another of the same group.',
        '{table:food}']
    }
  },
  {
    id: 'maestria', tag: 'ok',
    title: { pt: 'Maestria de armas e máscara', en: 'Weapon mastery and mask' },
    body: {
      pt: ['As habilidades de maestria são golpes e estados ativos (GameplayAbilities), não bônus fixos de atributo; por isso o Builder mostra o efeito em texto e não soma na ficha.',
        'A máscara tem atributos próprios (energia, recuperação, consumo, limite de cristal e dissuasão) e um efeito de Mimetismo; ela não soma ATQ, DEF ou PV direto.'],
      en: ['Mastery skills are active moves and states (GameplayAbilities), not fixed attribute bonuses; that is why the Build Maker shows their effect as text and does not add them to the sheet.',
        'The mask has its own attributes (energy, recovery, consumption, crystal limit and deterrence) and a Mimicry effect; it does not add ATK, DEF or HP directly.']
    }
  },
  {
    id: 'outros', tag: 'ok',
    title: { pt: 'Velocidade de ataque, carga e vigor', en: 'Attack speed, load and stamina' },
    body: {
      pt: ['Velocidade de Ataque e Velocidade de Movimento são porcentagens que somam (ex.: Mestre das Armas +10% e conjunto Misterioso +20% = +30%). Carga Máxima (base 100), Vigor Máximo (base 200) e Resiliência Máxima (base 100) recebem bônus fixos que somam no valor base.'],
      en: ['Attack Speed and Movement Speed are percentages that add up (e.g. Weapon Master +10% and Mysterious set +20% = +30%). Max Load (base 100), Max Stamina (base 200) and Max Resilience (base 100) get flat bonuses that add to the base value.']
    }
  }
];

export async function initCalcPage(root) {
  const box = root.querySelector('#calc-content');
  const toc = root.querySelector('#calc-toc');
  let calc; let meta; let foods;
  try {
    [calc, meta, foods] = await Promise.all([loadData('calc'), loadData('meta'), loadIndex('foods')]);
  } catch (e) {
    box.innerHTML = `<div class="items-error">${esc(e.message)}</div>`;
    return;
  }
  const lang = getLang() === 'en' ? 'en' : 'pt';
  const L = (o) => (o ? o[lang] || o.pt : '');
  const attrName = (k) => L(meta.attrs?.[k]) || L(PRIMARY[k]) || k;
  const pctAttr = (k) => Boolean(meta.attrs?.[k]?.pct);

  const tables = {
    base: () => `<table class="guide-table calc-table"><tbody>${Object.entries(calc.base || {}).map(([k, v]) =>
      `<tr><th>${esc(attrName(k))}</th><td>${esc(pctAttr(k) ? `${fmtNum(v * 100, 0)}%` : fmtNum(v, v % 1 ? 2 : 0))}</td></tr>`).join('')}</tbody></table>`,
    quality: () => {
      // nome oficial + cor (o jogo repete "Excelente" em dois níveis; a cor diferencia)
      return `<table class="guide-table calc-table"><thead><tr><th>${lang === 'en' ? 'Items' : 'Itens'}</th>${[1, 2, 3, 4, 5, 6].map((q) => `<th>${rarityIcon(meta, q)} ${esc(rarityName(meta, q))}</th>`).join('')}</tr></thead>
        <tbody>${(calc.qtables || []).map((t) => `<tr><td>${esc(t.n)}</td>${t.q.map((v) => `<td>×${esc(fmtNum(v, 2))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    },
    food: () => `<table class="guide-table calc-table"><tbody>${Object.entries(calc.foodGroups || {}).map(([g, ids]) =>
      `<tr><th>${esc(L(GROUP_NAME[g]) || g)}</th><td>${esc(ids.map((id) => L({ pt: foods.get(id)?.name_pt, en: foods.get(id)?.name_en })).filter(Boolean).join(', '))}</td></tr>`).join('')}</tbody></table>`
  };

  const para = (p) => {
    const m = p.match(/^\{table:(\w+)\}$/);
    // tabela larga rola de lado no celular, sem empurrar a página
    if (m) return tables[m[1]] ? `<div class="calc-table-wrap">${tables[m[1]]()}</div>` : '';
    return p.startsWith('<code') ? `<p>${p}</p>` : `<p>${p}</p>`;
  };

  toc.innerHTML = SECTIONS.map((s) => `<a class="guide-chip" href="#calc-${s.id}" data-calc-jump="${s.id}">${esc(L(s.title))}</a>`).join('');
  box.innerHTML = SECTIONS.map((s) => `
    <section class="guide-tool calc-section" id="calc-${s.id}">
      <header class="calc-head"><h2>${esc(L(s.title))}</h2>${s.tag ? `<span class="calc-tag calc-tag-${s.tag}">${esc(L(TAG[s.tag]))}</span>` : ''}</header>
      ${(s.body[lang] || s.body.pt).map(para).join('')}
    </section>`).join('');
  // os links do índice rolam até a seção sem trocar a página (o site usa # para as páginas)
  toc.addEventListener('click', (e) => {
    const a = e.target.closest('[data-calc-jump]');
    if (!a) return;
    e.preventDefault();
    e.stopPropagation();
    root.querySelector(`#calc-${a.dataset.calcJump}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}
