"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { GrupoIndice } from "@/lib/zfc/indice";

type Props = {
  /** "/libros/<libro>" */
  ruta: string;
  indice: GrupoIndice[];
  alElegir?: () => void;
};

const Html = ({ children }: { children: string }) => <span dangerouslySetInnerHTML={{ __html: children }} />;

/** Índice del lector: se abre por la parte y el capítulo que se están leyendo. */
export default function IndiceLateral({ ruta, indice, alElegir }: Props) {
  const actual = usePathname().slice(ruta.length + 1);
  const capituloActual = actual.split("/")[0];
  const raiz = useRef<HTMLElement>(null);

  useEffect(() => {
    // Deja a la vista el apartado actual sin mover la página.
    const marco = raiz.current?.parentElement;
    const el = raiz.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!marco || !el) return;
    const { top, bottom } = el.getBoundingClientRect();
    const caja = marco.getBoundingClientRect();
    if (top < caja.top + 40 || bottom > caja.bottom - 40) marco.scrollTop += top - caja.top - caja.height / 3;
  }, [actual]);

  const enlace = (id: string, numero: string | undefined, titulo: string, clase: string) => (
    <Link href={`${ruta}/${id}`} prefetch={false} onClick={alElegir} className={clase} aria-current={actual === id ? "page" : undefined}>
      <span className="indice-numero">{numero}</span>
      <Html>{titulo}</Html>
    </Link>
  );

  return (
    <nav ref={raiz} className="indice indice-lateral" aria-label="Índice del libro">
      {indice.map((g, i) => {
        const capitulos = (
          <ol>
            {g.capitulos.map((c) => (
              <li key={c.id}>
                {enlace(c.id, c.numero, c.titulo, "indice-capitulo")}
                {c.id === capituloActual && c.apartados.length > 0 && (
                  <ol className="indice-apartados">
                    {c.apartados.map((a) => (
                      <li key={a.id}>{enlace(a.id, a.numero, a.trozo ? `${a.titulo} <small>${a.trozo[0]}/${a.trozo[1]}</small>` : a.titulo, "indice-apartado")}</li>
                    ))}
                  </ol>
                )}
              </li>
            ))}
          </ol>
        );
        if (!g.titulo) return <div key={i}>{capitulos}</div>;
        const abierta = g.id === capituloActual || g.capitulos.some((c) => c.id === capituloActual);
        return (
          <details key={i} open={abierta} className="indice-parte">
            <summary>
              <Html>{g.numero ? `Parte ${g.numero} · ${g.titulo}` : g.titulo}</Html>
            </summary>
            {g.id && enlace(g.id, undefined, "Portada de la parte", "indice-capitulo indice-lamina")}
            {capitulos}
          </details>
        );
      })}
    </nav>
  );
}
