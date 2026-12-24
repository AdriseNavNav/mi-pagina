// Compone con KaTeX las fórmulas que deja el conversor: <span class="tx">…</span> en línea y
// <span class="tx d">…</span> centradas. Sirve igual en el servidor y en el navegador.

import katex from "katex";

export type Macros = Record<string, string>;

const desescapar = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

export function tex(formula: string, macros: Macros, centrada = false, alFallar?: (error: unknown) => void): string {
  // Una copia de las macros: KaTeX guarda ahí definiciones propias, como la de \tag.
  const opciones = { displayMode: centrada, strict: false, macros: { ...macros } } as const;
  if (alFallar) {
    try {
      return katex.renderToString(formula, { ...opciones, throwOnError: true });
    } catch (e) {
      alFallar(e);
    }
  }
  return katex.renderToString(formula, { ...opciones, throwOnError: false });
}

/** Compone todas las fórmulas de un trozo de HTML. */
export function componer(html: string, macros: Macros): string {
  return html.replace(/<span class="tx( d)?">([^<]*)<\/span>/g, (_, d: string | undefined, formula: string) => {
    return `<span class="tl${d ?? ""}">${tex(desescapar(formula), macros, Boolean(d))}</span>`;
  });
}

/** Texto sin HTML ni LaTeX, para el título de la pestaña: «Los axiomas de ZFC». */
export function textoPlano(html: string, macros: Macros): string {
  return desescapar(
    html
      .replace(/<span class="tx(?: d)?">([^<]*)<\/span>/g, (_, formula: string) =>
        katex.renderToString(desescapar(formula), { output: "mathml", strict: false, throwOnError: false, macros: { ...macros } }).replace(/<annotation[\s\S]*?<\/annotation>/g, ""),
      )
      .replace(/<[^>]+>/g, ""),
  );
}
