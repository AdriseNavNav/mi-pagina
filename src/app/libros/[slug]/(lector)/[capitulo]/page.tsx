import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PaginaLectura, PaginaParte } from "@/components/libro/PaginaLibro";
import { buscarLibro, libros } from "@/lib/libros";
import { textoPlano } from "@/lib/mate";
import { hayFuentes } from "@/lib/zfc/fuentes";

type Props = PageProps<"/libros/[slug]/[capitulo]">;

// Todo el libro queda listo al construir la web.
export const ensureStatic = "navigation";
// Toda la página depende de la dirección: al navegar se espera a que llegue en vez de mostrar un hueco.
export const instant = false;

export function generateStaticParams() {
  return libros.flatMap((l) => {
    const libro = l.contenido();
    return [...libro.capitulos.keys(), ...libro.partes.map((p) => p.slug)].map((capitulo) => ({ slug: l.slug, capitulo }));
  });
}

async function cargar(params: Props["params"]) {
  const { slug, capitulo } = await params;
  const datos = buscarLibro(slug);
  if (!datos || !hayFuentes()) return null;
  const libro = datos.contenido();
  const pagina = libro.paginas.get(capitulo);
  const parte = libro.partes.find((p) => p.slug === capitulo);
  return pagina || parte ? { datos, libro, pagina, parte } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await cargar(params);
  if (!c) return {};
  const { datos, libro, pagina, parte } = c;
  const lugar = parte ? `Parte ${parte.numero}. ` : pagina?.numero ? `${/^\d/.test(pagina.numero) ? "Capítulo" : "Apéndice"} ${pagina.numero}. ` : "";
  return { title: `${lugar}${textoPlano((parte ?? pagina)!.titulo, libro.macros)} · ${datos.titulo}` };
}

export default async function Capitulo({ params }: Props) {
  const c = await cargar(params);
  if (!c) notFound();
  if (c.parte) return <PaginaParte libro={c.libro} parte={c.parte} />;
  return <PaginaLectura libro={c.libro} pagina={c.pagina!} />;
}
