import { carpetasDeResultados, leerResultado } from "@/lib/zfc/fuentes";

/** Lo que se escribe después de «define»: subset en «x subset y», tuple en «tuple(a, b)». */
function definido(resto: string) {
  const m = resto.match(/^([A-Za-z]\w*'*)\s*(\S*)/);
  if (!m) return undefined;
  return /^([({]|:=|<->|$)/.test(m[2]) ? m[1] : m[2];
}

// En qué carpeta se define cada símbolo y cada axioma de los .proof, para enlazarlos desde el código.
export async function GET() {
  const simbolos: Record<string, string> = {};
  for (const carpeta of carpetasDeResultados()) {
    const codigo = leerResultado(carpeta, "demostracion.proof") ?? "";
    for (const [, palabra, resto] of codigo.matchAll(/^(define|axiom)\s+(.*)$/gm)) {
      const nombre = palabra === "axiom" ? resto.match(/^\w+/)?.[0] : definido(resto);
      if (nombre) simbolos[nombre] = carpeta;
    }
  }
  return Response.json(simbolos);
}
