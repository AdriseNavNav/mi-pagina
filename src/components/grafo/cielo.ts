// El dibujo del grafo en WebGL.
//
// Para que vaya fluido:
// - Solo se dibuja cuando algo cambia. En reposo no hace nada.
// - Solo se dibuja lo que está en pantalla y, de lejos, solo las ramas principales: las demás
//   están plegadas y se abren al acercarse.
// - Solo mientras se mueve la cámara, si el equipo no llega, baja la resolución. Lo demás (la luz que se
//   enciende, lo elegido) se dibuja siempre nítido, aunque salgan menos cuadros.

import { ACEPTADO, CONTRADICCION, NEGADO, OSCURO, REFUTADO, type Deduccion, type Grafo } from "@/lib/grafo/teoria";
import { Nombres, type Candidato } from "./nombres";
import { colorDeNivel, ESTRELLAS_F, ESTRELLAS_V, FILA, FLECHAS_F, FLECHAS_V, RAMAS_F, RAMAS_V } from "./sombreadores";

type Camara = { x: number; y: number; z: number };
export type Margen = { arriba: number; derecha: number; abajo: number; izquierda: number };
type Sucesos = {
  /** Se tocó un nodo, o el fondo (-1). */
  alElegir: (nodo: number) => void;
  /** Dónde está el nodo elegido, en px. */
  alMover: (x: number, y: number, zoom: number) => void;
  /** El navegador quitó y devolvió la tarjeta gráfica: hay que empezar de nuevo. */
  alRecuperar: () => void;
};
type Programa = { id: WebGLProgram; u: (nombre: string) => WebGLUniformLocation | null };
type Lote = { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; datos: Float32Array; cuantos: number };

const SEGMENTOS = 6;
const SEGMENTOS_ARCO = 24;
const ZOOM_MAXIMO = 7;
/** Nodos que se ven con el árbol entero en una pantalla de escritorio. */
const DE_LEJOS = 1400;
/** Arcos que se dibujan hacia los que usan el nodo elegido. */
const ARCOS = 160;
/** Hilos que salen de cada axioma, y lo que se ven. */
const HILOS = 6;
const TENUE = 0.3;
/** Lo que tarda la luz en llegar al último nivel, y los pulsos en apagarse, en segundos. */
const OLEADA = 1.8;
const PULSOS = 5;
/** Lo mínimo a lo que baja la resolución al moverse. */
const CALIDAD_MINIMA = 0.6;
/** Números por rama y por estrella. */
const RAMA = 12;
const ESTRELLA = 7;
const ANCHO_NIEBLA = 160;

export class Cielo {
  private gl: WebGL2RenderingContext;
  private programas: Record<"ramas" | "flechas" | "estrellas", Programa>;
  private ramas: Lote;
  private arcos: Lote;
  /** De cada axioma a los resultados más importantes que lo usan y no cuelgan de él. Se ven siempre. */
  private hilos: Lote;
  private estrellas: Lote;
  private texturas: Record<"antes" | "ahora" | "foco", WebGLTexture>;
  private filas: number;
  private estados: Uint8Array;
  /** El resplandor: el de ahora y el de antes, que se funden. */
  private nieblas: HTMLCanvasElement[];
  private altoNiebla: number;
  private estado: Uint8Array;
  private nombres: Nombres;

  /** Todas las ramas, listas para copiar: la del nodo i empieza en i * RAMA. */
  private todas: Float32Array;
  /** Nodos de más a menos importantes. Un padre siempre va antes que sus hijos. */
  private orden: number[];
  private puesto: Int32Array;
  private hijos: Int32Array;
  private visibles: number[] = [];
  private vecinos: number[] = [];
  private origenes = new Set<number>();

  private camara: Camara = { x: 0, y: 0, z: 0.2 };
  private meta: Camara = { x: 0, y: 0, z: 0.2 };
  private margen: Margen = { arriba: 0, derecha: 0, abajo: 0, izquierda: 0 };
  private ancho = 1;
  private alto = 1;
  private limites = { x0: 0, x1: 0, y0: 0, y1: 0 };
  private topePunto: number;

  private elegido = -1;
  private sobre = -1;
  private enfocado = 0;
  private cambio = -100;
  private pulsos = -100;
  /** Lo que tardaría la luz en llegar al nivel más hondo, y lo que tarda en llegar al último de ahora. */
  private oleada = 0;
  private dura = 0;

  private cuadro = 0;
  private estrenado = false;
  private antes = 0;
  private seguidos = 0;
  /** Fracción de la resolución que aguanta este equipo mientras algo se mueve. */
  private calidad = 1;
  private demora = 12;
  /** Lo que tardaban los cuadros antes de bajar la resolución la última vez. */
  private demoraPrevia = 0;
  /** Cuadros seguidos moviendo la cámara. */
  private movidos = 0;
  private nombrado = { x: 0, y: 0, z: 0, cuando: 0 };
  private renombrar = true;

  private quieto = matchMedia("(prefers-reduced-motion: reduce)");
  private soltar = new AbortController();
  private observador: ResizeObserver;

  constructor(
    private lienzo: HTMLCanvasElement,
    capa: HTMLElement,
    private resplandor: HTMLElement,
    private grafo: Grafo,
    /** El nivel más hondo de la teoría completa: ahí la paleta llega al magenta. */
    private nivelMaximo: number,
    private sucesos: Sucesos,
  ) {
    const gl = lienzo.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("Este navegador no tiene WebGL 2.");
    this.gl = gl;
    // El árbol es más ancho que alto. En una pantalla vertical, se acuesta.
    if (lienzo.clientHeight > lienzo.clientWidth) this.grafo = { ...grafo, nodos: grafo.nodos.map((n) => ({ ...n, x: -n.y, y: n.x })) };
    this.nombres = new Nombres(capa);
    this.topePunto = (gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as Float32Array)[1];
    this.programas = { ramas: this.programa(RAMAS_V, RAMAS_F), flechas: this.programa(FLECHAS_V, FLECHAS_F), estrellas: this.programa(ESTRELLAS_V, ESTRELLAS_F) };

    const { nodos } = this.grafo;
    for (const n of nodos) {
      this.limites.x0 = Math.min(this.limites.x0, n.x);
      this.limites.x1 = Math.max(this.limites.x1, n.x);
      this.limites.y0 = Math.min(this.limites.y0, n.y);
      this.limites.y1 = Math.max(this.limites.y1, n.y);
    }

    // Importancia: lo que cuelga de cada nodo. Lo que tiene nombre propio cuenta más.
    const valor = nodos.map((n) => (n.nombre ? 7 : 1));
    this.hijos = new Int32Array(nodos.length);
    for (let i = nodos.length - 1; i >= 0; i--) {
      if (nodos[i].padre < 0) continue;
      valor[nodos[i].padre] += valor[i];
      this.hijos[nodos[i].padre]++;
    }
    this.orden = nodos.map((_, i) => i).sort((a, b) => Number(nodos[b].axioma) - Number(nodos[a].axioma) || valor[b] - valor[a] || a - b);
    this.puesto = new Int32Array(nodos.length);
    this.orden.forEach((i, k) => (this.puesto[i] = k));

    this.todas = new Float32Array(nodos.length * RAMA);
    nodos.forEach((n, i) => n.padre >= 0 && this.curva(this.todas, i, n.padre, i, 0));
    this.ramas = this.loteDeCurvas(SEGMENTOS, nodos.length);
    this.arcos = this.loteDeCurvas(SEGMENTOS_ARCO, 0);
    this.estrellas = this.loteDeEstrellas(nodos.length);

    const usan: number[][] = nodos.map(() => []);
    grafo.requiere.forEach((r, i) => r.forEach((p) => nodos[p].axioma && nodos[i].padre !== p && usan[p].push(i)));
    const hilos = usan.flatMap((l, a) => l.sort((p, q) => this.puesto[p] - this.puesto[q]).slice(0, HILOS).map((i) => [a, i]));
    const datos = new Float32Array(hilos.length * RAMA);
    hilos.forEach(([a, i], k) => {
      this.curva(datos, k, a, i, 0.1);
      datos[k * RAMA + 10] = TENUE;
      datos[k * RAMA + 11] = 0;
    });
    this.hilos = this.loteDeCurvas(SEGMENTOS_ARCO, 0);
    this.llenar(this.hilos, datos, hilos.length);

    this.filas = Math.ceil(nodos.length / FILA);
    this.estados = new Uint8Array(FILA * this.filas * 4);
    this.estado = new Uint8Array(nodos.length);
    const { x0, x1, y0, y1 } = this.limites;
    this.altoNiebla = Math.max(16, Math.round((ANCHO_NIEBLA * (y1 - y0)) / (x1 - x0)));
    this.nieblas = [0, 1].map(() => {
      const c = resplandor.appendChild(document.createElement("canvas"));
      c.width = ANCHO_NIEBLA;
      c.height = this.altoNiebla;
      c.style.opacity = "0";
      return c;
    });
    this.texturas = {
      antes: this.textura(FILA, this.filas, gl.RGBA8, gl.RGBA, this.estados),
      ahora: this.textura(FILA, this.filas, gl.RGBA8, gl.RGBA, this.estados),
      foco: this.textura(FILA, this.filas, gl.R8, gl.RED, new Uint8Array(FILA * this.filas)),
    };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    this.escuchar();
    this.observador = new ResizeObserver(() => this.medir());
    this.observador.observe(lienzo);
    this.medir();
    this.encuadrar();
  }

  cerrar() {
    cancelAnimationFrame(this.cuadro);
    this.soltar.abort();
    this.observador.disconnect();
    this.nombres.vaciar();
    this.resplandor.replaceChildren();
  }

  // ── Lo que se le pide desde fuera ─────────────────────────────────────────

  ponerDeduccion(d: Deduccion) {
    const { gl, texturas } = this;
    const { nodos } = this.grafo;
    this.subir(texturas.antes, FILA, this.filas, gl.RGBA, this.estados);
    this.estados = new Uint8Array(this.estados.length);
    const encendidos = new Float32Array(nodos.length);
    const profundo = (i: number) => Math.min(1, d.nivel[i] / this.nivelMaximo);
    for (let i = nodos.length - 1; i >= 0; i--) {
      encendidos[i] += d.estado[i] === OSCURO ? 0 : 1;
      if (nodos[i].padre >= 0) encendidos[nodos[i].padre] += encendidos[i];
      this.estados.set([d.estado[i], profundo(i) * 255, (encendidos[i] / nodos[i].peso) * 255], i * 4);
    }
    this.estado = d.estado;
    this.subir(texturas.ahora, FILA, this.filas, gl.RGBA, this.estados);
    this.dura = this.quieto.matches ? 0 : Math.min(OLEADA, d.nivelMaximo * 0.09);
    this.oleada = this.dura * (this.nivelMaximo / Math.max(1, d.nivelMaximo));
    const [vieja, nueva] = (this.nieblas = this.nieblas.reverse());
    nueva.getContext("2d")!.putImageData(this.difuminar(d, profundo), 0, 0);
    nueva.style.transition = vieja.style.transition = `opacity ${this.dura + 0.6}s`;
    nueva.style.opacity = "1";
    vieja.style.opacity = "0";
    this.cambio = this.pulsos = performance.now();
    this.renombrar = true;
    this.pedir();
  }

  enfocar(nodo: number, raices: Set<number>, ramas: Set<number>, usa: number[], usan: number[]) {
    this.elegido = nodo;
    this.renombrar = true;
    this.pedir();
    if (nodo < 0) {
      this.vecinos = [];
      return;
    }
    const foco = new Uint8Array(FILA * this.filas);
    for (const i of ramas) foco[i] = 2;
    for (const i of raices) foco[i] = 1;
    foco[nodo] = 3;
    this.subir(this.texturas.foco, FILA, this.filas, this.gl.RED, foco);
    this.pulsos = performance.now();

    const principales = [...usan].sort((a, b) => this.puesto[a] - this.puesto[b]).slice(0, ARCOS);
    const { nodos } = this.grafo;
    this.vecinos = [nodo, ...usa, ...principales];
    this.origenes = new Set(usa);
    const pares = [...usa.map((p) => [p, nodo]), ...principales.map((h) => [nodo, h])].filter(([a, b]) => nodos[b].padre !== a);
    const fuerza = 0.8 * Math.min(1, (14 / Math.max(1, pares.length)) ** 0.6);
    const datos = new Float32Array(pares.length * RAMA);
    pares.forEach(([a, b], k) => this.curva(datos, k, a, b, fuerza));
    this.llenar(this.arcos, datos, pares.length);
  }

  ponerMargen(margen: Margen) {
    this.margen = margen;
    this.renombrar = true;
    this.pedir();
  }

  volarA(nodo: number) {
    const { x, y } = this.grafo.nodos[nodo];
    this.meta = { x, y, z: Math.max(this.meta.z, 0.6) };
    this.pedir();
  }

  encuadrar() {
    const { x0, x1, y0, y1 } = this.limites;
    this.meta = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: this.zoomEntero() };
    this.pedir();
  }

  acercar(factor: number) {
    this.zoom(factor, ...this.centro());
  }

  // ── Cámara y ratón ────────────────────────────────────────────────────────

  private hueco(): [number, number] {
    const { arriba, abajo, izquierda, derecha } = this.margen;
    return [Math.max(80, this.ancho - izquierda - derecha), Math.max(80, this.alto - arriba - abajo)];
  }

  private centro(): [number, number] {
    const [w, h] = this.hueco();
    return [this.margen.izquierda + w / 2, this.margen.arriba + h / 2];
  }

  private zoomEntero() {
    const { x0, x1, y0, y1 } = this.limites;
    const [w, h] = this.hueco();
    return Math.min(w / (x1 - x0), h / (y1 - y0)) * 0.96;
  }

  private zoom(factor: number, px: number, py: number) {
    const [cx, cy] = this.centro();
    const m = this.meta;
    const z = Math.min(ZOOM_MAXIMO, Math.max(this.zoomEntero() * 0.6, m.z * factor));
    // El punto que está bajo el cursor no se mueve.
    this.meta = { x: m.x + (px - cx) / m.z - (px - cx) / z, y: m.y + (py - cy) / m.z - (py - cy) / z, z };
    this.pedir();
  }

  private mover(dx: number, dy: number) {
    this.meta = { ...this.meta, x: this.meta.x - dx / this.meta.z, y: this.meta.y - dy / this.meta.z };
    this.pedir();
  }

  private enPantalla = (i: number): [number, number] => {
    const n = this.grafo.nodos[i];
    const [cx, cy] = this.centro();
    return [(n.x - this.camara.x) * this.camara.z + cx, (n.y - this.camara.y) * this.camara.z + cy];
  };

  /** El nodo visible más cercano a un punto. */
  private cerca(px: number, py: number, radio: number) {
    const { nodos } = this.grafo;
    const [cx, cy] = this.centro();
    const { x, y, z } = this.camara;
    let mejor = -1;
    let menor = radio;
    for (const i of this.visibles) {
      // Los axiomas y lo que se ha elegido son más grandes: se alcanzan desde más lejos.
      const ventaja = nodos[i].axioma || this.estado[i] === ACEPTADO || this.estado[i] === NEGADO ? 6 : 0;
      const d = Math.hypot((nodos[i].x - x) * z + cx - px, (nodos[i].y - y) * z + cy - py) - ventaja;
      if (d < menor) {
        menor = d;
        mejor = i;
      }
    }
    return mejor;
  }

  private escuchar() {
    const { lienzo } = this;
    const signal = this.soltar.signal;
    const dedos = new Map<number, [number, number]>();
    let recorrido = 0;
    const punto = (e: MouseEvent): [number, number] => {
      const r = lienzo.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const senalar = (i: number) => {
      if (i === this.sobre) return;
      this.sobre = i;
      this.renombrar = true;
      lienzo.style.cursor = i < 0 ? "" : "pointer";
      this.pedir();
    };

    lienzo.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      cancelAnimationFrame(this.cuadro);
    }, { signal });
    lienzo.addEventListener("webglcontextrestored", () => this.sucesos.alRecuperar(), { signal });
    lienzo.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      lienzo.setPointerCapture(e.pointerId);
      if (dedos.size === 0) recorrido = 0;
      dedos.set(e.pointerId, punto(e));
    }, { signal });
    lienzo.addEventListener("pointermove", (e) => {
      const p = punto(e);
      const previo = dedos.get(e.pointerId);
      if (!previo) {
        if (e.pointerType !== "touch") senalar(this.cerca(...p, 14));
        return;
      }
      const otro = [...dedos].find(([id]) => id !== e.pointerId)?.[1];
      if (otro) {
        const factor = Math.hypot(p[0] - otro[0], p[1] - otro[1]) / Math.max(1, Math.hypot(previo[0] - otro[0], previo[1] - otro[1]));
        this.zoom(factor, (p[0] + otro[0]) / 2, (p[1] + otro[1]) / 2);
      }
      const parte = otro ? 2 : 1;
      recorrido += Math.hypot(p[0] - previo[0], p[1] - previo[1]) + (otro ? 100 : 0);
      this.mover((p[0] - previo[0]) / parte, (p[1] - previo[1]) / parte);
      dedos.set(e.pointerId, p);
      // Al arrastrar, el dibujo va pegado al cursor.
      if (recorrido > 6) this.camara = { ...this.meta };
    }, { signal });
    const levantar = (e: PointerEvent) => {
      if (!dedos.delete(e.pointerId) || e.type === "pointercancel" || dedos.size > 0 || recorrido > 6) return;
      this.sucesos.alElegir(this.cerca(...punto(e), e.pointerType === "touch" ? 26 : 16));
    };
    lienzo.addEventListener("pointerup", levantar, { signal });
    lienzo.addEventListener("pointercancel", levantar, { signal });
    lienzo.addEventListener("pointerleave", () => senalar(-1), { signal });
    lienzo.addEventListener("wheel", (e) => {
      e.preventDefault();
      const paso = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
      this.zoom(Math.exp(-Math.max(-250, Math.min(250, paso)) * (e.ctrlKey ? 0.01 : 0.0018)), ...punto(e));
    }, { signal, passive: false });
    lienzo.addEventListener("dblclick", (e) => this.zoom(1.9, ...punto(e)), { signal });
    lienzo.addEventListener("keydown", (e) => {
      const teclas: Record<string, () => void> = {
        "+": () => this.acercar(1.4),
        "=": () => this.acercar(1.4),
        "-": () => this.acercar(1 / 1.4),
        "0": () => this.encuadrar(),
        ArrowLeft: () => this.mover(90, 0),
        ArrowRight: () => this.mover(-90, 0),
        ArrowUp: () => this.mover(0, 90),
        ArrowDown: () => this.mover(0, -90),
      };
      if (!teclas[e.key] || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      teclas[e.key]();
    }, { signal });
  }

  private medir() {
    const primera = this.ancho === 1;
    this.ancho = this.lienzo.clientWidth || 1;
    this.alto = this.lienzo.clientHeight || 1;
    this.nombres.medir();
    this.renombrar = true;
    if (!primera && this.elegido < 0) this.encuadrar();
    this.pedir();
  }

  // ── Cuándo se dibuja ──────────────────────────────────────────────────────

  private pedir() {
    if (this.cuadro === 0) this.cuadro = requestAnimationFrame(this.dibujar);
  }

  private dibujar = (ahora: number) => {
    const paso = this.seguidos === 0 ? 0.016 : Math.min(0.1, (ahora - this.antes) / 1000);
    if (this.seguidos > 0) this.medirRitmo(ahora - this.antes);
    this.antes = ahora;
    // Al entrar, la cámara ya está en su sitio: el primer cuadro es el definitivo y solo se enciende la luz.
    if (!this.estrenado) this.camara = { ...this.meta };
    this.estrenado = true;

    const { camara, meta } = this;
    const suave = this.quieto.matches ? 1 : 1 - Math.exp(-paso * 15);
    const lejos = Math.abs(meta.x - camara.x) * camara.z + Math.abs(meta.y - camara.y) * camara.z + Math.abs(Math.log(meta.z / camara.z)) * 300;
    // El último medio píxel no se ve: mejor parar y dibujar nítido.
    const moviendo = lejos > 1;
    this.movidos = moviendo ? this.movidos + 1 : 0;
    if (moviendo) {
      camara.x += (meta.x - camara.x) * suave;
      camara.y += (meta.y - camara.y) * suave;
      camara.z *= (meta.z / camara.z) ** suave;
    } else this.camara = { ...meta };
    const enfoque = this.elegido < 0 ? 0 : 1;
    this.enfocado += (enfoque - this.enfocado) * (this.quieto.matches ? 1 : 1 - Math.exp(-paso * 8));
    if (Math.abs(enfoque - this.enfocado) < 0.01) this.enfocado = enfoque;

    const tiempo = performance.now();
    const cambiando = tiempo - this.cambio < (this.dura + 1) * 1000;
    // Los pulsos son un adorno: si el equipo va justo, no se dibujan.
    const latiendo = !this.quieto.matches && this.calidad === 1 && this.demora < 24 && tiempo - this.pulsos < PULSOS * 1000;
    const sigue = moviendo || cambiando || latiendo || this.enfocado !== enfoque;

    this.ajustar(moviendo ? this.calidad : 1);
    this.reunir();
    this.pintar(tiempo, latiendo);
    this.ponerResplandor();
    this.ponerNombres(tiempo, sigue);
    if (this.elegido >= 0) this.sucesos.alMover(...this.enPantalla(this.elegido), this.camara.z);

    this.seguidos = sigue ? this.seguidos + 1 : 0;
    this.cuadro = sigue ? requestAnimationFrame(this.dibujar) : 0;
  };

  /** Baja o sube la resolución según lo que tarden los cuadros. */
  private medirRitmo(ms: number) {
    this.demora += (Math.min(ms, 120) - this.demora) * 0.2;
    if (this.movidos === 0 || this.movidos % 6 !== 0) return;
    if (this.demora > 26 && this.calidad > CALIDAD_MINIMA) {
      // Si bajarla no sirvió (una pantalla a 30 Hz, por ejemplo), se deja nítido.
      if (this.calidad < 1 && this.demora > this.demoraPrevia * 0.93) this.calidad = 1;
      else {
        this.demoraPrevia = this.demora;
        this.calidad = Math.max(CALIDAD_MINIMA, this.calidad * 0.8);
      }
    } else if (this.demora < 15 && this.calidad < 1) this.calidad = Math.min(1, this.calidad * 1.25);
  }

  private ajustar(calidad: number) {
    const dpr = Math.min(2, devicePixelRatio || 1) * calidad;
    const w = Math.max(1, Math.round(this.ancho * dpr));
    const h = Math.max(1, Math.round(this.alto * dpr));
    if (this.lienzo.width === w && this.lienzo.height === h) return;
    this.lienzo.width = w;
    this.lienzo.height = h;
  }

  /** Elige lo que hay que dibujar: lo que está en pantalla y tiene bastante importancia para este zoom. */
  private reunir() {
    const { nodos } = this.grafo;
    const { x, y, z } = this.camara;
    const [cx, cy] = this.centro();
    const base = DE_LEJOS * Math.min(1, Math.sqrt((this.ancho * this.alto) / 1_100_000));
    const limite = base * Math.max(1, z / this.zoomEntero()) ** 1.7;
    const borde = 60 / z;
    const x0 = x - cx / z - borde;
    const x1 = x + (this.ancho - cx) / z + borde;
    const y0 = y - cy / z - borde;
    const y1 = y + (this.alto - cy) / z + borde;
    const { datos: r } = this.ramas;
    const { datos: e } = this.estrellas;
    const abiertos = Math.min(nodos.length, Math.ceil(limite));
    let nr = 0;
    let ne = 0;
    this.visibles.length = 0;

    const poner = (i: number, k: number, fijo: boolean) => {
      const n = nodos[i];
      // Lo último en abrirse aparece poco a poco.
      const opacidad = fijo ? 1 : Math.min(1, (limite - k) / (limite * 0.2));
      const dentro = n.x > x0 && n.x < x1 && n.y > y0 && n.y < y1;
      if (n.padre >= 0) {
        const p = nodos[n.padre];
        if (Math.max(n.x, p.x) > x0 && Math.min(n.x, p.x) < x1 && Math.max(n.y, p.y) > y0 && Math.min(n.y, p.y) < y1) {
          const de = i * RAMA;
          for (let j = 0; j < RAMA; j++) r[nr + j] = this.todas[de + j];
          r[nr + 10] = opacidad;
          nr += RAMA;
        }
      }
      if (!dentro) return;
      const plegado = this.hijos[i] > 0 && k > limite * 0.5 ? 1 : 0;
      e[ne] = n.x;
      e[ne + 1] = n.y;
      e[ne + 2] = i;
      e[ne + 3] = n.axioma ? 4.2 : 1 + Math.min(1.7, Math.log2(n.peso) * 0.17) + (n.nombre ? 0.45 : 0);
      e[ne + 4] = n.axioma ? 1 : 0;
      e[ne + 5] = opacidad;
      e[ne + 6] = plegado;
      ne += ESTRELLA;
      this.visibles.push(i);
    };
    for (let k = 0; k < abiertos; k++) poner(this.orden[k], k, false);
    // Lo elegido, sus vecinos y lo que se ha decidido se ven a cualquier distancia.
    const aparte = new Set(this.vecinos);
    this.estado.forEach((s, i) => (s === ACEPTADO || s === NEGADO || s === CONTRADICCION || s === REFUTADO) && aparte.add(i));
    for (const i of aparte) if (this.puesto[i] >= abiertos) poner(i, 0, true);

    this.llenar(this.ramas, r.subarray(0, nr), nr / RAMA);
    this.llenar(this.estrellas, e.subarray(0, ne), ne / ESTRELLA);
  }

  private pintar(tiempo: number, latiendo: boolean) {
    const { gl, programas, camara, texturas } = this;
    const dpr = this.lienzo.width / this.ancho;
    const [cx, cy] = this.centro();
    const desde = (tiempo - this.cambio) / 1000;
    gl.viewport(0, 0, this.lienzo.width, this.lienzo.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const nombres = { uAntes: texturas.antes, uAhora: texturas.ahora, uFoco: texturas.foco };
    Object.values(nombres).forEach((t, k) => {
      gl.activeTexture(gl.TEXTURE0 + k);
      gl.bindTexture(gl.TEXTURE_2D, t);
    });
    const usar = (p: Programa) => {
      gl.useProgram(p.id);
      Object.keys(nombres).forEach((n, k) => gl.uniform1i(p.u(n), k));
      gl.uniform2f(p.u("uVista"), this.lienzo.width, this.lienzo.height);
      gl.uniform3f(p.u("uCamara"), camara.x, camara.y, camara.z * dpr);
      gl.uniform2f(p.u("uCentro"), cx * dpr, cy * dpr);
      gl.uniform1f(p.u("uDpr"), dpr);
      gl.uniform1f(p.u("uEnfocado"), this.enfocado);
      gl.uniform1f(p.u("uDesde"), desde);
      gl.uniform1f(p.u("uOleada"), this.oleada);
      return p.u;
    };

    let u = usar(programas.ramas);
    gl.uniform1f(u("uReloj"), (tiempo / 1000) % 1000);
    gl.uniform1f(u("uPulso"), latiendo ? Math.min(1, PULSOS - (tiempo - this.pulsos) / 1000) : 0);
    gl.bindVertexArray(this.ramas.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEGMENTOS + 1) * 2, this.ramas.cuantos);
    const largos = this.elegido >= 0 ? [this.hilos, this.arcos] : [this.hilos];
    for (const lote of largos) {
      gl.bindVertexArray(lote.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEGMENTOS_ARCO + 1) * 2, lote.cuantos);
    }

    usar(programas.flechas);
    for (const lote of [this.ramas, ...largos]) {
      gl.bindVertexArray(lote.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, lote.cuantos);
    }

    u = usar(programas.estrellas);
    gl.uniform1f(u("uTope"), this.topePunto);
    gl.bindVertexArray(this.estrellas.vao);
    gl.drawArrays(gl.POINTS, 0, this.estrellas.cuantos);
    gl.bindVertexArray(null);
  }

  /** El resplandor es una imagen muy pequeña que estira el navegador: así no se calcula píxel a píxel. */
  private ponerResplandor() {
    const { limites, camara } = this;
    const [cx, cy] = this.centro();
    const [mx, my] = this.margenNiebla();
    const px = (limites.x0 - mx - camara.x) * camara.z + cx;
    const py = (limites.y0 - my - camara.y) * camara.z + cy;
    const w = (limites.x1 - limites.x0 + 2 * mx) * camara.z;
    const h = (limites.y1 - limites.y0 + 2 * my) * camara.z;
    this.resplandor.style.transform = `translate(${px}px, ${py}px) scale(${w / ANCHO_NIEBLA}, ${h / this.altoNiebla})`;
    // De cerca se desvanece: si no, llenaría la pantalla de un solo color.
    this.resplandor.style.opacity = String((1 - 0.75 * this.enfocado) * Math.min(1, (1.6 * this.zoomEntero()) / camara.z));
  }

  // ── Nombres ───────────────────────────────────────────────────────────────

  private ponerNombres(tiempo: number, sigue: boolean) {
    const { camara, nombrado } = this;
    const movido = camara.x !== nombrado.x || camara.y !== nombrado.y || camara.z !== nombrado.z;
    if (!movido && !this.renombrar) return;
    const donde = (i: number): [number, number] => {
      const [x, y] = this.enPantalla(i);
      return [x, y + 9 + Math.min(12, camara.z * 4)];
    };
    // Mientras se mueve, los nombres siguen a su nodo; qué nombres se ven se decide de vez en cuando.
    if (!this.renombrar && sigue && tiempo - nombrado.cuando < 160) {
      this.nombres.seguir(donde);
      return;
    }
    this.renombrar = false;
    this.nombrado = { ...camara, cuando: tiempo };
    const cerca = camara.z / this.zoomEntero();
    this.nombres.elegir(this.candidatos(donde, cerca), Math.round(Math.min(46, (this.ancho < 700 ? 14 : 24) + cerca * 3)));
    // Al parar tiene que quedar todo en su sitio: si se decidió a medio camino, se repite.
    if (sigue) this.nombrado.z = NaN;
  }

  private *candidatos(donde: (i: number) => [number, number], cerca: number): Iterable<Candidato> {
    const { nodos } = this.grafo;
    const tono = (i: number) => {
      const e = this.estado[i];
      return e === ACEPTADO ? "aceptado" : e === NEGADO ? "negado" : e === REFUTADO ? "refutado" : e === CONTRADICCION ? "contradiccion" : e === OSCURO ? "oscuro" : "demostrado";
    };
    const vecinos = new Set(this.vecinos);
    // Con un nodo elegido, el color del nombre dice de qué lado está.
    const lado = (i: number) => (i === this.elegido || !vecinos.has(i) ? tono(i) : this.origenes.has(i) ? "origen" : "destino");
    const uno = (nodo: number, extra: Partial<Candidato> = {}): Candidato => {
      const n = nodos[nodo];
      const [x, y] = donde(nodo);
      return { nodo, texto: n.sigla ?? n.nombre ?? n.rotulo, x, y, tono: lado(nodo), ...extra };
    };
    if (this.elegido >= 0) yield uno(this.elegido, { grande: true, fijo: true });
    if (this.sobre >= 0 && this.sobre !== this.elegido) yield uno(this.sobre, { fijo: true });
    const resto = this.visibles.filter((i) => i !== this.elegido && i !== this.sobre);
    const decididos = resto.filter((i) => nodos[i].axioma || this.estado[i] === ACEPTADO || this.estado[i] === NEGADO || this.estado[i] === CONTRADICCION);
    for (const i of decididos) yield uno(i);
    const interesan = this.elegido >= 0 ? resto.filter((i) => vecinos.has(i)) : resto;
    for (const i of interesan) if (!nodos[i].axioma && nodos[i].nombre) yield uno(i);
    // Los que no tienen nombre propio solo se rotulan de cerca.
    if (cerca > 7 || this.elegido >= 0) for (const i of interesan) if (!nodos[i].axioma && !nodos[i].nombre) yield uno(i);
  }

  // ── Mallas y texturas ─────────────────────────────────────────────────────

  /** Curva de a hasta b. Las ramas salen en la dirección en que venía la anterior, como en un árbol. */
  private curva(datos: Float32Array, k: number, a: number, b: number, arco: number) {
    const { nodos } = this.grafo;
    const p = nodos[a];
    const q = nodos[b];
    const largo = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const dx = (q.x - p.x) / largo;
    const dy = (q.y - p.y) / largo;
    let [tx, ty] = [dx, dy];
    if (arco > 0) [tx, ty] = [dx * 0.9 - dy * 0.45, dy * 0.9 + dx * 0.45];
    else if (p.padre >= 0) {
      const abuelo = nodos[p.padre];
      const l = Math.hypot(p.x - abuelo.x, p.y - abuelo.y) || 1;
      tx = dx * 0.45 + ((p.x - abuelo.x) / l) * 0.55;
      ty = dy * 0.45 + ((p.y - abuelo.y) / l) * 0.55;
    }
    const grosor = (peso: number) => 0.7 + Math.log2(peso) * 0.42;
    const fino = 0.5 + 1.25 * arco;
    // Donde salen muchas ramas juntas empiezan finas, para que no se fundan en una mancha.
    const ga = arco > 0 ? fino : Math.min(grosor(p.peso), grosor(q.peso) * (this.hijos[a] > 40 ? 0.45 : 1.5));
    const gb = arco > 0 ? fino : grosor(q.peso);
    datos.set([p.x, p.y, q.x, q.y, p.x + tx * largo * 0.5, p.y + ty * largo * 0.5, ga, gb, a, b, 1, arco], k * RAMA);
  }

  private margenNiebla(): [number, number] {
    const { x0, x1, y0, y1 } = this.limites;
    return [(x1 - x0) * 0.12, (y1 - y0) * 0.12];
  }

  /** Reparte la luz de cada nodo en una imagen muy pequeña y la difumina. */
  private difuminar(d: Deduccion, profundo: (i: number) => number) {
    const w = ANCHO_NIEBLA;
    const h = this.altoNiebla;
    const { x0, x1, y0, y1 } = this.limites;
    const [mx, my] = this.margenNiebla();
    let luz = new Float32Array(w * h * 3);
    this.grafo.nodos.forEach((n, i) => {
      const e = d.estado[i];
      if (e === OSCURO) return;
      const c = e === ACEPTADO ? [0.8, 1.6, 3] : e === NEGADO || e === CONTRADICCION ? [8, 1, 2] : e === REFUTADO ? [6, 2, 0.6] : colorDeNivel(profundo(i));
      const px = Math.floor(((n.x - x0 + mx) / (x1 - x0 + 2 * mx)) * w);
      const py = Math.floor(((n.y - y0 + my) / (y1 - y0 + 2 * my)) * h);
      for (let k = 0; k < 3; k++) luz[(py * w + px) * 3 + k] += c[k] ** 1.6;
    });
    // Tres medias móviles seguidas se parecen mucho a un desenfoque gaussiano.
    const R = 5;
    for (let vez = 0; vez < 3; vez++) {
      for (const [paso, largo, otros, salto] of [[3, w, h, w * 3], [w * 3, h, w, 3]]) {
        const sale = new Float32Array(luz.length);
        for (let o = 0; o < otros; o++)
          for (let k = 0; k < 3; k++) {
            const base = o * salto + k;
            let suma = 0;
            for (let t = -R; t < largo; t++) {
              if (t + R < largo) suma += luz[base + (t + R) * paso];
              if (t - R - 1 >= 0) suma -= luz[base + (t - R - 1) * paso];
              if (t >= 0) sale[base + t * paso] = suma / (2 * R + 1);
            }
          }
        luz = sale;
      }
    }
    const imagen = new ImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      // Se comprime para que donde hay mucho no se queme. El color va a tope y la fuerza, en el alfa.
      const c = [0, 1, 2].map((k) => 120 * (1 - Math.exp(-luz[i * 3 + k] * 1.5)));
      const alfa = Math.max(...c, 1);
      for (let k = 0; k < 3; k++) imagen.data[i * 4 + k] = (c[k] / alfa) * 255;
      imagen.data[i * 4 + 3] = alfa;
    }
    return imagen;
  }

  private programa(vertices: string, fragmentos: string): Programa {
    const { gl } = this;
    const id = gl.createProgram();
    for (const [tipo, codigo] of [[gl.VERTEX_SHADER, vertices], [gl.FRAGMENT_SHADER, fragmentos]] as const) {
      const s = gl.createShader(tipo)!;
      gl.shaderSource(s, codigo);
      gl.compileShader(s);
      gl.attachShader(id, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "sombreador");
    }
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(id) ?? "programa");
    const lugares = new Map<string, WebGLUniformLocation | null>();
    const u = (nombre: string) => {
      if (!lugares.has(nombre)) lugares.set(nombre, gl.getUniformLocation(id, nombre));
      return lugares.get(nombre)!;
    };
    return { id, u };
  }

  private textura(w: number, h: number, interno: number, formato: number, datos: Uint8Array) {
    const { gl } = this;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, interno, w, h, 0, formato, gl.UNSIGNED_BYTE, datos);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    return t;
  }

  private subir(t: WebGLTexture, w: number, h: number, formato: number, datos: Uint8Array) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, formato, gl.UNSIGNED_BYTE, datos);
  }

  /** Lote cuyos datos cambian: los atributos son grupos seguidos de números. */
  private lote(partes: number[], desde: number, cuantos: number, porInstancia: boolean): Lote {
    const { gl } = this;
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const total = partes.reduce((a, b) => a + b, 0);
    let salto = 0;
    partes.forEach((n, k) => {
      gl.enableVertexAttribArray(desde + k);
      gl.vertexAttribPointer(desde + k, n, gl.FLOAT, false, total * 4, salto * 4);
      if (porInstancia) gl.vertexAttribDivisor(desde + k, 1);
      salto += n;
    });
    gl.bindVertexArray(null);
    return { vao, buffer, datos: new Float32Array(cuantos * total), cuantos: 0 };
  }

  private loteDeCurvas(segmentos: number, cuantos: number) {
    const { gl } = this;
    const lote = this.lote([4, 2, 4, 2], 1, cuantos, true);
    const forma = Array.from({ length: segmentos + 1 }, (_, s) => [s / segmentos, -1, s / segmentos, 1]).flat();
    gl.bindVertexArray(lote.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(forma), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return lote;
  }

  private loteDeEstrellas(cuantos: number) {
    return this.lote([4, 3], 0, cuantos, false);
  }

  private llenar(lote: Lote, datos: Float32Array, cuantos: number) {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, lote.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, datos, gl.DYNAMIC_DRAW);
    lote.cuantos = cuantos;
  }
}
