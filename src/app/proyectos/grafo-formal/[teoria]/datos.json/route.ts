import { construirGrafo } from "@/lib/grafo/datos";
import { TEORIAS, teoriaDe } from "@/lib/grafo/teorias";

export function generateStaticParams() {
  return TEORIAS.map((t) => ({ teoria: t.slug }));
}

/** Nodos, dependencias y posiciones de una teoría. Se calcula una vez, al construir la web. */
export async function GET(_: Request, { params }: RouteContext<"/proyectos/grafo-formal/[teoria]/datos.json">) {
  const fuente = teoriaDe((await params).teoria);
  if (!fuente?.hayFuentes()) return new Response("No existe.", { status: 404 });
  return Response.json(construirGrafo(fuente));
}
