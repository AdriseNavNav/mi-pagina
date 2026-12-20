// Registro de libros.
//
// Cada libro tiene:
//  - su PDF en public/libros/<carpeta>/ (para descargar),
//  - su contenido web en src/content/libros/<carpeta>/: índice, macros y un .mdx por capítulo,
//    todo generado desde el .tex con scripts/latex-a-web/convertir.py.
//    Las entradas del índice sin .mdx se muestran como "solo en PDF".
//
// Los títulos del índice pueden llevar fórmulas entre $...$.

import type { ComponentType } from "react";
import indiceZfc from "@/content/libros/zfc/indice.json";
import { capitulos as capitulosZfc } from "@/content/libros/zfc/capitulos";

export type Seccion = {
  numero?: string;
  titulo: string;
  /** id del encabezado dentro de la página web. */
  ancla?: string;
  paginaPdf?: number;
};

export type Entrada = {
  slug: string;
  numero?: string;
  titulo: string;
  paginaPdf?: number;
  secciones: Seccion[];
};

export type Parte = {
  numero: string;
  titulo: string;
  entradas: Entrada[];
};

export type Indice = {
  preliminares: Entrada[];
  partes: Parte[];
  apendices: Entrada[];
  finales: Entrada[];
};

export type Anexo = {
  titulo: string;
  descripcion: string;
  /** Ruta dentro de /public. */
  pdf?: string;
};

type CargadorMdx = () => Promise<{ default: ComponentType; metadata?: MetadataCapitulo }>;

export type MetadataCapitulo = {
  /** Aviso que se muestra arriba del capítulo (por ejemplo, si está incompleto). */
  aviso?: string;
};

export type Libro = {
  slug: string;
  titulo: string;
  subtitulo?: string;
  /** Una o dos líneas para la lista de libros. */
  resumen: string;
  /** Párrafos de la descripción larga. */
  descripcion: string[];
  autor: string;
  idioma: string;
  paginas: number;
  edicion: string;
  /** AAAA-MM-DD de la versión del PDF. */
  fecha?: string;
  /** Ruta del PDF dentro de /public. */
  pdf: string;
  /** Texto corto y destacado de la portada generada, por ejemplo "ZFC". */
  siglaPortada?: string;
  /** Símbolo grande que decora la portada generada. */
  simbolo: string;
  etiquetas: string[];
  indice: Indice;
  capitulosWeb: Record<string, CargadorMdx>;
  anexos: Anexo[];
};

export const libros: Libro[] = [
  {
    slug: "teoria-formal-de-conjuntos-zfc",
    titulo: "Teoría formal de conjuntos",
    subtitulo: "El sistema ZFC: del lenguaje formal a los números reales y complejos",
    resumen:
      "ZFC como teoría formal de primer orden: lenguaje, semántica y deducción; los axiomas uno a uno; la construcción de los sistemas numéricos; ordinales, cardinales y metamatemática.",
    // Tomado del prólogo.
    descripcion: [
      "Este libro expone la teoría de conjuntos de Zermelo y Fraenkel con el axioma de elección, ZFC, como lo que es: una teoría formal de primer orden, con un lenguaje preciso, unos axiomas escritos en ese lenguaje y un cálculo deductivo que permite obtener teoremas de manera mecánica.",
      "Sobre esa base se construyen los objetos de la matemática habitual —los números naturales, enteros, racionales, reales y complejos— y se desarrolla la teoría del infinito: ordinales, cardinales, el axioma de elección y la jerarquía acumulativa, hasta llegar a los resultados de independencia.",
    ],
    autor: "Carlos Adrián Navarro Navarro",
    idioma: "Español",
    paginas: 204,
    edicion: "Edición preliminar",
    fecha: "2026-12-19",
    pdf: "/libros/zfc/teoria-formal-de-conjuntos-zfc.pdf",
    siglaPortada: "ZFC",
    simbolo: "∈",
    etiquetas: ["Lógica", "Teoría de conjuntos", "Fundamentos"],
    indice: indiceZfc as Indice,
    capitulosWeb: capitulosZfc,
    anexos: [
      {
        // TODO(Adrián): ajusta el título y la descripción del anexo.
        titulo: "Anexo: fórmula desplegada (biyección ω–ℝ)",
        descripcion:
          "Documento independiente con una fórmula escrita por completo en el lenguaje primitivo de ZFC, generada con un script de Python.",
        pdf: "/libros/zfc/biyeccion-omega-R.pdf",
      },
    ],
  },
];

export function buscarLibro(slug: string) {
  return libros.find((l) => l.slug === slug);
}

/** Todas las entradas del índice en orden de lectura. */
export function entradasEnOrden(libro: Libro): Entrada[] {
  const { preliminares, partes, apendices, finales } = libro.indice;
  return [...preliminares, ...partes.flatMap((p) => p.entradas), ...apendices, ...finales];
}

export function tieneVersionWeb(libro: Libro, slug: string) {
  return slug in libro.capitulosWeb;
}

/** "Capítulo 6", "Apéndice A" o simplemente el título para prólogo, notación, etc. */
export function etiquetaEntrada(entrada: Entrada) {
  if (!entrada.numero) return undefined;
  return /^\d+$/.test(entrada.numero) ? `Capítulo ${entrada.numero}` : `Apéndice ${entrada.numero}`;
}
