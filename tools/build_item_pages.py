"""Páginas de entrada de itens para o Google: item/<id>.html (chamado por tools/build_seo.py).

Por que assim:
- O site é uma página só (os endereços com # não são indexados pelo Google). Cada item ganha então um arquivo
  HTML de verdade, com título, descrição, imagem e texto próprios (nome, descrição, receita e onde conseguir).
- O arquivo é leve (~3 KB, sem copiar o index.html do site) e tem o botão "Abrir na wiki", que leva ao item com
  a janela já aberta (#itens?item=<id>). Não há redirecionamento automático: o Google vê o mesmo que a pessoa.
- Só os itens mais procurados entram (armas, máscaras, armaduras boas, comidas, remédios, cristais, ferramentas,
  minérios e processados), para não inflar o site: algumas centenas de arquivos, ~1–2 MB no total.
"""
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'item'
CATS = {'weapon', 'mask', 'food', 'medicine', 'mod', 'tool', 'processed', 'mineral', 'mask_module'}
CAT_PT = {'weapon': 'Arma', 'mask': 'Máscara', 'food': 'Alimento', 'medicine': 'Remédio', 'mod': 'Cristal vermelho',
          'tool': 'Ferramenta', 'processed': 'Material processado', 'mineral': 'Minério', 'mask_module': 'Módulo de máscara',
          'armor': 'Armadura'}


def load(name):
    return json.loads((ROOT / 'assets' / 'data' / f'{name}.json').read_text(encoding='utf-8-sig'))


def wanted(it):
    if not it.get('name_pt') or not it.get('icon'):
        return False
    if 'Desgastad' in it['name_pt'] or 'Worn' in (it.get('name_en') or ''):
        return False
    if it.get('cat') in CATS:
        return True
    return it.get('cat') == 'armor' and (it.get('quality') or 0) >= 4


def first_sentence(s, n=150):
    s = re.sub(r'\s+', ' ', (s or '').strip())
    if len(s) <= n:
        return s
    cut = s[:n].rsplit(' ', 1)[0]
    return cut.rstrip(',.;:') + '…'


def build(site_url, site_name, verify=''):
    items = load('items')
    by_id = {x['id']: x for x in items}
    recipes = load('recipes')
    try:
        sources = load('sources')
    except Exception:
        sources = {}
    own = {}
    for r in recipes:
        own.setdefault(r['item'], []).append(r)
    OUT.mkdir(exist_ok=True)
    keep = set()
    urls = []
    e = lambda s: html.escape(str(s or ''), quote=True)  # noqa: E731
    for it in items:
        if not wanted(it):
            continue
        iid = it['id']
        fname = re.sub(r'[^A-Za-z0-9_-]', '_', iid) + '.html'
        keep.add(fname)
        url = f'{site_url}item/{fname}'
        cat = CAT_PT.get(it.get('cat'), 'Item')
        rec = own.get(iid, [])
        ing = []
        if rec:
            for g in rec[0].get('ing') or []:
                names = [by_id[x]['name_pt'] for x in g.get('ids') or [] if x in by_id]
                if names:
                    ing.append(f"{' ou '.join(names)} ×{g.get('n', 1)}")
        n_src = len(sources.get(iid) or [])
        title = f"{it['name_pt']} ({it.get('name_en') or cat}) — Soulmask | Fantasfor Wiki"
        bits = [first_sentence(it.get('desc_pt'), 110)]
        if ing:
            bits.append('Receita: ' + ', '.join(ing[:4]) + '.')
        elif n_src:
            bits.append(f'Onde conseguir: {n_src} lugares no mapa.')
        desc = first_sentence(f"{cat} de Soulmask. " + ' '.join(b for b in bits if b), 155)
        icon = site_url + it['icon']
        open_url = f"../#itens?item={iid}"
        ld = json.dumps({'@context': 'https://schema.org', '@graph': [
            {'@type': 'WebPage', '@id': url + '#webpage', 'url': url, 'name': title, 'description': desc,
             'inLanguage': 'pt-BR', 'isPartOf': {'@type': 'WebSite', 'name': site_name, 'url': site_url},
             'primaryImageOfPage': {'@type': 'ImageObject', 'url': icon}},
            {'@type': 'BreadcrumbList', 'itemListElement': [
                {'@type': 'ListItem', 'position': 1, 'name': site_name, 'item': site_url},
                {'@type': 'ListItem', 'position': 2, 'name': 'Itens e Receitas', 'item': site_url + 'itens.html'},
                {'@type': 'ListItem', 'position': 3, 'name': it['name_pt'], 'item': url}]}]},
            ensure_ascii=False).replace('</', '<\\/')
        body_rec = ''.join(f'<li>{e(x)}</li>' for x in ing)
        page = f"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{e(url)}">
{f'<meta name="google-site-verification" content="{e(verify)}">' if verify else ''}
<meta property="og:site_name" content="{e(site_name)}">
<meta property="og:title" content="{e(it['name_pt'])} — Soulmask">
<meta property="og:description" content="{e(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="{e(url)}">
<meta property="og:image" content="{e(icon)}">
<meta name="twitter:card" content="summary">
<link rel="icon" type="image/png" sizes="32x32" href="../assets/img/favicon-32.png"><link rel="icon" type="image/png" sizes="192x192" href="../assets/img/favicon-192.png"><link rel="apple-touch-icon" href="../assets/img/favicon-180.png">
<script type="application/ld+json">{ld}</script>
<style>
body{{margin:0;background:#0b0a09;color:#f3efe8;font:16px/1.55 Spectral,Georgia,serif}}
main{{max-width:720px;margin:0 auto;padding:28px 16px}}
a{{color:#90d1ee}}
.top{{display:flex;gap:16px;align-items:center}}
.top img{{width:96px;height:96px;object-fit:contain;background:#191a1a;border:1px solid #3a3d40}}
h1{{margin:0;font:700 1.6rem Cinzel,Georgia,serif}}
small{{color:#b6a993}}
.btn{{display:inline-block;margin:18px 0;padding:10px 18px;border:1px solid #90d1ee;background:#191a1a;color:#f3efe8;text-decoration:none;font-weight:700}}
</style>
</head>
<body>
<main>
<p><small><a href="../">{e(site_name)}</a> › <a href="../itens.html">Itens e Receitas</a> › {e(it['name_pt'])}</small></p>
<div class="top"><img src="../{e(it['icon'])}" alt="" width="96" height="96"><div><h1>{e(it['name_pt'])}</h1><small>{e(it.get('name_en'))} · {e(cat)}</small></div></div>
<p>{e(it.get('desc_pt'))}</p>
{f'<h2>Receita</h2><ul>{body_rec}</ul>' if body_rec else ''}
{f'<p>Pode ser conseguido em {n_src} lugares do mapa (veja na wiki).</p>' if n_src else ''}
<a class="btn" href="{e(open_url)}">Abrir na wiki: receita completa, onde conseguir e mapa</a>
<p><small>{e(it.get('desc_en'))}</small></p>
</main>
</body>
</html>
"""
        (OUT / fname).write_text(page, encoding='utf-8', newline='\n')
        urls.append(url)
    # apaga páginas de itens que saíram da lista
    for f in OUT.glob('*.html'):
        if f.name not in keep:
            f.unlink()
    return urls
