import type { Metadata } from "next";
import Link from "next/link";
import Hero from "@/components/Hero";
import { formatearFecha, listarEntradas } from "@/lib/investigacion";

export const metadata: Metadata = { title: "Investigación" };

export default async function Investigacion() {
  const entradas = await listarEntradas();

  return (
    <>
      <Hero titulo="Investigación" simbolo="∑" tono="azul">
        <p>Notas, avances y animaciones de mis proyectos de investigación.</p>
      </Hero>
      <div className="mx-auto max-w-3xl px-5 py-12">
        <ul className="space-y-8">
          {entradas.map(({ slug, metadata }) => (
            <li key={slug}>
              <Link href={`/investigacion/${slug}`} className="group block">
                <p className="text-xs uppercase tracking-wider text-texto-suave">
                  {formatearFecha(metadata.fecha)}
                  {metadata.borrador && <span className="ml-2 text-aviso">· borrador</span>}
                </p>
                <h2 className="mt-1 font-titulo text-3xl text-white underline decoration-azul/50 decoration-1 underline-offset-4 group-hover:decoration-azul">
                  {metadata.titulo}
                </h2>
                <p className="mt-2 text-texto-suave">{metadata.resumen}</p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
