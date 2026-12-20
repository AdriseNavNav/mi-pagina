// Registro de libros.
// Para agregar uno nuevo: añade un objeto a `libros` y coloca su PDF en public/libros/<slug>/.
// Todo lo opcional (páginas del índice, anexos, etc.) se puede ir completando con el tiempo.

export type Capitulo = {
  /** Número o letra que se muestra antes del título ("1", "A"...). */
  numero?: string;
  titulo: string;
  /** Página del PDF donde empieza. Si se indica, el índice permite saltar ahí en el lector. */
  pagina?: number;
  /** Resumen corto (opcional) que se muestra al expandir el capítulo. */
  resumen?: string;
};

export type Parte = {
  titulo: string;
  capitulos: Capitulo[];
};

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
  idioma: string;
  paginas: number;
  estado: "en progreso" | "terminado";
  /** AAAA-MM-DD de la última versión del PDF. */
  actualizado?: string;
  /** Ruta del PDF dentro de /public. */
  pdf: string;
  /** Símbolo grande que decora la portada generada. */
  simbolo: string;
  etiquetas: string[];
  preliminares: Capitulo[];
  partes: Parte[];
  apendices: Capitulo[];
  anexos: Anexo[];
};

export const libros: Libro[] = [
  {
    slug: "teoria-formal-de-conjuntos-zfc",
    titulo: "Teoría formal de conjuntos",
    subtitulo: "ZFC",
    resumen:
      "De la lógica de primer orden a los axiomas de Zermelo–Fraenkel, la construcción de los sistemas numéricos y el infinito.",
    // TODO(Adrián): reemplaza esta descripción con la tuya (por ejemplo, un extracto del prólogo).
    descripcion: [
      "Un desarrollo formal de la teoría de conjuntos de Zermelo–Fraenkel con el axioma de elección (ZFC). El libro empieza por la lógica: el lenguaje, la semántica y el cálculo deductivo con el que se demuestran los teoremas.",
      "Después presenta los axiomas y, a partir de ellos, construye relaciones, funciones y los números naturales, enteros, racionales, reales y complejos. La última parte trata los ordinales, el axioma de elección, los cardinales, el axioma de fundación y cuestiones de metamatemática.",
    ],
    idioma: "Español",
    paginas: 204,
    estado: "en progreso",
    pdf: "/libros/zfc/teoria-formal-de-conjuntos-zfc.pdf",
    simbolo: "∈",
    etiquetas: ["Lógica", "Teoría de conjuntos", "Fundamentos"],
    preliminares: [{ titulo: "Prólogo" }, { titulo: "Notación" }],
    partes: [
      {
        titulo: "Parte I · Lógica",
        capitulos: [
          { numero: "1", titulo: "Introducción" },
          { numero: "2", titulo: "El lenguaje" },
          { numero: "3", titulo: "Semántica" },
          { numero: "4", titulo: "Deducción" },
          { numero: "5", titulo: "Definiciones" },
        ],
      },
      {
        // TODO(Adrián): esta parte tiene los capítulos 6 a 11; completa los títulos exactos y su número.
        titulo: "Parte II · Los axiomas",
        capitulos: [
          { titulo: "Los axiomas" },
          { titulo: "Relaciones" },
          { titulo: "Funciones" },
          { titulo: "Los números naturales ℕ" },
          { titulo: "Conjuntos finitos y numerables" },
        ],
      },
      {
        titulo: "Parte III · Los números",
        capitulos: [
          { numero: "12", titulo: "Los enteros ℤ" },
          { numero: "13", titulo: "Los racionales ℚ" },
          { numero: "14", titulo: "Los reales ℝ" },
          { numero: "15", titulo: "Análisis" },
          { numero: "16", titulo: "Los complejos ℂ y los cuaterniones" },
        ],
      },
      {
        titulo: "Parte IV · El infinito",
        capitulos: [
          { numero: "17", titulo: "Ordinales" },
          { numero: "18", titulo: "El axioma de elección" },
          { numero: "19", titulo: "Cardinales" },
          { numero: "20", titulo: "Fundación" },
          { numero: "21", titulo: "Metamatemática" },
        ],
      },
    ],
    apendices: [
      { numero: "A", titulo: "Lista de axiomas" },
      { numero: "B", titulo: "Cálculo deductivo" },
    ],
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

export function contarCapitulos(libro: Libro) {
  return libro.partes.reduce((n, p) => n + p.capitulos.length, 0);
}
