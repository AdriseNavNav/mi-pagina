import type { Enunciado, Grupo } from "../teoria";

/** Un axioma o un resultado, con los identificadores de lo que usa. */
export type Entrada = {
  id: string;
  axioma: boolean;
  rotulo: string;
  nombre?: string;
  sigla?: string;
  /** Slug de su grupo. */
  grupo: string;
  axiomas: string[];
  resultados: string[];
  /** Todos los axiomas de los que depende, también a través de lo que usa. */
  axiomasTotales: string[];
};

/**
 * Lo que una teoría tiene que dar para tener su grafo. Lo demás (posiciones, ramas, nombres que se
 * ven, colores, lógica) sale solo de aquí.
 */
export type FuenteTeoria = {
  /** Dirección: /proyectos/grafo-formal/<slug>. */
  slug: string;
  nombre: string;
  descripcion: string;
  /** Conjuntos de axiomas con nombre propio. El primero es con el que se abre la página. */
  sistemas: { nombre: string; titulo: string; sin?: string[] }[];
  hayFuentes: () => boolean;
  grupos: () => Grupo[];
  entradas: () => Entrada[];
  enunciados: (grupo: string) => Record<string, Enunciado>;
  /** Macros de LaTeX de sus enunciados. */
  macros: () => Record<string, string>;
};
