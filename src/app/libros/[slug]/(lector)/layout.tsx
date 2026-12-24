import { notFound } from "next/navigation";
import "../../../lector.css";
import BarraLector from "@/components/libro/BarraLector";
import { ProveedorMacros } from "@/components/libro/Texto";
import { buscarLibro, libros } from "@/lib/libros";
import { hayFuentes } from "@/lib/zfc/fuentes";
import { indiceDe } from "@/lib/zfc/indice";

// Toda la página depende de la dirección: al navegar se espera a que llegue en vez de mostrar un hueco.
export const instant = false;

export function generateStaticParams() {
  return libros.map((l) => ({ slug: l.slug }));
}

export default async function Lector({ children, params }: LayoutProps<"/libros/[slug]">) {
  const { slug } = await params;
  const libro = buscarLibro(slug);
  if (!libro) notFound();
  if (!hayFuentes()) return children;
  const contenido = libro.contenido();

  return (
    <ProveedorMacros macros={contenido.macros}>
      <div className="lector lector-dos-columnas">
        <BarraLector ruta={`/libros/${slug}`} titulo={libro.titulo} indice={indiceDe(contenido)} />
        <div className="lector-pagina">{children}</div>
      </div>
    </ProveedorMacros>
  );
}
