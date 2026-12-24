// Los nombres que se ven sobre el grafo. Salen solos de los datos: los de los axiomas y los de los
// resultados con nombre propio de los que cuelgan más cosas entre los que hay a la vista.

type Caja = [number, number, number, number];
type Puesto = { el: HTMLSpanElement; x: number; y: number };
export type Candidato = { nodo: number; texto: string; x: number; y: number; tono: string; grande?: boolean; fijo?: boolean };

export class Nombres {
  private puestos = new Map<number, Puesto>();
  private libres: HTMLSpanElement[] = [];
  private anchos = new Map<string, number>();
  private regla = document.createElement("canvas").getContext("2d")!;
  private letra: string;
  /** Donde está el título de la página no se pone ninguno. */
  private titulo: Caja = [0, 0, 0, 0];

  constructor(private capa: HTMLElement) {
    this.letra = getComputedStyle(capa).fontFamily;
  }

  medir() {
    const capa = this.capa.getBoundingClientRect();
    const t = this.capa.closest(".grafo")?.querySelector(".grafo-titulo")?.getBoundingClientRect();
    if (t) this.titulo = [t.left - capa.left, t.top - capa.top, t.right - capa.left, t.bottom - capa.top];
  }

  /** Elige cuáles caben, en el orden en que vienen. */
  elegir(candidatos: Iterable<Candidato>, maximo: number) {
    const cajas = [this.titulo];
    const quedan = new Set<number>();
    for (const c of candidatos) {
      if (quedan.size >= maximo) break;
      const tam = c.grande ? 20 : 16;
      const ancho = this.ancho(c.texto, tam) + 12;
      const caja: Caja = [c.x - ancho / 2, c.y, c.x + ancho / 2, c.y + tam + 6];
      if (!c.fijo && cajas.some((o) => caja[0] < o[2] && caja[2] > o[0] && caja[1] < o[3] && caja[3] > o[1])) continue;
      cajas.push(caja);
      quedan.add(c.nodo);
      let p = this.puestos.get(c.nodo);
      if (!p) {
        p = { el: this.libres.pop() ?? this.capa.appendChild(document.createElement("span")), x: 0, y: 0 };
        p.el.textContent = c.texto;
        p.el.hidden = false;
        this.puestos.set(c.nodo, p);
      }
      p.el.dataset.tono = c.tono;
      p.el.toggleAttribute("data-grande", Boolean(c.grande));
      this.llevar(p, c.x, c.y);
    }
    for (const [i, p] of this.puestos) {
      if (quedan.has(i)) continue;
      p.el.hidden = true;
      this.libres.push(p.el);
      this.puestos.delete(i);
    }
  }

  /** Lleva los que ya están a donde esté ahora su nodo. */
  seguir(donde: (nodo: number) => [number, number]) {
    for (const [i, p] of this.puestos) this.llevar(p, ...donde(i));
  }

  vaciar() {
    this.capa.replaceChildren();
  }

  private llevar(p: Puesto, x: number, y: number) {
    p.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`;
  }

  private ancho(texto: string, tam: number) {
    let a = this.anchos.get(texto);
    if (a === undefined) {
      this.regla.font = `600 16px ${this.letra}`;
      a = this.regla.measureText(texto).width / 16;
      this.anchos.set(texto, a);
    }
    return a * tam;
  }
}
