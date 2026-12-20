import type { Metadata } from "next";
import { existsSync } from "node:fs";
import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import Hero from "@/components/Hero";
import LectorLibro from "@/components/LectorLibro";
import PortadaLibro from "@/components/PortadaLibro";
import { buscarLibro, libros } from "@/lib/libros";
import { formatearFecha } from "@/lib/investigacion";

function existeEnPublic(ruta: string) {
  return existsSync(path.join(process.cwd(), "public", ruta));
}

export function generateStaticParams() {
  return libros.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: PageProps<"/libros/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const libro = buscarLibro(slug);
  if (!libro) return {};
  return { title: libro.subtitulo ? `${libro.titulo}: ${libro.subtitulo}` : libro.titulo, description: libro.resumen };
}

export default async function PaginaLibro({ params }: PageProps<"/libros/[slug]">) {
  const { slug } = await params;
  const libro = buscarLibro(slug);
  if (!libro) notFound();

  const pdf = existeEnPublic(libro.pdf) ? libro.pdf : null;
  const anexos = libro.anexos.map((a) => ({ ...a, disponible: a.pdf ? existeEnPublic(a.pdf) : false }));

  const datos: [string, string][] = [
    ["Páginas", String(libro.paginas)],
    ["Idioma", libro.idioma],
    ["Estado", libro.estado[0].toUpperCase() + libro.estado.slice(1)],
    ...(libro.actualizado ? [["Actualizado", formatearFecha(libro.actualizado)] as [string, string]] : []),
  ];

  return (
    <>
      <Hero titulo={libro.subtitulo ? `${libro.titulo}: ${libro.subtitulo}` : libro.titulo}>
        <p>{libro.resumen}</p>
      </Hero>

      {/* Ficha del libro */}
      <section className="mx-auto grid max-w-5xl gap-10 px-5 py-12 md:grid-cols-[16rem_minmax(0,1fr)]">
        <div className="flex flex-col items-center gap-5 md:items-stretch">
          <PortadaLibro titulo={libro.titulo} subtitulo={libro.subtitulo} simbolo={libro.simbolo} />
          <div className="flex w-full max-w-64 flex-col gap-2">
            {pdf ? (
              <a
                href={pdf}
                download
                className="rounded-md bg-acento px-4 py-2 text-center text-sm font-semibold text-black transition-opacity hover:opacity-90"
              >
                Descargar PDF
              </a>
            ) : (
              <span className="rounded-md border border-white/15 px-4 py-2 text-center text-sm text-texto-suave italic">
                PDF próximamente
              </span>
            )}
            <a
              href="#lector"
              className="rounded-md border border-acento/50 px-4 py-2 text-center text-sm text-acento transition-colors hover:bg-acento/10"
            >
              Ver índice y leer en línea
            </a>
          </div>
        </div>

        <div>
          <div className="prosa">
            {libro.descripcion.map((p) => (
              <p key={p.slice(0, 32)}>{p}</p>
            ))}
          </div>

          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
            {datos.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs uppercase tracking-wider text-texto-suave">{k}</dt>
                <dd className="mt-0.5 text-white">{v}</dd>
              </div>
            ))}
          </dl>

          <ul className="mt-6 flex flex-wrap gap-2">
            {libro.etiquetas.map((e) => (
              <li key={e} className="rounded-full border border-white/15 px-3 py-1 text-xs text-texto-suave">
                {e}
              </li>
            ))}
          </ul>

          {anexos.length > 0 && (
            <div className="mt-10">
              <h2 className="font-slab text-lg text-white">Complementos</h2>
              <ul className="mt-3 divide-y divide-white/10">
                {anexos.map((a) => (
                  <li key={a.titulo} className="flex items-start justify-between gap-4 py-4">
                    <div>
                      <h3 className="text-sm font-semibold text-neutral-100">{a.titulo}</h3>
                      <p className="mt-1 text-sm text-texto-suave">{a.descripcion}</p>
                    </div>
                    {a.disponible ? (
                      <a href={a.pdf} target="_blank" rel="noreferrer" className="enlace shrink-0 text-sm">
                        Abrir PDF
                      </a>
                    ) : (
                      <span className="shrink-0 text-sm text-texto-suave italic">Próximamente</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Índice + visor */}
      <section id="lector" className="scroll-mt-16 border-t border-white/10 bg-white/[0.015]">
        <div className="mx-auto max-w-5xl px-5 py-12">
          <LectorLibro
            pdf={pdf}
            titulo={libro.titulo}
            preliminares={libro.preliminares}
            partes={libro.partes}
            apendices={libro.apendices}
          />
          <p className="mt-12">
            <Link href="/libros" className="enlace">
              ← Volver a Libros
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
