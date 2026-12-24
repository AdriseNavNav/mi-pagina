// Índice del libro con las direcciones de cada página, para la barra lateral y la página del libro.

import { componer } from "../mate";
import type { LibroZfc } from "./libro";

export type ApartadoIndice = { id: string; numero?: string; titulo: string; trozo?: [number, number] };
export type CapituloIndice = { id: string; numero?: string; titulo: string; apartados: ApartadoIndice[] };
export type GrupoIndice = {
  /** Página con la lámina de la parte. */
  id?: string;
  numero?: string;
  titulo?: string;
  capitulos: CapituloIndice[];
};

export function indiceDe(libro: LibroZfc): GrupoIndice[] {
  const html = (t: string) => componer(t, libro.macros);
  const capitulos = (cs: typeof libro.preliminares): CapituloIndice[] =>
    cs.map((c) => ({
      id: c.slug,
      numero: c.numero,
      titulo: html(c.titulo),
      apartados: c.paginas.slice(1).map((p) => ({ id: p.id, numero: p.numero, titulo: html(p.titulo), trozo: p.trozo })),
    }));
  return [
    { capitulos: capitulos(libro.preliminares) },
    ...libro.partes.map((p) => ({ id: p.slug, numero: p.numero, titulo: html(p.titulo), capitulos: capitulos(p.capitulos) })),
    { titulo: "Apéndices", capitulos: capitulos(libro.apendices) },
    { capitulos: capitulos(libro.finales) },
  ];
}

/** «6.2 (2 de 3)» */
export const nombreTrozo = (trozo?: [number, number]) => (trozo ? ` (${trozo[0]} de ${trozo[1]})` : "");
