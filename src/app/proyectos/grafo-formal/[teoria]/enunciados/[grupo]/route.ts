import { TEORIAS, teoriaDe } from "@/lib/grafo/teorias";

export function generateStaticParams() {
  return TEORIAS.flatMap((t) => t.grupos().map((g) => ({ teoria: t.slug, grupo: g.slug })));
}

/** Enunciados de un grupo en los tres lenguajes. Se piden al abrir su primer nodo. */
export async function GET(_: Request, { params }: RouteContext<"/proyectos/grafo-formal/[teoria]/enunciados/[grupo]">) {
  const { teoria, grupo } = await params;
  const fuente = teoriaDe(teoria);
  if (!fuente?.hayFuentes() || !fuente.grupos().some((g) => g.slug === grupo)) return new Response("No existe.", { status: 404 });
  return Response.json(fuente.enunciados(grupo));
}
