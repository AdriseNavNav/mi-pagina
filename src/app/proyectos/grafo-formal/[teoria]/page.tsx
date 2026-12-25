import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { preload } from "react-dom";
import "../../../lector.css";
import "./grafo.css";
import GrafoFormal from "@/components/grafo/GrafoFormal";
import { ProveedorMacros } from "@/components/libro/Texto";
import { RUTA } from "@/lib/grafo/teoria";
import { TEORIAS, teoriaDe } from "@/lib/grafo/teorias";

type Props = PageProps<"/proyectos/grafo-formal/[teoria]">;

export const ensureStatic = "navigation";
export const instant = false;

export function generateStaticParams() {
  return TEORIAS.map((t) => ({ teoria: t.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const fuente = teoriaDe((await params).teoria);
  if (!fuente) return {};
  return {
    title: `Grafo formal de las matemáticas · ${fuente.nombre}`,
    description: `Elige qué axiomas o teoremas aceptas y mira qué parte de las matemáticas se enciende. ${fuente.descripcion}`,
  };
}

export default async function PaginaGrafo({ params }: Props) {
  const fuente = teoriaDe((await params).teoria);
  if (!fuente?.hayFuentes()) notFound();
  // Los datos se piden a la vez que la página, sin esperar a que arranque.
  preload(`${RUTA}/${fuente.slug}/datos.json`, { as: "fetch", crossOrigin: "anonymous" });
  return (
    <ProveedorMacros macros={fuente.macros()}>
      <GrafoFormal key={fuente.slug} teoria={fuente.slug} />
    </ProveedorMacros>
  );
}
