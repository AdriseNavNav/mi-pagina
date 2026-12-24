// Dibuja en SVG una caja del lector (axioma, enunciado formal o derivación formal), en el navegador.
//
// Las letras se guardan como trazos, no como texto: así el archivo se ve igual en Word, Inkscape o
// un visor de imágenes, que no tienen las fuentes de KaTeX.

import type { Font } from "opentype.js";

/** Fuentes del texto. En la página son variables y en .woff2, que opentype.js no lee. */
const TEXTO: Record<string, string> = {
  "Source Serif 4 400": new URL("@fontsource/source-serif-4/files/source-serif-4-latin-400-normal.woff", import.meta.url).href,
  "Source Serif 4 400 italic": new URL("@fontsource/source-serif-4/files/source-serif-4-latin-400-italic.woff", import.meta.url).href,
  "Source Serif 4 700": new URL("@fontsource/source-serif-4/files/source-serif-4-latin-700-normal.woff", import.meta.url).href,
  "Source Serif 4 700 italic": new URL("@fontsource/source-serif-4/files/source-serif-4-latin-700-italic.woff", import.meta.url).href,
  "Open Sans 400": new URL("@fontsource/open-sans/files/open-sans-latin-400-normal.woff", import.meta.url).href,
  "Open Sans 400 italic": new URL("@fontsource/open-sans/files/open-sans-latin-400-italic.woff", import.meta.url).href,
  "Open Sans 700": new URL("@fontsource/open-sans/files/open-sans-latin-600-normal.woff", import.meta.url).href,
  "Open Sans 700 italic": new URL("@fontsource/open-sans/files/open-sans-latin-600-italic.woff", import.meta.url).href,
};

const claveFuente = (familia: string, negrita: boolean, cursiva: boolean) => `${familia} ${negrita ? 700 : 400}${cursiva ? " italic" : ""}`;

/** Las de KaTeX, de las reglas @font-face de su hoja de estilo. */
function fuentesKatex() {
  const fuentes: Record<string, string> = {};
  for (const hoja of document.styleSheets) {
    let reglas: CSSRuleList;
    try {
      reglas = hoja.cssRules;
    } catch {
      continue; // de otro sitio, como la de una extensión del navegador
    }
    for (const regla of reglas) {
      if (!(regla instanceof CSSFontFaceRule)) continue;
      const familia = regla.style.getPropertyValue("font-family").replace(/["']/g, "");
      const url = regla.style.getPropertyValue("src").match(/url\(["']?([^"')]+\.woff)["']?\)/)?.[1];
      if (!familia.startsWith("KaTeX_") || !url) continue;
      const negrita = /bold|700/.test(regla.style.getPropertyValue("font-weight"));
      const cursiva = regla.style.getPropertyValue("font-style") === "italic";
      fuentes[claveFuente(familia, negrita, cursiva)] = new URL(url, hoja.href ?? location.href).href;
    }
  }
  return fuentes;
}

const cargadas = new Map<string, Promise<Font>>();
function cargar(url: string) {
  let fuente = cargadas.get(url);
  if (!fuente) {
    fuente = Promise.all([import("opentype.js"), fetch(url)]).then(async ([{ parse }, r]) => {
      if (!r.ok) throw new Error(`${r.status} al pedir ${url}`);
      return parse(await r.arrayBuffer());
    });
    cargadas.set(url, fuente);
    fuente.catch(() => cargadas.delete(url));
  }
  return fuente;
}

type Letra = { letra: string; x: number; y: number; tamano: number; color: string; familias: string[]; negrita: boolean; cursiva: boolean };

const n = (v: number) => String(+v.toFixed(2));
const escapar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Color opaco que se ve al poner `color` encima de `fondo`. */
function mezclador() {
  const ctx = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true })!;
  return (color: string, fondo: string) => {
    for (const c of [fondo, color]) {
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
    }
    return `#${[...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  };
}

/** Coloca una copia de la caja fuera de la pantalla, con un ancho que no depende de ella, y la mide. */
function medir(caja: HTMLElement) {
  const lector = caja.closest<HTMLElement>(".lector")!;
  const marco = document.createElement("div");
  marco.className = "texto-libro copia-caja";
  const copia = caja.cloneNode(true) as HTMLElement;
  copia.removeAttribute("id");
  copia.querySelectorAll(".katex-mathml, button, .menu-lenguaje").forEach((e) => e.remove());
  marco.append(copia);
  lector.append(marco);
  try {
    // Una fórmula que no se puede partir ensancha la caja.
    const sobra = Math.max(0, ...[...copia.querySelectorAll<HTMLElement>("*")].map((e) => (e.closest(".katex-html") ? 0 : e.scrollWidth - e.clientWidth)));
    if (sobra > 1) Object.assign(marco.style, { width: `${marco.offsetWidth + sobra}px`, maxWidth: "none" });
    return dibujar(copia, marco, getComputedStyle(lector).backgroundColor);
  } finally {
    marco.remove();
  }
}

function dibujar(copia: HTMLElement, marco: HTMLElement, papel: string) {
  const origen = copia.getBoundingClientRect();
  const mezclar = mezclador();
  const formas: string[] = [];
  const letras: Letra[] = [];

  const rectangulo = (x: number, y: number, ancho: number, alto: number, relleno: string, resto = "") =>
    formas.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(ancho)}" height="${n(alto)}" fill="${relleno}"${resto}/>`);

  // Las barras de una derivación van renglón por renglón: se unen, para que no se note el corte.
  const verticales = new Map<string, { y: number; alto: number; forma: number }>();
  function vertical(x: number, y: number, ancho: number, alto: number, color: string) {
    const clave = `${n(x)}|${color}`;
    const previa = verticales.get(clave);
    const sigue = previa && Math.abs(previa.y + previa.alto - y) < 0.1;
    const linea = sigue ? { ...previa, alto: y + alto - previa.y } : { y, alto, forma: formas.length };
    verticales.set(clave, linea);
    formas[linea.forma] = `<rect x="${n(x)}" y="${n(linea.y)}" width="${n(ancho)}" height="${n(linea.alto)}" fill="${color}"/>`;
  }

  /** Dibuja el fondo y los bordes de un elemento, o de un ::before o ::after, y da el color que queda detrás de su contenido. */
  function recuadro(cs: CSSStyleDeclaration, fondo: string, x: number, y: number, ancho: number, alto: number) {
    const relleno = mezclar(cs.backgroundColor, fondo);
    const lados = (["Top", "Right", "Bottom", "Left"] as const).map((lado) => ({
      grosor: cs[`border${lado}Style`] === "none" ? 0 : parseFloat(cs[`border${lado}Width`]),
      color: mezclar(cs[`border${lado}Color`], relleno),
    }));
    const [arriba, derecha, abajo, izquierda] = lados;
    if (lados.every((l) => l.grosor > 0) && ancho > 2 && alto > 2) {
      const g = arriba.grosor;
      rectangulo(x + g / 2, y + g / 2, ancho - g, alto - g, relleno, ` stroke="${arriba.color}" stroke-width="${n(g)}" rx="${n(parseFloat(cs.borderTopLeftRadius) || 0)}"`);
      return relleno;
    }
    if (relleno !== fondo && ancho > 0 && alto > 0) rectangulo(x, y, ancho, alto, relleno);
    if (arriba.grosor) rectangulo(x, y, ancho, arriba.grosor, arriba.color);
    if (abajo.grosor) rectangulo(x, y + alto - abajo.grosor, ancho, abajo.grosor, abajo.color);
    if (izquierda.grosor) vertical(x, y, izquierda.grosor, alto, izquierda.color);
    if (derecha.grosor) vertical(x + ancho - derecha.grosor, y, derecha.grosor, alto, derecha.color);
    return relleno;
  }

  // Distancia de lo alto de una letra a su línea base, para cada fuente y tamaño.
  const bases = new Map<string, number>();
  const rango = document.createRange();
  function base(cs: CSSStyleDeclaration) {
    const clave = [cs.fontFamily, cs.fontSize, cs.fontWeight, cs.fontStyle].join("|");
    let b = bases.get(clave);
    if (b === undefined) {
      const muestra = document.createElement("div");
      Object.assign(muestra.style, { fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontWeight: cs.fontWeight, fontStyle: cs.fontStyle });
      muestra.innerHTML = 'x<span style="display:inline-block"></span>';
      marco.append(muestra);
      rango.selectNodeContents(muestra.firstChild!);
      b = muestra.lastElementChild!.getBoundingClientRect().bottom - rango.getBoundingClientRect().top;
      muestra.remove();
      bases.set(clave, b);
    }
    return b;
  }

  function recorrer(el: Element, detras: string) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return;
    const r = el.getBoundingClientRect();
    const x = r.left - origen.left;
    const y = r.top - origen.top;
    if (el instanceof SVGSVGElement) {
      // Raíces, llaves y flechas que se estiran: KaTeX las hace larguísimas y muestra solo lo que cabe en su marco.
      const marco = el.closest(".hide-tail, .halfarrow-left, .halfarrow-right, .brace-left, .brace-center, .brace-right")?.getBoundingClientRect() ?? r;
      const vista = `viewBox="${el.getAttribute("viewBox")}" preserveAspectRatio="${el.getAttribute("preserveAspectRatio") ?? "xMidYMid"}"`;
      formas.push(
        `<svg x="${n(marco.left - origen.left)}" y="${n(marco.top - origen.top)}" width="${n(marco.width)}" height="${n(marco.height)}">` +
          `<svg x="${n(r.left - marco.left)}" y="${n(r.top - marco.top)}" width="${n(r.width)}" height="${n(r.height)}" ${vista} fill="${mezclar(cs.color, detras)}">${el.innerHTML}</svg></svg>`,
      );
      return;
    }
    let fondo = recuadro(cs, detras, x, y, r.width, r.height);
    for (const pseudo of ["::before", "::after"]) {
      const ps = getComputedStyle(el, pseudo);
      if (ps.content === "none" || ps.position !== "absolute") continue;
      fondo = recuadro(ps, fondo, x + parseFloat(cs.borderLeftWidth) + parseFloat(ps.left), y + parseFloat(cs.borderTopWidth) + parseFloat(ps.top), parseFloat(ps.width), parseFloat(ps.height));
    }
    for (const hijo of el.childNodes) {
      if (hijo instanceof Element) recorrer(hijo, fondo);
      else if (hijo instanceof Text) texto(hijo, cs, fondo);
    }
  }

  function texto(nodo: Text, cs: CSSStyleDeclaration, fondo: string) {
    const estilo = {
      tamano: parseFloat(cs.fontSize),
      color: mezclar(cs.color, fondo),
      familias: cs.fontFamily.split(",").map((f) => f.trim().replace(/["']/g, "")),
      negrita: +cs.fontWeight >= 550,
      cursiva: cs.fontStyle !== "normal",
    };
    let i = 0;
    for (const letra of nodo.data) {
      const desde = i;
      i += letra.length;
      if (/[\s\u200b-\u200d\u2060]/.test(letra)) continue;
      rango.setStart(nodo, desde);
      rango.setEnd(nodo, i);
      const r = rango.getBoundingClientRect();
      if (r.height === 0) continue;
      letras.push({ letra, x: r.left - origen.left, y: r.top - origen.top + base(cs), ...estilo });
    }
  }

  recorrer(copia, mezclar(papel, "#fff"));
  return { ancho: origen.width, alto: origen.height, formas, letras };
}

export async function cajaSvg(caja: HTMLElement, titulo: string): Promise<string> {
  await document.fonts.ready;
  const { ancho, alto, formas, letras } = medir(caja);

  const urls = { ...TEXTO, ...fuentesKatex() };
  const candidatas = (l: Letra) =>
    l.familias.flatMap((f) => {
      // Si no hay negrita o cursiva de una fuente, la que haya.
      const clave = [claveFuente(f, l.negrita, l.cursiva), claveFuente(f, l.negrita, false), claveFuente(f, false, l.cursiva), claveFuente(f, false, false), claveFuente(f, false, true)].find((c) => urls[c]);
      return clave ? [clave] : [];
    });
  const usadas = [...new Set(letras.flatMap(candidatas))];
  const fuentes = new Map(await Promise.all(usadas.map(async (clave) => [clave, await cargar(urls[clave])] as const)));

  const trazos = new Map<string, { id: string; d: string }>();
  const porColor = new Map<string, string[]>();
  for (const l of letras) {
    let grupo = porColor.get(l.color);
    if (!grupo) porColor.set(l.color, (grupo = []));
    const clave = candidatas(l).find((c) => fuentes.get(c)!.charToGlyphIndex(l.letra) > 0);
    if (!clave) {
      grupo.push(`<text x="${n(l.x)}" y="${n(l.y)}" font-size="${n(l.tamano)}" font-family="serif">${escapar(l.letra)}</text>`);
      continue;
    }
    const llave = `${clave}|${l.letra}|${l.tamano}`;
    let trazo = trazos.get(llave);
    if (!trazo) {
      trazo = { id: `l${trazos.size}`, d: fuentes.get(clave)!.charToGlyph(l.letra).getPath(0, 0, l.tamano).toPathData(2) };
      trazos.set(llave, trazo);
    }
    grupo.push(`<use xlink:href="#${trazo.id}" x="${n(l.x)}" y="${n(l.y)}"/>`);
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${n(ancho)}" height="${n(alto)}" viewBox="0 0 ${n(ancho)} ${n(alto)}">`,
    `<title>${escapar(titulo)}</title>`,
    `<defs>${[...trazos.values()].map((t) => `<path id="${t.id}" d="${t.d}"/>`).join("")}</defs>`,
    ...formas,
    ...[...porColor].map(([color, usos]) => `<g fill="${color}">${usos.join("")}</g>`),
    "</svg>",
  ].join("\n");
}
