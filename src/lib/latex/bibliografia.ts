// Lee referencias.bib (biblatex, estilo alphabetic).
import { leerGrupo } from "./lectura";

export type EntradaBib = Record<string, string>;

export function leerBib(texto: string): Map<string, EntradaBib> {
  const entradas = new Map<string, EntradaBib>();
  const patron = /@(\w+)\s*\{\s*([^,\s]+)\s*,/g;
  for (let m = patron.exec(texto); m; m = patron.exec(texto)) {
    const tipo = m[1].toLowerCase();
    if (["comment", "string", "preamble"].includes(tipo)) continue;
    const llave = texto.indexOf("{", m.index);
    const [cuerpo, fin] = leerGrupo(texto, llave);
    const campos: EntradaBib = { _tipo: tipo };
    const campo = /(\w+)\s*=\s*/g;
    campo.lastIndex = cuerpo.indexOf(",") + 1;
    for (let c = campo.exec(cuerpo); c; c = campo.exec(cuerpo)) {
      let k = campo.lastIndex;
      let valor: string;
      if (cuerpo[k] === "{") [valor, k] = leerGrupo(cuerpo, k);
      else if (cuerpo[k] === '"') {
        const f = cuerpo.indexOf('"', k + 1);
        valor = cuerpo.slice(k + 1, f);
        k = f + 1;
      } else {
        const f = cuerpo.slice(k).search(/[,\n]/);
        valor = f < 0 ? cuerpo.slice(k) : cuerpo.slice(k, k + f);
        k += valor.length;
      }
      campos[c[1].toLowerCase()] = valor.replace(/\s+/g, " ").trim();
      campo.lastIndex = k;
    }
    entradas.set(m[2], campos);
    patron.lastIndex = fin;
  }
  return entradas;
}

const PREFIJO = "(?:von|van|de|der|del|la|le)";

/** [nombre, prefijo, apellido] de cada autor. */
export function autores(campo: string): [string, string, string][] {
  return campo.split(/\s+and\s+/).map((bruto) => {
    const a = bruto.trim().replace(/^\{|\}$/g, "");
    let nombre: string, apellido: string;
    if (a.includes(",")) {
      const k = a.indexOf(",");
      apellido = a.slice(0, k).trim();
      nombre = a.slice(k + 1).trim();
    } else {
      const p = a.split(/\s+/);
      apellido = p.pop() ?? "";
      nombre = p.join(" ");
    }
    let prefijo = "";
    const delante = apellido.match(new RegExp(`^(${PREFIJO}\\s+)+`));
    const detras = nombre.match(new RegExp(`\\s(${PREFIJO}(?:\\s+${PREFIJO})*)$`));
    if (delante) {
      prefijo = delante[0].trim();
      apellido = apellido.slice(delante[0].length);
    } else if (detras) {
      prefijo = detras[1];
      nombre = nombre.slice(0, detras.index);
    }
    return [nombre.trim(), prefijo, apellido.replace(/^[{} ]+|[{} ]+$/g, "")];
  });
}

/** Claves del estilo alphabetic: [Kun80], [HJ99], [A+12]… */
export function etiquetasBib(bib: Map<string, EntradaBib>, claves: string[]): Map<string, string> {
  const base = new Map<string, string>();
  for (const k of claves) {
    const e = bib.get(k) ?? {};
    const a = autores(limpiar(e.author ?? e.editor ?? "Anónimo"));
    const anio = (e.year ?? e.date ?? "").replace(/\D/g, "").slice(0, 4).slice(-2);
    const pref = a.length === 1 ? a[0][2].slice(0, 3) : a.length <= 3 ? a.map((x) => x[2][0]).join("") : `${a[0][2][0]}+`;
    base.set(k, pref + anio);
  }
  const grupos = new Map<string, string[]>();
  for (const k of [...claves].sort((x, y) => (bib.get(x)?.title ?? "").localeCompare(bib.get(y)?.title ?? ""))) {
    const b = base.get(k)!;
    grupos.set(b, [...(grupos.get(b) ?? []), k]);
  }
  const final = new Map<string, string>();
  for (const [b, ks] of grupos) ks.forEach((k, i) => final.set(k, ks.length === 1 ? b : b + "abcdefghij"[i]));
  return final;
}

const ACENTOS: Record<string, string> = { "'": "\u0301", "`": "\u0300", '"': "\u0308", "^": "\u0302", "~": "\u0303", v: "\u030c", c: "\u0327", H: "\u030b" };

/** Quita llaves y resuelve los acentos de TeX de un campo. */
export function limpiar(s: string): string {
  return s
    .replace(/\{?\\([`'"^~])\{?\\?([a-zA-Z])\}?\}?/g, (_, a: string, l: string) => (l + ACENTOS[a]).normalize("NFC"))
    .replace(/\{?\\([vcH])[ {]([a-zA-Z])\}?\}?/g, (_, a: string, l: string) => (l + ACENTOS[a]).normalize("NFC"))
    .replace(/\\([&%])/g, "$1")
    .replace(/\\l(?![a-z])\s?/g, "ł")
    .replace(/\\o(?![a-z])\s?/g, "ø");
}

const nombreCompleto = (a: [string, string, string]) => a.filter(Boolean).join(" ");

/** Lista de obras citadas, en HTML. */
export function htmlBibliografia(bib: Map<string, EntradaBib>, claves: string[], etiquetas: Map<string, string>): string {
  const items = [...claves]
    .sort((a, b) => (etiquetas.get(a) ?? a).toLowerCase().localeCompare((etiquetas.get(b) ?? b).toLowerCase()))
    .map((k) => {
      const e = Object.fromEntries(Object.entries(bib.get(k) ?? {}).map(([c, v]) => [c, limpiar(v).replace(/[{}]/g, "").replace(/--/g, "–")]));
      const quienes = autores(e.author ?? e.editor ?? "").map(nombreCompleto);
      const nombres = quienes.length > 1 ? `${quienes.slice(0, -1).join(", ")} y ${quienes.at(-1)}` : quienes[0];
      const esLibro = ["book", "thesis", "phdthesis", "mastersthesis"].includes(e._tipo);
      const detalles = [
        e.journal && `<em>${e.journal}</em>${e.volume ? ` ${e.volume}` : ""}`,
        e.booktitle && `En <em>${e.booktitle}</em>`,
        e.edition && `${e.edition}.ª ed.`,
        e.series,
        e.publisher,
        e.address,
        e.year ?? e.date,
        e.pages && `págs. ${e.pages}`,
      ].filter(Boolean);
      return `<li id="ref-${k}"><span class="item-etiqueta">[${etiquetas.get(k) ?? k}]</span><div class="item-cuerpo"><p>${nombres}. ${esLibro ? `<em>${e.title}</em>` : `«${e.title}»`}. ${detalles.join(", ")}.</p></div></li>`;
    });
  return `<ul class="lista lista-bibliografia">${items.join("")}</ul>`;
}
