import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import BotonesLector from "@/components/libro/BotonesLector";
import IndiceLibro from "@/components/libro/IndiceLibro";
import { TextoMate, textoPlano } from "@/components/libro/Mate";
import { buscarLibro, entradasEnOrden, etiquetaEntrada, libros, tieneVersionWeb } from "@/lib/libros";
import { scriptTemaInicial } from "@/lib/lector";

export function generateStaticParams() {
  return libros.flatMap((l) => Object.keys(l.capitulosWeb).map((capitulo) => ({ slug: l.slug, capitulo })));
}

function cargar(slug: string, capitulo: string) {
  const libro = buscarLibro(slug);
  if (!libro || !tieneVersionWeb(libro, capitulo)) return null;
  const orden = entradasEnOrden(libro);
  const i = orden.findIndex((e) => e.slug === capitulo);
  if (i < 0) return null;
  const webs = orden.filter((e) => tieneVersionWeb(libro, e.slug));
  const j = webs.findIndex((e) => e.slug === capitulo);
  return { libro, entrada: orden[i], anterior: webs[j - 1], siguiente: webs[j + 1] };
}

export async function generateMetadata({ params }: PageProps<"/libros/[slug]/[capitulo]">): Promise<Metadata> {
  const { slug, capitulo } = await params;
  const datos = cargar(slug, capitulo);
  if (!datos) return {};
  const etiqueta = etiquetaEntrada(datos.entrada);
  return {
    title: `${etiqueta ? `${etiqueta}. ` : ""}${textoPlano(datos.entrada.titulo)} · ${datos.libro.titulo}`,
  };
}

export default async function Capitulo({ params }: PageProps<"/libros/[slug]/[capitulo]">) {
  const { slug, capitulo } = await params;
  const datos = cargar(slug, capitulo);
  if (!datos) notFound();
  const { libro, entrada, anterior, siguiente } = datos;

  const mod = await libro.capitulosWeb[capitulo]();
  const Contenido = mod.default;
  const etiqueta = etiquetaEntrada(entrada);

  return (
    <div id="lector-libro" className="lector min-h-screen" suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: scriptTemaInicial }} />
      <div className="mx-auto flex max-w-7xl">
        {/* Índice lateral (escritorio) */}
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] scroll-fino w-80 shrink-0 overflow-y-auto border-r border-[var(--l-borde)] px-4 py-6 lg:block">
          <Link href={`/libros/${libro.slug}`} className="mb-4 block px-2 font-slab text-[var(--l-titulo)] hover:text-[var(--l-acento)]">
            {libro.titulo}
          </Link>
          <IndiceLibro libro={libro} actual={entrada.slug} compacto />
        </aside>

        <div className="min-w-0 flex-1 px-5 pb-16 sm:px-8">
          {/* Barra de herramientas */}
          <div className="sticky top-14 z-10 -mx-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--l-borde)] bg-[var(--l-fondo)] px-5 py-2 sm:-mx-8 sm:px-8">
            <Link href={`/libros/${libro.slug}`} className="truncate text-sm text-[var(--l-suave)] hover:text-[var(--l-acento)] lg:invisible">
              ← {libro.titulo}
            </Link>
            <div className="flex items-center gap-3">
              <BotonesLector />
              <a
                href={`${libro.pdf}${entrada.paginaPdf ? `#page=${entrada.paginaPdf}` : ""}`}
                target="_blank"
                rel="noreferrer"
                className="hidden h-9 items-center rounded-md border border-[var(--l-borde)] px-3 text-sm hover:border-[var(--l-acento)] hover:text-[var(--l-acento)] sm:flex"
                title="Abrir el PDF en esta página"
              >
                PDF
              </a>
            </div>
          </div>

          {/* Índice (celular) */}
          <details className="mt-4 rounded-lg border border-[var(--l-borde)] lg:hidden">
            <summary className="cursor-pointer px-4 py-2.5 text-sm font-semibold">Índice del libro</summary>
            <div className="px-2 pb-2">
              <IndiceLibro libro={libro} actual={entrada.slug} compacto />
            </div>
          </details>

          <article className="texto-libro mx-auto max-w-[44rem] pt-10">
            <header className="mb-10 border-b border-[var(--l-borde)] pb-6">
              {etiqueta && (
                <p className="text-sm font-semibold tracking-widest text-[var(--l-acento)] uppercase">{etiqueta}</p>
              )}
              <h1 className="mt-2 font-slab text-[1.9em] leading-tight text-[var(--l-titulo)]">
                <TextoMate>{entrada.titulo}</TextoMate>
              </h1>
            </header>

            {mod.metadata?.aviso && (
              <p className="mb-8 rounded-md border border-dashed border-[var(--l-acento)]/50 px-4 py-3 text-[0.85em] text-[var(--l-suave)]">
                {mod.metadata.aviso}
              </p>
            )}

            <Contenido />
          </article>

          <nav className="mx-auto mt-16 flex max-w-[44rem] justify-between gap-4 border-t border-[var(--l-borde)] pt-6 text-sm" aria-label="Capítulos">
            {anterior ? (
              <Link href={`/libros/${libro.slug}/${anterior.slug}`} className="l-enlace">
                ← <TextoMate>{anterior.titulo}</TextoMate>
              </Link>
            ) : (
              <span />
            )}
            {siguiente && (
              <Link href={`/libros/${libro.slug}/${siguiente.slug}`} className="l-enlace text-right">
                <TextoMate>{siguiente.titulo}</TextoMate> →
              </Link>
            )}
          </nav>
        </div>
      </div>
    </div>
  );
}
