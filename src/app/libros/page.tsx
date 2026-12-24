import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Hero from "@/components/Hero";
import { libros } from "@/lib/libros";

export const metadata: Metadata = { title: "Libros" };

export default function Libros() {
  return (
    <>
      <Hero titulo="Libros" simbolo="∈" mariposa={false}>
        <p>Libros que he escrito en LaTeX, para leer en línea o descargar en PDF.</p>
      </Hero>
      <div className="mx-auto max-w-4xl px-5 py-12">
        <ul className="space-y-1.5">
          {libros.map((libro) => {
            const contenido = libro.contenido();
            return (
              <li key={libro.slug}>
                <Link href={`/libros/${libro.slug}`} className="piedra tono-verde flex gap-6 p-5 sm:gap-8 sm:p-7">
                  <Image src={libro.portada} alt="" width={1323} height={1871} sizes="11rem" className="h-auto w-28 shrink-0 self-start shadow-xl shadow-black sm:w-44" />
                  <div className="min-w-0">
                    <h2 className="tarjeta-titulo">{libro.titulo}</h2>
                    {libro.subtitulo && <p className="mt-2 text-sm">{libro.subtitulo}</p>}
                    <p className="mt-3 text-sm leading-relaxed text-texto-suave sm:text-base">{libro.resumen}</p>
                    <p className="mt-4 text-sm text-texto-suave">
                      {contenido.partes.length} partes · {contenido.partes.reduce((n, p) => n + p.capitulos.length, 0)} capítulos ·{" "}
                      {contenido.resultados.size.toLocaleString("es-MX")} resultados · {libro.edicion}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
