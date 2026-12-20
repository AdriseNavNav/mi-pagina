import katex from "katex";
import { Fragment } from "react";
import macrosZfc from "@/content/libros/zfc/macros.json";

// Macros de LaTeX disponibles en las fórmulas de los componentes (las mismas que usa el MDX).
const macros: Record<string, string> = { ...macrosZfc };

export function renderTex(tex: string, display = false) {
  return katex.renderToString(tex, {
    displayMode: display,
    throwOnError: false,
    strict: false,
    macros: { ...macros },
  });
}

/** Fórmula de LaTeX: <M>{String.raw`\forall x`}</M>. Con `bloque`, se muestra centrada. */
export function M({ children, bloque = false }: { children: string; bloque?: boolean }) {
  const Tag = bloque ? "div" : "span";
  return <Tag dangerouslySetInnerHTML={{ __html: renderTex(children, bloque) }} />;
}

/** Texto plano que puede contener fórmulas entre $...$ (se usa en títulos del índice). */
export function TextoMate({ children }: { children: string }) {
  const partes = children.split(/(\$[^$]+\$)/g);
  return (
    <>
      {partes.map((p, i) =>
        p.startsWith("$") && p.endsWith("$") ? (
          <span key={i} dangerouslySetInnerHTML={{ __html: renderTex(p.slice(1, -1)) }} />
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

/** Quita los $ para usar el título como texto plano (pestaña del navegador, etc.). */
export function textoPlano(s: string) {
  return s
    .replace(/\$\\mathcal\{L\}_\\in\$/g, "L∈")
    .replace(/\$\\mathbb\{(\w)\}\$/g, (_, l: string) => ({ N: "ℕ", Z: "ℤ", Q: "ℚ", R: "ℝ", C: "ℂ" })[l] ?? l)
    .replace(/\$([^$]+)\$/g, (_, t: string) => t.replace(/\\alpha/g, "α").replace(/\\omega/g, "ω").replace(/[\\{}]/g, ""));
}
