import type { Metadata } from "next";
import Link from "next/link";
import Hero from "@/components/Hero";
import PortadaLibro from "@/components/PortadaLibro";
import { libros } from "@/lib/libros";

export const metadata: Metadata = { title: "Libros" };

export default function Libros() {
  return (
    <>
      <Hero titulo="Libros">
        <p>Libros que he escrito en LaTeX, para leer en línea o descargar en PDF.</p>
      </Hero>
      <div className="mx-auto max-w-3xl px-5 py-12">
        <ul className="space-y-6">
          {libros.map((libro) => (
            <li key={libro.slug}>
              <Link
                href={`/libros/${libro.slug}`}
                className="group flex gap-6 rounded-lg p-3 transition-colors hover:bg-white/[0.04]"
              >
                <PortadaLibro titulo={libro.titulo} subtitulo={libro.siglaPortada} simbolo={libro.simbolo} tam="sm" />
                <div className="min-w-0">
                  <h2 className="font-slab text-xl text-acento underline decoration-acento/30 underline-offset-4 group-hover:decoration-acento">
                    {libro.titulo}
                  </h2>
                  {libro.subtitulo && <p className="mt-1 text-sm text-neutral-300">{libro.subtitulo}</p>}
                  <p className="mt-2 text-texto-suave">{libro.resumen}</p>
                  <p className="mt-3 text-xs uppercase tracking-wider text-texto-suave">
                    {libro.paginas} págs. · {libro.indice.partes.length} partes · {libro.edicion}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
