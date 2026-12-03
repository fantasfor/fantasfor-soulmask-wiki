# -*- coding: utf-8 -*-
"""
Compara os dados do site antes e depois de uma atualização do jogo e prepara as notas de atualização.

Uso:
  1. Rode o build normal (python tools/build_data.py); no fim ele chama este script sozinho.
     (ou rode só: python tools/compare_game_update.py)
  2. Abra tools/snapshots/update-report.md (lista completa do que mudou) e
     tools/snapshots/update-draft.json (rascunho das linhas added/changed/fixed em PT e EN).
  3. Revise e copie as linhas que quiser para a versão do topo de assets/data/updates.json (o script não grava lá).

Como funciona: guarda um "retrato" (tools/snapshots/game-data.json) dos itens, receitas, armaduras, armas, talentos,
criaturas e drops. Na próxima vez compara com o retrato anterior (vira game-data.prev.json) e lista o que entrou,
saiu ou mudou de valor. Na primeira vez só cria o retrato (não há com o que comparar).
"""
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(HERE, "..", "assets", "data")
SNAP_DIR = os.path.join(HERE, "snapshots")
SNAP = os.path.join(SNAP_DIR, "game-data.json")
PREV = os.path.join(SNAP_DIR, "game-data.prev.json")
REPORT = os.path.join(SNAP_DIR, "update-report.md")
DRAFT = os.path.join(SNAP_DIR, "update-draft.json")
EXAMPLES = 6      # nomes citados por linha do rascunho

# nome de cada grupo nas notas (PT, EN)
GROUPS = {
    "items": ("itens", "items"),
    "recipes": ("receitas", "recipes"),
    "armor": ("peças de armadura", "armor pieces"),
    "weapons": ("armas", "weapons"),
    "talents": ("talentos", "talents"),
    "creatures": ("criaturas", "creatures"),
    "drops": ("itens com drops alterados", "items with changed drops"),
}


def _load(name):
    with open(os.path.join(DATA_DIR, name), encoding="utf-8") as f:
        d = json.load(f)
    return d if isinstance(d, list) else list(d.values()) if name != "sources.json" else d


def _stats(lst):
    return ";".join(f'{s["a"]}:{s["op"]}:{round(s["v"], 4)}' for s in lst or [])


def take_snapshot():
    """Retrato compacto: id -> {nome PT/EN e os campos que importam para comparar}."""
    items = _load("items.json")
    names = {i["id"]: (i.get("name_pt") or i["id"], i.get("name_en") or i.get("name_pt") or i["id"]) for i in items}
    snap = {"date": time.strftime("%Y-%m-%d %H:%M"), "items": {}, "recipes": {}, "armor": {}, "weapons": {},
            "talents": {}, "creatures": {}, "drops": {}}
    for i in items:
        snap["items"][i["id"]] = {"pt": names[i["id"]][0], "en": names[i["id"]][1], "cat": i.get("cat"),
                                  "peso": i.get("weight"), "durabilidade": i.get("durability"),
                                  "qualidade": i.get("quality"), "pilha": i.get("stack")}
    for r in _load("recipes.json"):
        nm = names.get(r["item"], (r.get("name_pt") or r["item"], r.get("name_en") or r["item"]))
        snap["recipes"][r["id"]] = {"pt": nm[0], "en": nm[1], "item": r["item"],
                                    "ingredientes": "|".join(f'{"/".join(g["ids"])}x{g["n"]}' for g in r.get("ing") or []),
                                    "tempo": r.get("time"), "nivel": r.get("level")}
    pieces = _load("armor-pieces.json")
    for p in pieces:
        snap["armor"][p["id"]] = {"pt": p.get("name_pt") or p["id"], "en": p.get("name_en") or p["id"],
                                  "atributos": _stats(p.get("stats")), "qualidade_x": p.get("qmul"), "conjunto": p.get("set")}
    for w in _load("weapons.json"):
        snap["weapons"][w["id"]] = {"pt": w.get("name_pt") or w["id"], "en": w.get("name_en") or w["id"],
                                    "atributos": _stats(w.get("stats")), "qualidade_x": w.get("qmul")}
    for x in _load("talents.json"):
        lv = (x.get("levels") or [{}])[-1]
        snap["talents"][x["id"]] = {"pt": x.get("name_pt"), "en": x.get("name_en"), "tipo": x.get("type"),
                                    "efeito": lv.get("desc_pt") or x.get("desc_pt")}
    for c in _load("creatures.json"):
        base = (c.get("stats") or {}).get("base") or {}
        snap["creatures"][c["id"]] = {"pt": c.get("name_pt"), "en": c.get("name_en"),
                                      "atributos": ";".join(f"{k}:{round(v, 3)}" for k, v in sorted(base.items()))}
    for iid, lst in _load("sources.json").items():
        nm = names.get(iid, (iid, iid))
        snap["drops"][iid] = {"pt": nm[0], "en": nm[1],
                              "fontes": "|".join(sorted(f'{s.get("t")}:{(s.get("n") or {}).get("pt") if isinstance(s.get("n"), dict) else s.get("id")}:{s.get("c")}' for s in lst))}
    return snap


def diff(prev, cur):
    out = {}
    for g in GROUPS:
        a, b = prev.get(g, {}), cur.get(g, {})
        added = [k for k in b if k not in a]
        removed = [k for k in a if k not in b]
        changed = []
        for k in b:
            if k in a:
                fields = [(f, a[k].get(f), b[k].get(f)) for f in b[k] if f not in ("pt", "en") and a[k].get(f) != b[k].get(f)]
                if fields:
                    changed.append((k, fields))
        out[g] = {"added": added, "removed": removed, "changed": changed}
    return out


def _names(snap_group, ids, lang):
    names = [snap_group[i][lang] or i for i in ids[:EXAMPLES]]
    more = len(ids) - len(names)
    return ", ".join(names) + (f" (+{more})" if more > 0 else "")


def draft_lines(d, prev, cur):
    """Rascunho das notas: novidades em added, valores e remoções em changed (fixed fica para o usuário)."""
    lines = {"pt": {"added": [], "changed": [], "fixed": []}, "en": {"added": [], "changed": [], "fixed": []}}
    for g, (pt, en) in GROUPS.items():
        x = d[g]
        if x["added"] and g != "drops":
            lines["pt"]["added"].append(f"Atualização do jogo: {len(x['added'])} {pt} novos: {_names(cur[g], x['added'], 'pt')}")
            lines["en"]["added"].append(f"Game update: {len(x['added'])} new {en}: {_names(cur[g], x['added'], 'en')}")
        if x["changed"]:
            ids = [k for k, _ in x["changed"]]
            lines["pt"]["changed"].append(f"Atualização do jogo: {pt} com valores alterados ({len(ids)}): {_names(cur[g], ids, 'pt')}")
            lines["en"]["changed"].append(f"Game update: {en} with changed values ({len(ids)}): {_names(cur[g], ids, 'en')}")
        if x["removed"] and g != "drops":
            lines["pt"]["changed"].append(f"Atualização do jogo: {len(x['removed'])} {pt} saíram do jogo: {_names(prev[g], x['removed'], 'pt')}")
            lines["en"]["changed"].append(f"Game update: {len(x['removed'])} {en} were removed from the game: {_names(prev[g], x['removed'], 'en')}")
    return lines


def report(d, prev, cur):
    md = [f"# O que mudou nos dados do jogo", "", f"Retrato anterior: {prev.get('date')} | atual: {cur.get('date')}", ""]
    total = 0
    for g, (pt, _en) in GROUPS.items():
        x = d[g]
        n = len(x["added"]) + len(x["removed"]) + len(x["changed"])
        total += n
        if not n:
            continue
        md += [f"## {pt.capitalize()}", ""]
        if x["added"]:
            md.append(f"**Novos ({len(x['added'])}):** " + ", ".join(f"{cur[g][k]['pt']} (`{k}`)" for k in x["added"]))
            md.append("")
        if x["removed"]:
            md.append(f"**Removidos ({len(x['removed'])}):** " + ", ".join(f"{prev[g][k]['pt']} (`{k}`)" for k in x["removed"]))
            md.append("")
        if x["changed"]:
            md.append(f"**Alterados ({len(x['changed'])}):**")
            for k, fields in x["changed"]:
                md.append(f"- {cur[g][k]['pt']} (`{k}`): " + "; ".join(f"{f}: {o} → {nv}" for f, o, nv in fields))
            md.append("")
    if not total:
        md.append("Nada mudou desde o retrato anterior.")
    return "\n".join(md), total


def main(data_dir=None):
    global DATA_DIR
    if data_dir:
        DATA_DIR = data_dir
    os.makedirs(SNAP_DIR, exist_ok=True)
    cur = take_snapshot()
    if not os.path.exists(SNAP):
        with open(SNAP, "w", encoding="utf-8") as f:
            json.dump(cur, f, ensure_ascii=False)
        print("compare_game_update: primeiro retrato criado (na próxima atualização do jogo ele compara).")
        return
    with open(SNAP, encoding="utf-8") as f:
        prev = json.load(f)
    d = diff(prev, cur)
    md, total = report(d, prev, cur)
    with open(REPORT, "w", encoding="utf-8") as f:
        f.write(md)
    with open(DRAFT, "w", encoding="utf-8") as f:
        json.dump(draft_lines(d, prev, cur), f, ensure_ascii=False, indent=2)
    # o retrato atual vira a base da próxima comparação; o anterior fica guardado
    if total:
        os.replace(SNAP, PREV)
        with open(SNAP, "w", encoding="utf-8") as f:
            json.dump(cur, f, ensure_ascii=False)
    print(f"compare_game_update: {total} mudanças; veja tools/snapshots/update-report.md e update-draft.json")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else None)
