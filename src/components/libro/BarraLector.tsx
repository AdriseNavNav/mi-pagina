"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { GrupoIndice } from "@/lib/zfc/indice";
import BotonesLector from "./BotonesLector";
import IndiceLateral from "./IndiceLateral";

/** Índice lateral y barra de herramientas del lector. En pantallas estrechas, el índice se abre con un botón. */
export default function BarraLector({ ruta, titulo, indice }: { ruta: string; titulo: string; indice: GrupoIndice[] }) {
  const [abierto, setAbierto] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    // El índice está fijo a la izquierda: el pie de página del sitio le deja su lugar (lector.css).
    document.body.dataset.indice = "";
    return () => {
      delete document.body.dataset.indice;
      setAbierto(false);
    };
  }, []);
  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setAbierto(false);
      boton.current?.focus();
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [abierto]);

  return (
    <>
      <aside id="indice-lector" className="lector-lateral" data-abierto={abierto || undefined}>
        <Link href={ruta} className="lector-libro">
          {titulo}
        </Link>
        <IndiceLateral ruta={ruta} indice={indice} alElegir={() => setAbierto(false)} />
      </aside>
      {abierto && <div className="lector-velo" onClick={() => setAbierto(false)} />}
      <div className="lector-barra">
        <button ref={boton} type="button" className="boton-lector lector-abrir" aria-expanded={abierto} aria-controls="indice-lector" onClick={() => setAbierto((a) => !a)}>
          Índice
        </button>
        <BotonesLector />
      </div>
    </>
  );
}
