import { construirGrafo } from "@/lib/grafo/datos";

/** Nodos, dependencias y posiciones del grafo. Se calcula una vez, al construir la web. */
export async function GET() {
  return Response.json(construirGrafo());
}
