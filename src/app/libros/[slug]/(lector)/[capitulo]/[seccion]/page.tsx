import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PaginaLectura } from "@/components/libro/PaginaLibro";
import { buscarLibro, libros } from "@/lib/libros";
import { textoPlano } from "@/lib/mate";
import { hayFuentes } from "@/lib/zfc/fuentes";
import { nombreTrozo } from "@/lib/zfc/indice";

type Props = PageProps<"/libros/[slug]/[capitulo]/[seccion]">;

export const ensureStatic = "navigation";
// Toda la página depende de la dirección: al navegar se espera a que llegue en vez de mostrar un hueco.
export const instant = false;

export function generateStaticParams() {
  return libros.flatMap((l) =>
    [...l.contenido().paginas.keys()]
      .map((id) => id.split("/"))
      .filter((p) => p.length === 2)
      .map(([capitulo, seccion]) => ({ slug: l.slug, capitulo, seccion })),
  );
}

async function cargar(params: Props["params"]) {
  const { slug, capitulo, seccion } = await params;
  const datos = buscarLibro(slug);
  if (!datos || !hayFuentes()) return null;
  const libro = datos.contenido();
  const pagina = libro.paginas.get(`${capitulo}/${seccion}`);
  return pagina ? { datos, libro, pagina } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await cargar(params);
  if (!c) return {};
  const { datos, libro, pagina } = c;
  const numero = pagina.numero ?? `Capítulo ${pagina.capitulo.split("-")[1]}.`;
  return { title: `${numero} ${textoPlano(pagina.titulo, libro.macros)}${nombreTrozo(pagina.trozo)} · ${datos.titulo}` };
}

export default async function Apartado({ params }: Props) {
  const c = await cargar(params);
  if (!c) notFound();
  return <PaginaLectura libro={c.libro} pagina={c.pagina} />;
}
