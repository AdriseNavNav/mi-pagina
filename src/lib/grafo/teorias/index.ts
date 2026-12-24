import type { FuenteTeoria } from "./fuente";
import { zfc } from "./zfc";

/** Teorías con grafo. Para añadir otra, escribe su FuenteTeoria, como la de zfc.ts, y ponla aquí. */
export const TEORIAS: FuenteTeoria[] = [zfc];

export const teoriaDe = (slug: string) => TEORIAS.find((t) => t.slug === slug);
