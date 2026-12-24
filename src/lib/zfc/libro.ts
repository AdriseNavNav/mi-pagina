// El libro completo: partes, capítulos, páginas, numeración y etiquetas.
//
// Se arma leyendo los .tex de math/ la primera vez que se necesita y se guarda en memoria.
// Para numerar y saber a dónde lleva cada etiqueta hay que recorrer el libro entero una vez;
// el texto de cada capítulo se vuelve a convertir después, cuando ya se conocen todas.

import { readFileSync, watch } from "node:fs";
import path from "node:path";
import { etiquetasBib, htmlBibliografia, leerBib } from "../latex/bibliografia";
import { aAncla, Conversor, type Bloque, type Libro } from "../latex/conversor";
import { leerGrupo, leerOpcional, macrosKatex, quitarComentarios } from "../latex/lectura";
import { CAPITULOS, leerBibliografia, leerCapitulo, leerFicha, leerResultado, RESULTADOS, tamanoResultado, leerFigura, type Ficha } from "./fuentes";

export type Subapartado = { numero?: string; titulo: string; ancla: string };

export type Pagina = {
  /** Dirección dentro del libro: "capitulo-6" o "capitulo-6/6-2". */
  id: string;
  capitulo: string;
  numero?: string;
  /** HTML con las fórmulas sin componer. */
  titulo: string;
  /** [k, n] si un apartado muy largo se reparte en n páginas. */
  trozo?: [number, number];
  /** Bloques del capítulo que contiene. */
  desde: number;
  hasta: number;
  subapartados: Subapartado[];
};

export type Capitulo = {
  slug: string;
  /** "6", "A"; el prólogo, la notación, etc. no llevan. */
  numero?: string;
  titulo: string;
  /** La primera página es la apertura del capítulo. */
  paginas: Pagina[];
  parte?: number;
};

export type Parte = { slug: string; numero: string; titulo: string; capitulos: Capitulo[] };

type Contadores = { ecuacion: number; figura: number; tabla: number };

/** Lo que se sabe de un resultado después de recorrer el libro. */
export type Resultado = {
  carpeta: string;
  ficha: Ficha;
  /** "6.6"; los axiomas no llevan número. */
  numero?: string;
  capitulo: string;
  /** Contadores del capítulo antes del enunciado y antes de la demostración. */
  enunciado: Contadores;
  demostracion: Contadores;
  despues: Contadores;
};

/** Un apartado con más texto que esto se reparte por sus subapartados. */
const PESO_MAXIMO = 90_000;

const ROMANOS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
export const esAxioma = (tipo: string) => tipo === "axioma" || tipo === "esquema de axiomas";

export class LibroZfc implements Libro {
  etiquetas: Libro["etiquetas"] = new Map();
  carpetas: Libro["carpetas"] = new Map();
  siglas: Libro["siglas"] = new Map();
  bib: Libro["bib"];
  clavesBib: Libro["clavesBib"];
  figura = leerFigura;

  macros: Record<string, string>;
  resultados = new Map<string, Resultado>();
  partes: Parte[] = [];
  preliminares: Capitulo[] = [];
  apendices: Capitulo[] = [];
  finales: Capitulo[] = [];
  /** Páginas por id, en orden de lectura. */
  paginas = new Map<string, Pagina>();
  capitulos = new Map<string, Capitulo>();

  private fuentes = new Map<string, { tex: string; numero: string; porApartados: boolean }>();
  private convertidos = new Map<string, Bloque[]>();
  avisos: string[] = [];

  constructor() {
    this.macros = macrosKatex(readFileSync(path.join(CAPITULOS, "preambulo", "macros.tex"), "utf8"));
    this.bib = leerBib(leerBibliografia());
    const conv = new Conversor(this, this.macros);
    this.recorrer(conv);
    this.traducirTitulos(conv);
    this.clavesBib = etiquetasBib(this.bib, conv.citas);
    this.preliminares.unshift(this.generada("indice-de-axiomas", "Índice de axiomas", this.indiceDeAxiomas()));
    this.finales.push(this.generada("bibliografia", "Bibliografía", htmlBibliografia(this.bib, conv.citas, this.clavesBib)));
    for (const c of this.enOrden()) {
      this.capitulos.set(c.slug, c);
      for (const p of c.paginas) this.paginas.set(p.id, p);
    }
  }

  /** Todo lo que se lee, en orden: también las láminas que abren cada parte. */
  lectura(): (Pagina | Parte)[] {
    const paginas = (cs: Capitulo[]) => cs.flatMap((c) => c.paginas);
    return [...paginas(this.preliminares), ...this.partes.flatMap((p) => [p, ...paginas(p.capitulos)]), ...paginas(this.apendices), ...paginas(this.finales)];
  }

  /** Capítulos en orden de lectura. */
  enOrden(): Capitulo[] {
    return [...this.preliminares, ...this.partes.flatMap((p) => p.capitulos), ...this.apendices, ...this.finales];
  }

  // ── Primer recorrido: estructura, números y etiquetas ─────────────────────

  private recorrer(conv: Conversor) {
    const principal = quitarComentarios(readFileSync(path.join(CAPITULOS, "main.tex"), "utf8"));
    let zona: "preliminares" | "capitulos" | "apendices" = "preliminares";
    let numero = 0;
    const patron = /\\(mainmatter|appendix|part|include)(?![a-zA-Z])/g;
    for (let m = patron.exec(principal); m; m = patron.exec(principal)) {
      if (m[1] === "mainmatter") zona = "capitulos";
      else if (m[1] === "appendix") {
        zona = "apendices";
        numero = 0;
      } else {
        const [arg, fin] = leerGrupo(principal, patron.lastIndex);
        patron.lastIndex = fin;
        if (m[1] === "part") {
          const parte: Parte = { slug: `parte-${this.partes.length + 1}`, numero: ROMANOS[this.partes.length], titulo: arg, capitulos: [] };
          this.partes.push(parte);
          const etiqueta = principal.slice(fin).match(/^\s*\\label\{([^}]*)\}/);
          if (etiqueta) this.etiquetas.set(etiqueta[1], { tipo: "parte", numero: parte.numero, pagina: parte.slug });
          continue;
        }
        const n = zona === "preliminares" ? "" : zona === "capitulos" ? String(++numero) : "ABCDEFG"[numero++];
        const cap = this.leer(conv, arg, n, zona);
        if (zona === "capitulos") {
          cap.parte = this.partes.length - 1;
          this.partes[cap.parte].capitulos.push(cap);
        } else this[zona].push(cap);
      }
    }
  }

  /** Los títulos pueden citar otras partes del libro: se traducen al final, cuando ya están numeradas. */
  private traducirTitulos(conv: Conversor) {
    for (const p of this.partes) p.titulo = conv.titulo(p.titulo);
    for (const c of this.enOrden()) {
      c.titulo = conv.titulo(c.titulo);
      for (const p of c.paginas) {
        p.titulo = conv.titulo(p.titulo);
        for (const s of p.subapartados) s.titulo = conv.titulo(s.titulo);
      }
    }
  }

  private leer(conv: Conversor, archivo: string, numero: string, zona: string): Capitulo {
    const completo = leerCapitulo(archivo);
    const m = completo.match(/\\chapter\*?/)!;
    let i = m.index! + m[0].length;
    [, i] = leerOpcional(completo, i);
    const [titulo, fin] = leerGrupo(completo, i);
    i = fin;
    const slug = zona === "capitulos" ? `capitulo-${numero}` : zona === "apendices" ? `apendice-${numero.toLowerCase()}` : path.basename(archivo);
    const etiqueta = completo.slice(i).match(/^\s*\\label\{([^}]*)\}/);
    if (etiqueta) {
      this.etiquetas.set(etiqueta[1], { tipo: zona === "capitulos" ? "capitulo" : "apendice", numero, pagina: slug });
      i += etiqueta[0].length;
    }
    const tex = completo.slice(i);
    const porApartados = zona === "capitulos";
    this.fuentes.set(slug, { tex, numero, porApartados });

    conv.empezar(slug, numero, porApartados);
    conv.alResultado = (carpeta, modo) => this.anotar(conv, slug, carpeta, modo);
    const bloques = conv.convertirCapitulo(tex);
    const cap: Capitulo = { slug, numero: numero || undefined, titulo, paginas: this.repartir(conv, slug, titulo, numero, bloques) };

    // Ahora que se sabe qué bloques tiene cada página, se corrigen las etiquetas del capítulo.
    for (const mapa of [this.etiquetas, this.carpetas])
      for (const e of mapa.values())
        if (e.pagina === slug && e.bloque !== undefined) e.pagina = cap.paginas.find((p) => e.bloque! < p.hasta)?.id ?? cap.paginas.at(-1)!.id;
    return cap;
  }

  /** Numera un resultado y registra sus etiquetas, también las que tiene dentro. */
  private anotar(conv: Conversor, capitulo: string, carpeta: string, modo: string) {
    const contadores = (): Contadores => ({ ecuacion: conv.ecuacion, figura: conv.figura, tabla: conv.tabla });
    const mirar = (archivo: "enunciado.tex" | "demostracion.tex") => {
      const tex = leerResultado(carpeta, archivo);
      if (tex && /\\(label|begin\{(equation|table|figure)\}|(paren|text)?cites?(?![a-z]))/.test(tex)) conv.html(tex);
    };
    if (modo === "demostracion") {
      const r = this.resultados.get(carpeta)!;
      r.demostracion = contadores();
      mirar("demostracion.tex");
      return;
    }
    const ficha = leerFicha(carpeta);
    const axioma = esAxioma(ficha.tipo);
    const numero = axioma ? undefined : `${conv.capitulo}.${++conv.resultado}`;
    if (this.resultados.has(carpeta)) this.avisos.push(`${carpeta} aparece dos veces`);
    const r: Resultado = { carpeta, ficha, numero, capitulo, enunciado: contadores(), demostracion: contadores(), despues: contadores() };
    this.resultados.set(carpeta, r);
    conv.apuntar({ tipo: axioma ? "axioma" : ficha.tipo, numero: numero ?? ficha.titulo, ancla: carpeta, carpeta });
    for (const l of [ficha.etiqueta, ...(ficha.otras_etiquetas ?? [])]) conv.etiquetar(l);
    this.carpetas.set(carpeta, { ...this.etiquetas.get(ficha.etiqueta)! });
    if (ficha.sigla) this.siglas.set(ficha.sigla, carpeta);
    mirar("enunciado.tex");
    r.demostracion = contadores();
    if (modo === "todo") mirar("demostracion.tex");
    r.despues = contadores();
  }

  /** Reparte los bloques de un capítulo en páginas: la apertura y una o más por apartado. */
  private repartir(conv: Conversor, slug: string, titulo: string, numero: string, bloques: Bloque[]): Pagina[] {
    const cortes = bloques.flatMap((b, i) => (b.t === "seccion" ? [i] : []));
    const subapartados = (desde: number, hasta: number) =>
      bloques.slice(desde, hasta).flatMap((b) => (b.t === "subseccion" ? [{ numero: b.numero, titulo: b.titulo, ancla: b.ancla }] : []));
    const primera = cortes[0] ?? bloques.length;
    const paginas: Pagina[] = [{ id: slug, capitulo: slug, numero: numero || undefined, titulo, desde: 0, hasta: primera, subapartados: subapartados(0, primera) }];
    cortes.forEach((desde, k) => {
      const hasta = cortes[k + 1] ?? bloques.length;
      const b = bloques[desde] as Extract<Bloque, { t: "seccion" }>;
      const id = `${slug}/${b.numero ? b.numero.replace(/\./g, "-") : aAncla(conv.titulo(b.titulo))}`;
      const trozos = this.trocear(bloques, desde, hasta);
      trozos.forEach(([d, h], t) => {
        paginas.push({
          id: t ? `${id}-parte-${t + 1}` : id,
          capitulo: slug,
          numero: b.numero,
          titulo: b.titulo,
          trozo: trozos.length > 1 ? [t + 1, trozos.length] : undefined,
          desde: d,
          hasta: h,
          subapartados: subapartados(d, h),
        });
      });
    });
    return paginas;
  }

  private trocear(bloques: Bloque[], desde: number, hasta: number): [number, number][] {
    const peso = (b: Bloque) =>
      b.t === "resultado"
        ? (["enunciado.tex", "demostracion.tex", "formal.tex", "cuadro.tex"] as const).reduce((s, a) => s + tamanoResultado(b.carpeta, a), 0)
        : b.t === "html"
          ? b.html.length
          : 0;
    const pesos = bloques.slice(desde, hasta).map(peso);
    const total = pesos.reduce((a, b) => a + b, 0);
    if (total <= PESO_MAXIMO) return [[desde, hasta]];
    // Se corta en los subapartados, buscando trozos parecidos.
    const objetivo = total / Math.ceil(total / PESO_MAXIMO);
    const trozos: [number, number][] = [];
    let inicio = desde;
    let suma = 0;
    for (let i = desde; i < hasta; i++) {
      if (bloques[i].t === "subseccion" && i > inicio + 1) {
        let k = i + 1;
        let siguiente = 0;
        while (k < hasta && bloques[k].t !== "subseccion") siguiente += pesos[k++ - desde];
        if (suma > 0 && suma + siguiente / 2 > objetivo) {
          trozos.push([inicio, i]);
          inicio = i;
          suma = 0;
        }
      }
      suma += pesos[i - desde];
    }
    trozos.push([inicio, hasta]);
    return trozos;
  }

  // ── Contenido ─────────────────────────────────────────────────────────────

  /** Bloques de una página, con todas las referencias resueltas. */
  bloques(pagina: Pagina): Bloque[] {
    let bloques = this.convertidos.get(pagina.capitulo);
    if (!bloques) {
      const { tex, numero, porApartados } = this.fuentes.get(pagina.capitulo)!;
      const conv = new Conversor(this, this.macros);
      conv.empezar(pagina.capitulo, numero, porApartados);
      conv.alResultado = (carpeta, modo) => {
        const r = this.resultados.get(carpeta)!;
        if (modo !== "demostracion" && r.numero) conv.resultado++;
        Object.assign(conv, r.despues);
      };
      bloques = conv.convertirCapitulo(tex);
      this.avisos.push(...conv.avisos);
      this.convertidos.set(pagina.capitulo, bloques);
    }
    return bloques.slice(pagina.desde, pagina.hasta).filter((b) => b.t !== "seccion");
  }

  private generada(slug: string, titulo: string, html: string): Capitulo {
    this.convertidos.set(slug, [{ t: "html", html }]);
    return { slug, titulo, paginas: [{ id: slug, capitulo: slug, titulo, desde: 0, hasta: 1, subapartados: [] }] };
  }

  private indiceDeAxiomas() {
    const items = [...this.resultados.values()]
      .filter((r) => r.ficha.sigla)
      .map((r) => {
        const e = this.carpetas.get(r.carpeta)!;
        return `<li><div class="item-cuerpo"><p><a href="@${e.pagina}#${r.carpeta}" data-r="${r.carpeta}">${r.ficha.titulo}</a> (<span class="sf">${r.ficha.sigla}</span>), <a href="@${r.capitulo}">capítulo ${r.capitulo.split("-")[1]}</a></p></div></li>`;
      });
    return (
      '<p>Los axiomas de <span class="tx">\\ZFC</span> se enuncian a lo largo del libro en cuanto se dispone de las nociones necesarias para formularlos. ' +
      'Esta lista indica dónde aparece cada uno; el <a href="@apendice-a">apéndice A</a> los reúne todos, escritos en el lenguaje primitivo <span class="tx">\\Lin</span>.</p>' +
      `<ul class="lista lista-vinetas">${items.join("")}</ul>`
    );
  }
}

const memoria = globalThis as { __libroZfc?: LibroZfc };

/** El libro, leído una sola vez por proceso. En desarrollo se vuelve a leer si cambia algún archivo. */
export function libroZfc(): LibroZfc {
  if (!memoria.__libroZfc) {
    memoria.__libroZfc = new LibroZfc();
    if (process.env.NODE_ENV === "development") {
      for (const carpeta of [CAPITULOS, RESULTADOS]) {
        const vigia = watch(carpeta, { recursive: true }, () => {
          vigia.close();
          delete memoria.__libroZfc;
        });
      }
    }
  }
  return memoria.__libroZfc;
}
