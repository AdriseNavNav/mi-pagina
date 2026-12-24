// Traduce el LaTeX del libro a HTML.
//
// Las fórmulas no se componen aquí: quedan como <span class="tx">LaTeX</span> (o "tx d" si van
// centradas) y las dibuja KaTeX después, en el servidor o en el navegador (ver src/lib/mate.ts).
// Los enlaces a otras partes del libro se escriben como href="@pagina#ancla".

import { autores, limpiar, type EntradaBib } from "./bibliografia";
import { dividir, finEntorno, finMate, leerGrupo, leerOpcional } from "./lectura";

/** Tipo de resultado: [nombre, estilo, singular y plural en las referencias]. */
export const TIPOS: Record<string, [string, "teorema" | "definicion" | "observacion", string, string]> = {
  teorema: ["Teorema", "teorema", "teorema", "teoremas"],
  lema: ["Lema", "teorema", "lema", "lemas"],
  proposicion: ["Proposición", "teorema", "proposición", "proposiciones"],
  corolario: ["Corolario", "teorema", "corolario", "corolarios"],
  metateorema: ["Metateorema", "teorema", "metateorema", "metateoremas"],
  metalema: ["Metalema", "teorema", "metalema", "metalemas"],
  metacorolario: ["Metacorolario", "teorema", "metacorolario", "metacorolarios"],
  metaproposicion: ["Metaproposición", "teorema", "metaproposición", "metaproposiciones"],
  "regla derivada": ["Regla derivada", "teorema", "regla derivada", "reglas derivadas"],
  definicion: ["Definición", "definicion", "definición", "definiciones"],
  metadefinicion: ["Metadefinición", "definicion", "metadefinición", "metadefiniciones"],
  ejemplo: ["Ejemplo", "definicion", "ejemplo", "ejemplos"],
  metaejemplo: ["Metaejemplo", "definicion", "metaejemplo", "metaejemplos"],
  notacion: ["Notación", "definicion", "notación", "notaciones"],
  convenio: ["Convenio", "definicion", "convenio", "convenios"],
  observacion: ["Observación", "observacion", "observación", "observaciones"],
  ejercicio: ["Ejercicio", "definicion", "ejercicio", "ejercicios"],
};

const OTROS_TIPOS: Record<string, [string, string]> = {
  capitulo: ["capítulo", "capítulos"],
  apendice: ["apéndice", "apéndices"],
  parte: ["parte", "partes"],
  seccion: ["apartado", "apartados"],
  tabla: ["tabla", "tablas"],
  figura: ["figura", "figuras"],
  ecuacion: ["ecuación", "ecuaciones"],
  punto: ["punto", "puntos"],
};

export type Etiqueta = {
  tipo: string;
  numero: string;
  /** Página del lector: "capitulo-6/6-2". */
  pagina: string;
  ancla?: string;
  /** Carpeta del resultado, si la etiqueta es de uno. */
  carpeta?: string;
  /** Bloque del capítulo donde está; sirve para saber en qué página queda al dividirlo. */
  bloque?: number;
};

/** Los títulos quedan en LaTeX: ver Conversor.titulo. */
export type Bloque =
  | { t: "html"; html: string }
  | { t: "resultado"; carpeta: string; modo: "todo" | "enunciado" | "demostracion" }
  | { t: "seccion"; numero?: string; titulo: string }
  | { t: "subseccion"; numero?: string; titulo: string; ancla: string; html: string }
  | { t: "web"; componente: string; props: Record<string, string> };

/** Línea de una derivación al estilo de Fitch. */
export type Linea = {
  /** Número de la línea; falta en las filas que continúan la anterior. */
  n?: string;
  /** Barras verticales; la derivación principal es 1. */
  d: number;
  /** Fórmula (LaTeX). */
  f: string;
  /** Es la última fila de la hipótesis de su caja: se subraya. */
  h?: 1;
  /** Empieza una caja justo después de cerrar otra: se separan las barras. */
  s?: 1;
  /** Variables propias que se fijan en cada nivel. */
  v?: Record<number, string>;
  /** Justificación (HTML). */
  r?: string;
};

export type Libro = {
  etiquetas: Map<string, Etiqueta>;
  /** Carpeta -> etiqueta. */
  carpetas: Map<string, Etiqueta>;
  siglas: Map<string, string>;
  bib: Map<string, EntradaBib>;
  clavesBib: Map<string, string>;
  /** SVG de una figura y sus medidas en puntos de LaTeX, si existe. */
  figura: (numero: string) => { src: string; ancho: number; alto: number } | undefined;
};

const AB = "\ue010";
const CE = "\ue011";
const ACENTOS: Record<string, string> = {
  "'": "\u0301", "`": "\u0300", '"': "\u0308", "^": "\u0302", "~": "\u0303", "=": "\u0304", ".": "\u0307",
};
/** Acentos que se escriben con una letra: \v{C}. */
const ACENTOS_LETRA: Record<string, string> = { v: "\u030c", c: "\u0327", H: "\u030b", u: "\u0306", k: "\u0328" };
const SIMBOLOS: Record<string, string> = {
  "%": "%", "&": "&amp;", "#": "#", _: "_", $: "$", "{": "{", "}": "}", ",": "\u2009", " ": " ", ";": " ", ":": " ",
  "!": "", "/": "", "-": "\u00ad", "@": "", ldots: "…", dots: "…", S: "§", LaTeX: "LaTeX", TeX: "TeX", quad: "\u2003", qquad: "\u2003\u2003",
  textbullet: "•", textbackslash: "\\", slash: "/", ss: "ß", o: "ø", l: "ł",
};
/** Comandos sin efecto en la web, con el número de argumentos que se descartan. */
const IGNORAR: Record<string, number> = {
  small: 0, footnotesize: 0, scriptsize: 0, normalsize: 0, large: 0, Large: 0, centering: 0, raggedright: 0, raggedleft: 0,
  arraybackslash: 0, noindent: 0, medskip: 0, bigskip: 0, smallskip: 0, par: 0, newpage: 0, clearpage: 0, cleardoublepage: 0,
  phantomsection: 0, hfill: 0, sloppy: 0, itshape: 0, bfseries: 0, normalfont: 0, sffamily: 0, allowbreak: 0, nopagebreak: 0,
  index: 1, vspace: 1, hspace: 1, markright: 1, markboth: 2, addcontentsline: 3, setlength: 2, renewcommand: 2, thispagestyle: 1,
};

export const escapar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const sinEtiquetas = (html: string) => html.replace(/<[^>]+>/g, "");
const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** KaTeX no entiende @{…} en las columnas de array: el separador pasa a ser una columna más. */
function sinArrobas(tabla: string): string {
  const inicio = "\\begin{array}".length;
  const [columnas, k] = leerGrupo(tabla, inicio);
  const cols: string[] = [];
  const separadores: Record<number, string> = {}; // columna que tiene delante cada uno
  for (let i = 0; i < columnas.length; i++) {
    if (columnas[i] === "@") {
      const [separador, fin] = leerGrupo(columnas, i + 1);
      if (separador.trim()) separadores[cols.length] = separador;
      i = fin - 1;
    } else if (/[lcr]/.test(columnas[i])) cols.push(columnas[i]);
  }
  const filas = dividir(tabla.slice(k, -"\\end{array}".length), "\\\\").map((fila) => {
    if (!fila.trim()) return fila;
    return dividir(fila, "&").flatMap((celda, j) => (j in separadores ? [separadores[j], celda] : [celda])).join(" & ");
  });
  const nuevas = cols.map((c, j) => (j in separadores ? `c${c}` : c)).join("");
  return `\\begin{array}{${nuevas}}${filas.join("\\\\")}\\end{array}`;
}

export function aAncla(titulo: string) {
  const t = sinEtiquetas(titulo).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return t.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "seccion";
}

export class Conversor {
  // Contadores del capítulo en curso.
  capitulo = "";
  seccion = 0;
  subseccion = 0;
  resultado = 0;
  ejercicio = 0;
  ecuacion = 0;
  figura = 0;
  tabla = 0;

  /** Páginas divididas por secciones (capítulos) o de una sola pieza (apéndices, prólogo…). */
  porSecciones = false;
  pagina = "";
  /** Se llama al encontrar \resultado, para que quien arma el libro lleve la cuenta. */
  alResultado?: (carpeta: string, modo: string) => void;
  /** Bloques de primer nivel emitidos hasta ahora. */
  bloques: Bloque[] = [];
  avisos: string[] = [];
  citas: string[] = [];

  private objetivo?: Omit<Etiqueta, "pagina">;
  /** Bloque que se está convirtiendo. */
  private bloqueActual = 0;
  private nivelEnum = 0;
  private cuentaLista = 0;
  private pie = "";
  private anclas = new Set<string>();
  private arbol: string[] = [];
  private reglaArbol = ["", ""];

  constructor(private libro: Libro, private macros: Record<string, string>) {}

  empezar(pagina: string, capitulo: string, porSecciones: boolean) {
    Object.assign(this, { pagina, capitulo, porSecciones, seccion: 0, subseccion: 0, resultado: 0, ejercicio: 0, ecuacion: 0, figura: 0, tabla: 0 });
    this.bloques = [];
    this.anclas = new Set();
  }

  aviso(m: string) {
    this.avisos.push(`[${this.pagina}] ${m}`);
  }

  apuntar(o: Omit<Etiqueta, "pagina">) {
    this.objetivo = o;
  }

  etiquetar(nombre: string) {
    if (!this.objetivo) return this.aviso(`\\label{${nombre}} sin elemento numerado`);
    if (!this.libro.etiquetas.has(nombre)) this.libro.etiquetas.set(nombre, { ...this.objetivo, pagina: this.pagina, bloque: this.bloqueActual });
  }

  // ── Bloques y párrafos ────────────────────────────────────────────────────

  /** Convierte un texto completo: lo reparte en párrafos y bloques. */
  html(tex: string): string {
    return this.parrafos(this.texto(tex));
  }

  /** Lo mismo para algo que va dentro de una línea (títulos, celdas, pies). */
  enLinea(tex: string): string {
    return this.texto(tex).replace(/[\ue010\ue011]/g, "").replace(/\s+/g, " ").trim();
  }

  private parrafos(bruto: string): string {
    let salida = "";
    for (const trozo of bruto.split(/(\ue010[^\ue011]*\ue011)/)) {
      if (trozo[0] === AB) salida += trozo.slice(1, -1);
      else for (const p of trozo.split(/\n\s*\n/)) if (p.trim()) salida += `<p>${p.trim()}</p>`;
    }
    return salida;
  }

  private bloque(html: string) {
    return AB + html + CE;
  }

  /** Convierte el texto de un capítulo en bloques: narración, resultados y encabezados. */
  convertirCapitulo(tex: string): Bloque[] {
    let i = 0;
    const patron = /\\(resultado\*?|demostracion|section\*?|subsection\*?|web)(?=[\s[{])/g;
    const narrar = (hasta: number) => {
      const trozo = tex.slice(i, hasta);
      if (!trozo.trim()) return;
      this.bloqueActual = this.bloques.length;
      const html = this.html(trozo);
      if (html) this.bloques.push({ t: "html", html });
    };
    for (let m = patron.exec(tex); m; m = patron.exec(tex)) {
      narrar(m.index);
      let k = patron.lastIndex;
      const estrella = m[1].endsWith("*");
      const comando = m[1].replace("*", "");
      if (comando.endsWith("section")) [, k] = leerOpcional(tex, k, true);
      const [arg, fin] = leerGrupo(tex, k);
      k = fin;
      if (comando === "resultado" || comando === "demostracion") {
        const modo = comando === "demostracion" ? "demostracion" : estrella ? "enunciado" : "todo";
        this.bloqueActual = this.bloques.push({ t: "resultado", carpeta: arg.trim(), modo }) - 1;
        this.alResultado?.(arg.trim(), modo);
      } else if (comando === "web") {
        const w = arg.trim().match(/^<(\w+)\s*([\s\S]*?)\/?>/);
        if (w) this.bloques.push({ t: "web", componente: w[1], props: Object.fromEntries([...w[2].matchAll(/(\w+)="([^"]*)"/g)].map((p) => [p[1], p[2]])) });
      } else this.encabezado(arg, comando === "subsection", estrella);
      i = patron.lastIndex = k;
    }
    narrar(tex.length);
    return this.bloques;
  }

  /** Título de un capítulo o apartado: sin enlaces ni los saltos de línea que solo sirven en el PDF. */
  titulo(tex: string) {
    return this.enLinea(tex).replace(/\s*<br>\s*/g, " ").replace(/<\/?a\b[^>]*>/g, "");
  }

  private encabezado(tex: string, sub: boolean, sinNumero: boolean) {
    const titulo = this.titulo(tex);
    let numero: string | undefined;
    if (!sinNumero) {
      if (sub) numero = `${this.capitulo}.${this.seccion}.${++this.subseccion}`;
      else {
        numero = `${this.capitulo}.${++this.seccion}`;
        this.subseccion = 0;
      }
    }
    if (!sub && this.porSecciones) {
      this.bloques.push({ t: "seccion", numero, titulo: tex });
      this.apuntar({ tipo: "seccion", numero: numero ?? titulo });
      return;
    }
    let ancla = numero ? `s-${numero}` : aAncla(titulo);
    for (let k = 2, base = ancla; this.anclas.has(ancla); k++) ancla = `${base}-${k}`;
    this.anclas.add(ancla);
    const n = sub ? 3 : 2;
    const html = `<h${n} id="${ancla}">${numero ? `<span class="seccion-numero">${numero}</span>` : ""}${titulo}</h${n}>`;
    this.bloques.push({ t: "subseccion", numero, titulo: tex, ancla, html });
    this.apuntar({ tipo: "seccion", numero: numero ?? titulo, ancla });
  }

  // ── Fórmulas ──────────────────────────────────────────────────────────────

  mate(m: string): string {
    return m
      .replace(/\\label\{[^}]*\}/g, "")
      .replace(/\\(nonumber|notag)(?![a-zA-Z])/g, "")
      .replace(/\\(abs|norm)\*/g, "\\$1Auto")
      .replace(/\\Ax(?![a-zA-Z])/g, "\\textsf")
      .replace(/\\(?:[cC]ref|ref)\{([^}]*)\}/g, (_, c: string) => `\\text{${sinEtiquetas(this.referencia(c, "c"))}}`)
      .replace(/\\begin\{array\}\{[^}]*@[\s\S]*?\\end\{array\}/g, sinArrobas)
      .trim()
      .replace(/\\$/, "\\ "); // un «\ » final pierde su espacio con trim
  }

  /** Fórmula en línea, sin componer. */
  formula(m: string) {
    return `<span class="tx">${escapar(this.mate(m))}</span>`;
  }

  private centrada(m: string, entorno = "", numero = "") {
    let t = this.mate(m);
    if (/^(align|flalign|alignat|eqnarray)/.test(entorno)) t = `\\begin{aligned}${t}\\end{aligned}`;
    else if (/^(gather|multline)/.test(entorno)) t = `\\begin{gathered}${t}\\end{gathered}`;
    if (numero) t += `\\tag{${numero}}`;
    return `<span class="tx d">${escapar(t)}</span>`;
  }

  // ── Referencias y citas ───────────────────────────────────────────────────

  /** Enlace al destino de una etiqueta. */
  private enlace(e: Etiqueta, texto: string) {
    const datos = e.carpeta ? ` data-r="${e.carpeta}"` : "";
    return `<a href="@${e.pagina}${e.ancla ? `#${e.ancla}` : ""}"${datos}>${texto}</a>`;
  }

  /** modo: "c" minúscula, "C" mayúscula, "n" solo el número. */
  referencia(claves: string, modo: "c" | "C" | "n"): string {
    const lista = claves.split(",").map((c) => c.trim()).filter(Boolean);
    const grupos: { tipo: string; es: (Etiqueta | string)[] }[] = [];
    for (const c of lista) {
      const e = this.libro.etiquetas.get(c);
      if (!e) this.aviso(`referencia no encontrada: ${c}`);
      const tipo = e?.tipo ?? "?";
      const ultimo = grupos.at(-1);
      if (ultimo?.tipo === tipo) ultimo.es.push(e ?? c);
      else grupos.push({ tipo, es: [e ?? c] });
    }
    const unir = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs.at(-1)}`);
    if (modo === "n") return unir(grupos.flatMap((g) => g.es).map((e) => (typeof e === "string" ? "??" : this.enlace(e, e.numero))));
    return unir(
      grupos.map(({ tipo, es }, k) => {
        const t = TIPOS[tipo];
        const [uno, varios] = t ? [t[2], t[3]] : (OTROS_TIPOS[tipo] ?? ["", ""]);
        let nombre = es.length === 1 ? uno : varios;
        if (modo === "C" && k === 0) nombre = mayuscula(nombre);
        return unir(
          es.map((e, i) => (typeof e === "string" ? "??" : this.enlace(e, (i === 0 && nombre ? `${nombre}\u00a0` : "") + e.numero))),
        );
      }),
    );
  }

  /** «Requiere …»: enlaces a los resultados de unas carpetas, como \Cref. */
  requisitos(lista: string): string {
    return lista
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean)
      .map((c) => {
        const e = this.libro.carpetas.get(c);
        if (!e) {
          this.aviso(`resultado desconocido en \\requiere: ${c}`);
          return c;
        }
        return this.enlace(e, TIPOS[e.tipo] ? `${TIPOS[e.tipo][0]}\u00a0${e.numero}` : e.numero);
      })
      .join(", ");
  }

  /** Nombre de un axioma o teoría: Ext, Sep_\varphi, [ZF-]. Las siglas enlazan con su axioma. */
  axioma(nombre: string): string {
    const [base, sub] = nombre.trim().split("_", 2);
    const texto = base === "[ZF-]" ? "[ZF<sup>−</sup>]" : escapar(base);
    const carpeta = this.libro.siglas.get(base);
    const e = carpeta && this.libro.carpetas.get(carpeta);
    return `<b class="ax">${e ? this.enlace(e, texto) : texto}</b>${sub ? this.formula(`{}_{${sub}}`) : ""}`;
  }

  private cita(claves: string[], textual: boolean, antes?: string, despues?: string) {
    for (const c of claves) if (!this.citas.includes(c)) this.citas.push(c);
    const partes = claves.map((k) => {
      const enlace = `<a href="@bibliografia#ref-${k}">\ue020${k}\ue021</a>`;
      if (!textual) return enlace;
      const e = this.libro.bib.get(k) ?? {};
      const a = autores(limpiar(e.author ?? e.editor ?? k));
      const nombre = a.length === 1 ? `${a[0][1]} ${a[0][2]}`.trim() : a.length === 2 ? `${a[0][2]} y ${a[1][2]}` : `${a[0][2]} et al.`;
      return `${nombre} [${enlace}${despues ? `, ${despues}` : ""}]`;
    });
    if (textual) return partes.join("; ");
    return `[${antes ? `${antes} ` : ""}${partes.join(", ")}${despues ? `, ${despues}` : ""}]`;
  }

  // ── Texto ─────────────────────────────────────────────────────────────────

  private texto(s: string): string {
    const out: string[] = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === "\\") i = this.comando(s, i, out);
      else if (c === "$") {
        const j = finMate(s, i);
        out.push(this.formula(s.slice(i + 1, j)));
        i = j + 1;
      } else if (c === "{") {
        let dentro: string;
        [dentro, i] = leerGrupo(s, i);
        out.push(this.texto(dentro));
      } else if (c === "}") i++;
      else if (s.startsWith("---", i)) {
        out.push("—");
        i += 3;
      } else if (s.startsWith("--", i)) {
        out.push("–");
        i += 2;
      } else if (s.startsWith("``", i) || s.startsWith("''", i)) {
        out.push(c === "`" ? "“" : "”");
        i += 2;
      } else {
        out.push(c === "~" ? "\u00a0" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === "&" ? " " : c);
        i++;
      }
    }
    return out.join("");
  }

  private comando(s: string, i: number, out: string[]): number {
    const palabra = /[a-zA-Z]+/y;
    palabra.lastIndex = i + 1;
    const m = palabra.exec(s);
    if (!m) {
      const ch = s[i + 1] ?? "";
      if (ch === "\\") {
        const [, k] = leerOpcional(s, s[i + 2] === "*" ? i + 3 : i + 2);
        out.push("<br>");
        return k;
      }
      if (ch === "[" || ch === "(") {
        const fin = s.indexOf(ch === "[" ? "\\]" : "\\)", i + 2);
        const dentro = s.slice(i + 2, fin);
        out.push(ch === "[" ? this.centrada(dentro) : this.formula(dentro));
        return fin + 2;
      }
      if (ACENTOS[ch]) {
        const [letra, k] = leerGrupo(s, i + 2);
        out.push((letra.replace("\\i", "i") + ACENTOS[ch]).normalize("NFC"));
        return k;
      }
      out.push(SIMBOLOS[ch] ?? ch);
      return i + 2;
    }
    const nombre = m[0];
    let k = i + 1 + nombre.length;
    if (s[k] === "*") k++;
    const arg = () => {
      const [g, f] = leerGrupo(s, k);
      k = f;
      return g;
    };
    const opc = () => {
      const [g, f] = leerOpcional(s, k);
      k = f;
      return g;
    };
    const envolver = (etiqueta: string, clase = "") => {
      const dentro = this.texto(arg());
      out.push(`<${etiqueta}${clase ? ` class="${clase}"` : ""}>${dentro}</${etiqueta}>`);
      return k;
    };

    switch (nombre) {
      case "begin": {
        const env = arg();
        const [ini, fin] = finEntorno(s, k, env);
        out.push(this.entorno(env, s.slice(k, ini)));
        return fin;
      }
      case "label":
        this.etiquetar(arg().trim());
        return k;
      case "caption":
        opc();
        this.pie = this.enLinea(arg());
        return k;
      case "cref":
      case "Cref":
        out.push(this.referencia(arg(), nombre === "Cref" ? "C" : "c"));
        return k;
      case "ref":
        out.push(this.referencia(arg(), "n"));
        return k;
      case "eqref":
        out.push(`(${this.referencia(arg(), "n")})`);
        return k;
      case "parencite":
      case "textcite":
      case "cite":
      case "parencites": {
        const a1 = opc();
        const a2 = opc();
        const claves: string[] = [];
        do claves.push(...arg().split(",").map((c) => c.trim()));
        while (nombre === "parencites" && s[k] === "{");
        const texto = (t: string | null) => (t ? this.enLinea(t) : undefined);
        out.push(this.cita(claves, nombre === "textcite", texto(a2 === null ? null : a1), texto(a2 ?? a1)));
        return k;
      }
      case "emph":
      case "textit":
        return envolver("em");
      case "textbf":
        return envolver("strong");
      case "dfn":
        opc();
        return envolver("strong", "dfn");
      case "textsf":
      case "Ax":
        return envolver("span", "sf");
      case "texttt":
        return envolver("code");
      case "textsc":
        return envolver("span", "sc");
      case "textup":
        return envolver("span", "recta");
      case "enquote":
        out.push(`«${this.texto(arg())}»`);
        return k;
      case "textnormal":
      case "textrm":
      case "text":
      case "mbox":
        out.push(this.texto(arg()));
        return k;
      case "texorpdfstring":
        out.push(this.texto(arg()));
        arg();
        return k;
      case "rescierre":
        out.push('<span class="recta">(Resultado de cierre.)</span>');
        return k;
      case "url": {
        const u = arg();
        out.push(`<a href="${u}">${u}</a>`);
        return k;
      }
      case "subsubsection":
      case "paragraph": {
        const t = this.enLinea(arg());
        out.push(nombre === "paragraph" ? `<strong>${t}</strong> ` : this.bloque(`<h4>${t}</h4>`));
        return k;
      }
      case "textcolor":
        arg();
        out.push(this.texto(arg()));
        return k;
      case "AxiomC":
      case "UnaryInfC":
      case "BinaryInfC":
      case "TrinaryInfC":
      case "RightLabel":
      case "LeftLabel":
      case "DisplayProof":
        return this.arbolDePrueba(nombre, s, k, out);
    }
    if (nombre in ACENTOS_LETRA) {
      out.push((arg() + ACENTOS_LETRA[nombre]).normalize("NFC"));
      return k;
    }
    if (nombre in IGNORAR) {
      for (let n = 0; n < IGNORAR[nombre]; n++) arg();
      if (nombre === "par") out.push("\n\n");
      return k;
    }
    if (nombre in SIMBOLOS) {
      out.push(SIMBOLOS[nombre]);
      if (s[k] === " " && !nombre.endsWith("quad")) k++;
      return s.startsWith("{}", k) ? k + 2 : k;
    }
    if (`\\${nombre}` in this.macros) {
      // Una macro de fórmulas usada en el texto.
      const cuantos = Math.max(0, ...[...this.macros[`\\${nombre}`].matchAll(/#(\d)/g)].map((x) => Number(x[1])));
      let t = `\\${nombre}`;
      for (let n = 0; n < cuantos; n++) t += `{${arg()}}`;
      out.push(this.formula(t));
      return k;
    }
    this.aviso(`comando desconocido \\${nombre}`);
    return k;
  }

  // ── Entornos ──────────────────────────────────────────────────────────────

  private entorno(env: string, cuerpo: string): string {
    const base = env.replace(/\*$/, "");
    if (base in TIPOS) return this.enunciadoSuelto(base, cuerpo);
    switch (base) {
      case "equation":
        if (env.endsWith("*")) return this.centrada(cuerpo);
        {
          const numero = `${this.capitulo}.${++this.ecuacion}`;
          const antes = this.objetivo;
          this.objetivo = { ...antes, tipo: "ecuacion", numero };
          const l = cuerpo.match(/\\label\{([^}]*)\}/);
          if (l) this.etiquetar(l[1]);
          this.objetivo = antes;
          return this.centrada(cuerpo, "", numero);
        }
      case "align":
      case "gather":
      case "multline":
      case "flalign":
        return this.centrada(cuerpo, base);
      case "enumerate":
      case "itemize":
      case "description":
        return this.lista(base, cuerpo);
      case "center":
        return this.bloque(`<div class="centrado">${this.html(cuerpo)}</div>`);
      case "flushright":
        return this.bloque(`<div class="a-la-derecha">${this.html(cuerpo)}</div>`);
      case "flushleft":
        return this.bloque(this.html(cuerpo));
      case "quote":
      case "quotation":
        return this.bloque(`<blockquote>${this.html(cuerpo)}</blockquote>`);
      case "proof": {
        const [t, k] = leerOpcional(cuerpo, 0, true);
        return this.bloque(`<p><em>${t ? this.enLinea(t) : "Demostración"}.</em></p>${this.html(cuerpo.slice(k))}`);
      }
      case "desplegable": {
        const [t, k] = leerGrupo(cuerpo, 0);
        return this.bloque(`<details class="desplegable"><summary>${this.enLinea(t)}</summary><div>${this.html(cuerpo.slice(k))}</div></details>`);
      }
      case "table":
      case "figure":
        return this.flotante(base, cuerpo);
      case "tabular":
      case "tabularx":
      case "longtable":
        return this.cuadricula(base, cuerpo);
      case "tikzpicture": {
        const n = `${this.capitulo}.${this.figura}`;
        const f = this.libro.figura(n);
        if (!f) {
          this.aviso(`falta el SVG de la figura ${n}: ver scripts/figuras-y-portadas.sh`);
          return "";
        }
        // Se ve en proporción al texto: en el libro la letra es de 10 puntos.
        return this.bloque(`<img class="figura" src="${f.src}" alt="Figura ${n}" width="${f.ancho}" height="${f.alto}" style="width:${f.ancho / 10}em">`);
      }
    }
    this.aviso(`entorno desconocido ${env}`);
    return this.texto(cuerpo);
  }

  private enunciadoSuelto(tipo: string, tex: string): string {
    const [nombre, k] = leerOpcional(tex, 0, true);
    const numero = `${this.capitulo}.${tipo === "ejercicio" ? ++this.ejercicio : ++this.resultado}`;
    const ancla = `${tipo}-${numero}`;
    this.apuntar({ tipo, numero, ancla });
    const [mostrado, estilo] = TIPOS[tipo];
    const titulo = `${mostrado} ${numero}${nombre ? ` (${this.enLinea(nombre)})` : ""}.`;
    const cuerpo = this.html(tex.slice(k));
    return this.bloque(`<div id="${ancla}" class="enunciado enunciado-${estilo}"><span class="enunciado-titulo">${titulo}</span> <div class="enunciado-cuerpo">${cuerpo}</div></div>`);
  }

  private lista(tipo: string, tex: string): string {
    const [opciones, k] = leerOpcional(tex, 0, true);
    const items = dividir(tex.slice(k), "\\item").slice(1);
    const numerada = tipo === "enumerate";
    if (numerada) this.nivelEnum++;
    const plantilla = opciones?.match(/label=((?:\{[^}]*\}|[^,{])+(?:\{[^}]*\}|[^,{])*)/)?.[1];
    const formato = plantilla?.replace(/^\\textup\{(.*)\}$/, "$1") ?? (this.nivelEnum === 1 ? "(\\arabic*)" : "(\\alph*)");
    let n = opciones?.includes("resume") ? this.cuentaLista : 0;
    const antes = this.objetivo;
    const html = items.map((item) => {
      const [manual, j] = leerOpcional(item, 0, true);
      let etiqueta = manual === null ? "" : this.enLinea(manual);
      if (numerada && manual === null) {
        n++;
        etiqueta = formato
          .replace("\\arabic*", String(n))
          .replace("\\alph*", "abcdefghijklmnopqrstuvwxyz"[n - 1])
          .replace("\\roman*", ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"][n - 1] ?? String(n));
        this.objetivo = { ...antes, tipo: "punto", numero: etiqueta.replace(/[()]/g, "") };
      }
      const cuerpo = this.html(item.slice(j));
      if (tipo === "description") return `<li><strong class="desc">${etiqueta}</strong><div class="item-cuerpo">${cuerpo}</div></li>`;
      return `<li>${etiqueta ? `<span class="item-etiqueta">${etiqueta}</span>` : ""}<div class="item-cuerpo">${cuerpo}</div></li>`;
    });
    this.objetivo = antes;
    if (numerada) {
      this.nivelEnum--;
      this.cuentaLista = n;
    }
    const clase = { enumerate: "numerada", itemize: "vinetas", description: "descripcion" }[tipo];
    return this.bloque(`<ul class="lista lista-${clase}">${html.join("")}</ul>`);
  }

  private flotante(tipo: string, tex: string): string {
    const [, k] = leerOpcional(tex, 0, true);
    const esTabla = tipo === "table";
    const numero = `${this.capitulo}.${esTabla ? ++this.tabla : ++this.figura}`;
    const ancla = `${esTabla ? "tabla" : "figura"}-${numero}`;
    const antes = this.objetivo;
    this.pie = "";
    this.apuntar({ tipo: esTabla ? "tabla" : "figura", numero, ancla });
    const cuerpo = this.html(tex.slice(k));
    this.objetivo = antes;
    return this.bloque(
      `<figure id="${ancla}" class="flotante"><div class="flotante-cuerpo">${cuerpo}</div><figcaption><strong>${esTabla ? "Tabla" : "Figura"} ${numero}.</strong> ${this.pie}</figcaption></figure>`,
    );
  }

  private cuadricula(env: string, tex: string): string {
    let k = 0;
    if (env === "tabularx") [, k] = leerGrupo(tex, k);
    [, k] = leerOpcional(tex, k, true);
    [, k] = leerGrupo(tex, k); // especificación de columnas
    let cuerpo = tex.slice(k);
    let cabecera = "";
    if (cuerpo.includes("\\endfirsthead")) {
      [cabecera, cuerpo] = [cuerpo.split("\\endfirsthead")[0], cuerpo.split("\\endfoot").at(-1)!.split("\\endhead").at(-1)!];
    } else if (cuerpo.split("\\midrule").length === 2) [cabecera, cuerpo] = cuerpo.split("\\midrule");
    const filas = (t: string, celda: string) =>
      dividir(t, "\\\\")
        .map((f) => f.replace(/^\s*\[[^\]]*\]/, "").replace(/\\(toprule|midrule|bottomrule|hline|addlinespace)(\[[^\]]*\])?/g, ""))
        .filter((f) => f.trim())
        .map((f) => {
          const celdas = dividir(f, "&").map((bruta) => {
            let c = bruta.trim();
            let atributos = "";
            const m = c.match(/^\\multicolumn\s*\{(\d+)\}/);
            if (m) {
              const [, j] = leerGrupo(c, m[0].length);
              [c] = leerGrupo(c, j);
              atributos = ` colspan="${m[1]}"`;
            }
            return `<${celda}${atributos}>${this.enLinea(c)}</${celda}>`;
          });
          return `<tr>${celdas.join("")}</tr>`;
        })
        .join("");
    const cab = cabecera.trim() ? `<thead>${filas(cabecera, "th")}</thead>` : "";
    return this.bloque(`<div class="tabla-envoltura"><table class="tabla-libro">${cab}<tbody>${filas(cuerpo, "td")}</tbody></table></div>`);
  }

  /** Árboles de reglas de bussproofs. */
  private arbolDePrueba(nombre: string, s: string, k: number, out: string[]): number {
    if (nombre === "DisplayProof") {
      out.push(`<span class="arbol-prueba">${this.arbol.pop() ?? ""}</span>`);
      this.arbol = [];
      return k;
    }
    const [tex, fin] = leerGrupo(s, k);
    const contenido = this.enLinea(tex);
    if (nombre === "RightLabel") this.reglaArbol[1] = contenido;
    else if (nombre === "LeftLabel") this.reglaArbol[0] = contenido;
    else if (nombre === "AxiomC") this.arbol.push(`<span class="arbol-hoja">${contenido}</span>`);
    else {
      const cuantos = { UnaryInfC: 1, BinaryInfC: 2, TrinaryInfC: 3 }[nombre]!;
      const premisas = this.arbol.splice(-cuantos).join("");
      const [izq, der] = this.reglaArbol;
      this.reglaArbol = ["", ""];
      this.arbol.push(
        `<span class="arbol-nodo"><span class="arbol-premisas">${premisas}</span><span class="arbol-linea">` +
          (izq && `<span class="arbol-etq arbol-etq-izq">${izq}</span>`) +
          (der && `<span class="arbol-etq arbol-etq-der">${der}</span>`) +
          `</span><span class="arbol-conclusion">${contenido}</span></span>`,
      );
    }
    return fin;
  }

  // ── Derivaciones al estilo de Fitch (cuadro.tex) ──────────────────────────

  derivacion(cuerpo: string): Linea[] {
    const lineas: Linea[] = [];
    let prof = 0;
    let cerrada = false;
    let actual: Linea | undefined; // fila en curso
    let primera: Linea | undefined; // fila numerada a la que pertenece
    let i = 0;
    const arg = () => {
      const [g, k] = leerGrupo(cuerpo, i);
      i = k;
      return g;
    };
    const opc = () => {
      const [g, k] = leerOpcional(cuerpo, i, true);
      i = k;
      return g;
    };
    const justificar = (regla: string, citadas: string) => {
      if (!primera) return;
      const num = citadas.trim().replace(/-+/g, "–").replace(/,\s*/g, ", ");
      const nueva = [regla.trim(), num].filter(Boolean).join(" ");
      // Una justificación larga puede seguir en la fila siguiente: se vuelve a unir.
      primera.r = [primera.r, nueva].filter(Boolean).join(" ");
    };
    const patron = /\\([a-zA-Z]+)/g;
    for (;;) {
      patron.lastIndex = i;
      const m = patron.exec(cuerpo);
      if (!m) break;
      i = patron.lastIndex;
      switch (m[1]) {
        case "open":
          prof++;
          break;
        case "close":
          prof--;
          cerrada = true;
          break;
        case "hypo":
        case "have":
          actual = primera = { n: arg().trim(), d: prof + 1, f: this.mate(arg()) };
          if (m[1] === "hypo") {
            actual.h = 1;
            if (cerrada) actual.s = 1;
          }
          cerrada = false;
          lineas.push(actual);
          break;
        case "hypocont":
        case "havecont": {
          const f = this.mate(arg());
          if (f === "\\mbox{}" || !f) break;
          const sigue: Linea = { d: prof + 1, f };
          if (m[1] === "hypocont" && actual?.h) {
            delete actual.h;
            sigue.h = 1;
          }
          lineas.push(sigue);
          actual = sigue;
          break;
        }
        case "guard":
        case "guarda": {
          const nivel = prof + 1 - (Number(opc() ?? 1) - 1);
          const v = this.mate(arg());
          if (m[1] === "guarda") arg();
          if (actual) (actual.v ??= {})[nivel] = v;
          break;
        }
        case "jI":
        case "jE": {
          const op = this.formula(arg());
          justificar(op + m[1][1], arg());
          break;
        }
        case "jRAA":
          justificar("RAA", arg());
          break;
        case "jR":
          justificar("Reit", arg());
          break;
        case "jAx":
          justificar(this.axioma(arg()), "");
          break;
        case "by":
        case "jT": {
          const regla = arg().replace(/\\textsf\{([^}]*)\}/g, "\\ax{$1}");
          const html = regla
            .split(/(\\ax\{[^}]*\})/)
            .map((t) => (t.startsWith("\\ax{") ? this.axioma(t.slice(4, -1)) : this.texto(t)))
            .join("");
          justificar(html, arg());
          break;
        }
        default:
          this.aviso(`comando desconocido en un cuadro: \\${m[1]}`);
      }
    }
    return lineas;
  }
}
