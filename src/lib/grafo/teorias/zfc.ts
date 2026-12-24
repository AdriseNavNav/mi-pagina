// La teoría de conjuntos del libro, leída de las fichas de math/resultados/ZFC1.

import { TIPOS } from "../../latex/conversor";
import { textoPlano } from "../../mate";
import { hayFuentes, leerResultado } from "../../zfc/fuentes";
import { esAxioma, libroZfc } from "../../zfc/libro";
import { datosResultado, RUTA_LIBRO, RUTA_RESULTADOS } from "../../zfc/resultado";
import type { FuenteTeoria } from "./fuente";

/**
 * Las definiciones no son resultados: no entran. Los metarresultados tampoco, porque hablan sobre el
 * lenguaje y sus fichas no registran de qué dependen.
 */
const resultados = () => [...libroZfc().resultados.values()].filter((r) => r.ficha.tipo !== "definicion" && r.ficha.proof.estado !== "no_aplica");

const carpeta = (etiqueta: string) => libroZfc().etiquetas.get(etiqueta)?.carpeta;
const carpetas = (etiquetas: string[]) => [...new Set(etiquetas.map(carpeta))].filter((c): c is string => c !== undefined);

/** El título de una ficha está en LaTeX: «$\ZZ$ es un anillo». */
function plano(titulo: string) {
  const html = titulo.replace(/\$([^$]*)\$/g, (_, f: string) => `<span class="tx">${f.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</span>`);
  return textoPlano(html, libroZfc().macros).replace(/~/g, " ").replace(/\s+/g, " ").trim();
}

/** El enunciado que encabeza un .proof, sin la demostración ni los comentarios. */
function enunciadoProof(carpeta: string) {
  const codigo = leerResultado(carpeta, "demostracion.proof");
  if (!codigo) return undefined;
  const sinPruebas = codigo
    .replace(/^#.*\n?/gm, "")
    .replace(/^proof\b[\s\S]*?^qed\b.*(?:\n[ \t]+.*)*/gm, "")
    .replace(/\n{2,}/g, "\n")
    .trim();
  // Si el archivo demuestra antes algún auxiliar, el resultado es el último.
  const ultimo = Math.max(...["theorem", "axiom"].map((p) => sinPruebas.lastIndexOf(`\n${p} `)));
  return sinPruebas.slice(ultimo + 1);
}

export const zfc: FuenteTeoria = {
  slug: "zfc",
  nombre: "Teoría de conjuntos",
  descripcion: "Las demostraciones verificadas de «Teoría formal de conjuntos: ZFC».",
  sistemas: [
    { nombre: "ZFC", titulo: "Zermelo–Fraenkel con elección" },
    { nombre: "ZF", titulo: "Zermelo–Fraenkel, sin elección", sin: ["AC"] },
  ],
  hayFuentes,
  macros: () => libroZfc().macros,

  grupos: () =>
    [...new Set(resultados().map((r) => r.capitulo))].map((slug) => ({
      slug,
      texto: `Capítulo ${libroZfc().capitulos.get(slug)!.numero}`,
      href: `${RUTA_LIBRO}/${slug}`,
    })),

  entradas: () =>
    resultados().map(({ carpeta, ficha, numero, capitulo }) => ({
      id: carpeta,
      axioma: esAxioma(ficha.tipo),
      rotulo: numero ? `${TIPOS[ficha.tipo][0]} ${numero}` : ficha.titulo,
      nombre: numero && ficha.titulo ? plano(ficha.titulo) : undefined,
      sigla: ficha.sigla,
      grupo: capitulo,
      axiomas: carpetas(ficha.requiere.axiomas),
      resultados: carpetas(ficha.requiere.resultados),
      axiomasTotales: carpetas(ficha.axiomas_totales),
    })),

  enunciados: (grupo) =>
    Object.fromEntries(
      resultados()
        .filter((r) => r.capitulo === grupo)
        .map(({ carpeta, ficha }) => {
          const d = datosResultado(carpeta, "resultados", "enunciado");
          return [
            carpeta,
            {
              natural: d.enunciado + (d.formula ?? ""),
              formulas: d.formal,
              codigo: enunciadoProof(carpeta),
              href: `${RUTA_RESULTADOS}/${carpeta}`,
              nociones: carpetas(ficha.requiere.definiciones).map((c) => {
                const { ficha: f, numero } = libroZfc().resultados.get(c)!;
                return { nombre: f.titulo ? plano(f.titulo) : `Definición ${numero}`, href: `${RUTA_RESULTADOS}/${c}` };
              }),
            },
          ];
        }),
    ),
};
