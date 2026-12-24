"use client";

import { useState } from "react";
import { guardar } from "@/lib/descargar";

/**
 * Enlace que descarga el .proof completo. Está en el repositorio, y un enlace normal a otro
 * sitio solo lo abriría: por eso se pide desde aquí y se guarda.
 */
export default function DescargarProof({ ruta, children }: { ruta: string; children: string }) {
  const [bajando, setBajando] = useState(false);

  async function descargar(e: React.MouseEvent) {
    e.preventDefault();
    if (bajando) return;
    setBajando(true);
    try {
      const r = await fetch(ruta);
      if (!r.ok) throw new Error(String(r.status));
      guardar(await r.blob(), ruta.split("/").at(-1)!);
    } catch {
      location.assign(ruta); // al menos se abre
    } finally {
      setBajando(false);
    }
  }

  return (
    <a href={ruta} onClick={descargar} aria-busy={bajando}>
      {bajando ? "descargando…" : children}
    </a>
  );
}
