import { carpetasDeResultados, existeResultado, leerResultado, tamanoResultado } from "@/lib/zfc/fuentes";

// El archivo .proof de un resultado, tal como está en math/resultados/ZFC1.

export function generateStaticParams() {
  return carpetasDeResultados()
    .filter((carpeta) => tamanoResultado(carpeta, "demostracion.proof") > 0)
    .map((carpeta) => ({ carpeta }));
}

export async function GET(_: Request, { params }: RouteContext<"/math/proposition/[carpeta]/demostracion.proof">) {
  const { carpeta } = await params;
  const codigo = existeResultado(carpeta) ? leerResultado(carpeta, "demostracion.proof") : undefined;
  if (codigo === undefined) return new Response("No existe.", { status: 404 });
  return new Response(codigo, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
