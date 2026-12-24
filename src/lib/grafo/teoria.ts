// La lógica del grafo: qué se sigue de lo que se acepta y de lo que se niega.

/** El grafo tal como llega al navegador. Un nodo solo requiere nodos anteriores a él en la lista. */
export type Grafo = {
  capitulos: { slug: string; numero: string; titulo: string }[];
  nodos: Nodo[];
  /** Lo que usa cada demostración: índices de nodos. */
  requiere: number[][];
  /** Otras demostraciones: [conclusión, lo que usa]. Ver equivalencias.ts. */
  rutas: [number, number[]][];
  dependencias: number;
};

export type Nodo = {
  carpeta: string;
  clase: "axioma" | "definicion" | "resultado";
  /** «Teorema 6.6», «Axioma del Par». */
  rotulo: string;
  /** «Cantor», si tiene nombre propio. */
  nombre?: string;
  sigla?: string;
  capitulo: number;
  x: number;
  y: number;
  /** Nodo del que cuelga su rama, o -1. */
  padre: number;
  /** Cuántos nodos cuelgan de él, contándolo. */
  peso: number;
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
  /** Regla con la que se demostró cada nodo, o -1. */
  via: Int32Array;
  contradicciones: number[];
  demostrados: number;
  refutados: number;
  nivelMaximo: number;
};

type Regla = { conclusion: number; requiere: number[] };

export class Teoria {
  readonly reglas: Regla[] = [];
  private usadaEn: number[][];
  private concluyen: number[][];

  constructor(readonly grafo: Grafo) {
    const { nodos, requiere, rutas } = grafo;
    nodos.forEach((n, i) => {
      if (n.clase !== "axioma") this.reglas.push({ conclusion: i, requiere: requiere[i] });
    });
    for (const [conclusion, usa] of rutas) this.reglas.push({ conclusion, requiere: usa });
    this.usadaEn = nodos.map(() => []);
    this.concluyen = nodos.map(() => []);
    this.reglas.forEach((r, k) => {
      this.concluyen[r.conclusion].push(k);
      for (const p of r.requiere) this.usadaEn[p].push(k);
    });
  }

  deducir(eleccion: Eleccion): Deduccion {
    const n = this.grafo.nodos.length;
    const estado = new Uint8Array(n);
    const nivel = new Uint8Array(n);
    const via = new Int32Array(n).fill(-1);
    const cierto = new Uint8Array(n);
    const faltan = this.reglas.map((r) => r.requiere.length);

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
    const concluir = (k: number, paso: number, siguiente: number[]) => {
      const c = this.reglas[k].conclusion;
      if (cierto[c]) return;
      cierto[c] = 1;
      via[c] = k;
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
      if (paso === 1) faltan.forEach((f, k) => f === 0 && concluir(k, 1, siguiente));
      for (const p of frente) for (const k of this.usadaEn[p]) if (--faltan[k] === 0) concluir(k, paso, siguiente);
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
          for (const k of this.concluyen[f]) {
            if (faltan[k] !== 1) continue;
            const p = this.reglas[k].requiere.find((r) => !cierto[r])!;
            // Una definición no es verdadera ni falsa.
            if (estado[p] !== OSCURO || this.grafo.nodos[p].clase === "definicion") continue;
            estado[p] = REFUTADO;
            via[p] = k;
            nivel[p] = paso;
            nivelMaximo = Math.max(nivelMaximo, paso);
            refutados++;
            siguiente.push(p);
          }
        }
        falsos = siguiente;
      }
    }
    return { estado, nivel, via, contradicciones, demostrados, refutados, nivelMaximo };
  }

  /** De qué sale un nodo con lo elegido: todo lo que usa su demostración, hasta llegar a lo aceptado. */
  raices(i: number, d: Deduccion): Set<number> {
    const vistos = new Set([i]);
    const pendientes = [i];
    for (let p = pendientes.pop(); p !== undefined; p = pendientes.pop()) {
      if (p !== i && d.estado[p] === ACEPTADO) continue;
      const usa = d.estado[p] === DEMOSTRADO || d.estado[p] === CONTRADICCION ? this.reglas[d.via[p]].requiere : this.grafo.requiere[p];
      for (const r of usa) {
        if (vistos.has(r)) continue;
        vistos.add(r);
        pendientes.push(r);
      }
    }
    return vistos;
  }

  /** Todo lo que depende de un nodo. */
  ramas(i: number): Set<number> {
    const vistos = new Set([i]);
    const pendientes = [i];
    for (let p = pendientes.pop(); p !== undefined; p = pendientes.pop()) {
      for (const h of this.usan(p)) {
        if (vistos.has(h)) continue;
        vistos.add(h);
        pendientes.push(h);
      }
    }
    return vistos;
  }

  /** Los que usan un nodo directamente en su demostración del libro. */
  usan(i: number): number[] {
    const { nodos, rutas } = this.grafo;
    const delLibro = this.reglas.length - rutas.length;
    return this.usadaEn[i].filter((k) => k < delLibro).map((k) => this.reglas[k].conclusion).filter((c) => nodos[c].clase !== "axioma");
  }

  /** Los axiomas de los que depende un nodo en el libro. */
  axiomas(i: number): number[] {
    const { nodos, requiere } = this.grafo;
    const vistos = new Set([i]);
    const pendientes = [i];
    for (let p = pendientes.pop(); p !== undefined; p = pendientes.pop())
      for (const r of requiere[p])
        if (!vistos.has(r)) {
          vistos.add(r);
          pendientes.push(r);
        }
    return [...vistos].filter((p) => nodos[p].clase === "axioma").sort((a, b) => a - b);
  }

  /** Lo aceptado que, si se dejara sin decidir, quitaría las contradicciones. */
  culpables(eleccion: Eleccion): number[] {
    return [...eleccion.keys()].filter((i) => {
      const sin = new Map(eleccion);
      sin.delete(i);
      return this.deducir(sin).contradicciones.length === 0;
    });
  }
}
