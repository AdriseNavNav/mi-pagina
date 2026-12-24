import { capitulosDelGrafo, enunciadosDe } from "@/lib/grafo/datos";
import { hayFuentes } from "@/lib/zfc/fuentes";

export function generateStaticParams() {
  return capitulosDelGrafo().map((capitulo) => ({ capitulo }));
}

/** Enunciados de un capítulo en los tres lenguajes. */
export async function GET(_: Request, { params }: RouteContext<"/proyectos/grafo-formal/enunciados/[capitulo]">) {
  const { capitulo } = await params;
  if (!hayFuentes() || !capitulosDelGrafo().includes(capitulo)) return new Response("No existe.", { status: 404 });
  return Response.json(enunciadosDe(capitulo));
}
