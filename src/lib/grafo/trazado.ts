// Dónde va cada nodo. Cada resultado cuelga de uno solo de los que usa y así sale un árbol, que
// crece desde los axiomas; después se dejan actuar fuerzas entre los nodos hasta que las ramas se separan.
// No hay azar: con los mismos datos sale siempre el mismo dibujo.

import { forceLink, forceManyBody, forceSimulation, type SimulationLinkDatum, type SimulationNodeDatum } from "d3-force";

type Entrada = { axiomas: number[]; resultados: number[] };
type Punto = SimulationNodeDatum & { x: number; y: number; peso: number };

const PASOS = 320;
/** El dibujo sale apaisado, como la pantalla: tantas veces más ancho que alto. */
const APAISADO = 2.4;
/** Distancia del centro a la que tiende lo más hondo, a lo alto. */
const RADIO = 1500;

export function trazar(entradas: Entrada[]) {
  const usos = entradas.map(() => 0);
  for (const e of entradas) for (const p of [...e.axiomas, ...e.resultados]) usos[p]++;

  // Cuelga del menos usado, que es el más propio de él: lo que usan todos no dice de qué trata.
  const elegir = (lista: number[]) => lista.reduce((a, b) => (usos[b] < usos[a] ? b : a));
  // Pero si trae un axioma que no usaba nada de lo anterior, cuelga de ese axioma: es donde entra en juego.
  const heredados: Set<number>[] = [];
  const niveles: number[] = [];
  const padres = entradas.map(({ axiomas, resultados }, i) => {
    const antes = new Set(resultados.flatMap((r) => [...heredados[r]]));
    const nuevos = axiomas.filter((a) => !antes.has(a));
    heredados[i] = new Set([...antes, ...axiomas]);
    niveles[i] = Math.max(0, ...[...axiomas, ...resultados].map((p) => niveles[p] + 1));
    return nuevos.length > 0 ? elegir(nuevos) : resultados.length > 0 ? elegir(resultados) : axiomas.length > 0 ? elegir(axiomas) : -1;
  });
  const hondo = Math.max(1, ...niveles);

  const hijos: number[][] = entradas.map(() => []);
  const pesos = entradas.map(() => 1);
  // Los nodos vienen ordenados: lo que usa cada uno está antes.
  for (let i = padres.length - 1; i >= 0; i--) {
    if (padres[i] < 0) continue;
    pesos[padres[i]] += pesos[i];
    hijos[padres[i]].push(i);
  }

  // Punto de partida: cada rama se abre en un ángulo proporcional a lo que cuelga de ella.
  const puntos: Punto[] = pesos.map((peso) => ({ x: 0, y: 0, peso }));
  const abrir = (lista: number[], desde: number, hasta: number, x: number, y: number) => {
    const total = lista.reduce((s, i) => s + pesos[i], 0);
    let a = desde;
    for (const i of lista.sort((p, q) => pesos[q] - pesos[p])) {
      const b = a + ((hasta - desde) * pesos[i]) / total;
      puntos[i].x = x + Math.cos((a + b) / 2) * 22;
      puntos[i].y = y + Math.sin((a + b) / 2) * 22;
      abrir(hijos[i], a, b, puntos[i].x, puntos[i].y);
      a = b;
    }
  };
  abrir(padres.flatMap((p, i) => (p < 0 ? [i] : [])), 0, 2 * Math.PI, 0, 0);

  const ramas: SimulationLinkDatum<Punto>[] = padres.flatMap((p, i) => (p < 0 ? [] : [{ source: p, target: i }]));
  // Los axiomas no son el centro de nada: flotan cerca de donde se usan.
  const deAxiomas: SimulationLinkDatum<Punto>[] = entradas.flatMap((e, i) => e.axiomas.filter((p) => p !== padres[i]).map((p) => ({ source: p, target: i })));

  // Lo primero que se demuestra tira hacia el centro y lo último hacia fuera, sin llegar a formar círculos.
  const progresar = (alfa: number) => {
    puntos.forEach((p, i) => {
      const lejos = Math.hypot(p.x / APAISADO, p.y) || 1;
      const k = (((RADIO * (niveles[i] / hondo) ** 0.6) / lejos) - 1) * alfa * (niveles[i] === 0 ? 0.08 : 0.03);
      p.vx! += p.x * k;
      p.vy! += p.y * k;
    });
  };

  const simulacion = forceSimulation(puntos)
    .force("ramas", forceLink<Punto, SimulationLinkDatum<Punto>>(ramas).distance((l) => 10 + Math.min(30, 2.2 * Math.sqrt((l.target as Punto).peso))).strength(1).iterations(3))
    .force("axiomas", forceLink<Punto, SimulationLinkDatum<Punto>>(deAxiomas).distance(40).strength(0.02))
    .force("repulsion", forceManyBody<Punto>().strength((n) => -30 * (1 + Math.min(5, Math.sqrt(n.peso) / 6))).theta(1.1).distanceMax(1500))
    .force("progreso", progresar)
    .alphaDecay(1 - 0.001 ** (1 / PASOS))
    .velocityDecay(0.35)
    .stop();
  simulacion.tick(PASOS);

  return puntos.map((p, i) => ({ x: Math.round(p.x), y: Math.round(p.y), padre: padres[i], peso: pesos[i] }));
}
