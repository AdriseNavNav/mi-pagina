// La lógica del grafo: qué se sigue de lo que se acepta y de lo que se niega. Sirve para cualquier teoría.

export const RUTA = "/proyectos/grafo-formal";

/** El grafo tal como llega al navegador. Un nodo solo requiere nodos anteriores a él en la lista. */
export type Grafo = {
  teoria: { slug: string; nombre: string };
  /** Teorías que tienen grafo, para cambiar de una a otra. */
  teorias: { slug: string; nombre: string }[];
  /** Conjuntos de axiomas con nombre: ZF, ZFC. */
  sistemas: { nombre: string; titulo: string; axiomas: number[] }[];
  /** De dónde sale cada nodo (un capítulo, por ejemplo). */
  grupos: Grupo[];
  nodos: Nodo[];
  /** Lo que usa cada demostración: índices de nodos. */
  requiere: number[][];
  dependencias: number;
};

export type Grupo = { slug: string; texto: string; href: string };

export type Nodo = {
  id: string;
  axioma: boolean;
  /** «Teorema 6.6», «Axioma del Par». */
  rotulo: string;
  /** «Cantor», si tiene nombre propio. */
  nombre?: string;
  sigla?: string;
  grupo: number;
  x: number;
  y: number;
  /** Nodo del que cuelga su rama, o -1. */
  padre: number;
  /** Cuántos nodos cuelgan de él, contándolo. */
  peso: number;
};

/** Un enunciado en los tres lenguajes. */
export type Enunciado = {
  natural: string;
  formulas?: string;
  codigo?: string;
  /** Página con la demostración. */
  href: string;
  /** Definiciones que aparecen en él. No son nodos: solo se mencionan. */
  nociones: { nombre: string; href: string }[];
};

export const OSCURO = 0;
export const ACEPTADO = 1;
export const NEGADO = 2;
export const DEMOSTRADO = 3;
/** Se demuestra su negación. */
export const REFUTADO = 4;
/** Se niega y a la vez se demuestra. */
export const CONTRADICCION = 5;

/** Lo que se ha elegido: true, se acepta; false, se acepta su negación. */
export type Eleccion = ReadonlyMap<number, boolean>;

export type Deduccion = {
  estado: Uint8Array;
  /** Pasos desde lo aceptado. */
  nivel: Uint8Array;
  contradicciones: number[];
  demostrados: number;
  refutados: number;
  nivelMaximo: number;
};

export class Teoria {
  /** Los que usan cada nodo directamente. */
  readonly usan: number[][];
  readonly axiomas: number[];

  constructor(readonly grafo: Grafo) {
    const { nodos, requiere } = grafo;
    this.usan = nodos.map(() => []);
    requiere.forEach((usa, i) => {
      for (const p of usa) this.usan[p].push(i);
    });
    this.axiomas = nodos.flatMap((n, i) => (n.axioma ? [i] : []));
  }

  deducir(eleccion: Eleccion): Deduccion {
    const { nodos, requiere } = this.grafo;
    const estado = new Uint8Array(nodos.length);
    const nivel = new Uint8Array(nodos.length);
    const cierto = new Uint8Array(nodos.length);
    const faltan = requiere.map((r) => r.length);

    // Hacia adelante: un resultado se demuestra cuando se tiene todo lo que usa. Cada vuelta es un nivel.
    let frente: number[] = [];
    for (const [i, si] of eleccion) {
      estado[i] = si ? ACEPTADO : NEGADO;
      if (si) {
        cierto[i] = 1;
        frente.push(i);
      }
    }
    let demostrados = 0;
    let nivelMaximo = 0;
    const contradicciones: number[] = [];
    const concluir = (c: number, paso: number, siguiente: number[]) => {
      if (cierto[c]) return;
      cierto[c] = 1;
      nivel[c] = nivelMaximo = paso;
      if (estado[c] === NEGADO) {
        estado[c] = CONTRADICCION;
        contradicciones.push(c);
      } else {
        estado[c] = DEMOSTRADO;
        demostrados++;
      }
      siguiente.push(c);
    };
    for (let paso = 1; paso === 1 || frente.length > 0; paso++) {
      const siguiente: number[] = [];
      // Los que no usan nada son verdades de la lógica.
      if (paso === 1) nodos.forEach((n, i) => !n.axioma && faltan[i] === 0 && concluir(i, 1, siguiente));
      for (const p of frente) for (const c of this.usan[p]) if (--faltan[c] === 0) concluir(c, paso, siguiente);
      frente = siguiente;
    }

    // Hacia atrás: si T es falso y se tiene todo lo que usa su demostración menos P, entonces P es falso.
    // Con una contradicción se seguiría cualquier cosa, así que no se continúa.
    let refutados = 0;
    if (contradicciones.length === 0) {
      let falsos = [...eleccion].flatMap(([i, si]) => (si ? [] : [i]));
      for (let paso = 1; falsos.length > 0; paso++) {
        const siguiente: number[] = [];
        for (const f of falsos) {
          if (faltan[f] !== 1) continue;
          const p = requiere[f].find((r) => !cierto[r])!;
          if (estado[p] !== OSCURO) continue;
          estado[p] = REFUTADO;
          nivel[p] = paso;
          refutados++;
          siguiente.push(p);
        }
        falsos = siguiente;
      }
    }
    return { estado, nivel, contradicciones, demostrados, refutados, nivelMaximo };
  }

  /** De qué sale un nodo: todo lo que usa su demostración, hasta llegar a lo aceptado. */
  raices(i: number, eleccion?: Eleccion): Set<number> {
    return this.recorrer(i, (p) => (p !== i && eleccion?.get(p) ? [] : this.grafo.requiere[p]));
  }

  /** Todo lo que depende de un nodo. */
  ramas(i: number): Set<number> {
    return this.recorrer(i, (p) => this.usan[p]);
  }

  /** Los axiomas de los que depende un nodo. */
  axiomasDe(i: number): number[] {
    return [...this.raices(i)].filter((p) => this.grafo.nodos[p].axioma).sort((a, b) => a - b);
  }

  /** Lo elegido que, si se dejara sin decidir, quitaría las contradicciones. */
  culpables(eleccion: Eleccion): number[] {
    return [...eleccion.keys()].filter((i) => {
      const sin = new Map(eleccion);
      sin.delete(i);
      return this.deducir(sin).contradicciones.length === 0;
    });
  }

  private recorrer(i: number, vecinos: (p: number) => number[]) {
    const vistos = new Set([i]);
    const pendientes = [i];
    for (let p = pendientes.pop(); p !== undefined; p = pendientes.pop()) {
      for (const v of vecinos(p)) {
        if (vistos.has(v)) continue;
        vistos.add(v);
        pendientes.push(v);
      }
    }
    return vistos;
  }
}
