# -*- coding: utf-8 -*-
"""
Dados de cálculo usados pelo Builder Maker e pela página "Base de cálculos" (tudo lido dos arquivos do jogo).
Roda no fim do build_data.py (patch(DATA_DIR)) e também sozinho:  python tools/builder_calc.py

Acrescenta aos JSON do site:
  armor-pieces.json / weapons.json  stats[].nq = True  -> atributo fixo (DefaultZhuangBeiProp): a qualidade NÃO multiplica.
                                    Os demais vêm de pacotes (PropPackID -> DT_ZhuangBeiPropTable), que têm a tabela
                                    de qualidade PinZhiJiaCheng (qmul).
  armor-pieces.json                 inh = [ids]  -> peças que a receita consome e cujos atributos a peça herda
                                    ("herda e melhora os atributos do material do equipamento").
  foods.json                        grp = grupo de efeito: comer outro do mesmo grupo substitui o anterior
                                    (etiquetas Gameplay.Food.* com RemoveGameplayEffectsWithTags, ou o mesmo GE com
                                    imunidade de aplicação, caso do Charuto/Incenso).
  talents.json                      fx = efeitos numéricos do nível máximo (DT_GiftZongBiao):
                                    AttrInc -> atributo; ChangTaiXiaoGuo -> modificadores do GE permanente;
                                    <Arma>DamageInc -> dano com aquela arma (cond = tipo da arma);
                                    DamageIncWithTiaoJian -> Aumento de Dano condicional (cond = "cond").
  calc.json                         atributos base do personagem (DT_Attr_ManRen_1), tabelas de qualidade e grupos
                                    de alimentos, para a página Base de cálculos.
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from uasset import Package  # noqa: E402

DATA_DIR = os.path.join(HERE, "..", "assets", "data")

# ENaturalGiftEffect::<Arma>DamageInc -> tipo de arma do site
WEAPON_EFFECT = {"DaoDamageInc": "dao", "ShuangDaoDamageInc": "shuangdao", "MaoDamageInc": "mao", "ChuiDamageInc": "chui",
                 "QuanTaoDamageInc": "quantao", "GongDamageInc": "gong", "JianDamageInc": "jian", "BianDamageInc": "bian",
                 "DunDamageInc": "dun"}
# grupo do alimento pela etiqueta do jogo
FOOD_TAG_GROUP = {"Gameplay.Food.StapleFood": "staple", "Gameplay.Food.Drinks": "drink", "Gameplay.Food.Meat": "meat",
                  "Gameplay.Food.Fruit": "veg", "Gameplay.Food.Hobby": "hobby"}


def _tail(v):
    return (str(v) if v is not None else "").split("::")[-1]


def _load(name):
    p = os.path.join(DATA_DIR, name)
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def _dump(name, data):
    with open(os.path.join(DATA_DIR, name), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))


def _class_paths():
    rows = Package.open("/Game/Blueprints/ZiYuanGuanLi/DT_AllDaoJu").datatable_rows() or {}
    out = {}
    for r in rows.values():
        cls = r.get("DaoJuClass")
        if cls:
            out[re.sub(r"_C$", "", cls.split(".")[-1])] = cls
    return out


_cdo = {}


def _cdo_of(path):
    key = path.split(".")[0]
    if key not in _cdo:
        pk = Package.open(key)
        _cdo[key] = (pk.cdo() if pk else None) or {}
    return _cdo[key]


def _tags(v):
    return (v.get("CombinedTags") or v.get("Added") or []) if isinstance(v, dict) else []


def _mark_fixed(items, classes):
    """stats[].nq: atributos de DefaultZhuangBeiProp (sem tabela de qualidade)."""
    n = 0
    for it in items:
        cls = classes.get(it["id"])
        if not cls or not it.get("stats"):
            continue
        fixed = [((s.get("ShuXing") or {}).get("AttributeName"), round(s.get("ShuXingValue") or 0, 4))
                 for s in _cdo_of(cls).get("DefaultZhuangBeiProp") or []]
        for st in it["stats"]:
            st.pop("nq", None)
            if (st["a"], round(st["v"], 4)) in fixed:
                st["nq"] = True
                fixed.remove((st["a"], round(st["v"], 4)))
                n += 1
    return n


def _inherit(pieces, recipes):
    """inh: peças consumidas na receita (o 1º ingrediente que é equipamento do mesmo espaço)."""
    by_id = {p["id"]: p for p in pieces}
    n = 0
    for p in pieces:
        p.pop("inh", None)
    for r in recipes:
        p = by_id.get(r["item"])
        if not p or not r.get("ing"):
            continue
        for g in r["ing"]:
            src = [i for i in g["ids"] if i in by_id and by_id[i].get("slot") == p.get("slot") and i != p["id"]]
            if src:
                p["inh"] = sorted(set(p.get("inh", [])) | set(src))
                n += 1
                break
    return n


def _food_groups(foods, classes):
    n = 0
    for f in foods:
        f.pop("grp", None)
        cls = classes.get(f["id"])
        if not cls:
            continue
        grp = None
        for g in _cdo_of(cls).get("UserGEList") or []:
            gc = _cdo_of(g)
            for t in _tags(gc.get("InheritableOwnedTagsContainer")):
                if t in FOOD_TAG_GROUP and t in _tags(gc.get("RemoveGameplayEffectsWithTags")):
                    grp = grp or FOOD_TAG_GROUP[t]
            # mesmo GE com imunidade de aplicação (ex.: fumar Charuto ou Incenso): um substitui o outro
            if not grp and gc.get("GrantedApplicationImmunityQuery"):
                grp = "ge:" + g.split(".")[-1].replace("_C", "")
        if grp:
            f["grp"] = grp
            n += 1
    return n


def _talent_fx(talents):
    rows = Package.open("/Game/Blueprints/DataTable/NaturalGift/DT_GiftZongBiao").datatable_rows() or {}
    n = 0
    for x in talents:
        x.pop("fx", None)
        if not x.get("levels"):
            continue
        r = rows.get(str(x["levels"][-1]["id"]))
        if not r:
            continue
        eff = _tail(r.get("NGEffect"))
        val = r.get("NGEffectVal") or 0
        fx = []
        if eff == "AttrInc" and val and _tail(r.get("NGEffectAttrType")) not in ("", "None"):
            fx.append({"a": _tail(r.get("NGEffectAttrType")), "v": round(val, 4), "op": "add"})
        elif eff in WEAPON_EFFECT and val:
            fx.append({"a": "DamageInc", "v": round(val, 4), "op": "add", "cond": WEAPON_EFFECT[eff]})
        elif eff == "DamageIncWithTiaoJian" and val:
            fx.append({"a": "DamageInc", "v": round(val, 4), "op": "add", "cond": "cond"})
        elif eff == "ChangTaiXiaoGuo":
            for g in r.get("NGGEClassList") or []:
                gc = _cdo_of(g)
                if _tail(gc.get("DurationPolicy")) != "Infinite":
                    continue
                for m in gc.get("Modifiers") or []:
                    a = (m.get("Attribute") or {}).get("AttributeName")
                    v = ((m.get("ModifierMagnitude") or {}).get("ScalableFloatMagnitude") or {}).get("Value")
                    op = _tail(m.get("ModifierOp"))
                    if not a or not v:
                        continue
                    if op.startswith("Multipl"):
                        if abs(v - 1) > 1e-9:
                            fx.append({"a": a, "v": round(v - 1, 4), "op": "mul"})
                    elif op == "Additive":
                        fx.append({"a": a, "v": round(v, 4), "op": "add"})
        if fx:
            x["fx"] = fx
            n += 1
    return n


def _calc_json(pieces, weapons, foods):
    base_rows = Package.open("/Game/Blueprints/DataTable/AttrMetaData/DT_Attr_ManRen_1").datatable_rows() or {}
    keys = ["MaxHealth", "Attack", "Defense", "MaxTiLi", "TiLiRecover", "HealthRecover", "MaxFuZhong", "Crit",
            "MaxTenacity", "MaxFood", "MaxWater", "MaxHuXi", "SpeedRate", "LiLiang", "MinJie", "ZhiHui", "TiZhi", "NaiLi"]
    base = {}
    for k, v in base_rows.items():
        a = k.split(".")[-1]
        if a in keys:
            base[a] = v.get("BaseValue")
    qtables = {}
    for it in list(pieces) + list(weapons):
        q = it.get("qmul")
        if q:
            qtables.setdefault(",".join(str(x) for x in q), {"q": q, "n": 0})["n"] += 1
    groups = {}
    for f in foods:
        if f.get("grp"):
            groups.setdefault(f["grp"], []).append(f["id"])
    return {"base": {k: base[k] for k in keys if k in base},
            "qtables": sorted(qtables.values(), key=lambda t: -t["n"]),
            "foodGroups": groups}


def patch(data_dir=DATA_DIR):
    global DATA_DIR
    DATA_DIR = data_dir
    classes = _class_paths()
    pieces_raw = _load("armor-pieces.json")
    pieces = pieces_raw if isinstance(pieces_raw, list) else list(pieces_raw.values())
    weapons = _load("weapons.json")
    foods = _load("foods.json")
    talents = _load("talents.json")
    recipes = _load("recipes.json")
    a = _mark_fixed(pieces, classes) + _mark_fixed(weapons, classes)
    b = _inherit(pieces, recipes)
    c = _food_groups(foods, classes)
    d = _talent_fx(talents)
    _dump("armor-pieces.json", pieces_raw)
    _dump("weapons.json", weapons)
    _dump("foods.json", foods)
    _dump("talents.json", talents)
    _dump("calc.json", _calc_json(pieces, weapons, foods))
    print(f"builder_calc: {a} atributos fixos, {b} peças com herança, {c} alimentos com grupo, {d} talentos com efeito")


if __name__ == "__main__":
    patch()
