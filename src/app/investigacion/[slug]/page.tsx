import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Hero from "@/components/Hero";
import { cargarEntrada, formatearFecha, slugsInvestigacion } from "@/lib/investigacion";

function esSlugValido(slug: string): slug is (typeof slugsInvestigacion)[number] {
  return (slugsInvestigacion as readonly string[]).includes(slug);
}

export function generateStaticParams() {
  return slugsInvestigacion.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/investigacion/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  if (!esSlugValido(slug)) return {};
  const { metadata } = await cargarEntrada(slug);
  return { title: metadata.titulo, description: metadata.resumen };
}

export default async function Entrada({ params }: PageProps<"/investigacion/[slug]">) {
  const { slug } = await params;
  if (!esSlugValido(slug)) notFound();

  const { Contenido, metadata } = await cargarEntrada(slug);

  return (
    <>
      <Hero titulo={metadata.titulo}>
        <p className="text-sm text-neutral-400">{formatearFecha(metadata.fecha)}</p>
      </Hero>
      <article className="prosa mx-auto max-w-3xl px-5 py-12">
        <Contenido />
        <p className="mt-12">
          <Link href="/investigacion">← Volver a Investigación</Link>
        </p>
      </article>
    </>
  );
}
