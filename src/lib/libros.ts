// Registro de libros.
//
// Cada libro tiene su PDF y sus láminas en public/libros/<carpeta>/. Lo que se lee en la web se
// genera al construirla, directamente de sus fuentes en math/ (ver src/lib/zfc/libro.ts).

import { site } from "./site";
import { libroZfc, type LibroZfc } from "./zfc/libro";

export type Anexo = {
  titulo: string;
  descripcion: string;
  /** Ruta dentro de /public. */
  pdf?: string;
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
  edicion: string;
  pdf: {
    /** Ruta dentro de /public. */
    ruta: string;
    paginas: number;
    /** AAAA-MM-DD */
    fecha: string;
  };
  /** Lámina de la portada, dentro de /public. */
  portada: string;
  /** Todos los .proof en un solo archivo. Pesa demasiado para servirlo desde la web: se descarga del repositorio. */
  codigo: { ruta: string; tamano: string };
  etiquetas: string[];
  anexos: Anexo[];
  contenido: () => LibroZfc;
};

export const libros: Libro[] = [
  {
    slug: "teoria-formal-de-conjuntos-zfc",
    titulo: "Teoría formal de conjuntos",
    subtitulo: "Lógica, axiomas, construcción de los números, ordinales y cardinales",
    resumen:
      "ZFC como teoría formal de primer orden: lenguaje, semántica y deducción; los axiomas uno a uno; la construcción de los sistemas numéricos; ordinales, cardinales y metamatemática.",
    // Tomado del prólogo.
    descripcion: [
      "Este libro expone la teoría de conjuntos de Zermelo y Fraenkel con el axioma de elección, ZFC, como lo que es: una teoría formal de primer orden, con un lenguaje preciso, unos axiomas escritos en ese lenguaje y un cálculo deductivo que permite obtener teoremas de manera mecánica.",
      "Sobre esa base se construyen los objetos de la matemática habitual —los números naturales, enteros, racionales, reales y complejos— y se desarrolla la teoría del infinito: ordinales, cardinales, el axioma de elección y la jerarquía acumulativa, hasta llegar a los resultados de independencia.",
    ],
    autor: "Carlos Adrián Navarro Navarro",
    idioma: "Español",
    edicion: "Edición preliminar",
    pdf: {
      ruta: "/libros/zfc/teoria-formal-de-conjuntos-zfc.pdf",
      paginas: 204,
      fecha: "2026-12-19",
    },
    portada: "/libros/zfc/portadas/portada.jpg",
    codigo: { ruta: `${site.github}/mi-pagina/raw/master/math/resultados/ZFC1/ZFC1.proof`, tamano: "35 MB" },
    etiquetas: ["Lógica", "Teoría de conjuntos", "Fundamentos"],
    anexos: [
      {
        // TODO(Adrián): ajusta el título y la descripción del anexo.
        titulo: "Anexo: fórmula desplegada (biyección ω–ℝ)",
        descripcion:
          "Documento independiente con una fórmula escrita por completo en el lenguaje primitivo de ZFC, generada con un script de Python.",
        pdf: "/libros/zfc/biyeccion-omega-R.pdf",
      },
    ],
    contenido: libroZfc,
  },
];

export function buscarLibro(slug: string) {
  return libros.find((l) => l.slug === slug);
}
