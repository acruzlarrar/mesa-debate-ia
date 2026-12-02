"""Genera app/letras/: la letra Sketchpop con los caracteres del español.

Sketchpop (de Lark Sigmuond Babao, licencia OFL 1.1) no trae tildes, ñ, ¿ ni ¡.
Este script usa su propio generador, que viene en @plop-ui/fonts, y le añade
esos trazos. Solo hace falta ejecutarlo si se cambia la letra.

    pip install fonttools shapely brotli
    python scripts/letra-espanol.py
"""
import os
import shutil

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FUENTES = os.path.join(RAIZ, "node_modules", "@plop-ui", "fonts")
GENERADOR = os.path.join(FUENTES, "tools", "build-font.py")
SALIDA = os.path.join(RAIZ, "app", "letras")
NOMBRE = "Mesa Sketch"

with open(GENERADOR, encoding="utf-8") as f:
    codigo = f.read()
ns = {"__file__": GENERADOR, "__name__": "generador"}
exec(compile(codigo, GENERADOR, "exec"), ns)
G, arc, dot = ns["G"], ns["arc"], ns["dot"]


def ancho(letra):
    xs = [x for trazo in G[letra] for x, _ in trazo]
    return min(xs), max(xs)


def centro(letra):
    a, b = ancho(letra)
    return (a + b) / 2


def tilde(cx, y):
    return [(cx - 0.05, y), (cx + 0.12, y + 0.17)]


def virgulilla(cx, y):
    return [(cx - 0.2, y), (cx - 0.1, y + 0.09), (cx + 0.06, y + 0.02), (cx + 0.18, y + 0.11)]


BAJA, ALTA = 0.8, 1.2
nombres = {}


def nueva(caracter, nombre, trazos):
    G[caracter] = trazos
    nombres[caracter] = nombre


for v in "aeou":
    nueva("áéíóú"["aeiou".index(v)], v + "acute", G[v] + [tilde(centro(v), BAJA)])
nueva("í", "iacute", [G["i"][0], tilde(0, BAJA)])
for v in "AEIOU":
    nueva("ÁÉÍÓÚ"["AEIOU".index(v)], v + "acute", G[v] + [tilde(centro(v), ALTA)])
nueva("ñ", "ntilde", G["n"] + [virgulilla(centro("n"), BAJA)])
nueva("Ñ", "Ntilde", G["N"] + [virgulilla(centro("N"), ALTA)])
for v, n, y in (("u", "ü", BAJA + 0.06), ("U", "Ü", ALTA + 0.06)):
    c = centro(v)
    nueva(n, v + "dieresis", G[v] + [dot(c - 0.13, y), dot(c + 0.13, y)])


def girada(letra):
    a, b = ancho(letra)
    return [[(a + b - x, 0.68 - y) for x, y in trazo] for trazo in G[letra]]


nueva("¿", "questiondown", girada("?"))
nueva("¡", "exclamdown", girada("!"))
nueva("‘", "quoteleft", [[(0.1, 1.0), (0.0, 0.8)]])
nueva("’", "quoteright", [[(0.1, 1.0), (0.03, 0.78)]])
nueva("“", "quotedblleft", [[(0.08, 1.0), (0.0, 0.8)], [(0.27, 1.0), (0.19, 0.8)]])
nueva("”", "quotedblright", [[(0.1, 1.0), (0.03, 0.78)], [(0.29, 1.0), (0.22, 0.78)]])
nueva("«", "guillemotleft", [[(0.2, 0.52), (0.0, 0.31), (0.2, 0.1)], [(0.42, 0.52), (0.22, 0.31), (0.42, 0.1)]])
nueva("»", "guillemotright", [[(0.0, 0.52), (0.2, 0.31), (0.0, 0.1)], [(0.22, 0.52), (0.42, 0.31), (0.22, 0.1)]])
nueva("–", "endash", [[(0.0, 0.34), (0.45, 0.34)]])
nueva("—", "emdash", [[(0.0, 0.34), (0.75, 0.34)]])
nueva("…", "ellipsis", [dot(0, 0.02), dot(0.25, 0.02), dot(0.5, 0.02)])
nueva("%", "percent", [arc(0.14, 0.78, 0.13, 0.17, 0, 360, 30), [(0.56, 1.0), (0.06, 0.0)], arc(0.5, 0.2, 0.13, 0.17, 0, 360, 30)])

glifo_original = ns["build_glyph"]


def glifo(caracter, *resto):
    forma, avance = glifo_original(caracter, *resto)
    if caracter == "j":
        # El gancho va por debajo de la letra anterior, sin dejar un hueco («e jemplo»)
        forma = ns["affinity"].translate(forma, -115, 0)
        avance -= 115
    return forma, avance


ns["build_glyph"] = glifo
nombre_original = ns["gname"]
ns["gname"] = lambda c: nombres.get(c) or nombre_original(c)
# El generador escribe en HERE/../fonts
ns["HERE"] = os.path.join(SALIDA, "tmp", "x")
os.makedirs(ns["HERE"], exist_ok=True)

from fontTools.ttLib import TTFont

for peso, cursiva in (("Regular", False), ("Bold", True), ("Black", True)):
    ns["build"](peso, cursiva)
    base = peso.lower() + ("-italic" if cursiva else "")
    letra = TTFont(os.path.join(SALIDA, "tmp", "fonts", f"sketchpop-{base}.ttf"))
    # Es una versión modificada: lleva otro nombre y conserva autoría y licencia
    for registro in letra["name"].names:
        if registro.nameID in (1, 3, 4, 6):
            nuevo = NOMBRE.replace(" ", "") if registro.nameID in (3, 6) else NOMBRE
            registro.string = registro.toUnicode().replace("Sketchpop", nuevo)
    letra.flavor = "woff2"
    letra.save(os.path.join(SALIDA, f"mesa-sketch-{base}.woff2"))

shutil.rmtree(os.path.join(SALIDA, "tmp"))
shutil.copy(os.path.join(FUENTES, "OFL.txt"), SALIDA)
