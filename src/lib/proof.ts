// Colores y símbolos de los archivos .proof, como en la extensión de VS Code «Proof»:
// las reglas son las de su proof.tmLanguage.json y los símbolos, los de su symbols.js.

export type Trozo = {
  texto: string;
  /** Clase de color: ver .codigo-proof en globals.css. */
  clase?: string;
  /** Símbolo que se dibuja en lugar del texto. */
  simbolo?: string;
  /** Carpeta del resultado que nombra. */
  carpeta?: string;
  /** Ancho, en letras, que se devuelve antes de este trozo para que las columnas sigan alineadas. */
  hueco?: number;
};

const NOMBRE = "[A-Za-z]\\w*'*";
const AL_INICIO: [RegExp, (string | undefined)[]][] = [
  [new RegExp(`^(\\s*)(theorem|axiom)(\\s+)(${NOMBRE})`), [undefined, "control", undefined, "funcion"]],
  [/^(\s*)(logic)(\s+)(classical|intuitionistic)\b/, [undefined, "control", undefined, "constante"]],
  [/^(\s*)(define|constant|function|relation)\b/, [undefined, "definicion"]],
  [new RegExp(`^(\\s*)(box)(\\s+)(${NOMBRE})`), [undefined, "control", undefined, "caja"]],
  [new RegExp(`^(\\s*)(?!(?:forall|exists)\\b)(${NOMBRE})(?=\\s*:(?!=))`), [undefined, "etiqueta"]],
];
const EXPRESION = new RegExp(
  [
    "(?<razon>\\bby\\b)(?:(?<hueco>\\s+)(?<regla>intro|apply|both|part|either|cases|iff|witness|obtain|contradiction|absurd|refl|rewrite|todo)\\b(?!'))?",
    "(?<cuantificador>\\b(?:forall|exists)\\b!?(?![\\w']))",
    "(?<logico>\\b(?:not|and|or)\\b(?!'))",
    "(?<constante>\\b(?:true|false)\\b(?!'))",
    "(?<control>\\b(?:let|assume|proof|qed|the|such|that|with|for|over|def|property|import|as)\\b(?!'))",
    `(?<funcion>\\b${NOMBRE}(?:\\.[A-Za-z0-9]\\w*'*)+)`,
    `(?<llamada>\\b${NOMBRE}(?=[({]))`,
    `(?<nombre>\\b${NOMBRE})`,
    "(?<numero>\\b\\d+\\b)",
    "(?<operador>[-+*/^<>=!&|~@%$?\\\\]+|:=)",
  ].join("|"),
  "g",
);

const SIMBOLOS: Record<string, string> = {
  forall: "∀", exists: "∃", "exists!": "∃!", not: "¬", and: "∧", or: "∨", "->": "→", "<->": "↔",
  false: "⊥", true: "⊤", "!=": "≠", "=>": "↦", "<=": "≤", ">=": "≥",
  in: "∈", subset: "⊆", empty: "∅", union: "∪", inter: "∩",
};
/** «∀x», no «∀ x». */
const PEGADOS = new Set(["forall", "exists", "exists!", "not"]);
/** Letras que ocupa un símbolo. */
export const anchoSimbolo = (s: string) => [...s].length + 0.25;

const PREFIJOS: Record<string, string> = {
  teo: "teorema", lema: "lema", lem: "lema", prop: "proposicion", cor: "corolario", ej: "ejemplo", regla: "regla",
};

/** teo_doble_inclusion -> teorema-doble-inclusion. Los nombres de los .proof salen de la etiqueta del resultado. */
function carpetaDe(nombre: string): string | undefined {
  const m = nombre.match(/^([a-z]+)_(\w+)$/);
  if (!m) return undefined;
  const definicion = m[1] === "def" && m[2].match(/^(\w+)_existe$/);
  if (definicion) return `definicion-${definicion[1].replace(/_/g, "-")}`;
  return PREFIJOS[m[1]] && `${PREFIJOS[m[1]]}-${m[2].replace(/_/g, "-")}`;
}

/**
 * Divide una línea en trozos con su color.
 * `definidos` dice en qué carpeta se define cada símbolo o axioma.
 */
export function colorear(linea: string, conSimbolos: boolean, definidos: Record<string, string> = {}): Trozo[] {
  const almohadilla = linea.indexOf("#");
  const codigo = almohadilla < 0 ? linea : linea.slice(0, almohadilla);
  const trozos: Trozo[] = [];
  const poner = (texto: string | undefined, clase?: string) => {
    if (!texto) return;
    const conNombre = clase === "funcion" || clase === "llamada" || clase === undefined;
    trozos.push({ texto, clase: clase === "llamada" ? "funcion" : clase, carpeta: conNombre ? (carpetaDe(texto) ?? (Object.hasOwn(definidos, texto) ? definidos[texto] : undefined)) : undefined });
  };

  let resto = codigo;
  for (const [patron, clases] of AL_INICIO) {
    const m = resto.match(patron);
    if (!m) continue;
    m.slice(1).forEach((t, i) => poner(t, clases[i]));
    resto = resto.slice(m[0].length);
    break;
  }
  let i = 0;
  for (const m of resto.matchAll(EXPRESION)) {
    if (m.index > i) trozos.push({ texto: resto.slice(i, m.index) });
    const g = m.groups!;
    if (g.razon) {
      poner(g.razon, "control");
      if (g.hueco) trozos.push({ texto: g.hueco });
      poner(g.regla, g.regla === "todo" ? "error" : "regla");
    } else if (g.nombre) poner(g.nombre);
    else {
      const [clase, texto] = Object.entries(g).find(([, v]) => v !== undefined)!;
      poner(texto, clase === "cuantificador" || clase === "logico" ? "operador" : clase);
    }
    i = m.index + m[0].length;
  }
  if (i < resto.length) trozos.push({ texto: resto.slice(i) });
  if (conSimbolos) dibujarSimbolos(trozos);
  if (almohadilla >= 0) trozos.push({ texto: linea.slice(almohadilla), clase: "comentario" });
  return trozos;
}

/** Cambia las palabras por símbolos y devuelve antes de cada «by» el ancho que se perdió, si estaba alineado. */
function dibujarSimbolos(trozos: Trozo[]) {
  let perdido = 0;
  let devuelto = 0;
  for (let k = 0; k < trozos.length; k++) {
    const t = trozos[k];
    if (t.texto === "by" && /\s\s$/.test(trozos[k - 1]?.texto ?? "") && perdido > devuelto) {
      t.hueco = perdido - devuelto;
      devuelto = perdido;
    }
    const simbolo = Object.hasOwn(SIMBOLOS, t.texto) ? SIMBOLOS[t.texto] : undefined;
    if (!simbolo || t.clase === "etiqueta") continue;
    t.simbolo = simbolo;
    perdido += t.texto.length - anchoSimbolo(simbolo);
    const siguiente = trozos[k + 1];
    if (PEGADOS.has(t.texto) && siguiente?.texto.startsWith(" ")) {
      siguiente.texto = siguiente.texto.slice(1);
      perdido += 1;
    }
  }
}
