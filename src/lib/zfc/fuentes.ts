// Dónde están los archivos LaTeX y .proof del libro, y cómo se leen.
//
// La web se genera directamente de ellos al construirse: no hay copias convertidas en el repositorio.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { quitarComentarios } from "../latex/lectura";

// Los comentarios turbopackIgnore evitan que Next siga estas rutas y copie los 26 000 archivos al servidor.
const RAIZ = path.join(/*turbopackIgnore: true*/ process.cwd(), "math");
export const CAPITULOS = path.join(/*turbopackIgnore: true*/ RAIZ, "libros", "ZFC1");
export const RESULTADOS = path.join(/*turbopackIgnore: true*/ RAIZ, "resultados", "ZFC1");

/**
 * ¿Están los archivos del libro? Al construir la web, sí. En el servidor ya publicado no hacen falta:
 * todas las páginas están hechas y solo se llega hasta aquí con una dirección que no existe.
 */
export const hayFuentes = () => existsSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ CAPITULOS, "main.tex"));

export type Ficha = {
  tipo: string;
  titulo: string;
  etiqueta: string;
  otras_etiquetas?: string[];
  sigla?: string;
  titulo_demostracion?: string;
  requiere: { axiomas: string[]; definiciones: string[]; resultados: string[] };
  axiomas_totales: string[];
  proof: { estado: string; nota: string };
};

export type ArchivoResultado = "enunciado.tex" | "formal.tex" | "demostracion.tex" | "cuadro.tex" | "nota.tex" | "demostracion.proof";

/** Lee un archivo de los capítulos e inserta los que llama con \input. */
export function leerCapitulo(ruta: string): string {
  const archivo = path.join(/*turbopackIgnore: true*/ CAPITULOS, ruta.endsWith(".tex") ? ruta : `${ruta}.tex`);
  return quitarComentarios(readFileSync(/*turbopackIgnore: true*/ archivo, "utf8")).replace(/\\input\{([^}]*)\}/g, (_, r: string) => leerCapitulo(r));
}

export function leerBibliografia() {
  return readFileSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ CAPITULOS, "bibliografia", "referencias.bib"), "utf8");
}

/** Figura exportada a SVG con scripts/figuras-y-portadas.sh. */
export function leerFigura(numero: string) {
  const src = `/libros/zfc/figuras/figura-${numero}.svg`;
  const archivo = path.join(/*turbopackIgnore: true*/ process.cwd(), "public", src);
  const medidas = existsSync(/*turbopackIgnore: true*/ archivo) && /<svg[^>]* width="([\d.]+)" height="([\d.]+)"/.exec(readFileSync(/*turbopackIgnore: true*/ archivo, "utf8"));
  return medidas ? { src, ancho: Number(medidas[1]), alto: Number(medidas[2]) } : undefined;
}

/** Nombres de todas las carpetas de resultados. */
export function carpetasDeResultados() {
  return readdirSync(/*turbopackIgnore: true*/ RESULTADOS, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
}

/** ¿Es el nombre de una carpeta de resultados? */
export function existeResultado(carpeta: string) {
  return /^[\w-]+$/.test(carpeta) && existsSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ RESULTADOS, carpeta, "ficha.json"));
}

export function leerFicha(carpeta: string): Ficha {
  return JSON.parse(readFileSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ RESULTADOS, carpeta, "ficha.json"), "utf8"));
}

/** Contenido de un archivo de un resultado, o undefined si no lo tiene. */
export function leerResultado(carpeta: string, archivo: ArchivoResultado): string | undefined {
  const ruta = path.join(/*turbopackIgnore: true*/ RESULTADOS, carpeta, archivo);
  if (!existsSync(/*turbopackIgnore: true*/ ruta)) return undefined;
  const texto = readFileSync(/*turbopackIgnore: true*/ ruta, "utf8");
  return archivo.endsWith(".tex") ? quitarComentarios(texto) : texto.replace(/\r\n/g, "\n");
}

export function tamanoResultado(carpeta: string, archivo: ArchivoResultado): number {
  return statSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ RESULTADOS, carpeta, archivo), { throwIfNoEntry: false })?.size ?? 0;
}
