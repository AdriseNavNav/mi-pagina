"use client";

import { useRef, useState } from "react";
import type { Capitulo, Parte } from "@/lib/libros";

type Props = {
  /** Ruta del PDF, o null si todavía no está en /public. */
  pdf: string | null;
  titulo: string;
  preliminares: Capitulo[];
  partes: Parte[];
  apendices: Capitulo[];
};

type Grupo = { titulo: string; capitulos: Capitulo[] };

/**
 * Índice desplegable + visor del PDF.
 * Los capítulos con `pagina` tienen un botón que abre el visor en esa página.
 * Pensado para crecer: aquí pueden ir después capítulos en HTML, animaciones, etc.
 */
export default function LectorLibro({ pdf, titulo, preliminares, partes, apendices }: Props) {
  const grupos: Grupo[] = [
    ...(preliminares.length ? [{ titulo: "Preliminares", capitulos: preliminares }] : []),
    ...partes,
    ...(apendices.length ? [{ titulo: "Apéndices", capitulos: apendices }] : []),
  ];

  const [abiertos, setAbiertos] = useState<boolean[]>(() => grupos.map(() => true));
  const [pagina, setPagina] = useState(1);
  const visorRef = useRef<HTMLDivElement>(null);

  const todosAbiertos = abiertos.every(Boolean);

  function irAPagina(n: number) {
    setPagina(n);
    visorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
      {/* Índice */}
      <nav aria-label={`Índice de ${titulo}`} className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-slab text-xl text-white">Índice</h2>
          <button
            type="button"
            onClick={() => setAbiertos(grupos.map(() => !todosAbiertos))}
            className="text-xs text-acento underline underline-offset-2 hover:text-white"
          >
            {todosAbiertos ? "Contraer todo" : "Expandir todo"}
          </button>
        </div>

        <ul className="space-y-2">
          {grupos.map((grupo, i) => (
            <li key={grupo.titulo} className="rounded-lg border border-white/10 bg-white/[0.02]">
              <details
                open={abiertos[i]}
                onToggle={(e) => {
                  const abierto = e.currentTarget.open;
                  setAbiertos((prev) => (prev[i] === abierto ? prev : prev.map((v, j) => (j === i ? abierto : v))));
                }}
                className="group"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 font-slab text-sm text-white select-none">
                  {grupo.titulo}
                  <span aria-hidden className="text-acento transition-transform group-open:rotate-90">
                    ›
                  </span>
                </summary>
                <ol className="space-y-0.5 px-2 pb-3">
                  {grupo.capitulos.map((cap) => (
                    <li key={cap.titulo}>
                      <FilaCapitulo cap={cap} puedeSaltar={pdf !== null} onIr={irAPagina} />
                    </li>
                  ))}
                </ol>
              </details>
            </li>
          ))}
        </ul>
      </nav>

      {/* Visor */}
      <div ref={visorRef} className="scroll-mt-20">
        {pdf ? (
          <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-slab text-xl text-white">Leer en línea</h2>
              <div className="flex gap-4 text-sm">
                <a href={`${pdf}#page=${pagina}`} target="_blank" rel="noreferrer" className="enlace">
                  Abrir en pestaña nueva
                </a>
                <a href={pdf} download className="enlace">
                  Descargar PDF
                </a>
              </div>
            </div>
            {/* key fuerza a recargar el visor cuando cambia la página */}
            <iframe
              key={pagina}
              src={`${pdf}#page=${pagina}&view=FitH`}
              title={`${titulo} (PDF)`}
              className="h-[80vh] w-full rounded-lg border border-white/10 bg-neutral-900"
            />
            <p className="mt-2 text-xs text-texto-suave">
              ¿No ves el PDF? Algunos navegadores de celular no lo muestran incrustado: ábrelo en una pestaña
              nueva o descárgalo.
            </p>
          </>
        ) : (
          <div className="flex aspect-[3/4] max-h-[80vh] w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-acento/40 bg-white/[0.03] p-6 text-center">
            <span className="font-slab text-lg text-acento">PDF próximamente</span>
            <span className="text-sm text-texto-suave">El libro se podrá leer aquí en cuanto se publique el PDF.</span>
          </div>
        )}
      </div>
    </div>
  );
}

function FilaCapitulo({
  cap,
  puedeSaltar,
  onIr,
}: {
  cap: Capitulo;
  puedeSaltar: boolean;
  onIr: (pagina: number) => void;
}) {
  const contenido = (
    <>
      <span className="w-6 shrink-0 text-right font-slab text-acento/80">{cap.numero ?? "·"}</span>
      <span className="flex-1">{cap.titulo}</span>
      {cap.pagina !== undefined && <span className="shrink-0 text-xs text-texto-suave">p. {cap.pagina}</span>}
    </>
  );
  const clases = "flex w-full items-baseline gap-3 rounded px-2 py-1.5 text-left text-sm text-neutral-200";

  return (
    <>
      {puedeSaltar && cap.pagina !== undefined ? (
        <button
          type="button"
          onClick={() => onIr(cap.pagina!)}
          className={`${clases} transition-colors hover:bg-white/5 hover:text-acento`}
          title={`Ir a la página ${cap.pagina}`}
        >
          {contenido}
        </button>
      ) : (
        <div className={clases}>{contenido}</div>
      )}
      {cap.resumen && <p className="ml-11 pr-2 pb-1 text-xs leading-relaxed text-texto-suave">{cap.resumen}</p>}
    </>
  );
}
