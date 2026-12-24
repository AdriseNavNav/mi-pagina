"use client";

import { createContext, useContext, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { componer, tex, type Macros } from "@/lib/mate";

const ContextoMacros = createContext<Macros>({});
export const useMacros = () => useContext(ContextoMacros);

/** Da a los componentes de dentro las macros de LaTeX del libro (math/libros/ZFC1/preambulo/macros.tex). */
export function ProveedorMacros({ macros, children }: { macros: Macros; children: ReactNode }) {
  return <ContextoMacros value={macros}>{children}</ContextoMacros>;
}

/** Las fórmulas se componen cuando falta poco para que se vean: hay páginas con miles. */
const MARGEN = 900;
/** Trozos de texto que se componen de una vez. */
const UNIDAD = ".unidad, p, li, tr, figure, h2, h3, h4, .formal-linea";

export function componerDentro(unidad: Element, macros: Macros) {
  const pendientes = unidad.matches(".tx") ? [unidad] : unidad.querySelectorAll(".tx");
  for (const el of pendientes) {
    el.innerHTML = tex(el.textContent ?? "", macros, el.classList.contains("d"));
    el.classList.replace("tx", "tl");
  }
}

function componerAlVer(raiz: HTMLElement, macros: Macros) {
  const unidades = new Set<Element>();
  for (const el of raiz.querySelectorAll(".tx")) unidades.add(el.closest(UNIDAD) ?? el);
  if (unidades.size === 0) return;

  // Lo que ya está a la vista, antes de pintar, para que no parpadee.
  const visibles = [...unidades].filter((u) => {
    const { top, bottom, width } = u.getBoundingClientRect();
    return width > 0 && bottom > -100 && top < window.innerHeight + 100;
  });
  for (const u of visibles) {
    componerDentro(u, macros);
    unidades.delete(u);
  }

  const observador = new IntersectionObserver(
    (entradas) => {
      const cerca = entradas.filter((e) => e.isIntersecting);
      if (cerca.length === 0) return;
      // Componer lo que queda arriba cambia su altura. Safari no lo compensa solo.
      const compensar = !CSS.supports("overflow-anchor", "auto");
      const abajo = compensar ? document.elementFromPoint(innerWidth / 2, innerHeight / 2) : null;
      const antes = abajo?.getBoundingClientRect().top ?? 0;
      for (const e of cerca) {
        observador.unobserve(e.target);
        componerDentro(e.target, macros);
      }
      if (abajo?.isConnected) {
        const salto = abajo.getBoundingClientRect().top - antes;
        if (Math.abs(salto) > 1) window.scrollBy({ top: salto, behavior: "instant" });
      }
    },
    { rootMargin: `${MARGEN}px 0px` },
  );
  for (const u of unidades) observador.observe(u);
  return () => observador.disconnect();
}

type Props = {
  /** HTML del conversor, con las fórmulas en <span class="tx">. */
  html: string;
  /** Componer las fórmulas también en el servidor, para que la página llegue ya compuesta. */
  servidor?: boolean;
  className?: string;
  como?: "div" | "span";
};

/** Trozo de texto del libro. */
export default function Texto({ html, servidor = false, className, como: Tag = "div" }: Props) {
  const macros = useMacros();
  const ref = useRef<HTMLDivElement & HTMLSpanElement>(null);
  // En el navegador se pasa el texto sin componer: al hidratar, React conserva lo que mandó el servidor.
  const contenido = useMemo(() => (servidor && typeof window === "undefined" ? componer(html, macros) : html), [html, macros, servidor]);

  useLayoutEffect(() => (ref.current ? componerAlVer(ref.current, macros) : undefined), [contenido, macros]);

  return <Tag ref={ref} className={className} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: contenido }} />;
}
