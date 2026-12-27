"""Baixa e prepara os conjuntos prontos: Realista (Poly Haven, CC0, mais a parede de castelo do projeto) e KayKit Dungeon (CC0).
Uso: python ferramentas/preparar_conjuntos.py [modelos] [materiais] [kaykit]   (sem nada = todos)
Precisa de numpy e Pillow. Só baixa o que ainda não está em conjuntos/.cache."""
import json, struct, sys, io, os, socket, hashlib, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
if __name__ == "__main__": sys.modules["preparar_conjuntos"] = sys.modules["__main__"] # para pecas_montadas.py
_g = socket.getaddrinfo; socket.getaddrinfo = lambda *a, **k: [x for x in _g(*a, **k) if x[0] == socket.AF_INET] or _g(*a, **k)
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); C = RAIZ + "/conjuntos/"; CACHE = C + ".cache/"; os.makedirs(CACHE, exist_ok=True)
def baixa(u):
    p = CACHE + hashlib.sha1(u.encode()).hexdigest()
    if not os.path.exists(p):
        for t in range(3):
            try: b = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "blender-script"}), timeout=40).read(); break
            except Exception:
                if t == 2: raise
        open(p + ".tmp", "wb").write(b); os.replace(p + ".tmp", p)
    return open(p, "rb").read()
def arquivos(i): return json.loads(baixa("https://api.polyhaven.com/files/" + i))
def jpg(im, q=84): b = io.BytesIO(); im.convert("RGB").save(b, "JPEG", quality=q); return b.getvalue()
def tinge(im, c):
    """`c`: três fatores, ou uma função que recebe e devolve a imagem."""
    if callable(c): return c(im.convert("RGB"))
    return Image.fromarray(np.clip(np.asarray(im.convert("RGB"), np.float32) * np.array(c), 0, 255).astype(np.uint8)) if c else im

# id: nome, tipo, papel (peça simples que substitui), textura, e ajustes extras
MODELOS = {
 "wooden_table_02": ("Mesa", "movel", None, 1024, {}), "WoodenTable_01": ("Mesa longa", "movel", "mesa", 1024, {"_alto": .78}), "round_wooden_table_01": ("Mesa redonda", "movel", "mesa_redonda", 1024, {"_alto": .8}),
 "small_wooden_table_01": ("Escrivaninha", "movel", "escrivaninha", 512, {"_alto": .78}), "WoodenTable_02": ("Mesa de apoio", "movel", "mesinha", 512, {"_alto": .58}), "gothic_coffee_table": ("Mesa de centro gótica", "movel", None, 512, {}),
 "painted_wooden_chair_01": ("Cadeira", "movel", "cadeira", 512, {"_tinta": (.62, .42, .27), "apoio": .45}), "WoodenChair_01": ("Trono gótico", "movel", None, 512, {"apoio": .45, "_alto": 1.9}), "wooden_stool_01": ("Banquinho", "movel", None, 512, {}), "painted_wooden_bench": ("Banco", "movel", "banco", 512, {"apoio": .45}),
 "ArmChair_01": ("Poltrona", "movel", "poltrona", 512, {"apoio": .45}), "Sofa_01": ("Sofá", "movel", "sofa", 1024, {"apoio": .45}), "GothicBed_01": ("Cama gótica", "movel", "cama_casal", 1024, {"apoio": .6}),
 "GothicCabinet_01": ("Armário gótico", "movel", "armario", 1024, {"_alto": 2}), "GothicCommode_01": ("Cômoda gótica", "movel", None, 512, {}), "wooden_bookshelf_worn": ("Estante vazia", "movel", None, 1024, {}),
 "treasure_chest": ("Baú do tesouro", "movel", "bau", 1024, {}), "wine_barrel_01": ("Barril", "movel", "barril", 512, {}), "wooden_crate_01": ("Caixa de madeira", "movel", "caixote", 512, {}), "vintage_grandfather_clock_01": ("Relógio de pé", "movel", None, 512, {}),
 "lantern_chandelier_01": ("Lustre", "movel", "lustre", 512, {"eleva": 1.9, "luz": 8}), "stone_fire_pit": ("Fogueira de pedra", "movel", "fogueira", 512, {"luz": 9, "corLuz": "#ff9d4a", "apoio": 0}), "gothic_statue": ("Estátua", "movel", "estatua", 1024, {"_alto": 1.7}), "marble_bust_01": ("Busto de mármore", "pequeno", None, 512, {}),
 "potted_plant_02": ("Planta grande", "movel", "vaso", 1024, {"apoio": 0}),
 "hamburger_buns": ("Pães", "pequeno", "pao", 256, {}), "food_apple_01": ("Maçã", "pequeno", None, 256, {"_tri": 900}), "food_pears_asian_01": ("Peras", "pequeno", None, 256, {"_tri": 2500}), "yellow_onion": ("Cebola", "pequeno", None, 256, {"_tri": 1000}), "carrot_cake": ("Bolo", "pequeno", None, 512, {}),
 "ornate_medieval_dagger": ("Adaga", "pequeno", "adaga", 512, {"_deita": True}), "fish_knife": ("Faca", "pequeno", None, 256, {"_deita": True}), "wooden_spoon": ("Colher de pau", "pequeno", None, 256, {"_tri": 1500}), "wooden_cutting_board": ("Tábua de cortar", "pequeno", None, 256, {}), "brass_pan_01": ("Frigideira", "pequeno", None, 256, {}),
 "wooden_candlestick": ("Vela", "pequeno", "vela", 256, {"luz": 3.5}), "brass_candleholders": ("Castiçal", "pequeno", None, 512, {"luz": 6, "_maior": True, "_alto": .5}), "wooden_lantern_01": ("Lampião", "pequeno", "lampiao", 512, {"luz": 5, "_alto": .38}), "brass_goblets": ("Taça", "pequeno", "taca", 256, {"_maior": True, "_alto": .17}),
 "carved_wooden_plate": ("Prato de madeira", "pequeno", "prato", 256, {}), "wine_bottles_01": ("Garrafa", "pequeno", "garrafa", 512, {"_maior": True}), "wicker_basket_01": ("Cesto", "pequeno", None, 512, {"_tri": 23000}), "wooden_bowl_01": ("Tigela", "pequeno", None, 256, {}), "wooden_bucket_01": ("Balde", "pequeno", None, 256, {}),
 "ceramic_vase_01": ("Vaso de cerâmica", "pequeno", None, 256, {}), "brass_pot_01": ("Panela de latão", "pequeno", None, 256, {}), "mantel_clock_01": ("Relógio de mesa", "pequeno", None, 256, {}), "potted_plant_04": ("Planta", "pequeno", "plantinha", 512, {}), "book_encyclopedia_set_01": ("Fileira de livros", "pequeno", None, 512, {}),
}
TIPO = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NUM = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
def acessor(j, b, i):
    a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; t = np.dtype(TIPO[a["componentType"]]); n = NUM[a["type"]]; o = v.get("byteOffset", 0) + a.get("byteOffset", 0); s = v.get("byteStride", 0) or t.itemsize * n
    return np.ndarray((a["count"], n), t, b, o, (s, t.itemsize)).copy()
def matriz(n):
    if "matrix" in n: return np.array(n["matrix"], float).reshape(4, 4).T
    M = np.eye(4); x, y, z, w = n.get("rotation", (0, 0, 0, 1)); R = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]); M[:3, :3] = R * np.array(n.get("scale", (1, 1, 1))); M[:3, 3] = n.get("translation", (0, 0, 0)); return M
def simplifica(P, U, I, alvo):
    """Junta vértices próximos até caber em `alvo` triângulos. A posição é comum a toda a célula, para não abrir frestas."""
    if len(I) <= alvo: return P, U, I
    lo, hi = P.min(0), P.max(0); a, b = 0., float((hi - lo).max()) * 1.01
    for _ in range(22):
        c = (a + b) / 2; q = np.floor((P - lo) / c).astype(np.int64); k = np.unique(q, axis=0, return_inverse=True)[1].reshape(-1); T = k[I]; vivos = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 2] != T[:, 0])
        if vivos.sum() > alvo: a = c
        else: b = c; bom = (k, vivos)
    k, vivos = bom; n = k.max() + 1; cnt = np.bincount(k, minlength=n)[:, None]; M = np.stack([np.bincount(k, P[:, e], n) for e in range(3)], 1) / cnt
    kk = np.unique(np.concatenate([k[:, None], np.floor(U * 24).astype(np.int64)], 1), axis=0, return_index=True, return_inverse=True); g = kk[2].reshape(-1); return M[k[kk[1]]], U[kk[1]], g[I[vivos]]
def normais(P, I):
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); k = np.unique(np.round(P, 5), axis=0, return_inverse=True)[1].reshape(-1); N = np.zeros((k.max() + 1, 3))
    for e in range(3): np.add.at(N, k[I[:, e]], f)
    N = N[k]; return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
def bruta(i, lado, tinta=None, so=None, alvo=None, maior=False):
    """Lê um modelo da Poly Haven como lista de partes. `so`: nomes de nós que ficam; `alvo`: total de triângulos."""
    g = arquivos(i)["gltf"]["1k"]["gltf"]; inc = g["include"]; j = json.loads(baixa(g["url"])); b = baixa(inc[j["buffers"][0]["uri"]]["url"]); pecas, mats = [], {}
    def anda(n, M, topo):
        n = j["nodes"][n]; M = M @ matriz(n)
        if "mesh" in n and (not so or n.get("name") in so):
            for p in j["meshes"][n["mesh"]]["primitives"]:
                P = acessor(j, b, p["attributes"]["POSITION"]).astype(float) @ M[:3, :3].T + M[:3, 3]; N = acessor(j, b, p["attributes"]["NORMAL"]).astype(float) @ np.linalg.inv(M[:3, :3]); U = acessor(j, b, p["attributes"]["TEXCOORD_0"]).astype(float); I = acessor(j, b, p["indices"]).reshape(-1, 3).astype(np.int64); pecas.append([topo, P, N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12), U, I, p.get("material", 0)])
        for c in n.get("children", []): anda(c, M, topo)
    for n in j["scenes"][j.get("scene", 0)]["nodes"]: anda(n, np.eye(4), n)
    if maior: # arquivos com vários objetos lado a lado: fica o mais alto
        alt = {}
        for t, P, *_ in pecas: alt[t] = max(alt.get(t, 0), np.ptp(P[:, 1]))
        m = max(alt, key=alt.get); pecas = [p for p in pecas if p[0] == m]
    def mat(m):
        if m in mats: return mats[m]
        o = j["materials"][m]; pbr = o.get("pbrMetallicRoughness", {}); novo = {"pbrMetallicRoughness": {k: pbr[k] for k in ("baseColorFactor",) if k in pbr}, "doubleSided": o.get("doubleSided", False), **{k: o[k] for k in ("alphaMode", "alphaCutoff") if k in o}}; t = pbr.get("baseColorTexture"); d = None; alfa = False
        if t:
            im = Image.open(io.BytesIO(baixa(inc[j["images"][j["textures"][t["index"]]["source"]]["uri"]]["url"]))); alfa = im.mode in ("RGBA", "LA") and o.get("alphaMode", "OPAQUE") != "OPAQUE"; im = im.resize((lado, lado), Image.LANCZOS) if max(im.size) > lado else im
            if alfa: q = io.BytesIO(); im.save(q, "PNG"); d = q.getvalue()
            else: d = jpg(tinge(im, tinta))
        mats[m] = (novo, d, alfa); return mats[m]
    total = sum(len(p[4]) for p in pecas); r = []
    for _, P, N, U, I, m in pecas:
        if alvo and total > alvo * 1.3: n0 = len(I); P, U, I = simplifica(P, U, I, max(24 if alvo < 500 else 60, int(len(I) * alvo / total))); N = normais(P, I) if len(I) < n0 else N
        r.append((P, N, U, I, mat(m)))
    return r, total
def caixa(ps): t = np.concatenate([p[0] for p in ps]); return t.min(0), t.max(0)
def muda(ps, M=None, em=(0, 0, 0), e=1):
    """Gira ou escala (matriz 3x3 ou número) e desloca."""
    M = np.eye(3) * e if M is None else np.asarray(M, float) * e; inv = np.linalg.inv(M); s = np.sign(np.linalg.det(M)); r = []
    for P, N, U, I, m in ps: n = N @ inv; r.append((P @ M.T + np.array(em), n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12), U, I if s > 0 else I[:, ::-1], m))
    return r
def assenta(ps): a, b = caixa(ps); return muda(ps, em=(-(a[0] + b[0]) / 2, -a[1], -(a[2] + b[2]) / 2))
def grava_glb(nome, ps):
    bins, views, acc, prims, mats, imgs, vi, vm = [], [], [], [], [], [], {}, {}
    def poe(d, alvo_=None): o = sum(len(x) for x in bins); bins.append(d + b"\0" * (-len(d) % 4)); views.append({"buffer": 0, "byteOffset": o, "byteLength": len(d), **({"target": alvo_} if alvo_ else {})}); return len(views) - 1
    def ac(a, tipo, comp, alvo_, **e): acc.append({"bufferView": poe(a.tobytes(), alvo_), "componentType": comp, "count": len(a), "type": tipo, **e}); return len(acc) - 1
    junto = {}
    for P, N, U, I, (o, d, alfa) in ps: # partes de mesmo material viram uma só
        k = (json.dumps(o, sort_keys=True), hashlib.sha1(d).hexdigest() if d else ""); junto.setdefault(k, (o, d, alfa, []))[3].append((P, N, U, I))
    for (_, h), (o, d, alfa, l) in junto.items():
        o = json.loads(json.dumps(o))
        if d:
            if h not in vi: imgs.append({"bufferView": poe(d), "mimeType": "image/png" if alfa else "image/jpeg"}); vi[h] = len(imgs) - 1
            o.setdefault("pbrMetallicRoughness", {})["baseColorTexture"] = {"index": vi[h]}
            if "emissiveFactor" in o: o["emissiveTexture"] = {"index": vi[h]}
        mats.append(o); n = np.cumsum([0] + [len(q[0]) for q in l]); P, N, U = (np.concatenate([q[a] for q in l]).astype(np.float32) for a in range(3)); I = np.concatenate([q[3] + n[a] for a, q in enumerate(l)]).astype(np.uint32)
        prims.append({"attributes": {"POSITION": ac(P, "VEC3", 5126, 34962, min=P.min(0).tolist(), max=P.max(0).tolist()), "NORMAL": ac(N, "VEC3", 5126, 34962), "TEXCOORD_0": ac(U, "VEC2", 5126, 34962)}, "indices": ac(I.reshape(-1), "SCALAR", 5125, 34963), "material": len(mats) - 1})
    bin_ = b"".join(bins); J = {"asset": {"version": "2.0", "copyright": "Poly Haven, CC0"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0}], "meshes": [{"primitives": prims}], "materials": mats, "accessors": acc, "bufferViews": views, "buffers": [{"byteLength": len(bin_)}]}
    if imgs: J.update(textures=[{"source": n} for n in range(len(imgs))], images=imgs)
    J = json.dumps(J, separators=(",", ":")).encode(); J += b" " * (-len(J) % 4); glb = struct.pack("<4sII", b"glTF", 2, 28 + len(J) + len(bin_)) + struct.pack("<I4s", len(J), b"JSON") + J + struct.pack("<I4s", len(bin_), b"BIN\0") + bin_
    open(C + f"Realista/{nome}.glb", "wb").write(glb); a, b = caixa(ps); t = b - a; return f"{t[0]:.2f} x {t[2]:.2f} x {t[1]:.2f} m, {sum(len(p[3]) for p in ps)} tri, {len(glb)//1024} KB"
DEITA = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]
def ficha(nome, grupo, papel, extra): return {"nome": nome, "grupo": grupo, "escala": 1, **({"papel": papel} if papel else {}), **{a: v for a, v in extra.items() if a[0] != "_"}}
def modelo(i):
    nome, grupo, papel, lado, extra = MODELOS[i]; ps, total = bruta(i, lado, extra.get("_tinta"), alvo=extra.get("_tri", 9000 if grupo == "movel" else 4000), maior=extra.get("_maior", False))
    if extra.get("_deita"): ps = muda(ps, DEITA)
    if "_alto" in extra: a, b = caixa(ps); ps = muda(ps, e=extra["_alto"] / (b - a)[1])
    return i, ficha(nome, grupo, papel, extra), f"{grava_glb(i, assenta(ps))} (eram {total})"

# id: nome, usos, papel, origem, metros por repetição, tinta
MATERIAIS = [
 ("tabuas", "Tábuas", ["piso"], "madeira", "wood_floor_worn", 2, (.86, .78, .7)), ("tabuas_escuras", "Tábuas escuras", ["piso"], "porta", "old_wood_floor", 3, None), ("lajes", "Lajes", ["piso"], "pedra", "large_floor_tiles_02", 3, None), ("pedra_irregular", "Pedra irregular", ["piso"], None, "monastery_stone_floor", 1.8, None),
 ("xadrez", "Xadrez", ["piso"], "ladrilho", "floor_tiles_06", 3, None), ("espinha", "Espinha de peixe", ["piso"], None, "herringbone_parquet", 3, (.8, .79, .76)), ("xadrez_azul", "Xadrez azul", ["piso"], None, "plaster_grey_04", 3, None), ("terracota", "Terracota", ["piso"], None, "terracotta_floor_tiles", 2.08, None), ("marmore", "Mármore", ["piso"], "marmore", "marble_01", 1.5, None), ("calcamento", "Calçamento", ["piso", "terreno"], None, "cobblestone_floor_08", 8, None),
 ("terra", "Terra", ["piso", "terreno"], "terra", "dirt_floor", 2.07, None), ("tapete", "Tapete", ["piso"], "tapete", "dirty_carpet", .6, "#8a3034"),
 ("castelo", "Pedra de castelo", ["parede"], "pedra", None, 4, None), ("pedra_bruta", "Pedra bruta", ["parede"], None, "stone_wall", 2, None), ("pedra_musgo", "Pedra com musgo", ["parede"], None, "mossy_stone_wall", 2, None), ("tijolo", "Tijolo", ["parede"], "tijolo", "brick_wall_001", 3, None), ("madeira", "Madeira", ["parede"], "madeira", "weathered_planks", 2, (1.25, 1.05, .9)), ("reboco", "Reboco", ["parede"], "reboco", "beige_wall_001", 3, None), ("reboco_gasto", "Reboco gasto", ["parede"], None, "white_rough_plaster", 2, (.98, .92, .82)),
 ("grama", "Grama", ["terreno"], "grama", "leafy_grass", 4, (.60, .70, .52)), ("rocha", "Rocha", ["terreno", "parede"], None, "cliff_side", 3, "#857c70"), ("folhas", "Chão de floresta", ["terreno"], None, "forest_floor", 2.14, None), ("neve", "Neve", ["terreno"], "neve", "snow_02", 2, None), ("areia", "Areia", ["terreno"], "areia", "sand_01", 1.5, None),
 ("ardosia", "Ardósia", ["telhado"], "telhado", "grey_roof_tiles_02", 3, None), ("telha", "Telha de barro", ["telhado"], None, "clay_roof_tiles_02", 2.5, None), ("madeira_telhado", "Telha de madeira", ["telhado"], None, "roof_slates_02", 3, None),
 ("cantaria", "Pedra talhada", ["obj"], None, "plaster_grey_04", 2, "#a29c92"), ("degrau", "Degrau", ["obj"], None, "large_floor_tiles_02", 3, (1.15, 1.12, 1.05)), ("madeira_obj", "Madeira clara", ["obj"], None, "wood_floor_worn", 2, "#ece6de"), ("tecido", "Tecido", ["obj"], None, "dirty_carpet", .6, "#f2f2f2"),
]
def material(m):
    i, nome, usos, papel, fonte, tam, tinta = m; D = C + "Realista/materiais/"
    if fonte: f = arquivos(fonte); cor, rel = (Image.open(io.BytesIO(baixa(f[a]["1k"]["jpg"]["url"]))) for a in ("Diffuse", "nor_gl"))
    else: cor, rel = (Image.open(os.path.join(os.environ.get("PAREDE_CASTELO", "parede_tile"), f"parede_A_{a}.png")) for a in ("cor", "normal"))
    if i == "xadrez_azul": # quatro lajes de 1,5 m, com rejunte
        a = np.asarray(cor.convert("RGB").resize((512, 512), Image.LANCZOS), np.float32); a = a.mean(2, keepdims=True); a = np.clip(1 + (a / a.mean() - 1) * 1.6, .55, 1.4); W = np.zeros((1024, 1024, 3), np.float32); R = np.zeros((1024, 1024, 3), np.float32); R[:] = (128, 128, 255)
        for x in (0, 1):
            for y in (0, 1): q = np.rot90(a, x + 2 * y); W[y*512:y*512+512, x*512:x*512+512] = q * np.array((36, 62, 140) if (x + y) % 2 else (186, 184, 176)); R[y*512:y*512+512, x*512] = R[y*512:y*512+512, x*512+1] = (190, 128, 220); R[y*512, x*512:x*512+512] = R[y*512+1, x*512:x*512+512] = (128, 66, 220)
        for k in (0, 512):
            for d in range(-3, 3): W[(k + d) % 1024] *= .45; W[:, (k + d) % 1024] *= .45
        cor, rel = Image.fromarray(np.clip(W, 0, 255).astype(np.uint8)), Image.fromarray(R.astype(np.uint8))
    if isinstance(tinta, str): # tecido: guarda só a trama e pinta com a cor pedida
        L = np.asarray(cor.convert("L"), np.float32); L = np.clip(1 + (L / L.mean() - 1) * .55, .4, 1.6); cor = Image.fromarray(np.clip(L[..., None] * np.array([int(tinta[k:k+2], 16) for k in (1, 3, 5)]) * .95, 0, 255).astype(np.uint8))
    else: cor = tinge(cor, tinta)
    cor = cor.convert("RGB").resize((1024, 1024), Image.LANCZOS); rel = rel.convert("RGB").resize((1024, 1024) if i == "castelo" else (512, 512), Image.LANCZOS); open(D + i + ".jpg", "wb").write(jpg(cor, 82)); open(D + i + "_relevo.jpg", "wb").write(jpg(rel, 86)); (__import__("calcada").refazer() if i == "calcamento" else None); open(D + i + "_mini.jpg", "wb").write(jpg(cor.resize((160, 160), Image.LANCZOS).crop((0, 0, 120, 92)), 80)); return {"id": i, "nome": nome, "usos": usos, **({"papel": papel} if papel else {}), "tamanho": tam}
KP = {"barrel_large": "barril", "box_large": "caixote", "chair": "cadeira", "table_medium": "mesa", "table_long": "mesa", "table_small": "mesinha", "trunk_large_A": "bau", "trunk_medium_A": "bau", "bed_decorated": "cama", "plate": "prato", "plate_food_A": "refeicao", "candle_lit": "vela", "bottle_A_green": "garrafa", "bottle_A_brown": "garrafa", "torch_mounted": "tocha", "coin_stack_small": "moedas", "pillar": "coluna", "column": "coluna"}
KK = "barrel_large barrel_small barrel_small_stack bed_decorated bed_floor bottle_A_brown bottle_A_green bottle_B_brown bottle_C_green box_large box_small box_stacked candle candle_lit candle_thin_lit candle_triple chair coin coin_stack_large coin_stack_small column crates_stacked keg key pillar pillar_decorated plate plate_food_A plate_food_B plate_stack rubble_half rubble_large shelf_small shelves stool sword_shield table_long table_long_broken table_long_tablecloth table_long_decorated_A table_medium table_medium_tablecloth table_small table_small_decorated_A torch_lit torch_mounted trunk_large_A trunk_medium_A trunk_small_A banner_red banner_blue banner_green".split()
KN = {"barrel_large": "Barril grande", "barrel_small": "Barril pequeno", "barrel_small_stack": "Pilha de barris", "bed_decorated": "Cama", "bed_floor": "Colchonete", "bottle_A_brown": "Garrafa marrom", "bottle_A_green": "Garrafa verde", "bottle_B_brown": "Garrafão", "bottle_C_green": "Frasco verde", "box_large": "Caixa grande", "box_small": "Caixa pequena", "box_stacked": "Pilha de caixas", "candle": "Vela apagada", "candle_lit": "Vela acesa", "candle_thin_lit": "Vela fina acesa", "candle_triple": "Três velas", "chair": "Cadeira", "coin": "Moeda", "coin_stack_large": "Monte de moedas", "coin_stack_small": "Moedas", "column": "Coluna baixa", "crates_stacked": "Pilha de caixotes", "keg": "Tonel", "key": "Chave", "pillar": "Pilar", "pillar_decorated": "Pilar com enfeites", "plate": "Prato", "plate_food_A": "Prato servido", "plate_food_B": "Prato servido 2", "plate_stack": "Pilha de pratos", "rubble_half": "Escombros", "rubble_large": "Escombros grandes", "shelf_small": "Prateleira", "shelves": "Prateleiras", "stool": "Banquinho", "sword_shield": "Espada e escudo", "table_long": "Mesa longa", "table_long_broken": "Mesa quebrada", "table_long_tablecloth": "Mesa longa com toalha", "table_long_decorated_A": "Mesa longa posta", "table_medium": "Mesa", "table_medium_tablecloth": "Mesa com toalha", "table_small": "Mesa pequena", "table_small_decorated_A": "Mesa pequena posta", "torch_lit": "Tocha", "torch_mounted": "Tocha de parede", "trunk_large_A": "Baú grande", "trunk_medium_A": "Baú médio", "trunk_small_A": "Baú pequeno", "banner_red": "Estandarte vermelho", "banner_blue": "Estandarte azul", "banner_green": "Estandarte verde"}
def grava(p, d): open(p, "w", encoding="utf-8", newline="\n").write("{\n" + ",\n".join(f"  {json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)}" for k, v in d.items()) + "\n}\n")
# partes que dá para pintar e largura das camas (solteiro 0,88 m e casal 1,58 m de colchão)
EXTRAS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "extras.json"), encoding="utf-8"))
if __name__ == "__main__":
    q = set(sys.argv[1:]) or {"modelos", "materiais", "kaykit"}; os.makedirs(C + "Realista/materiais", exist_ok=True)
    if "modelos" in q:
        def seguro(i):
            try: return modelo(i)
            except Exception as e: return i, None, "FALHOU " + repr(e)[:200]
        with ThreadPoolExecutor(4) as ex: r = list(ex.map(seguro, MODELOS))
        import pecas_montadas, pecas_jardim, pecas_bancada; r += pecas_montadas.todas() + pecas_jardim.todas() + pecas_bancada.todas()
        for i, _, t in r: print(f"{i:32} {t}")
        grava(C + "Realista/conjunto.json", {"_conjunto": {"estilo": "realista", "creditos": "Poly Haven (polyhaven.com), CC0"}, **{i + ".glb": {**a, **EXTRAS.get(i, {})} for i, a, _ in r if a}})
    if "materiais" in q:
        with ThreadPoolExecutor(4) as ex: r = list(ex.map(material, MATERIAIS))
        open(C + "Realista/materiais.json", "w", encoding="utf-8", newline="\n").write("[\n" + ",\n".join("  " + json.dumps(m, ensure_ascii=False) for m in r) + "\n]\n"); print(len(r), "materiais")
    if "kaykit" in q:
        D = C + "KayKit Dungeon/"; os.makedirs(D, exist_ok=True); U = "https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0/main/"
        def kk(n): b = baixa(U + f"addons/kaykit_dungeon_remastered/Assets/gltf/{n}.gltf.glb"); assert b[:4] == b"glTF"; open(D + n + ".glb", "wb").write(b)
        with ThreadPoolExecutor(8) as ex: list(ex.map(kk, KK))
        open(D + "LICENSE.txt", "wb").write(baixa(U + "LICENSE.txt")); grava(D + "conjunto.json", {"_conjunto": {"estilo": "estilizado", "creditos": "KayKit Dungeon Remastered, Kay Lousberg (kaylousberg.com), CC0"}, **{n + ".glb": {"nome": KN[n], "escala": .65, **({"papel": KP[n]} if n in KP else {}), **({"eleva": 1.25} if n == "torch_mounted" else {}), **({"luz": 0} if n == "candle" else {}), **({"grupo": "pequeno"} if n in ("candle_triple", "torch_lit", "coin_stack_large", "sword_shield") else {}), **({"grupo": "movel"} if n == "column" else {})} for n in KK}}); print(len(KK), "peças KayKit")
