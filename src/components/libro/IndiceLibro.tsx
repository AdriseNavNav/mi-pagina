import Link from "next/link";
import { type Entrada, type Libro, tieneVersionWeb } from "@/lib/libros";
import { TextoMate } from "./Mate";

type Props = {
  libro: Libro;
  /** Slug de la entrada que se está leyendo (se resalta y se despliegan sus secciones). */
  actual?: string;
  /** Versión compacta para la barra lateral del lector. */
  compacto?: boolean;
};

/** Índice del libro: partes desplegables, capítulos y secciones. Enlaza a la versión web o, si aún no existe, a la página del PDF. */
export default function IndiceLibro({ libro, actual, compacto = false }: Props) {
  const { preliminares, partes, apendices, finales } = libro.indice;
  const grupos = [
    { clave: "pre", titulo: null as string | null, entradas: preliminares },
    ...partes.map((p) => ({ clave: p.numero, titulo: `Parte ${p.numero} · ${p.titulo}`, entradas: p.entradas })),
    { clave: "ap", titulo: "Apéndices", entradas: apendices },
    { clave: "fin", titulo: null, entradas: finales },
  ];

  return (
    <div className={compacto ? "text-sm" : ""}>
      {grupos.map((g) => {
        const lista = (
          <ol className="space-y-0.5">
            {g.entradas.map((e) => (
              <li key={e.slug}>
                <FilaEntrada libro={libro} entrada={e} actual={actual === e.slug} compacto={compacto} />
              </li>
            ))}
          </ol>
        );
        if (!g.titulo) return <div key={g.clave} className="my-2">{lista}</div>;
        const abierto = !compacto || g.entradas.some((e) => e.slug === actual);
        return (
          <details key={g.clave} open={abierto} className="group my-2 rounded-lg border border-[var(--l-borde,#ffffff1f)]">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 font-slab text-[var(--l-titulo,#fff)] select-none">
              <span>{g.titulo}</span>
              <span aria-hidden className="text-[var(--l-acento,#3ddc84)] transition-transform group-open:rotate-90">
                ›
              </span>
            </summary>
            <div className="px-1 pb-2">{lista}</div>
          </details>
        );
      })}
    </div>
  );
}

function FilaEntrada({ libro, entrada, actual, compacto }: { libro: Libro; entrada: Entrada; actual: boolean; compacto: boolean }) {
  const web = tieneVersionWeb(libro, entrada.slug);
  const href = web ? `/libros/${libro.slug}/${entrada.slug}` : `${libro.pdf}${entrada.paginaPdf ? `#page=${entrada.paginaPdf}` : ""}`;
  const clase = `flex items-baseline gap-2 rounded px-2 py-1.5 transition-colors ${
    actual
      ? "bg-[var(--l-acento,#3ddc84)]/15 text-[var(--l-titulo,#fff)]"
      : web
        ? "text-[var(--l-texto,#e5e5e5)] hover:bg-white/5 hover:text-[var(--l-acento,#3ddc84)]"
        : "text-[var(--l-suave,#a3a3a3)] hover:text-[var(--l-acento,#3ddc84)]"
  }`;
  const contenido = (
    <>
      <span className="w-6 shrink-0 text-right font-slab text-[var(--l-acento,#3ddc84)]/80">{entrada.numero ?? ""}</span>
      <span className="flex-1">
        <TextoMate>{entrada.titulo}</TextoMate>
      </span>
      {!web && (
        <span className="shrink-0 rounded border border-current px-1 text-[0.65rem] tracking-wider uppercase opacity-70" title="Aún no está en la web: abre el PDF en esa página">
          PDF
        </span>
      )}
    </>
  );

  const mostrarSecciones = entrada.secciones.length > 0 && (!compacto || actual);

  return (
    <>
      {web ? (
        <Link href={href} className={clase} aria-current={actual ? "page" : undefined}>
          {contenido}
        </Link>
      ) : (
        <a href={href} target="_blank" rel="noreferrer" className={clase}>
          {contenido}
        </a>
      )}
      {mostrarSecciones &&
        (compacto ? (
          <ListaSecciones libro={libro} entrada={entrada} web={web} />
        ) : (
          <details className="group/s ml-10">
            <summary className="cursor-pointer list-none py-0.5 text-xs text-[var(--l-suave,#a3a3a3)] select-none hover:text-[var(--l-acento,#3ddc84)]">
              <span className="group-open/s:hidden">+ {entrada.secciones.length} secciones</span>
              <span className="hidden group-open/s:inline">− ocultar secciones</span>
            </summary>
            <ListaSecciones libro={libro} entrada={entrada} web={web} />
          </details>
        ))}
    </>
  );
}

function ListaSecciones({ libro, entrada, web }: { libro: Libro; entrada: Entrada; web: boolean }) {
  return (
    <ol className="mt-0.5 mb-2 ml-8 space-y-0.5 border-l border-[var(--l-borde,#ffffff1f)] pl-3 text-[0.85em]">
      {entrada.secciones.map((s) => {
        const href = web
          ? `/libros/${libro.slug}/${entrada.slug}${s.ancla ? `#${s.ancla}` : s.numero ? `#s${s.numero}` : ""}`
          : `${libro.pdf}${s.paginaPdf ? `#page=${s.paginaPdf}` : ""}`;
        return (
          <li key={s.titulo}>
            <a
              href={href}
              {...(web ? {} : { target: "_blank", rel: "noreferrer" })}
              className="flex gap-2 py-0.5 text-[var(--l-suave,#a3a3a3)] hover:text-[var(--l-acento,#3ddc84)]"
            >
              {s.numero && <span className="shrink-0">{s.numero}</span>}
              <span>
                <TextoMate>{s.titulo}</TextoMate>
              </span>
            </a>
          </li>
        );
      })}
    </ol>
  );
}
