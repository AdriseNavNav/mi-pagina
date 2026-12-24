"use client";

import { useState } from "react";
import { guardar } from "@/lib/descargar";
import { componerDentro, useMacros } from "./Texto";

/** Botón pequeño que descarga como imagen SVG la caja que lo contiene (el elemento con data-caja). */
export default function DescargarCaja({ nombre, archivo }: { nombre: string; archivo: string }) {
  const macros = useMacros();
  const [estado, setEstado] = useState<"listo" | "ocupado" | "fallo">("listo");

  async function descargar(e: React.MouseEvent<HTMLButtonElement>) {
    const caja = e.currentTarget.closest<HTMLElement>("[data-caja]")!;
    setEstado("ocupado");
    componerDentro(caja, macros); // lo que aún quedaba lejos de verse
    try {
      const { cajaSvg } = await import("@/lib/caja-svg");
      guardar(new Blob([await cajaSvg(caja, nombre)], { type: "image/svg+xml" }), `${archivo}.svg`);
      setEstado("listo");
    } catch (error) {
      console.error(error);
      setEstado("fallo");
    }
  }

  return (
    <button type="button" className="descargar-caja" onClick={descargar} disabled={estado === "ocupado"} title="Descargar como imagen SVG" aria-label={`Descargar ${nombre} como imagen SVG`}>
      {estado === "fallo" && <span role="alert">No se pudo descargar</span>}
      <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M8 2v8M4.8 7L8 10.2 11.2 7M2.5 11.5v2h11v-2" />
      </svg>
    </button>
  );
}
