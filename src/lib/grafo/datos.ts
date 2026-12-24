// Arma el grafo de una teoría, al construir la web.

import type { Grafo } from "./teoria";
import { TEORIAS } from "./teorias";
import type { Entrada, FuenteTeoria } from "./teorias/fuente";
import { trazar } from "./trazado";

/** Pone cada entrada detrás de todo lo que usa; los axiomas, al principio. */
function ordenar(entradas: Entrada[]) {
  const porId = new Map(entradas.map((e) => [e.id, e]));
  const orden = new Map<string, number>();
  const poner = (e: Entrada, abiertos: Set<string>) => {
    if (orden.has(e.id)) return;
    if (abiertos.has(e.id)) throw new Error(`Las dependencias de ${e.id} forman un círculo.`);
    abiertos.add(e.id);
    if (!e.axioma) for (const id of [...e.axiomas, ...e.resultados]) if (porId.has(id)) poner(porId.get(id)!, abiertos);
    orden.set(e.id, orden.size);
  };
  for (const e of [...entradas.filter((x) => x.axioma), ...entradas]) poner(e, new Set());
  return { orden, lista: [...orden.keys()].map((id) => porId.get(id)!) };
}

export function construirGrafo(fuente: FuenteTeoria): Grafo {
  const { orden, lista } = ordenar(fuente.entradas());
  const indices = (ids: string[]) => ids.flatMap((id) => orden.get(id) ?? []);

  const usos = lista.map((e) => {
    if (e.axioma) return { axiomas: [], resultados: [] };
    // Un axioma puede hacer falta solo para dar sentido a una noción del enunciado. La ficha lo cuenta
    // en axiomasTotales, aunque ningún resultado citado lo use: entonces se enlaza directamente.
    const yaEstan = new Set(e.resultados.flatMap((id) => (orden.has(id) ? lista[orden.get(id)!].axiomasTotales : [])));
    const axiomas = new Set([...e.axiomas, ...e.axiomasTotales.filter((a) => !yaEstan.has(a))]);
    return { axiomas: indices([...axiomas]), resultados: indices(e.resultados) };
  });
  const lugares = trazar(usos);
  const requiere = usos.map((u) => [...u.axiomas, ...u.resultados]);
  const grupos = fuente.grupos();
  const grupo = new Map(grupos.map((g, i) => [g.slug, i]));

  return {
    teoria: { slug: fuente.slug, nombre: fuente.nombre },
    teorias: TEORIAS.map(({ slug, nombre }) => ({ slug, nombre })),
    sistemas: fuente.sistemas.map(({ nombre, titulo, sin = [] }) => ({
      nombre,
      titulo,
      axiomas: lista.flatMap((e, i) => (e.axioma && !sin.includes(e.sigla ?? "") ? [i] : [])),
    })),
    grupos,
    nodos: lista.map((e, i) => ({ id: e.id, axioma: e.axioma, rotulo: e.rotulo, nombre: e.nombre, sigla: e.sigla, grupo: grupo.get(e.grupo)!, ...lugares[i] })),
    requiere,
    dependencias: requiere.reduce((s, r) => s + r.length, 0),
  };
}
