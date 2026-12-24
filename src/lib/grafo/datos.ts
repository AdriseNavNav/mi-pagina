// Arma el grafo con las fichas de math/resultados/ZFC1, al construir la web.

import { TIPOS } from "../latex/conversor";
import { textoPlano } from "../mate";
import { leerResultado } from "../zfc/fuentes";
import { esAxioma, libroZfc } from "../zfc/libro";
import { datosResultado } from "../zfc/resultado";
import { EQUIVALENCIAS } from "./equivalencias";
import type { Grafo, Nodo } from "./teoria";
import { trazar } from "./trazado";

export const RUTA_GRAFO = "/proyectos/grafo-formal";

/** Los metarresultados hablan sobre el lenguaje y sus fichas no registran de qué dependen: quedan fuera. */
const enElGrafo = (estado: string) => estado !== "no_aplica";

function resultadosDelGrafo() {
  return [...libroZfc().resultados.values()].filter((r) => enElGrafo(r.ficha.proof.estado));
}

/** Capítulos que tienen algún nodo, en orden. */
export function capitulosDelGrafo() {
  return [...new Set(resultadosDelGrafo().map((r) => r.capitulo))];
}

export function construirGrafo(): Grafo {
  const libro = libroZfc();
  const porCarpeta = new Map(resultadosDelGrafo().map((r) => [r.carpeta, r]));
  const carpetaDe = (etiqueta: string) => libro.etiquetas.get(etiqueta)?.carpeta;
  const requisitos = (carpeta: string) => {
    const { axiomas, definiciones, resultados } = porCarpeta.get(carpeta)!.ficha.requiere;
    const carpetas = (etiquetas: string[]) => [...new Set(etiquetas.map(carpetaDe))].filter((c): c is string => c !== undefined && porCarpeta.has(c));
    return { axiomas: carpetas(axiomas), definiciones: carpetas(definiciones), resultados: carpetas(resultados) };
  };

  // Primero los axiomas y después cada nodo detrás de todo lo que usa.
  const indice = new Map<string, number>();
  const poner = (carpeta: string, abiertos: Set<string>) => {
    if (indice.has(carpeta)) return;
    if (abiertos.has(carpeta)) throw new Error(`Las dependencias de ${carpeta} forman un círculo.`);
    abiertos.add(carpeta);
    const r = requisitos(carpeta);
    // Lo que usa un axioma son solo las nociones con las que se escribe.
    if (!esAxioma(porCarpeta.get(carpeta)!.ficha.tipo)) for (const c of [...r.axiomas, ...r.definiciones, ...r.resultados]) poner(c, abiertos);
    indice.set(carpeta, indice.size);
  };
  const axiomas = [...porCarpeta.values()].filter((r) => esAxioma(r.ficha.tipo));
  for (const r of [...axiomas, ...porCarpeta.values()]) poner(r.carpeta, new Set());

  const orden = [...indice.keys()];
  const enIndices = (carpetas: string[]) => carpetas.map((c) => indice.get(c)!);
  const entradas = orden.map((carpeta) => {
    if (esAxioma(porCarpeta.get(carpeta)!.ficha.tipo)) return { axiomas: [], definiciones: [], resultados: [] };
    const r = requisitos(carpeta);
    return { axiomas: enIndices(r.axiomas), definiciones: enIndices(r.definiciones), resultados: enIndices(r.resultados) };
  });
  const lugares = trazar(entradas);

  const capitulos = capitulosDelGrafo();
  const nodos = orden.map((carpeta, i): Nodo => {
    const { ficha, numero, capitulo } = porCarpeta.get(carpeta)!;
    const axioma = esAxioma(ficha.tipo);
    return {
      carpeta,
      clase: axioma ? "axioma" : ficha.tipo === "definicion" ? "definicion" : "resultado",
      rotulo: numero ? `${TIPOS[ficha.tipo][0]} ${numero}` : ficha.titulo,
      nombre: numero && ficha.titulo ? nombrePlano(ficha.titulo) : undefined,
      sigla: ficha.sigla,
      capitulo: capitulos.indexOf(capitulo),
      ...lugares[i],
    };
  });
  const requiere = entradas.map((e) => [...e.axiomas, ...e.definiciones, ...e.resultados]);
  const nodoDe = (etiqueta: string) => {
    const i = indice.get(carpetaDe(etiqueta) ?? "");
    if (i === undefined) throw new Error(`equivalencias.ts cita ${etiqueta}, que no está en el libro.`);
    return i;
  };
  return {
    capitulos: capitulos.map((slug) => {
      const c = libro.capitulos.get(slug)!;
      return { slug, numero: c.numero ?? "", titulo: textoPlano(c.titulo, libro.macros) };
    }),
    nodos,
    requiere,
    rutas: EQUIVALENCIAS.map(([conclusion, usa]) => [nodoDe(conclusion), usa.map(nodoDe)]),
    dependencias: requiere.reduce((s, r) => s + r.length, 0),
  };
}

/** El título de una ficha está en LaTeX: «$\ZZ$ es un anillo». */
function nombrePlano(titulo: string) {
  const html = titulo.replace(/\$([^$]*)\$/g, (_, f: string) => `<span class="tx">${f.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</span>`);
  return textoPlano(html, libroZfc().macros).replace(/~/g, " ").replace(/\s+/g, " ").trim();
}

/** Un enunciado en los tres lenguajes. */
export type Enunciado = {
  natural: string;
  formulas?: string;
  codigo?: string;
};

/** El enunciado que encabeza un .proof, sin la demostración ni los comentarios. */
function enunciadoProof(carpeta: string, definicion: boolean) {
  const codigo = leerResultado(carpeta, "demostracion.proof");
  if (!codigo) return undefined;
  const sinPruebas = codigo
    .replace(/^#.*\n?/gm, "")
    .replace(/^proof\b[\s\S]*?^qed\b.*(?:\n[ \t]+.*)*/gm, "")
    .replace(/\n{2,}/g, "\n")
    .trim();
  if (definicion) return sinPruebas;
  // Si el archivo demuestra antes algún auxiliar, el resultado es el último.
  const ultimo = Math.max(...["theorem", "axiom"].map((p) => sinPruebas.lastIndexOf(`\n${p} `)));
  return sinPruebas.slice(ultimo + 1);
}

/** Enunciados de un capítulo, por carpeta. Se piden al abrir el primer nodo del capítulo. */
export function enunciadosDe(capitulo: string): Record<string, Enunciado> {
  return Object.fromEntries(
    resultadosDelGrafo()
      .filter((r) => r.capitulo === capitulo)
      .map((r) => {
        const d = datosResultado(r.carpeta, "resultados", "enunciado");
        const requiere = d.requiere ? `<p class="requiere">Requiere ${d.requiere}.</p>` : "";
        return [r.carpeta, { natural: d.enunciado + (d.formula ?? ""), formulas: d.formal && d.formal + requiere, codigo: enunciadoProof(r.carpeta, r.ficha.tipo === "definicion") }];
      }),
  );
}
