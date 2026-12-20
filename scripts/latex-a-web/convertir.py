#!/usr/bin/env python3
"""
Convierte un libro escrito en LaTeX en páginas MDX para el lector web del sitio.

Uso (desde la raíz del repositorio):

    python scripts/latex-a-web/convertir.py RUTA/libro-zfc

Opciones:
    --salida DIR      carpeta de salida (por defecto src/content/libros/zfc)
    --libro SLUG      slug del libro en la web (por defecto teoria-formal-de-conjuntos-zfc)

Lee main.tex para saber el orden de las partes, capítulos y apéndices, y genera:
    macros.json        las macros de preambulo/macros.tex traducidas para KaTeX
    indice.json        el índice (partes, capítulos, secciones); conserva las páginas del PDF
                       que ya tuviera el indice.json anterior
    <slug>.mdx         una página por capítulo, apéndice, prólogo, notación, índice de
                       axiomas y bibliografía
    capitulos.ts       el registro de páginas que usa src/lib/libros.ts

El PDF no cambia: sigue saliendo de `make`. Este script solo lee el .tex.

Contenido solo para la web (ver README.md de esta carpeta):
    \\web{<Animacion src="/videos/x.mp4" />}          se copia tal cual (JSX)
    \\begin{desplegable}{Título} ... \\end{desplegable}  bloque que se abre y cierra

No necesita paquetes externos: solo Python 3.9 o más reciente.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path

# ──────────────────────────────────────────────────────────────────────────────
# Configuración propia del libro
# ──────────────────────────────────────────────────────────────────────────────

# Entornos tipo teorema: nombre LaTeX -> (nombre mostrado, estilo, nombre en \cref sing., plural)
ENUNCIADOS = {
    "teorema": ("Teorema", "teorema", "teorema", "teoremas"),
    "lema": ("Lema", "teorema", "lema", "lemas"),
    "proposicion": ("Proposición", "teorema", "proposición", "proposiciones"),
    "corolario": ("Corolario", "teorema", "corolario", "corolarios"),
    "metateorema": ("Metateorema", "teorema", "metateorema", "metateoremas"),
    "metalema": ("Metalema", "teorema", "metalema", "metalemas"),
    "metacorolario": ("Metacorolario", "teorema", "metacorolario", "metacorolarios"),
    "definicion": ("Definición", "definicion", "definición", "definiciones"),
    "ejemplo": ("Ejemplo", "definicion", "ejemplo", "ejemplos"),
    "notacion": ("Notación", "definicion", "notación", "notaciones"),
    "convenio": ("Convenio", "definicion", "convenio", "convenios"),
    "observacion": ("Observación", "observacion", "observación", "observaciones"),
    "ejercicio": ("Ejercicio", "definicion", "ejercicio", "ejercicios"),
}

NOMBRES_REF = {
    "capitulo": ("capítulo", "capítulos"),
    "apendice": ("apéndice", "apéndices"),
    "parte": ("parte", "partes"),
    "seccion": ("apartado", "apartados"),
    "subseccion": ("apartado", "apartados"),
    "cuadro": ("cuadro", "cuadros"),
    "figura": ("figura", "figuras"),
    "item": ("", ""),
    "axioma": ("axioma", "axiomas"),
}

ACENTOS = {
    "'": "\u0301", "`": "\u0300", '"': "\u0308", "^": "\u0302", "~": "\u0303", "=": "\u0304",
    ".": "\u0307", "v": "\u030c", "c": "\u0327", "u": "\u0306", "H": "\u030b", "r": "\u030a",
}

ROMANOS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]

# Comandos de texto que se ignoran (con el número de argumentos obligatorios que se descartan).
IGNORAR = {
    "small": 0, "footnotesize": 0, "scriptsize": 0, "normalsize": 0, "large": 0, "Large": 0,
    "centering": 0, "raggedright": 0, "raggedleft": 0, "noindent": 0, "medskip": 0, "bigskip": 0,
    "smallskip": 0, "par": 0, "newpage": 0, "clearpage": 0, "cleardoublepage": 0,
    "phantomsection": 0, "hfill": 0, "nopagebreak": 0, "pagebreak": 0, "linebreak": 0,
    "allowbreak": 0, "frontmatter": 0, "mainmatter": 0, "backmatter": 0, "appendix": 0,
    "index": 1, "vspace": 1, "hspace": 1, "markboth": 2, "markright": 1, "addcontentsline": 3,
    "setlength": 2, "renewcommand": 2, "arraystretch": 0, "toprule": 0, "midrule": 0,
    "bottomrule": 0, "hline": 0, "cline": 1, "cmidrule": 1, "addlinespace": 0, "endfirsthead": 0,
    "endhead": 0, "endfoot": 0, "endlastfoot": 0, "tableofcontents": 0, "listadeaxiomas": 0,
    "printindex": 0, "label": 1, "selectfont": 0, "itshape": 0, "bfseries": 0, "upshape": 0,
    "normalfont": 0, "sffamily": 0, "ttfamily": 0, "displaystyle": 0, "textstyle": 0,
}

SIMBOLOS_TEXTO = {
    "%": "%", "&": "&amp;", "#": "#", "_": "\\_", "$": "\\$", "{": "\\{", "}": "\\}",
    ",": "\u2009", " ": " ", ";": " ", ":": " ", "!": "", "/": "", "-": "", "@": "",
    "ldots": "…", "dots": "…", "S": "§", "LaTeX": "LaTeX", "TeX": "TeX", "quad": "\u2003",
    "qquad": "\u2003\u2003", "enspace": "\u2002", "thinspace": "\u2009", "textbackslash": "\\\\",
    "guillemotleft": "«", "guillemotright": "»", "textendash": "–", "textemdash": "—",
    "slash": "/", "ss": "ß", "o": "ø",
}

# ──────────────────────────────────────────────────────────────────────────────
# Utilidades de lectura de LaTeX
# ──────────────────────────────────────────────────────────────────────────────


def quitar_comentarios(s: str) -> str:
    salida = []
    lineas = s.split("\n")
    i = 0
    while i < len(lineas):
        linea = lineas[i]
        j = 0
        corte = -1
        while j < len(linea):
            if linea[j] == "\\":
                j += 2
                continue
            if linea[j] == "%":
                corte = j
                break
            j += 1
        if corte >= 0:
            # Un % al final "pega" la línea con la siguiente (como hace TeX).
            resto = linea[:corte]
            if resto.strip() == "":
                i += 1
                continue
            if i + 1 < len(lineas):
                lineas[i + 1] = resto + lineas[i + 1].lstrip()
                i += 1
                continue
            salida.append(resto)
        else:
            salida.append(linea)
        i += 1
    return "\n".join(salida)


def leer_grupo(s: str, i: int) -> tuple[str, int]:
    """s[i] debe ser '{' (se saltan espacios). Devuelve (contenido, índice tras '}')."""
    n = len(s)
    while i < n and s[i] in " \t\n":
        i += 1
    if i >= n:
        return "", i
    if s[i] != "{":
        # Argumento sin llaves: un comando o un carácter.
        if s[i] == "\\":
            j = i + 1
            while j < n and s[j].isalpha():
                j += 1
            if j == i + 1:
                j += 1
            return s[i:j], j
        return s[i], i + 1
    prof = 0
    j = i
    while j < n:
        c = s[j]
        if c == "\\":
            j += 2
            continue
        if c == "{":
            prof += 1
        elif c == "}":
            prof -= 1
            if prof == 0:
                return s[i + 1 : j], j + 1
        j += 1
    raise ValueError(f"Llave sin cerrar cerca de: {s[i:i+60]!r}")


def leer_opcional(s: str, i: int, saltar_espacios: bool = False) -> tuple[str | None, int]:
    j = i
    if saltar_espacios:
        while j < len(s) and s[j] in " \t\n":
            j += 1
    if j >= len(s) or s[j] != "[":
        return None, i
    prof = 0
    k = j
    while k < len(s):
        c = s[k]
        if c == "\\":
            k += 2
            continue
        if c == "{":
            prof += 1
        elif c == "}":
            prof -= 1
        elif c == "]" and prof == 0:
            return s[j + 1 : k], k + 1
        k += 1
    raise ValueError(f"Corchete sin cerrar cerca de: {s[j:j+60]!r}")


def buscar_fin_entorno(s: str, i: int, nombre: str) -> tuple[int, int]:
    """Desde i (después de \\begin{nombre}), devuelve (inicio de \\end{nombre}, índice tras él)."""
    patron = re.compile(r"\\(begin|end)\{" + re.escape(nombre) + r"\}")
    prof = 1
    for m in patron.finditer(s, i):
        if m.group(1) == "begin":
            prof += 1
        else:
            prof -= 1
            if prof == 0:
                return m.start(), m.end()
    raise ValueError(f"Falta \\end{{{nombre}}}")


def dividir_nivel_superior(s: str, separador: str) -> list[str]:
    """Divide por un comando (p. ej. '\\item') o carácter ('&') que no esté dentro de llaves ni de entornos."""
    partes = []
    prof = 0
    prof_ent = 0
    actual = 0
    i = 0
    n = len(s)
    es_cmd = separador.startswith("\\") and separador[1:].isalpha()
    while i < n:
        c = s[i]
        if s.startswith("\\begin{", i):
            prof_ent += 1
            i += 7
            continue
        if s.startswith("\\end{", i):
            prof_ent -= 1
            i += 5
            continue
        if prof == 0 and prof_ent == 0 and s.startswith(separador, i):
            fin = i + len(separador)
            if not es_cmd or fin >= n or not s[fin].isalpha():
                partes.append(s[actual:i])
                actual = fin
                i = fin
                continue
        if c == "\\":
            i += 2
            continue
        if c == "$":
            # Saltar fórmulas en línea (pueden contener & o llaves).
            j = i + 1
            while j < n and s[j] != "$":
                j += 2 if s[j] == "\\" else 1
            i = j + 1
            continue
        if c == "{":
            prof += 1
        elif c == "}":
            prof -= 1
        i += 1
    partes.append(s[actual:])
    return partes


def arreglar_arrays(m: str) -> str:
    """KaTeX no entiende @{...} en la especificación de columnas de array: se convierte en una columna más."""
    i = 0
    while True:
        k = m.find("\\begin{array}", i)
        if k < 0:
            return m
        try:
            espec, j = leer_grupo(m, k + len("\\begin{array}"))
        except ValueError:
            return m
        if "@" not in espec:
            i = j
            continue
        cols: list[str] = []
        inserciones: dict[int, str] = {}  # después de la columna idx (0 = antes de la primera)
        q = 0
        while q < len(espec):
            ch = espec[q]
            if ch == "@":
                contenido, q = leer_grupo(espec, q + 1)
                if contenido.strip():
                    inserciones[len(cols)] = contenido
                continue
            if ch in "lcr":
                cols.append(ch)
            elif ch in "p{":
                _, q = leer_grupo(espec, q + 1)
                cols.append("l")
                continue
            q += 1
        ini_fin, fin = buscar_fin_entorno(m, j, "array")
        cuerpo = m[j:ini_fin]
        filas = dividir_nivel_superior(cuerpo, "\\\\")
        nuevas = []
        for fila in filas:
            celdas = dividir_nivel_superior(fila, "&")
            if not fila.strip():
                nuevas.append(fila)
                continue
            res = []
            for idx in range(len(cols) + 1):
                if idx in inserciones:
                    res.append(inserciones[idx])
                if idx < len(celdas):
                    res.append(celdas[idx])
            nuevas.append(" & ".join(res))
        nueva_espec = ""
        for idx in range(len(cols) + 1):
            if idx in inserciones:
                nueva_espec += "c"
            if idx < len(cols):
                nueva_espec += cols[idx]
        nuevo = "\\begin{array}{" + nueva_espec + "}" + "\\\\".join(nuevas) + "\\end{array}"
        m = m[:k] + nuevo + m[fin:]
        i = k + len(nuevo)


def jsx_str(texto: str) -> str:
    """Atributo JSX seguro: {"..."} con escapes de JSON."""
    return "{" + json.dumps(texto, ensure_ascii=False) + "}"


def a_romano_minus(n: int) -> str:
    vals = [(10, "x"), (9, "ix"), (5, "v"), (4, "iv"), (1, "i")]
    r = ""
    for v, s in vals:
        while n >= v:
            r += s
            n -= v
    return r


# ──────────────────────────────────────────────────────────────────────────────
# Macros → KaTeX
# ──────────────────────────────────────────────────────────────────────────────


def macros_katex(texto: str) -> dict[str, str]:
    s = quitar_comentarios(texto)
    macros: dict[str, str] = {}
    i = 0
    patron = re.compile(r"\\(newcommand|renewcommand|providecommand|DeclareMathOperator\*?|DeclarePairedDelimiter|NewDocumentCommand)\b")
    for m in patron.finditer(s):
        tipo = m.group(1)
        i = m.end()
        try:
            nombre, i = leer_grupo(s, i)
            nombre = nombre.strip()
            if tipo.startswith("DeclareMathOperator"):
                cuerpo, i = leer_grupo(s, i)
                op = "\\operatorname*" if tipo.endswith("*") else "\\operatorname"
                macros[nombre] = f"{op}{{{cuerpo}}}"
            elif tipo == "DeclarePairedDelimiter":
                izq, i = leer_grupo(s, i)
                der, i = leer_grupo(s, i)
                macros[nombre] = f"\\mathopen{{{izq}}}#1\\mathclose{{{der}}}"
                macros[nombre + "Auto"] = f"\\left{izq}#1\\right{der}"
            elif tipo == "NewDocumentCommand":
                continue  # \dfn: es de texto, lo maneja el conversor
            else:
                nargs, i = leer_opcional(s, i, True)
                defecto, i = leer_opcional(s, i, True)
                cuerpo, i = leer_grupo(s, i)
                if defecto is not None:
                    print(f"  aviso: la macro {nombre} tiene argumento opcional; se ignora el valor por defecto", file=sys.stderr)
                macros[nombre] = cuerpo
        except ValueError:
            continue
    # Ajustes para lo que KaTeX no entiende.
    if "\\bigast" in macros:
        macros["\\bigast"] = "\\mathop{\\Large\\ast}\\limits"
    if "\\dfn" in macros:
        del macros["\\dfn"]
    macros["\\textup"] = "\\text{#1}"
    return macros


# ──────────────────────────────────────────────────────────────────────────────
# Bibliografía (biblatex, estilo alphabetic)
# ──────────────────────────────────────────────────────────────────────────────


def leer_bib(texto: str) -> dict[str, dict[str, str]]:
    entradas: dict[str, dict[str, str]] = {}
    for m in re.finditer(r"@(\w+)\s*\{\s*([^,\s]+)\s*,", texto):
        tipo, clave = m.group(1).lower(), m.group(2)
        if tipo in ("comment", "string", "preamble"):
            continue
        i = m.end()
        campos = {"_tipo": tipo}
        # Leer campos hasta la llave que cierra la entrada.
        prof = 1
        j = i
        while j < len(texto) and prof > 0:
            if texto[j] == "{":
                prof += 1
            elif texto[j] == "}":
                prof -= 1
            j += 1
        cuerpo = texto[i : j - 1]
        k = 0
        while k < len(cuerpo):
            mm = re.compile(r"\s*(\w+)\s*=\s*").match(cuerpo, k)
            if not mm:
                k += 1
                continue
            nombre = mm.group(1).lower()
            k = mm.end()
            if k < len(cuerpo) and cuerpo[k] == "{":
                valor, k = leer_grupo(cuerpo, k)
            elif k < len(cuerpo) and cuerpo[k] == '"':
                fin = cuerpo.index('"', k + 1)
                valor, k = cuerpo[k + 1 : fin], fin + 1
            else:
                fin = re.compile(r"[,\n]").search(cuerpo, k)
                valor = cuerpo[k : fin.start() if fin else len(cuerpo)].strip()
                k = fin.end() if fin else len(cuerpo)
            campos[nombre] = re.sub(r"\s+", " ", valor).strip()
        entradas[clave] = campos
    return entradas


def autores(campo: str) -> list[tuple[str, str, str]]:
    """Devuelve [(nombre, prefijo, apellido)]."""
    res = []
    for a in re.split(r"\s+and\s+", campo):
        a = a.strip().strip("{}")
        if "," in a:
            apellido, nombre = [x.strip() for x in a.split(",", 1)]
        else:
            partes = a.split()
            apellido, nombre = partes[-1], " ".join(partes[:-1])
        prefijo = ""
        m = re.match(r"((?:von|van|de|der|del|la|le)\s+)+", apellido)
        if m:
            prefijo, apellido = m.group(0).strip(), apellido[m.end():]
        else:
            m = re.search(r"\s((?:von|van|de|der|del)(?:\s+(?:von|van|de|der|del))*)$", nombre)
            if m:
                prefijo, nombre = m.group(1), nombre[: m.start()]
        res.append((nombre.strip(), prefijo, apellido.strip("{} ")))
    return res


def etiquetas_alfabeticas(bib: dict[str, dict[str, str]], claves: list[str]) -> dict[str, str]:
    base = {}
    for k in claves:
        e = bib.get(k, {})
        auts = autores(e.get("author", e.get("editor", "Anónimo")))
        anio = re.sub(r"\D", "", e.get("year", ""))[-2:]
        if len(auts) == 1:
            ap = auts[0][2]
            pref = ap[:3]
        elif len(auts) <= 3:
            pref = "".join(a[2][0] for a in auts)
        else:
            pref = auts[0][2][0] + "+"
        base[k] = pref + anio
    # Desambiguar con a, b, c...
    cuenta: dict[str, list[str]] = {}
    for k in sorted(claves, key=lambda k: (base[k], bib.get(k, {}).get("title", ""))):
        cuenta.setdefault(base[k], []).append(k)
    final = {}
    for b, ks in cuenta.items():
        if len(ks) == 1:
            final[ks[0]] = b
        else:
            for idx, k in enumerate(ks):
                final[k] = b + "abcdefghij"[idx]
    return final


# ──────────────────────────────────────────────────────────────────────────────
# Estructura del libro
# ──────────────────────────────────────────────────────────────────────────────


@dataclass
class Etiqueta:
    tipo: str  # teorema, seccion, capitulo, item, ...
    numero: str
    slug: str  # página donde está
    ancla: str | None  # id dentro de la página (None = inicio de la página)


@dataclass
class Seccion:
    numero: str | None
    titulo: str
    ancla: str


@dataclass
class Pagina:
    slug: str
    archivo: Path
    tipo: str  # capitulo | apendice | preliminar
    numero: str | None = None
    titulo: str = ""
    parte: int | None = None
    secciones: list[Seccion] = field(default_factory=list)
    mdx: str = ""


@dataclass
class Parte:
    numero: str
    titulo: str
    etiqueta: str | None = None


class Conversor:
    def __init__(self, raiz: Path, libro_slug: str, macros: dict[str, str]):
        self.raiz = raiz
        self.libro_slug = libro_slug
        self.macros = macros
        self.etiquetas: dict[str, Etiqueta] = {}
        self.citas: list[str] = []
        self.axiomas: list[tuple[str, str, str, str]] = []  # (nombre, sigla, slug, ancla)
        self.avisos: list[str] = []
        # estado por página
        self.pagina: Pagina | None = None
        self.cap_num = "0"
        self.cont_sec = 0
        self.cont_subsec = 0
        self.cont_teo = 0
        self.cont_ejer = 0
        self.cont_fig = 0
        self.cont_cuadro = 0
        self.objetivo: tuple[str, str, str | None] | None = None  # (tipo, numero, ancla) para \label
        self.arbol: list[dict] = []  # pila de bussproofs
        self.etiqueta_arbol: tuple[str | None, str | None] = (None, None)
        self.nivel_enum = 0

    # ── utilidades ────────────────────────────────────────────────────────────
    def aviso(self, msg: str):
        donde = self.pagina.slug if self.pagina else "?"
        self.avisos.append(f"[{donde}] {msg}")

    def poner_objetivo(self, tipo: str, numero: str, ancla: str | None):
        self.objetivo = (tipo, numero, ancla)

    def registrar_etiqueta(self, nombre: str):
        if not self.objetivo or not self.pagina:
            self.aviso(f"\\label{{{nombre}}} sin elemento numerado")
            return
        tipo, numero, ancla = self.objetivo
        self.etiquetas[nombre] = Etiqueta(tipo, numero, self.pagina.slug, ancla)

    # ── matemáticas ───────────────────────────────────────────────────────────
    def mate(self, m: str) -> str:
        m = re.sub(r"\\label\{[^}]*\}", "", m)
        m = re.sub(r"\\(nonumber|notag)\b", "", m)
        m = re.sub(r"\\(abs|norm)\*", r"\\\1Auto", m)
        m = arreglar_arrays(m)
        m = re.sub(r"\\intertext\{([^}]*)\}", r"\\text{\1}\\\\", m)
        # \cref dentro de fórmulas (poco común): se deja como texto.
        m = re.sub(r"\\[cC]ref\{([^}]*)\}", lambda mm: "\\text{" + self.ref_placeholder(mm.group(1), False, plano=True) + "}", m)
        return m.strip()

    def bloque_mate(self, m: str, entorno: str | None = None) -> str:
        m = self.mate(m)
        if entorno in ("align", "align*", "flalign*", "alignat*", "eqnarray*"):
            m = "\\begin{aligned}" + m + "\\end{aligned}"
        elif entorno in ("gather", "gather*", "multline*", "multline"):
            m = "\\begin{gathered}" + m + "\\end{gathered}"
        return f"\n\n$$\n{m}\n$$\n\n"

    # ── referencias y citas ───────────────────────────────────────────────────
    def ref_placeholder(self, claves: str, mayus: bool, plano: bool = False, solo_numero: bool = False) -> str:
        modo = "N" if solo_numero else ("C" if mayus else "c")
        if plano:
            modo += "p"
        return f"\x00REF:{modo}:{claves}\x00"

    def resolver_refs(self, texto: str) -> str:
        # Referencias dentro de atributos JSX (escapadas como \u0000 por json.dumps): versión sin enlaces.
        def una_jsx(m):
            plano = self.formatear_ref([c.strip() for c in m.group(2).split(",") if c.strip()], m.group(1) + "p")
            return json.dumps(plano, ensure_ascii=False)[1:-1]

        texto = re.sub(r"\\u0000REF:([A-Za-z]+):(.*?)\\u0000", una_jsx, texto)

        def cita_jsx(m):
            datos = json.loads(json.loads('"' + m.group(1) + '"'))
            etqs = ", ".join(self.etiquetas_bib.get(k, k) for k in datos["claves"])
            return json.dumps(f"[{etqs}]", ensure_ascii=False)[1:-1]

        texto = re.sub(r"\\u0000CITA:(.*?)\\u0000", cita_jsx, texto)

        def una(m):
            modo, claves = m.group(1), m.group(2)
            return self.formatear_ref([c.strip() for c in claves.split(",") if c.strip()], modo)

        texto = re.sub(r"\x00REF:([A-Za-z]+):([^\x00]*)\x00", una, texto)

        def cita(m):
            return self.formatear_cita(json.loads(m.group(1)))

        return re.sub(r"\x00CITA:([^\x00]*)\x00", cita, texto)

    def href(self, e: Etiqueta, slug_actual: str) -> str:
        if e.tipo == "parte":
            return f"/libros/{self.libro_slug}#indice"
        base = "" if e.slug == slug_actual else f"/libros/{self.libro_slug}/{e.slug}"
        return base + (f"#{e.ancla}" if e.ancla else "") or "#"

    def formatear_ref(self, claves: list[str], modo: str) -> str:
        slug_actual = self._slug_resolviendo
        plano = "p" in modo
        encontradas = []
        for c in claves:
            e = self.etiquetas.get(c)
            if not e:
                self.avisos.append(f"[{slug_actual}] referencia no encontrada: {c}")
                encontradas.append((None, c))
            else:
                encontradas.append((e, c))
        if modo.startswith("N"):
            partes = [(e.numero if e else "??") for e, _ in encontradas]
            if plano:
                return ", ".join(partes)
            return ", ".join(f"[{p}]({self.href(e, slug_actual)})" if e else p for (e, _), p in zip(encontradas, partes))
        # Agrupar por tipo consecutivo, como cleveref.
        grupos: list[tuple[str, list]] = []
        for e, c in encontradas:
            tipo = e.tipo if e else "?"
            if grupos and grupos[-1][0] == tipo:
                grupos[-1][1].append((e, c))
            else:
                grupos.append((tipo, [(e, c)]))
        textos = []
        for gi, (tipo, items) in enumerate(grupos):
            sing, plur = NOMBRES_REF.get(tipo) or (ENUNCIADOS[tipo][2:4] if tipo in ENUNCIADOS else ("??", "??"))
            nombre = sing if len(items) == 1 else plur
            if gi == 0 and modo.startswith("C") and nombre:
                nombre = nombre[0].upper() + nombre[1:]
            nums = []
            for e, c in items:
                if not e:
                    nums.append("??")
                elif plano:
                    nums.append(e.numero)
                else:
                    nums.append(f"[{e.numero}]({self.href(e, slug_actual)})")
            lista = nums[0] if len(nums) == 1 else ", ".join(nums[:-1]) + " y " + nums[-1]
            textos.append((nombre + "\u00a0" if nombre else "") + lista)
        if len(textos) == 1:
            return textos[0]
        return ", ".join(textos[:-1]) + " y " + textos[-1]

    def formatear_cita(self, datos: dict) -> str:
        claves, pre, post, textual = datos["claves"], datos.get("pre"), datos.get("post"), datos.get("textual")
        partes = []
        for k in claves:
            etq = self.etiquetas_bib.get(k, k)
            enlace = f"[{etq}](/libros/{self.libro_slug}/bibliografia#ref-{k})"
            if textual:
                e = self.bib.get(k, {})
                auts = autores(e.get("author", e.get("editor", "")))
                if len(auts) == 1:
                    nombre = (auts[0][1] + " " + auts[0][2]).strip()
                elif len(auts) == 2:
                    nombre = f"{auts[0][2]} y {auts[1][2]}"
                else:
                    nombre = f"{auts[0][2]} et al."
                partes.append(f"{nombre} \\[{enlace}\\]")
            else:
                partes.append(enlace)
        if textual:
            return "; ".join(partes)
        interior = ", ".join(partes)
        if pre:
            interior = pre + " " + interior
        if post:
            interior = interior + ", " + post
        return f"\\[{interior}\\]"

    # ── texto ─────────────────────────────────────────────────────────────────
    def texto(self, s: str) -> str:
        out: list[str] = []
        i = 0
        n = len(s)
        while i < n:
            c = s[i]
            if c == "\\":
                i = self.comando(s, i, out)
                continue
            if c == "$":
                if s.startswith("$$", i):
                    fin = s.index("$$", i + 2)
                    out.append(self.bloque_mate(s[i + 2 : fin]))
                    i = fin + 2
                    continue
                j = i + 1
                while j < n and s[j] != "$":
                    j += 2 if s[j] == "\\" else 1
                out.append("$" + self.mate(s[i + 1 : j]) + "$")
                i = j + 1
                continue
            if c == "{":
                contenido, i = leer_grupo(s, i)
                out.append(self.texto(contenido))
                continue
            if c == "}":
                i += 1
                continue
            if c == "~":
                out.append("\u00a0")
            elif c == "-" and s.startswith("---", i):
                out.append("—")
                i += 3
                continue
            elif c == "-" and s.startswith("--", i):
                out.append("–")
                i += 2
                continue
            elif c == "`" and s.startswith("``", i):
                out.append("“")
                i += 2
                continue
            elif c == "'" and s.startswith("''", i):
                out.append("”")
                i += 2
                continue
            elif c == "<":
                out.append("&lt;")
            elif c == ">":
                out.append("&gt;")
            elif c in "*_[]":
                out.append("\\" + c)
            elif c == "&":
                out.append(" ")  # separador de tabla fuera de lugar
            else:
                out.append(c)
            i += 1
        return "".join(out)

    def comando(self, s: str, i: int, out: list[str]) -> int:
        n = len(s)
        j = i + 1
        while j < n and s[j].isalpha():
            j += 1
        if j == i + 1:
            # Comando de un símbolo: \\, \%, \, ...
            ch = s[i + 1] if i + 1 < n else ""
            if ch == "\\":
                k = i + 2
                if k < n and s[k] == "*":
                    k += 1
                _, k = leer_opcional(s, k)
                out.append("<br />\n")
                return k
            if ch == "[":
                fin = s.index("\\]", i + 2)
                out.append(self.bloque_mate(s[i + 2 : fin]))
                return fin + 2
            if ch == "(":
                fin = s.index("\\)", i + 2)
                out.append("$" + self.mate(s[i + 2 : fin]) + "$")
                return fin + 2
            if ch in ACENTOS:
                letra, k = leer_grupo(s, i + 2)
                letra = letra.replace("\\i", "i")
                out.append(unicodedata.normalize("NFC", letra + ACENTOS[ch]))
                return k
            out.append(SIMBOLOS_TEXTO.get(ch, ch))
            return i + 2
        nombre = s[i + 1 : j]
        if nombre in ("v", "c", "u", "H", "r") and j < n and (s[j] == "{" or s[j] == " "):
            letra, k = leer_grupo(s, j)
            out.append(unicodedata.normalize("NFC", letra + ACENTOS[nombre]))
            return k
        estrella = False
        if j < n and s[j] == "*":
            estrella = True
            j += 1
        k = j

        def arg() -> str:
            nonlocal k
            contenido, k = leer_grupo(s, k)
            return contenido

        def opc() -> str | None:
            nonlocal k
            contenido, k = leer_opcional(s, k)
            return contenido

        # ── estructura ──
        if nombre == "begin":
            env = arg()
            return self.entorno(s, k, env, out)
        if nombre in ("chapter", "part"):
            opc()
            arg()
            return k
        if nombre in ("section", "subsection"):
            opc()
            titulo = arg()
            out.append(self.seccion(titulo, nombre == "subsection", estrella))
            return k
        if nombre == "label":
            self.registrar_etiqueta(arg().strip())
            return k
        if nombre == "caption":
            opc()
            self._caption = self.texto(arg()).strip()
            return k
        if nombre == "item":
            # \item fuera de una lista (no debería ocurrir)
            opc()
            out.append("\n\n")
            return k
        # ── referencias y citas ──
        if nombre in ("cref", "Cref", "autoref"):
            out.append(self.ref_placeholder(arg(), nombre == "Cref"))
            return k
        if nombre in ("ref", "eqref", "pageref"):
            r = self.ref_placeholder(arg(), False, solo_numero=True)
            out.append(f"({r})" if nombre == "eqref" else r)
            return k
        if nombre in ("parencite", "cite", "textcite", "parencites", "cites", "textcites", "footcite"):
            a1 = opc()
            a2 = opc()
            pre, post = (a1, a2) if a2 is not None else (None, a1)
            claves = []
            if nombre.endswith("s"):
                while True:
                    _, k2 = leer_opcional(s, k, True)
                    k = k2
                    kk = k
                    while kk < n and s[kk] in " \t\n":
                        kk += 1
                    if kk < n and s[kk] == "{":
                        k = kk
                        claves += [c.strip() for c in arg().split(",")]
                    else:
                        break
            else:
                claves = [c.strip() for c in arg().split(",")]
            self.citas += [c for c in claves if c not in self.citas]
            datos = {"claves": claves, "pre": self.texto(pre) if pre else None,
                     "post": self.texto(post.replace("~", " ")) if post else None,
                     "textual": nombre.startswith("text")}
            out.append("\x00CITA:" + json.dumps(datos, ensure_ascii=False) + "\x00")
            return k
        # ── formato ──
        if nombre in ("emph", "textit", "textsl"):
            out.append("<em>" + self.texto(arg()) + "</em>")
            return k
        if nombre == "textbf":
            out.append("<strong>" + self.texto(arg()) + "</strong>")
            return k
        if nombre == "dfn":
            opc()
            out.append('<strong className="dfn">' + self.texto(arg()) + "</strong>")
            return k
        if nombre in ("textsf", "Ax"):
            out.append('<span className="sf">' + self.texto(arg()) + "</span>")
            return k
        if nombre == "texttt":
            out.append("<code>" + self.texto(arg()) + "</code>")
            return k
        if nombre == "textsc":
            out.append('<span className="sc">' + self.texto(arg()) + "</span>")
            return k
        if nombre == "textup":
            out.append('<span className="recta">' + self.texto(arg()) + "</span>")
            return k
        if nombre in ("textnormal", "mbox", "text", "textrm", "hbox", "texorpdfstring"):
            contenido = arg()
            if nombre == "texorpdfstring":
                arg()
            out.append(self.texto(contenido))
            return k
        if nombre == "url":
            u = arg()
            out.append(f"[{u}]({u})")
            return k
        if nombre == "href":
            u = arg()
            t = arg()
            out.append(f"[{self.texto(t)}]({u})")
            return k
        if nombre == "footnote":
            out.append(" (" + self.texto(arg()) + ")")
            return k
        if nombre == "web":
            # Contenido solo para la web: se copia tal cual.
            out.append(arg())
            return k
        # ── árboles de bussproofs ──
        if nombre in ("AxiomC", "UnaryInfC", "BinaryInfC", "TrinaryInfC", "QuaternaryInfC", "RightLabel", "LeftLabel", "DisplayProof", "noLine", "singleLine", "doubleLine", "Axiom"):
            return self.bussproofs(nombre, s, k, out)
        if nombre in IGNORAR:
            for _ in range(IGNORAR[nombre]):
                arg()
            return k
        if nombre in SIMBOLOS_TEXTO:
            out.append(SIMBOLOS_TEXTO[nombre])
            # Un comando sin argumentos se "come" el espacio que le sigue.
            if k < n and s[k] == " " and nombre not in ("quad", "qquad"):
                k += 1
            if k < n and s.startswith("{}", k):
                k += 2
            return k
        # Macro matemática usada en texto: se pone entre $...$.
        if "\\" + nombre in self.macros:
            args = ""
            cuerpo = self.macros["\\" + nombre]
            nargs = max([int(x) for x in re.findall(r"#(\d)", cuerpo)] or [0])
            for _ in range(nargs):
                args += "{" + arg() + "}"
            out.append("$\\" + nombre + args + "$")
            return k
        self.aviso(f"comando desconocido \\{nombre}")
        return k

    def seccion(self, titulo_tex: str, sub: bool, sin_numero: bool) -> str:
        titulo = self.texto(titulo_tex).strip()
        p = self.pagina
        if sin_numero:
            ancla = re.sub(r"[^a-z0-9]+", "-", titulo.lower().encode("ascii", "ignore").decode()).strip("-") or "seccion"
            if not sub and p:
                p.secciones.append(Seccion(None, titulo, ancla))
            self.poner_objetivo("seccion", "", ancla)
            nivel = "h3" if sub else "h2"
            return f"\n\n<Seccion id=\"{ancla}\" nivel=\"{nivel}\">{titulo}</Seccion>\n\n"
        if sub:
            self.cont_subsec += 1
            numero = f"{self.cap_num}.{self.cont_sec}.{self.cont_subsec}"
            tipo = "subseccion"
        else:
            self.cont_sec += 1
            self.cont_subsec = 0
            numero = f"{self.cap_num}.{self.cont_sec}"
            tipo = "seccion"
        ancla = f"s{numero}"
        if not sub and p:
            p.secciones.append(Seccion(numero, titulo, ancla))
        self.poner_objetivo(tipo, numero, ancla)
        nivel = "h3" if sub else "h2"
        return f"\n\n<Seccion numero=\"{numero}\" nivel=\"{nivel}\">{titulo}</Seccion>\n\n"

    # ── entornos ──────────────────────────────────────────────────────────────
    def entorno(self, s: str, k: int, env: str, out: list[str]) -> int:
        ini, fin = buscar_fin_entorno(s, k, env)
        cuerpo = s[k:ini]
        out.append(self.convertir_entorno(env, cuerpo))
        return fin

    def convertir_entorno(self, env: str, cuerpo: str) -> str:
        base = env.rstrip("*")
        if base in ENUNCIADOS:
            return self.enunciado(base, cuerpo)
        if env in ("proof", "idea"):
            titulo, _ = leer_opcional(cuerpo, 0, True)
            t = self.texto(titulo).strip() if titulo else None
            if env == "idea":
                t = "Idea de la demostración"
            return self._demostracion(cuerpo, t)
        if env == "formal":
            return f"\n\n<Formalizacion>\n\n{self.texto(cuerpo).strip()}\n\n</Formalizacion>\n\n"
        if env == "axioma":
            nombre, i = leer_grupo(cuerpo, 0)
            sigla, i = leer_grupo(cuerpo, i)
            nombre_t = self.texto(nombre).strip()
            sigla_t = re.sub(r"<[^>]+>", "", self.texto(sigla)).strip()
            ancla = "ax-" + re.sub(r"[^a-z0-9]+", "-", sigla_t.lower().encode("ascii", "ignore").decode()).strip("-")
            self.axiomas.append((nombre_t, sigla_t, self.pagina.slug, ancla))
            self.poner_objetivo("axioma", sigla_t, ancla)
            return (f"\n\n<Axioma nombre={jsx_str(nombre_t)} sigla={jsx_str(sigla_t)} id=\"{ancla}\">\n\n"
                    f"{self.texto(cuerpo[i:]).strip()}\n\n</Axioma>\n\n")
        if env == "derivacion":
            _, i = leer_opcional(cuerpo, 0, True)
            return self.fitch(cuerpo[i:])
        if env == "desplegable":
            titulo, i = leer_grupo(cuerpo, 0)
            return (f"\n\n<Desplegable titulo={jsx_str(re.sub(r'<[^>]+>', '', self.texto(titulo)).strip())}>\n\n"
                    f"{self.texto(cuerpo[i:]).strip()}\n\n</Desplegable>\n\n")
        if env in ("enumerate", "enumerate*", "itemize", "description"):
            return self.lista(env, cuerpo)
        if env in ("equation", "equation*", "displaymath", "align", "align*", "gather", "gather*", "multline", "multline*", "flalign*", "alignat*", "eqnarray*"):
            if env == "alignat*":
                _, i = leer_grupo(cuerpo, 0)
                cuerpo = cuerpo[i:]
            return self.bloque_mate(cuerpo, env)
        if env in ("center", "flushleft", "flushright", "minipage"):
            if env == "minipage":
                _, i = leer_opcional(cuerpo, 0, True)
                _, i = leer_grupo(cuerpo, i)
                cuerpo = cuerpo[i:]
            return f"\n\n<div className=\"{'centrado' if env == 'center' else 'bloque'}\">\n\n{self.texto(cuerpo).strip()}\n\n</div>\n\n"
        if env == "multicols":
            num, i = leer_grupo(cuerpo, 0)
            return f"\n\n<div className=\"columnas-{num.strip()}\">\n\n{self.texto(cuerpo[i:]).strip()}\n\n</div>\n\n"
        if env in ("quote", "quotation"):
            return f"\n\n<blockquote>\n\n{self.texto(cuerpo).strip()}\n\n</blockquote>\n\n"
        if env in ("table", "figure"):
            return self.flotante(env, cuerpo)
        if env in ("tabular", "tabularx", "longtable", "tabular*"):
            return self.tabla(env, cuerpo)
        if env == "tikzpicture":
            self.aviso("figura TikZ: se muestra un enlace al PDF")
            return "\n\n<FiguraPdf href=\"\x00PDF\x00\" />\n\n"
        if env in ("array", "cases", "pmatrix", "bmatrix", "aligned", "gathered", "matrix", "smallmatrix"):
            # Solo deberían aparecer dentro de fórmulas.
            return f"$\\begin{{{env}}}{self.mate(cuerpo)}\\end{{{env}}}$"
        self.aviso(f"entorno desconocido {env}: se convierte su contenido")
        return self.texto(cuerpo)

    def enunciado(self, env: str, cuerpo: str) -> str:
        mostrado, estilo, _, _ = ENUNCIADOS[env]
        nombre, i = leer_opcional(cuerpo, 0, True)
        cuerpo = cuerpo[i:]
        if env == "ejercicio":
            self.cont_ejer += 1
            numero = f"{self.cap_num}.{self.cont_ejer}"
            ancla = f"ejercicio-{numero}"
        else:
            self.cont_teo += 1
            numero = f"{self.cap_num}.{self.cont_teo}"
            ancla = f"{env}-{numero}"
        self.poner_objetivo(env, numero, ancla)
        atr = f'tipo="{mostrado}" numero="{numero}" estilo="{estilo}" id="{ancla}"'
        if nombre:
            nombre_t = re.sub(r"<[^>]+>", "", self.texto(nombre)).strip()
            atr += f" nombre={jsx_str(nombre_t)}"
        contenido = self.texto(cuerpo).strip()
        return f"\n\n<Enunciado {atr}>\n\n{contenido}\n\n</Enunciado>\n\n"

    def _demostracion(self, cuerpo: str, titulo: str | None) -> str:
        # Quitar el [título] del principio si lo había.
        _, i = leer_opcional(cuerpo, 0, True)
        cuerpo = cuerpo[i:]
        atr = f" titulo={jsx_str(titulo)}" if titulo else ""
        return f"\n\n<Demostracion{atr}>\n\n{self.texto(cuerpo).strip()}\n\n</Demostracion>\n\n"

    def lista(self, env: str, cuerpo: str) -> str:
        opciones, i = leer_opcional(cuerpo, 0, True)
        cuerpo = cuerpo[i:]
        items = dividir_nivel_superior(cuerpo, "\\item")
        antes, items = items[0], items[1:]
        ordenada = env.startswith("enumerate")
        if ordenada:
            self.nivel_enum += 1
        nivel = self.nivel_enum
        estilo_etq = None
        if opciones and "label=" in opciones:
            m = re.search(r"label=\{?([^,}]*)\}?", opciones)
            estilo_etq = m.group(1) if m else None
        res = []
        for idx, item in enumerate(items, 1):
            etq_manual, j = leer_opcional(item, 0, True)
            item = item[j:]
            if env == "description":
                etq = self.texto(etq_manual or "").strip()
                numero = None
            elif ordenada:
                if etq_manual is not None:
                    etq = self.texto(etq_manual).strip()
                    numero = re.sub(r"[()]", "", etq)
                else:
                    if estilo_etq and "roman" in estilo_etq:
                        numero = a_romano_minus(idx)
                    elif estilo_etq and "alph" in estilo_etq or nivel == 2:
                        numero = "abcdefghijklmnopqrstuvwxyz"[idx - 1]
                    elif nivel >= 3:
                        numero = a_romano_minus(idx)
                    else:
                        numero = str(idx)
                    etq = f"({numero})"
            else:
                etq = etq_manual and self.texto(etq_manual).strip()
                numero = None
            if numero:
                objetivo_previo = self.objetivo
                # \label dentro de un item: se refiere al número del item.
                self.poner_objetivo("item", f"({numero})", objetivo_previo[2] if objetivo_previo else None)
            contenido = self.texto(item).strip()
            if numero:
                self.objetivo = objetivo_previo
            if env == "description":
                # La etiqueta va como texto (puede tener enlaces y fórmulas).
                res.append(f"<Item>\n\n<strong className=\"desc\">{etq}</strong>\n\n{contenido}\n\n</Item>")
                continue
            atr = f" etiqueta={jsx_str(etq)}" if etq else ""
            res.append(f"<Item{atr}>\n\n{contenido}\n\n</Item>")
        if ordenada:
            self.nivel_enum -= 1
        clase = {"itemize": "vinetas", "description": "descripcion"}.get(env, "numerada")
        en_linea = " enLinea" if env == "enumerate*" else ""
        return f"\n\n<Lista tipo=\"{clase}\"{en_linea}>\n\n" + "\n\n".join(res) + "\n\n</Lista>\n\n"

    def flotante(self, env: str, cuerpo: str) -> str:
        _, i = leer_opcional(cuerpo, 0, True)
        self._caption = None
        objetivo_previo = self.objetivo
        if env == "table":
            self.cont_cuadro += 1
            numero = f"{self.cap_num}.{self.cont_cuadro}"
            tipo, nombre, ancla = "cuadro", "Tabla", f"cuadro-{numero}"
        else:
            self.cont_fig += 1
            numero = f"{self.cap_num}.{self.cont_fig}"
            tipo, nombre, ancla = "figura", "Figura", f"figura-{numero}"
        self.poner_objetivo(tipo, numero, ancla)
        contenido = self.texto(cuerpo[i:]).strip()
        pie = self._caption or ""
        self.objetivo = objetivo_previo
        return (f"\n\n<Flotante tipo=\"{nombre}\" numero=\"{numero}\" id=\"{ancla}\" pie={jsx_str(pie)}>\n\n"
                f"{contenido}\n\n</Flotante>\n\n")

    def tabla(self, env: str, cuerpo: str) -> str:
        if env in ("tabularx", "tabular*"):
            _, i = leer_grupo(cuerpo, 0)
            cuerpo = cuerpo[i:]
        _, i = leer_opcional(cuerpo, 0, True)
        _, i = leer_grupo(cuerpo, i)  # especificación de columnas
        cuerpo = cuerpo[i:]
        cabecera_tex = ""
        if "\\endfirsthead" in cuerpo:
            cabecera_tex, resto = cuerpo.split("\\endfirsthead", 1)
            resto = resto.split("\\endhead", 1)[-1]
            cuerpo = resto.split("\\endfoot", 1)[-1] if "\\endfoot" in resto else resto
        elif "\\endhead" in cuerpo:
            cabecera_tex, cuerpo = cuerpo.split("\\endhead", 1)
        filas_html = []

        def filas(tex: str, celda: str) -> list[str]:
            res = []
            for fila in dividir_nivel_superior(tex, "\\\\"):
                fila = re.sub(r"^\s*\[[^\]]*\]", "", fila)  # \\[4pt]
                fila = re.sub(r"\\(toprule|midrule|bottomrule|hline|addlinespace)(\[[^\]]*\])?", "", fila)
                fila = re.sub(r"\\c(mid)?rule(\([^)]*\))?\{[^}]*\}", "", fila)
                if not fila.strip():
                    continue
                celdas = []
                for c in dividir_nivel_superior(fila, "&"):
                    c = c.strip()
                    m = re.match(r"\\multicolumn\s*\{(\d+)\}", c)
                    atr = ""
                    if m:
                        _, j = leer_grupo(c, m.end())
                        contenido, _ = leer_grupo(c, j)
                        atr = f" colSpan={{{m.group(1)}}}"
                        c = contenido
                    html = self.texto(c).strip().replace("\n", " ")
                    celdas.append(f"<{celda}{atr}>{html}</{celda}>")
                res.append("<tr>" + "".join(celdas) + "</tr>")
            return res

        cab = filas(cabecera_tex, "th") if cabecera_tex.strip() else []
        cuerpo_f = filas(cuerpo, "td")
        html = '<div className="tabla-envoltura">\n<table className="tabla-libro">\n'
        if cab:
            html += "<thead>\n" + "\n".join(cab) + "\n</thead>\n"
        html += "<tbody>\n" + "\n".join(cuerpo_f) + "\n</tbody>\n</table>\n</div>"
        filas_html.append(html)
        return "\n\n" + "\n".join(filas_html) + "\n\n"

    # ── derivaciones de Fitch (paquete fitch) ────────────────────────────────
    def fitch(self, cuerpo: str) -> str:
        lineas = []
        prof = 0
        recien_cerrado = False
        i = 0
        n = len(cuerpo)
        actual = None
        while i < n:
            if cuerpo[i] != "\\":
                i += 1
                continue
            m = re.compile(r"\\([a-zA-Z]+)").match(cuerpo, i)
            if not m:
                i += 2
                continue
            cmd = m.group(1)
            k = m.end()
            if cmd == "open":
                prof += 1
                i = k
                continue
            if cmd == "close":
                prof -= 1
                recien_cerrado = True
                i = k
                continue
            if cmd in ("hypo", "have"):
                _, k = leer_grupo(cuerpo, k)  # número de línea (se renumera)
                guardia, k = leer_opcional(cuerpo, k, True)
                formula, k = leer_grupo(cuerpo, k)
                actual = {"n": prof + 1, "f": self.mate(formula)}
                if cmd == "hypo":
                    actual["h"] = True
                    if recien_cerrado:
                        actual["s"] = True
                if guardia:
                    actual["v"] = {str(prof + 1): self.mate(guardia)}
                recien_cerrado = False
                lineas.append(actual)
                i = k
                continue
            if cmd == "guard":
                nivel_rel, k = leer_opcional(cuerpo, k, True)
                var, k = leer_grupo(cuerpo, k)
                if actual is not None:
                    nivel = prof + 1 - (int(nivel_rel) - 1 if nivel_rel else 0)
                    actual.setdefault("v", {})[str(nivel)] = self.mate(var)
                i = k
                continue
            if cmd in ("by", "jI", "jE", "jRAA", "jR", "jAx", "jT"):
                if cmd in ("jI", "jE"):
                    op, k = leer_grupo(cuerpo, k)
                    lin, k = leer_grupo(cuerpo, k)
                    regla = f"${self.mate(op)}${cmd[1]}"
                elif cmd == "jRAA":
                    lin, k = leer_grupo(cuerpo, k)
                    regla = "RAA"
                elif cmd == "jR":
                    lin, k = leer_grupo(cuerpo, k)
                    regla = "Reit"
                elif cmd == "jAx":
                    ax, k = leer_grupo(cuerpo, k)
                    lin = ""
                    regla = re.sub(r"<[^>]+>", "", self.texto(ax))
                else:
                    r, k = leer_grupo(cuerpo, k)
                    lin, k = leer_grupo(cuerpo, k)
                    regla = re.sub(r"<[^>]+>", "", self.texto(r)).replace("\\$", "$")
                lin = lin.replace("--", "–").replace("-", "–").strip()
                if actual is not None:
                    actual["r"] = (regla + (" " + lin if lin else "")).strip()
                i = k
                continue
            i = k
        datos = json.dumps(lineas, ensure_ascii=False)
        return f"\n\n<Derivacion>\n<Fitch lineas={{{datos}}} />\n</Derivacion>\n\n"

    # ── árboles de prueba (bussproofs) ───────────────────────────────────────
    def bussproofs(self, nombre: str, s: str, k: int, out: list[str]) -> int:
        def arg():
            nonlocal k
            contenido, k = leer_grupo(s, k)
            return contenido

        def contenido_formula(tex: str) -> str:
            tex = tex.strip()
            if tex.startswith("$") and tex.endswith("$"):
                return self.mate(tex[1:-1])
            return "\\text{" + re.sub(r"<[^>]+>", "", self.texto(tex)) + "}" if tex else ""

        izq, der = self.etiqueta_arbol
        if nombre in ("AxiomC", "Axiom"):
            self.arbol.append({"c": contenido_formula(arg())})
        elif nombre in ("UnaryInfC", "BinaryInfC", "TrinaryInfC", "QuaternaryInfC"):
            cuantos = {"Unary": 1, "Binary": 2, "Trinary": 3, "Quaternary": 4}[nombre.replace("InfC", "")]
            hijos = self.arbol[-cuantos:]
            del self.arbol[-cuantos:]
            nodo = {"c": contenido_formula(arg()), "h": hijos}
            if der:
                nodo["d"] = der
            if izq:
                nodo["i"] = izq
            self.arbol.append(nodo)
            self.etiqueta_arbol = (None, None)
        elif nombre == "RightLabel":
            t = arg()
            t = re.sub(r"\\(scriptsize|small|footnotesize)\s*", "", t).strip()
            self.etiqueta_arbol = (izq, self.texto(t).strip())
        elif nombre == "LeftLabel":
            t = re.sub(r"\\(scriptsize|small|footnotesize)\s*", "", arg()).strip()
            self.etiqueta_arbol = (self.texto(t).strip(), der)
        elif nombre == "DisplayProof":
            if self.arbol:
                raiz = self.arbol.pop()
                out.append(f"<ArbolPrueba arbol={{{json.dumps(raiz, ensure_ascii=False)}}} />")
            self.arbol = []
        return k

    # ── páginas ───────────────────────────────────────────────────────────────
    def convertir_pagina(self, p: Pagina, cap_num: str):
        self.pagina = p
        self.cap_num = cap_num
        self.cont_sec = self.cont_subsec = self.cont_teo = self.cont_ejer = self.cont_fig = self.cont_cuadro = 0
        tex = quitar_comentarios(p.archivo.read_text(encoding="utf-8"))
        m = re.search(r"\\chapter(\*?)\s*(\[[^\]]*\])?\s*\{", tex)
        cuerpo = tex
        if m:
            titulo, fin = leer_grupo(tex, m.end() - 1)
            p.titulo = self.texto(titulo).strip()
            tipo = "apendice" if p.tipo == "apendice" else "capitulo"
            self.poner_objetivo(tipo, cap_num, None)
            cuerpo = tex[fin:]
        p.mdx = self.texto(cuerpo)


# ──────────────────────────────────────────────────────────────────────────────
# Programa principal
# ──────────────────────────────────────────────────────────────────────────────


def limpiar_mdx(texto: str) -> str:
    lineas = [l.strip() for l in texto.split("\n")]
    texto = "\n".join(lineas)
    texto = re.sub(r"\n{3,}", "\n\n", texto)
    # Un <br /> justo antes de un bloque sobra.
    texto = re.sub(r"<br />\n\n", "\n\n", texto)
    return texto.strip() + "\n"


def leer_estructura(raiz: Path) -> tuple[list[Parte], list[Pagina]]:
    main = quitar_comentarios((raiz / "main.tex").read_text(encoding="utf-8"))
    partes: list[Parte] = []
    paginas: list[Pagina] = []
    en_apendice = False
    for m in re.finditer(r"\\(part|include|input|appendix)\b(\{([^}]*)\})?(\\label\{([^}]*)\})?", main):
        cmd = m.group(1)
        if cmd == "appendix":
            en_apendice = True
            continue
        arg = m.group(3) or ""
        if cmd == "part":
            partes.append(Parte(ROMANOS[len(partes)], arg, m.group(5)))
            continue
        ruta = raiz / (arg if arg.endswith(".tex") else arg + ".tex")
        if not ruta.exists() or "preambulo" in arg:
            continue
        nombre = ruta.stem
        if nombre == "portada":
            continue
        if arg.startswith("preliminares"):
            paginas.append(Pagina(slug={"prologo": "prologo", "notacion": "notacion"}.get(nombre, nombre), archivo=ruta, tipo="preliminar"))
        elif en_apendice:
            letra = "ABCDEFGH"[sum(1 for p in paginas if p.tipo == "apendice")]
            paginas.append(Pagina(slug=f"apendice-{letra.lower()}", archivo=ruta, tipo="apendice", numero=letra))
        else:
            num = str(sum(1 for p in paginas if p.tipo == "capitulo") + 1)
            paginas.append(Pagina(slug=f"capitulo-{num}", archivo=ruta, tipo="capitulo", numero=num, parte=len(partes) - 1))
    return partes, paginas


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("libro", type=Path, help="carpeta del proyecto LaTeX (la que tiene main.tex)")
    ap.add_argument("--salida", type=Path, default=Path("src/content/libros/zfc"))
    ap.add_argument("--libro", dest="libro_slug", default="teoria-formal-de-conjuntos-zfc")
    ap.add_argument("--pdf", default="/libros/zfc/teoria-formal-de-conjuntos-zfc.pdf", help="ruta del PDF en la web")
    args = ap.parse_args()
    raiz: Path = args.libro
    salida: Path = args.salida
    salida.mkdir(parents=True, exist_ok=True)

    macros = macros_katex((raiz / "preambulo" / "macros.tex").read_text(encoding="utf-8"))
    conv = Conversor(raiz, args.libro_slug, macros)
    partes, paginas = leer_estructura(raiz)

    # Etiquetas de partes
    for p in partes:
        if p.etiqueta:
            conv.etiquetas[p.etiqueta] = Etiqueta("parte", p.numero, "", None)

    # Primera pasada: convertir todo (registra etiquetas, citas y axiomas).
    for p in paginas:
        conv.convertir_pagina(p, p.numero or "0")

    # Bibliografía
    bib_ruta = next((raiz / "bibliografia").glob("*.bib"), None)
    conv.bib = leer_bib(bib_ruta.read_text(encoding="utf-8")) if bib_ruta else {}
    conv.etiquetas_bib = etiquetas_alfabeticas(conv.bib, conv.citas)

    # Segunda pasada: resolver referencias y escribir.
    escritos = []
    for p in paginas:
        conv._slug_resolviendo = p.slug
        p.mdx = limpiar_mdx(conv.resolver_refs(p.mdx))
        for s in p.secciones:
            s.titulo = conv.resolver_refs(s.titulo)

    # Páginas generadas: índice de axiomas y bibliografía.
    paginas_extra = []
    ax = ["Los axiomas de $\\ZFC$ se enuncian a lo largo del libro en cuanto se dispone de las nociones "
          "necesarias para formularlos. Esta lista indica dónde aparece cada uno; el apéndice A los reúne todos, "
          "escritos en el lenguaje primitivo $\\Lin$.", "", '<Lista tipo="vinetas">', ""]
    for nombre, sigla, slug, ancla in conv.axiomas:
        num = next((p.numero for p in paginas if p.slug == slug), "")
        ax.append(f"<Item>\n\n[{nombre} (<span className=\"sf\">{sigla}</span>)](/libros/{args.libro_slug}/{slug}#{ancla}), capítulo {num}\n\n</Item>\n")
    ax.append("</Lista>")
    paginas_extra.append(("indice-de-axiomas", "\n".join(ax) + "\n"))

    bib_lineas = ["Fuentes citadas en el libro, con la clave que se usa en el texto.", "", '<Lista tipo="bibliografia">', ""]
    for k in sorted(conv.citas, key=lambda k: conv.etiquetas_bib.get(k, k).lower()):
        e = conv.bib.get(k)
        if not e:
            conv.avisos.append(f"[bibliografia] cita sin entrada en el .bib: {k}")
            continue
        auts = autores(e.get("author", e.get("editor", "")))
        nombres = ", ".join((f"{a[0]} {a[1]} {a[2]}").replace("  ", " ").strip() for a in auts)
        if len(auts) > 1:
            nombres = ", ".join((f"{a[0]} {a[1]} {a[2]}").replace("  ", " ").strip() for a in auts[:-1]) + " y " + (f"{auts[-1][0]} {auts[-1][1]} {auts[-1][2]}").replace("  ", " ").strip()
        titulo = conv.texto(e.get("title", "").replace("{", "").replace("}", ""))
        detalles = []
        if e.get("journal"):
            j = f"<em>{conv.texto(e['journal'])}</em>"
            if e.get("volume"):
                j += f" {e['volume']}"
            detalles.append(j)
        if e.get("booktitle"):
            detalles.append("En <em>" + conv.texto(e["booktitle"]) + "</em>")
        if e.get("edition"):
            detalles.append(f"{e['edition']}.ª ed.")
        if e.get("series"):
            detalles.append(conv.texto(e["series"]))
        if e.get("publisher"):
            detalles.append(conv.texto(e["publisher"]))
        if e.get("address"):
            detalles.append(conv.texto(e["address"]))
        if e.get("year"):
            detalles.append(e["year"])
        if e.get("pages"):
            detalles.append("págs. " + e["pages"].replace("--", "–"))
        cursiva = e["_tipo"] in ("book", "thesis", "phdthesis", "mastersthesis")
        t = f"<em>{titulo}</em>" if cursiva else f"«{titulo}»"
        etq = conv.etiquetas_bib.get(k, k)
        bib_lineas.append(f'<Item etiqueta={jsx_str("[" + etq + "]")} id="ref-{k}">\n\n{nombres}. {t}. {", ".join(detalles)}.\n\n</Item>\n')
    bib_lineas.append("</Lista>")
    paginas_extra.append(("bibliografia", "\n".join(bib_lineas) + "\n"))

    # indice.json (conservando páginas del PDF del índice anterior)
    paginas_pdf: dict[str, int] = {}
    previo = salida / "indice.json"
    if previo.exists():
        viejo = json.loads(previo.read_text(encoding="utf-8"))
        entradas_v = viejo.get("preliminares", []) + [e for pt in viejo.get("partes", []) for e in pt["entradas"]] + viejo.get("apendices", []) + viejo.get("finales", [])
        for e in entradas_v:
            paginas_pdf[e["slug"]] = e.get("paginaPdf")
            for s in e.get("secciones", []):
                paginas_pdf[e["slug"] + "#" + (s.get("numero") or s["titulo"])] = s.get("paginaPdf")

    aviso_gen = ("{/* Archivo generado por scripts/latex-a-web/convertir.py a partir del proyecto LaTeX. "
                 "No lo edites a mano: cambia el .tex y vuelve a ejecutar el script. */}\n\n")
    for p in paginas:
        pag = paginas_pdf.get(p.slug)
        p.mdx = p.mdx.replace("\x00PDF\x00", args.pdf + (f"#page={pag}" if pag else ""))
        (salida / f"{p.slug}.mdx").write_text(aviso_gen + p.mdx, encoding="utf-8")
        escritos.append(p.slug)
    for slug, contenido in paginas_extra:
        (salida / f"{slug}.mdx").write_text(aviso_gen + contenido, encoding="utf-8")
        escritos.append(slug)

    # macros.json
    (salida / "macros.json").write_text(json.dumps(macros, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    def entrada(slug, titulo, numero=None, secciones=()):
        d = {"slug": slug}
        if numero:
            d["numero"] = numero
        d["titulo"] = titulo
        if paginas_pdf.get(slug):
            d["paginaPdf"] = paginas_pdf[slug]
        d["secciones"] = []
        for s in secciones:
            ds = {}
            if s.numero:
                ds["numero"] = s.numero
            ds["titulo"] = s.titulo
            ds["ancla"] = s.ancla
            clave = slug + "#" + (s.numero or s.titulo)
            if paginas_pdf.get(clave):
                ds["paginaPdf"] = paginas_pdf[clave]
            d["secciones"].append(ds)
        return d

    def titulo_toc(t: str) -> str:
        # Quita etiquetas JSX; deja las fórmulas $...$.
        return re.sub(r"<[^>]+>", "", t).replace("\u00a0", " ")

    indice = {
        "preliminares": [entrada("indice-de-axiomas", "Índice de axiomas")] + [
            entrada(p.slug, titulo_toc(p.titulo), None, p.secciones) for p in paginas if p.tipo == "preliminar"
        ],
        "partes": [
            {"numero": pt.numero, "titulo": titulo_toc(conv.texto(pt.titulo)),
             "entradas": [entrada(p.slug, titulo_toc(p.titulo), p.numero, p.secciones) for p in paginas if p.tipo == "capitulo" and p.parte == idx]}
            for idx, pt in enumerate(partes)
        ],
        "apendices": [entrada(p.slug, titulo_toc(p.titulo), p.numero, p.secciones) for p in paginas if p.tipo == "apendice"],
        "finales": [entrada("bibliografia", "Bibliografía")],
    }
    (salida / "indice.json").write_text(json.dumps(indice, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # capitulos.ts
    lineas_ts = ["// Generado por scripts/latex-a-web/convertir.py. No lo edites a mano.",
                 "// Páginas del libro que ya tienen versión web.", "",
                 "export const capitulos = {"]
    for slug in escritos:
        lineas_ts.append(f'  "{slug}": () => import("./{slug}.mdx"),')
    lineas_ts.append("};")
    (salida / "capitulos.ts").write_text("\n".join(lineas_ts) + "\n", encoding="utf-8")

    print(f"Listo: {len(escritos)} páginas en {salida}")
    if conv.avisos:
        print(f"{len(conv.avisos)} avisos:")
        vistos = set()
        for a in conv.avisos:
            if a not in vistos:
                print("  " + a)
                vistos.add(a)


if __name__ == "__main__":
    main()
