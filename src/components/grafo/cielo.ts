// El dibujo del grafo: WebGL para las estrellas y las ramas, y encima un lienzo normal para los nombres.

import { ACEPTADO, CONTRADICCION, NEGADO, OSCURO, type Deduccion, type Grafo } from "@/lib/grafo/teoria";
import { ESTRELLAS_F, ESTRELLAS_V, FILA, HILOS_F, HILOS_V, POLVO_F, POLVO_V, RAMAS_F, RAMAS_V } from "./sombreadores";

type Camara = { x: number; y: number; z: number };
export type Margen = { arriba: number; derecha: number; abajo: number; izquierda: number };
type Sucesos = {
  /** Se tocó un nodo, o el fondo (-1). */
  alElegir: (nodo: number) => void;
  /** Dónde está el nodo elegido, en px, en cada cuadro. */
  alMover: (x: number, y: number, zoom: number) => void;
  /** El navegador quitó y devolvió la tarjeta gráfica: hay que empezar de nuevo. */
  alRecuperar: () => void;
};
type Malla = { vao: WebGLVertexArrayObject; cuantos: number };
type Programa = { id: WebGLProgram; u: (nombre: string) => WebGLUniformLocation | null };

/** Trozos rectos de cada curva: los arcos hacia lo elegido son más largos y necesitan más. */
const SEGMENTOS = 7;
const SEGMENTOS_ARCO = 28;
const ZOOM_MAXIMO = 7;
/** Lo que tarda la luz en llegar al último nivel, en segundos. */
const OLEADA = 3.4;

export class Cielo {
  private gl: WebGL2RenderingContext;
  private pincel: CanvasRenderingContext2D;
  private programas: Record<"ramas" | "hilos" | "estrellas" | "polvo", Programa>;
  private ramas: Malla;
  private hilos: Malla;
  private estrellas: Malla;
  private nubes: Malla;
  private polvo: Malla;
  private directas: Malla & { datos: WebGLBuffer; indices: WebGLBuffer };
  private texturas: { antes: WebGLTexture; ahora: WebGLTexture; foco: WebGLTexture };
  private filas: number;
  private estados: Uint8Array;
  private estado: Uint8Array;

  private camara: Camara = { x: 0, y: 0, z: 0.2 };
  private meta: Camara = { x: 0, y: 0, z: 0.2 };
  private margen: Margen = { arriba: 0, derecha: 0, abajo: 0, izquierda: 0 };
  private ancho = 1;
  private alto = 1;
  private dpr = 1;
  private limites = { x0: 0, x1: 0, y0: 0, y1: 0 };
  private topePunto: number;

  private elegido = -1;
  private sobre = -1;
  private enfocado = 0;
  private cambio = -100;
  private ritmo = 0.03;
  private inicio = performance.now();
  private antes = 0;
  private cuadro = 0;
  private rotular = true;
  private letra: string;
  private quieto = matchMedia("(prefers-reduced-motion: reduce)");
  private prioridad: number[];
  private constelaciones: { titulo: string; lugares: { x: number; y: number }[] }[];
  private soltar = new AbortController();
  private observador: ResizeObserver;

  constructor(
    private lienzo: HTMLCanvasElement,
    private nombres: HTMLCanvasElement,
    private grafo: Grafo,
    private sucesos: Sucesos,
  ) {
    const gl = lienzo.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: "high-performance" });
    if (!gl) throw new Error("Este navegador no tiene WebGL 2.");
    this.gl = gl;
    // El árbol es más ancho que alto. En una pantalla vertical, se acuesta.
    if (lienzo.clientHeight > lienzo.clientWidth) this.grafo = { ...grafo, nodos: grafo.nodos.map((n) => ({ ...n, x: -n.y, y: n.x })) };
    this.pincel = nombres.getContext("2d")!;
    this.letra = getComputedStyle(nombres).fontFamily;
    this.topePunto = (gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as Float32Array)[1];
    this.programas = {
      ramas: this.programa(RAMAS_V, RAMAS_F),
      hilos: this.programa(HILOS_V, HILOS_F),
      estrellas: this.programa(ESTRELLAS_V, ESTRELLAS_F),
      polvo: this.programa(POLVO_V, POLVO_F),
    };

    const { nodos } = this.grafo;
    this.filas = Math.ceil(nodos.length / FILA);
    this.estados = new Uint8Array(FILA * this.filas * 4);
    this.estado = new Uint8Array(nodos.length);
    const textura = () => this.textura(gl.RGBA8, gl.RGBA, this.estados);
    this.texturas = { antes: textura(), ahora: textura(), foco: this.textura(gl.R8, gl.RED, new Uint8Array(FILA * this.filas)) };

    const ramas = this.mallaDeRamas(nodos.flatMap((n, i) => (n.padre < 0 ? [] : [[n.padre, i] as [number, number]])), false);
    this.ramas = this.subirRamas(ramas);
    this.directas = this.subirRamas({ datos: new Float32Array(0), indices: new Uint32Array(0) });
    this.hilos = this.mallaDeHilos();
    [this.estrellas, this.nubes] = this.mallasDeEstrellas();
    this.polvo = this.mallaDePolvo();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    for (const n of nodos) {
      this.limites.x0 = Math.min(this.limites.x0, n.x);
      this.limites.x1 = Math.max(this.limites.x1, n.x);
      this.limites.y0 = Math.min(this.limites.y0, n.y);
      this.limites.y1 = Math.max(this.limites.y1, n.y);
    }
    const usos = nodos.map(() => 0);
    for (const lista of grafo.requiere) for (const p of lista) usos[p]++;
    const valor = (i: number) => (nodos[i].clase === "axioma" ? 1e6 : (nodos[i].nombre ? 300 : 0) + (nodos[i].clase === "resultado" ? 40 : 0) + usos[i] + nodos[i].peso * 0.3);
    this.prioridad = nodos.map((_, i) => i).sort((a, b) => valor(b) - valor(a));
    this.constelaciones = this.agrupar();

    this.escuchar();
    this.observador = new ResizeObserver(() => this.medir());
    this.observador.observe(lienzo);
    this.medir();
    this.encuadrar();
    // Al entrar, la cámara está sobre las raíces y se aleja mientras se enciende el árbol.
    this.camara = this.quieto.matches ? { ...this.meta } : { x: 0, y: 0, z: this.meta.z * 2.6 };
    this.cuadro = requestAnimationFrame(this.dibujar);
  }

  cerrar() {
    cancelAnimationFrame(this.cuadro);
    this.soltar.abort();
    this.observador.disconnect();
  }

  // ── Lo que se le pide desde fuera ─────────────────────────────────────────

  ponerDeduccion(d: Deduccion) {
    const { gl } = this;
    this.subir(this.texturas.antes, gl.RGBA, this.estados);
    this.estados = new Uint8Array(this.estados.length);
    d.estado.forEach((e, i) => {
      this.estados[i * 4] = e;
      this.estados[i * 4 + 1] = d.nivel[i];
    });
    this.estado = d.estado;
    this.subir(this.texturas.ahora, gl.RGBA, this.estados);
    this.ritmo = this.quieto.matches ? 0 : Math.min(0.09, OLEADA / Math.max(1, d.nivelMaximo));
    this.cambio = this.reloj();
    this.rotular = true;
  }

  enfocar(nodo: number, raices: Set<number>, ramas: Set<number>, vecinos: number[]) {
    this.elegido = nodo;
    this.rotular = true;
    if (nodo < 0) return;
    const foco = new Uint8Array(FILA * this.filas);
    for (const i of ramas) foco[i] = 2;
    for (const i of raices) foco[i] = 1;
    foco[nodo] = 3;
    this.subir(this.texturas.foco, this.gl.RED, foco);
    this.enfocado = Math.min(this.enfocado, 0.3);
    const pares = vecinos.slice(0, 500).map((v) => (raices.has(v) ? [v, nodo] : [nodo, v]) as [number, number]);
    this.llenarRamas(this.directas, this.mallaDeRamas(pares, true));
  }

  ponerMargen(margen: Margen) {
    this.margen = margen;
    this.rotular = true;
  }

  volarA(nodo: number) {
    const { x, y } = this.grafo.nodos[nodo];
    this.meta = { x, y, z: Math.max(this.meta.z, 0.6) };
  }

  encuadrar() {
    const { x0, x1, y0, y1 } = this.limites;
    const [w, h] = this.hueco();
    this.meta = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: Math.min(w / (x1 - x0), h / (y1 - y0)) * 0.97 };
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

  private zoom(factor: number, px: number, py: number) {
    const [cx, cy] = this.centro();
    const m = this.meta;
    const minimo = (Math.min(...this.hueco()) / (this.limites.x1 - this.limites.x0)) * 0.6;
    const z = Math.min(ZOOM_MAXIMO, Math.max(minimo, m.z * factor));
    // El punto que está bajo el cursor no se mueve.
    this.meta = { x: m.x + (px - cx) / m.z - (px - cx) / z, y: m.y + (py - cy) / m.z - (py - cy) / z, z };
  }

  private enPantalla(i: number): [number, number] {
    const n = this.grafo.nodos[i];
    const [cx, cy] = this.centro();
    return [(n.x - this.camara.x) * this.camara.z + cx, (n.y - this.camara.y) * this.camara.z + cy];
  }

  private cerca(px: number, py: number, radio: number) {
    let mejor = -1;
    let menor = radio;
    for (let i = 0; i < this.grafo.nodos.length; i++) {
      const [x, y] = this.enPantalla(i);
      // Los axiomas y lo que se ha elegido son más grandes: se alcanzan desde más lejos.
      const ventaja = this.grafo.nodos[i].clase === "axioma" || this.estado[i] === ACEPTADO || this.estado[i] === NEGADO ? 6 : 0;
      const d = Math.hypot(x - px, y - py) - ventaja;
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
    lienzo.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      cancelAnimationFrame(this.cuadro);
    }, { signal });
    lienzo.addEventListener("webglcontextrestored", () => this.sucesos.alRecuperar(), { signal });
    const punto = (e: MouseEvent): [number, number] => {
      const r = lienzo.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };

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
        const i = e.pointerType === "touch" ? -1 : this.cerca(...p, 14);
        if (i !== this.sobre) {
          this.sobre = i;
          this.rotular = true;
          lienzo.style.cursor = i < 0 ? "" : "pointer";
        }
        return;
      }
      const otro = [...dedos].find(([id]) => id !== e.pointerId)?.[1];
      if (otro) {
        const factor = Math.hypot(p[0] - otro[0], p[1] - otro[1]) / Math.max(1, Math.hypot(previo[0] - otro[0], previo[1] - otro[1]));
        this.zoom(factor, (p[0] + otro[0]) / 2, (p[1] + otro[1]) / 2);
      }
      const parte = otro ? 2 : 1;
      this.meta.x -= (p[0] - previo[0]) / this.meta.z / parte;
      this.meta.y -= (p[1] - previo[1]) / this.meta.z / parte;
      recorrido += Math.hypot(p[0] - previo[0], p[1] - previo[1]) + (otro ? 100 : 0);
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
    lienzo.addEventListener("pointerleave", () => {
      this.sobre = -1;
      this.rotular = true;
    }, { signal });
    lienzo.addEventListener("wheel", (e) => {
      e.preventDefault();
      const paso = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
      this.zoom(Math.exp(-Math.max(-250, Math.min(250, paso)) * (e.ctrlKey ? 0.01 : 0.0018)), ...punto(e));
    }, { signal, passive: false });
    lienzo.addEventListener("dblclick", (e) => this.zoom(1.9, ...punto(e)), { signal });
    lienzo.addEventListener("keydown", (e) => {
      const paso = 90 / this.meta.z;
      const teclas: Record<string, () => void> = {
        "+": () => this.acercar(1.4),
        "=": () => this.acercar(1.4),
        "-": () => this.acercar(1 / 1.4),
        "0": () => this.encuadrar(),
        ArrowLeft: () => (this.meta.x -= paso),
        ArrowRight: () => (this.meta.x += paso),
        ArrowUp: () => (this.meta.y -= paso),
        ArrowDown: () => (this.meta.y += paso),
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
    this.dpr = Math.min(2, devicePixelRatio || 1);
    for (const l of [this.lienzo, this.nombres]) {
      l.width = Math.round(this.ancho * this.dpr);
      l.height = Math.round(this.alto * this.dpr);
    }
    this.rotular = true;
    if (!primera && this.elegido < 0) this.encuadrar();
  }

  // ── Cada cuadro ───────────────────────────────────────────────────────────

  private reloj() {
    return (performance.now() - this.inicio) / 1000;
  }

  private dibujar = () => {
    this.cuadro = requestAnimationFrame(this.dibujar);
    const ahora = this.reloj();
    const paso = Math.min(0.1, ahora - this.antes);
    this.antes = ahora;

    const { camara, meta } = this;
    const suave = this.quieto.matches ? 1 : 1 - Math.exp(-paso * (ahora < 5 && this.elegido < 0 ? 1.5 : 7));
    const lejos = Math.abs(meta.x - camara.x) * camara.z + Math.abs(meta.y - camara.y) * camara.z + Math.abs(Math.log(meta.z / camara.z)) * 200;
    if (lejos > 0.05) {
      camara.x += (meta.x - camara.x) * suave;
      camara.y += (meta.y - camara.y) * suave;
      camara.z *= (meta.z / camara.z) ** suave;
      this.rotular = true;
    }
    const enfoque = this.elegido < 0 ? 0 : 1;
    this.enfocado += (enfoque - this.enfocado) * (1 - Math.exp(-paso * 6));

    this.pintar(ahora);
    if (this.rotular) {
      this.rotular = false;
      this.ponerNombres();
    }
    if (this.elegido >= 0) this.sucesos.alMover(...this.enPantalla(this.elegido), camara.z);
  };

  private pintar(ahora: number) {
    const { gl, programas, camara, dpr } = this;
    const [cx, cy] = this.centro();
    gl.viewport(0, 0, this.lienzo.width, this.lienzo.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    [this.texturas.antes, this.texturas.ahora, this.texturas.foco].forEach((t, k) => {
      gl.activeTexture(gl.TEXTURE0 + k);
      gl.bindTexture(gl.TEXTURE_2D, t);
    });
    const usar = (p: Programa) => {
      gl.useProgram(p.id);
      gl.uniform2f(p.u("uVista"), this.lienzo.width, this.lienzo.height);
      gl.uniform3f(p.u("uCamara"), camara.x, camara.y, camara.z * dpr);
      gl.uniform2f(p.u("uCentro"), cx * dpr, cy * dpr);
      gl.uniform1f(p.u("uDpr"), dpr);
      gl.uniform1i(p.u("uAntes"), 0);
      gl.uniform1i(p.u("uAhora"), 1);
      gl.uniform1i(p.u("uFoco"), 2);
      gl.uniform1f(p.u("uEnfocado"), this.enfocado);
      gl.uniform1f(p.u("uDesde"), ahora - this.cambio);
      gl.uniform1f(p.u("uRitmo"), this.ritmo);
      gl.uniform1f(p.u("uReloj"), this.quieto.matches ? 0 : ahora);
    };

    usar(programas.polvo);
    gl.bindVertexArray(this.polvo.vao);
    gl.drawArrays(gl.POINTS, 0, this.polvo.cuantos);

    usar(programas.estrellas);
    gl.uniform1f(programas.estrellas.u("uTope"), this.topePunto);
    gl.uniform1f(programas.estrellas.u("uNube"), 1);
    gl.bindVertexArray(this.nubes.vao);
    gl.drawArrays(gl.POINTS, 0, this.nubes.cuantos);

    usar(programas.hilos);
    gl.uniform1f(programas.hilos.u("uFuerza"), 0.04 * Math.min(3, (camara.z / 0.2) ** 0.5));
    gl.bindVertexArray(this.hilos.vao);
    gl.drawArrays(gl.LINES, 0, this.hilos.cuantos);

    usar(programas.ramas);
    for (const malla of this.elegido < 0 && this.enfocado < 0.02 ? [this.ramas] : [this.ramas, this.directas]) {
      gl.bindVertexArray(malla.vao);
      gl.drawElements(gl.TRIANGLES, malla.cuantos, gl.UNSIGNED_INT, 0);
    }

    usar(programas.estrellas);
    gl.uniform1f(programas.estrellas.u("uTope"), this.topePunto);
    gl.uniform1f(programas.estrellas.u("uNube"), 0);
    gl.bindVertexArray(this.estrellas.vao);
    gl.drawArrays(gl.POINTS, 0, this.estrellas.cuantos);
    gl.bindVertexArray(null);
  }

  // ── Nombres ───────────────────────────────────────────────────────────────

  /** Cada capítulo es una constelación. Su nombre va donde hay más nodos suyos y menos de otros. */
  private agrupar() {
    const { nodos, capitulos } = this.grafo;
    const LADO = 380;
    const zonas = new Map<string, number[]>();
    nodos.forEach((n, i) => {
      const clave = `${Math.round(n.x / LADO)},${Math.round(n.y / LADO)}`;
      zonas.set(clave, [...(zonas.get(clave) ?? []), i]);
    });
    return capitulos
      .map((c, k) => {
        const lugares = [...zonas.values()]
          .map((zona) => ({ zona, suyos: zona.filter((i) => nodos[i].capitulo === k) }))
          .filter(({ suyos }) => suyos.length >= 12)
          .map(({ zona, suyos }) => {
            const media = (eje: "x" | "y") => suyos.reduce((s, i) => s + nodos[i][eje], 0) / suyos.length;
            return { x: media("x"), y: media("y"), valor: suyos.length ** 2 / zona.length };
          })
          .sort((a, b) => b.valor - a.valor)
          .slice(0, 5);
        return { titulo: c.titulo, lugares };
      })
      .filter((c) => c.lugares.length > 0)
      .sort((a, b) => b.lugares[0].valor - a.lugares[0].valor);
  }

  private ponerNombres() {
    const { pincel: c, camara, dpr, letra } = this;
    const { nodos } = this.grafo;
    const [cx, cy] = this.centro();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, this.ancho, this.alto);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    const ocupado: [number, number, number, number][] = [];
    const cabe = (x: number, y: number, w: number, h: number) => {
      const caja: [number, number, number, number] = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
      if (ocupado.some((o) => caja[0] < o[2] && caja[2] > o[0] && caja[1] < o[3] && caja[3] > o[1])) return false;
      ocupado.push(caja);
      return true;
    };
    const escribir = (texto: string, x: number, y: number, color: string) => {
      c.strokeStyle = "rgb(6 10 8 / 0.8)";
      c.lineWidth = 4;
      c.strokeText(texto, x, y);
      c.fillStyle = color;
      c.fillText(texto, x, y);
    };
    const rotulo = (i: number, tam: number, forzar = false) => {
      const [x, y] = this.enPantalla(i);
      if (x < -60 || y < -20 || x > this.ancho + 60 || y > this.alto + 20) return false;
      const n = nodos[i];
      const texto = n.sigla ?? n.nombre ?? n.rotulo;
      c.font = `${n.clase === "definicion" ? "italic " : ""}600 ${tam}px ${letra}`;
      const alto = y + 11 + tam * 0.7 + Math.min(10, camara.z * 3);
      const ancho = c.measureText(texto).width;
      if (!cabe(x, alto, ancho + 14, tam + 7) && !forzar) return false;
      const e = this.estado[i];
      const color = e === ACEPTADO ? "#9fd4ff" : e === NEGADO || e === CONTRADICCION ? "#ff9aa2" : e === OSCURO ? "#8c9c93" : n.clase === "definicion" ? "#f0dc8c" : "#eafff2";
      escribir(texto, x, alto, color);
      return true;
    };

    if (this.sobre >= 0 && this.sobre !== this.elegido) rotulo(this.sobre, 18, true);
    // El elegido ya tiene su nombre en el panel, pero aquí se ve cuál es.
    if (this.elegido >= 0) {
      rotulo(this.elegido, 20, true);
      c.beginPath();
      c.arc(...this.enPantalla(this.elegido), 9 + camara.z * 4, 0, 2 * Math.PI);
      c.strokeStyle = "rgb(255 255 255 / 0.75)";
      c.lineWidth = 1.25;
      c.stroke();
    }
    this.estado.forEach((e, i) => {
      if (nodos[i].clase === "axioma" || e === ACEPTADO || e === NEGADO || e === CONTRADICCION) rotulo(i, 16);
    });
    if (this.elegido >= 0) return;

    // De lejos se leen los capítulos y, al acercarse, los teoremas.
    const de = Math.max(0, Math.min(1, (0.75 - camara.z) / 0.3));
    if (de > 0) {
      const tam = Math.max(13, Math.min(22, this.ancho / 72));
      c.font = `italic 500 ${tam}px ${letra}`;
      c.globalAlpha = de;
      for (const { titulo, lugares } of this.constelaciones) {
        const lineas = partir(titulo);
        const ancho = Math.max(...lineas.map((l) => c.measureText(l).width));
        for (const g of lugares) {
          const x = (g.x - camara.x) * camara.z + cx;
          const y = (g.y - camara.y) * camara.z + cy;
          if (x < 0 || x > this.ancho || y < 0 || y > this.alto || !cabe(x, y, ancho + 12, tam * 1.05 * lineas.length + 4)) continue;
          lineas.forEach((l, k) => escribir(l, x, y + (k - (lineas.length - 1) / 2) * tam * 1.05, "rgb(240 250 244 / 0.92)"));
          break;
        }
      }
      c.globalAlpha = 1;
    }
    const cuantos = camara.z < 0.35 ? 0 : Math.min(120, Math.round(20 + camara.z * 45));
    let puestos = 0;
    for (const i of this.prioridad) {
      if (puestos >= cuantos) break;
      if (!nodos[i].nombre && camara.z < 1.6) continue;
      if (rotulo(i, 15)) puestos++;
    }
  }

  // ── Mallas ────────────────────────────────────────────────────────────────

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

  private textura(interno: number, formato: number, datos: Uint8Array) {
    const { gl } = this;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, interno, FILA, this.filas, 0, formato, gl.UNSIGNED_BYTE, datos);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    return t;
  }

  private subir(t: WebGLTexture, formato: number, datos: Uint8Array) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, FILA, this.filas, formato, gl.UNSIGNED_BYTE, datos);
  }

  /** Sube números en grupos y dice qué atributo es cada uno. */
  private malla(datos: Float32Array, partes: number[], cuantos?: number): Malla & { datos: WebGLBuffer } {
    const { gl } = this;
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, datos, gl.STATIC_DRAW);
    const total = partes.reduce((a, b) => a + b, 0);
    let desde = 0;
    partes.forEach((n, k) => {
      gl.enableVertexAttribArray(k);
      gl.vertexAttribPointer(k, n, gl.FLOAT, false, total * 4, desde * 4);
      desde += n;
    });
    gl.bindVertexArray(null);
    return { vao, cuantos: cuantos ?? datos.length / total, datos: buffer };
  }

  /** Curvas entre pares de nodos. Las ramas salen en la dirección en que venía la anterior, como en un árbol. */
  private mallaDeRamas(pares: [number, number][], directas: boolean) {
    const { nodos } = this.grafo;
    const POR_VERTICE = 12;
    const trozos = directas ? SEGMENTOS_ARCO : SEGMENTOS;
    const datos = new Float32Array(pares.length * (trozos + 1) * 2 * POR_VERTICE);
    const indices = new Uint32Array(pares.length * trozos * 6);
    // Cuando son cientos, cada arco es más tenue y más fino: si no, sumados se vuelven blancos.
    const fuerza = directas ? 0.8 * Math.min(1, (14 / pares.length) ** 0.75) : 0;
    const grosorArco = 0.5 + 1.25 * fuerza;
    let v = 0;
    let k = 0;
    for (const [a, b] of pares) {
      const p = nodos[a];
      const q = nodos[b];
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const largo = Math.hypot(dx, dy) || 1;
      let tx = dx / largo;
      let ty = dy / largo;
      if (directas) {
        // Un arco, siempre hacia el mismo lado.
        [tx, ty] = [tx * 0.9 - ty * 0.45, ty * 0.9 + tx * 0.45];
      } else if (p.padre >= 0) {
        const abuelo = nodos[p.padre];
        const l = Math.hypot(p.x - abuelo.x, p.y - abuelo.y) || 1;
        tx = tx * 0.45 + ((p.x - abuelo.x) / l) * 0.55;
        ty = ty * 0.45 + ((p.y - abuelo.y) / l) * 0.55;
      }
      // Curva cuadrática con el punto de control en esa dirección.
      const mx = p.x + tx * largo * 0.5;
      const my = p.y + ty * largo * 0.5;
      const grosor = (n: number) => 0.7 + Math.log2(n) * 0.42;
      const ga = directas ? grosorArco : Math.min(grosor(p.peso), grosor(q.peso) * 1.5);
      const gb = directas ? grosorArco : grosor(q.peso);
      const base = v / POR_VERTICE;
      for (let s = 0; s <= trozos; s++) {
        const t = s / trozos;
        const u = 1 - t;
        const x = u * u * p.x + 2 * u * t * mx + t * t * q.x;
        const y = u * u * p.y + 2 * u * t * my + t * t * q.y;
        const ux = 2 * u * (mx - p.x) + 2 * t * (q.x - mx);
        const uy = 2 * u * (my - p.y) + 2 * t * (q.y - my);
        const l = Math.hypot(ux, uy) || 1;
        for (const lado of [-1, 1]) {
          datos.set([x, y, -uy / l, ux / l, lado, t, ga + (gb - ga) * t, fuerza, a, b, p.clase === "definicion" ? 1 : 0, q.clase === "definicion" ? 1 : 0], v);
          v += POR_VERTICE;
        }
        if (s < trozos) {
          const i = base + s * 2;
          indices.set([i, i + 1, i + 2, i + 1, i + 3, i + 2], k);
          k += 6;
        }
      }
    }
    return { datos, indices };
  }

  private subirRamas(m: { datos: Float32Array; indices: Uint32Array }) {
    const { gl } = this;
    const malla = { ...this.malla(m.datos, [2, 2, 4, 4]), indices: gl.createBuffer() };
    gl.bindVertexArray(malla.vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, malla.indices);
    gl.bindVertexArray(null);
    this.llenarRamas(malla, m);
    return malla;
  }

  private llenarRamas(malla: Cielo["directas"], m: { datos: Float32Array; indices: Uint32Array }) {
    const { gl } = this;
    gl.bindVertexArray(malla.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, malla.datos);
    gl.bufferData(gl.ARRAY_BUFFER, m.datos, gl.STATIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    malla.cuantos = m.indices.length;
  }

  /** Las demás dependencias entre resultados: hilos finísimos que, juntos, forman la niebla. */
  private mallaDeHilos() {
    const { nodos, requiere } = this.grafo;
    const datos: number[] = [];
    requiere.forEach((lista, i) => {
      for (const p of lista) {
        if (p === nodos[i].padre || nodos[p].clase === "definicion") continue;
        const largo = Math.hypot(nodos[p].x - nodos[i].x, nodos[p].y - nodos[i].y);
        const luz = Math.min(1, (260 / largo) ** 0.8);
        datos.push(nodos[p].x, nodos[p].y, p, i, 0, luz, nodos[i].x, nodos[i].y, p, i, 1, luz);
      }
    });
    return this.malla(new Float32Array(datos), [2, 4]);
  }

  private mallasDeEstrellas() {
    const { nodos } = this.grafo;
    const clase = { resultado: 0, definicion: 1, axioma: 2 };
    const datos = nodos.map((n, i) => {
      const radio = n.clase === "axioma" ? 4.2 : 1 + Math.min(1.7, Math.log2(n.peso) * 0.17) + (n.nombre ? 0.45 : 0);
      return [n.x, n.y, i, radio, clase[n.clase], azar(i)];
    });
    const malla = (d: number[][]) => this.malla(new Float32Array(d.flat()), [2, 4]);
    return [malla(datos), malla(datos.filter((_, i) => i % 4 === 0))];
  }

  private mallaDePolvo() {
    return this.malla(new Float32Array(Array.from({ length: 520 * 4 }, (_, i) => azar(i + 9000))), [4]);
  }
}

/** Un número entre 0 y 1 que siempre es el mismo para el mismo i. */
function azar(i: number) {
  const x = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Parte un título largo en dos líneas parecidas. */
function partir(titulo: string) {
  if (titulo.length < 24) return [titulo];
  const palabras = titulo.split(" ");
  let mejor = [titulo];
  for (let i = 1; i < palabras.length; i++) {
    const par = [palabras.slice(0, i).join(" "), palabras.slice(i).join(" ")];
    if (Math.max(...par.map((l) => l.length)) < Math.max(...mejor.map((l) => l.length))) mejor = par;
  }
  return mejor;
}
