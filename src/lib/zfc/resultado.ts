// Lo que muestra la web de un resultado, leído de su carpeta en math/resultados/ZFC1.

import { Conversor, TIPOS, type Linea } from "../latex/conversor";
import { finEntorno, leerGrupo } from "../latex/lectura";
import { leerResultado, tamanoResultado } from "./fuentes";
import { esAxioma, libroZfc, type LibroZfc } from "./libro";

export const RUTA_LIBRO = "/libros/teoria-formal-de-conjuntos-zfc";
export const RUTA_RESULTADOS = "/math/proposition";

export type DatosResultado = {
  carpeta: string;
  estilo: "axioma" | "teorema" | "definicion" | "observacion";
  /** "Teorema 6.6", "Axioma de Extensionalidad". */
  rotulo: string;
  titulo?: string;
  sigla?: string;
  enunciado: string;
  /** Fórmula que sigue al enunciado de un axioma. */
  formula?: string;
  nota?: string;
  /** Lo que usa una definición. */
  requiere?: string;
  demostracion?: { titulo: string; html: string };
  formal?: string;
  cuadro?: { requiere?: string; abreviaturas?: string; lineas: Linea[] };
  codigo?: { lineas: number; bytes: number; axiomas: string };
};

/** Pone las direcciones definitivas en los enlaces y las claves de la bibliografía. */
export function enlazar(html: string, destino: "libro" | "resultados", libro: LibroZfc = libroZfc()): string {
  return html
    .replace(/href="@([^"#]*)(#[^"]*)?"(?: data-r="([^"]*)")?/g, (_, pagina: string, ancla = "", carpeta?: string) =>
      destino === "resultados" && carpeta ? `href="${RUTA_RESULTADOS}/${carpeta}"` : `href="${RUTA_LIBRO}/${pagina}${ancla}"`,
    )
    .replace(/\ue020([^\ue021]*)\ue021/g, (_, clave: string) => libro.clavesBib.get(clave) ?? clave)
    // Que no se parta la línea entre una fórmula y la palabra que lleva pegada: «→I», «n-ésimo».
    .replace(/([\p{L}-]*)(<span class="tx">[^<]*<\/span>)([\p{L}-]*)/gu, (todo, antes: string, _, despues: string) =>
      antes || despues ? `<span class="junto">${todo}</span>` : todo,
    );
}

/** formal.tex: axiomas ⊢ fórmula. */
function enunciadoFormal(conv: Conversor, tex: string, conSigno: boolean): { html: string; requiere?: string } {
  let html = "";
  let requiere: string | undefined;
  let axiomas = "";
  let premisas = "";
  let contexto = "";
  const patron = /\\(axiomas|premisas|contexto|abreviaturas|requiere)(?=\s*\{)|\\\[([\s\S]*?)\\\]/g;
  for (let m = patron.exec(tex); m; m = patron.exec(tex)) {
    if (m[2] !== undefined) {
      const formula = `<span class="formal-formula">${conv.formula(`\\displaystyle ${m[2].trim()}`)}</span>`;
      const antes = [axiomas, premisas && conv.formula(premisas), conv.formula(contexto ? `\\der_{${contexto}}` : "\\der")].filter(Boolean).join(" ");
      html += `<div class="formal-linea">${conSigno ? `<span class="formal-antes">${antes}</span>` : ""}${formula}</div>`;
      continue;
    }
    const [arg, fin] = leerGrupo(tex, patron.lastIndex);
    patron.lastIndex = fin;
    if (m[1] === "axiomas") axiomas = arg.split(",").map((a) => conv.axioma(a)).join(", ");
    else if (m[1] === "premisas") premisas = arg;
    else if (m[1] === "contexto") contexto = arg;
    else if (m[1] === "requiere") requiere = conv.requisitos(arg);
    else html += `<p class="formal-abreviaturas">En él, ${conv.enLinea(arg)}</p>`;
  }
  return { html, requiere };
}

/** cuadro.tex: la derivación formal con lo que requiere y sus abreviaturas. */
function cuadro(conv: Conversor, tex: string): DatosResultado["cuadro"] {
  const argumento = (comando: string) => {
    const i = tex.indexOf(`\\${comando}{`);
    return i < 0 ? undefined : leerGrupo(tex, i + comando.length + 1)[0];
  };
  const requiere = argumento("requiere");
  const abreviaturas = argumento("abreviaturasderivacion");
  const inicio = tex.indexOf("\\begin{derivacion}") + "\\begin{derivacion}".length;
  const [fin] = finEntorno(tex, inicio, "derivacion");
  return {
    requiere: requiere && conv.requisitos(requiere),
    abreviaturas: abreviaturas && conv.enLinea(abreviaturas),
    lineas: conv.derivacion(tex.slice(inicio, fin)),
  };
}

export function datosResultado(
  carpeta: string,
  destino: "libro" | "resultados",
  modo: "todo" | "enunciado" | "demostracion" = "todo",
  alAvisar?: (avisos: string[]) => void,
): DatosResultado {
  const libro = libroZfc();
  const r = libro.resultados.get(carpeta)!;
  const { ficha } = r;
  const axioma = esAxioma(ficha.tipo);
  const conv = new Conversor(libro, libro.macros);
  conv.empezar(carpeta, r.numero?.split(".")[0] ?? "", false);
  const en = (html: string) => enlazar(html, destino, libro);
  const leer = (archivo: "enunciado.tex" | "formal.tex" | "demostracion.tex" | "cuadro.tex" | "nota.tex") => leerResultado(carpeta, archivo)?.trim() || undefined;

  conv.apuntar({ tipo: ficha.tipo, numero: r.numero ?? ficha.titulo });
  Object.assign(conv, r.enunciado);
  const enunciado = en(conv.html(leer("enunciado.tex") ?? ""));
  const nota = leer("nota.tex");
  const datos: DatosResultado = {
    carpeta,
    estilo: axioma ? "axioma" : TIPOS[ficha.tipo][1],
    rotulo: r.numero ? `${TIPOS[ficha.tipo][0]} ${r.numero}` : ficha.titulo,
    titulo: r.numero && ficha.titulo ? en(conv.enLinea(ficha.titulo)) : undefined,
    sigla: ficha.sigla,
    enunciado,
    nota: nota && en(conv.html(nota)),
  };

  const esDefinicion = ficha.tipo === "definicion" || ficha.tipo === "metadefinicion";
  const formal = leer("formal.tex");
  if (formal) {
    const f = enunciadoFormal(conv, formal, !axioma && !esDefinicion);
    if (f.html) datos.formal = en(f.html);
    if (f.requiere) datos.requiere = en(f.requiere);
    if (axioma) datos.formula = datos.formal;
  }

  const demostracion = leer("demostracion.tex");
  if (demostracion && modo !== "enunciado") {
    Object.assign(conv, r.demostracion);
    datos.demostracion = {
      titulo: ficha.titulo_demostracion ? en(conv.enLinea(ficha.titulo_demostracion)) : "Demostración",
      html: en(conv.html(demostracion)),
    };
  }

  const derivacion = leer("cuadro.tex");
  if (derivacion) {
    const c = cuadro(conv, derivacion)!;
    datos.cuadro = {
      requiere: c.requiere && en(c.requiere),
      abreviaturas: c.abreviaturas && en(c.abreviaturas),
      lineas: c.lineas.map((l) => (l.r ? { ...l, r: en(l.r) } : l)),
    };
  }

  const codigo = leerResultado(carpeta, "demostracion.proof");
  if (codigo) {
    const siglas = ficha.axiomas_totales.map((e) => {
      const a = libro.etiquetas.get(e)?.carpeta;
      const sigla = a && libro.resultados.get(a)?.ficha.sigla;
      return sigla ? en(conv.axioma(sigla)) : e;
    });
    datos.codigo = { lineas: codigo.trimEnd().split("\n").length, bytes: tamanoResultado(carpeta, "demostracion.proof"), axiomas: siglas.join(", ") };
  }
  alAvisar?.(conv.avisos);
  return datos;
}
