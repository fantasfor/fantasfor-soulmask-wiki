"""Índice da busca geral da barra lateral (assets/data/search-index.json) e números da página inicial
(assets/data/stats.json).

Lê os JSON já gerados (itens, criaturas, máscaras, talentos, conquistas, comandos) e grava uma lista compacta,
carregada pelo site só quando a pessoa começa a digitar. Rodar depois de build_data / build_journey:
    python tools/build_search.py

Linha: [tipo, destino, nome_pt, nome_en, ícone, palavras extras]
  tipo     i=item  r=item com receita  c=criatura  b=chefe/líder  m=máscara  t=talento  a=conquista  k=comando
  destino  o que vem depois do '#' no endereço (ex.: itens?item=<id>)
  ícone    caminho sem "assets/img/" e sem ".webp" (economiza espaço)
As páginas do menu não entram aqui: o site monta a partir da barra lateral, no idioma atual.
"""
import json
import os
from urllib.parse import quote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "assets", "data")


def load(name):
    with open(os.path.join(DATA, name + ".json"), encoding="utf-8-sig") as f:
        return json.load(f)


def short_icon(p):
    if not p:
        return ""
    if p.startswith("assets/img/"):
        p = p[len("assets/img/"):]
    return p[:-5] if p.endswith(".webp") else p


def q(s):
    return quote(s or "", safe="")


def main():
    rows = []
    masks = load("masks")
    mask_ids = {m["id"] for m in masks}
    for it in load("items"):
        if it["id"] in mask_ids:
            continue
        rows.append(["r" if it.get("recipes") else "i", "itens?item=" + q(it["id"]), it.get("name_pt") or "",
                     it.get("name_en") or "", short_icon(it.get("icon")), ""])
    for m in masks:
        rows.append(["m", "mascaras?id=" + q(m["id"]), m.get("name_pt") or "", m.get("name_en") or "",
                     short_icon(m.get("icon")), ""])
    for c in load("creatures"):
        if c.get("rank"):
            tgt = "chefes?g=%s&q=%s" % (q(c.get("group") or ""), q(c.get("name_pt")))
            rows.append(["b", tgt, c.get("name_pt") or "", c.get("name_en") or "", short_icon(c.get("photo")), ""])
        else:
            rows.append(["c", "criaturas?id=" + q(c["id"]), c.get("name_pt") or "", c.get("name_en") or "",
                         short_icon(c.get("photo")), ""])
    for tl in load("talents"):
        rows.append(["t", "talentos?q=" + q(tl.get("name_pt")), tl.get("name_pt") or "", tl.get("name_en") or "",
                     short_icon(tl.get("icon")), ""])
    for a in load("achievements")["list"]:
        rows.append(["a", "conquistas?id=" + q(a["id"]), a.get("name_pt") or "", a.get("name_en") or "",
                     short_icon(a.get("icon")), ""])
    cmds = load("commands")
    cmds = cmds if isinstance(cmds, list) else (cmds.get("list") or cmds.get("commands") or [])
    for k in cmds:
        if not k.get("c"):
            continue
        rows.append(["k", "comandos?q=" + q(k["c"]), "gm " + k["c"], "gm " + k["c"], "", k.get("k") or ""])
    out = os.path.join(DATA, "search-index.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, separators=(",", ":"))
    print("search-index.json: %d linhas, %.0f KB" % (len(rows), os.path.getsize(out) / 1024))

    # números da página inicial (stats.json): contados dos dados do site, nunca escritos à mão
    creatures = load("creatures")
    stats = {
        "items": len(load("items")),
        "recipes": len(load("recipes")),
        "creatures": sum(1 for c in creatures if not c.get("rank")),
        "bosses": sum(1 for c in creatures if c.get("rank")),
        "talents": len(load("talents")),
    }
    with open(os.path.join(DATA, "stats.json"), "w", encoding="utf-8") as f:
        json.dump(stats, f, ensure_ascii=False, separators=(",", ":"))
    print("stats.json:", stats)


if __name__ == "__main__":
    main()
