"use client";

import { useLenguajePorDefecto } from "@/lib/lenguaje";
import { TAMANOS, useTamano, useTema } from "@/lib/lector";
import MenuLenguaje from "./MenuLenguaje";

/** Botones del lector: tamaño de letra, tema claro u oscuro y lenguaje por defecto. */
export default function BotonesLector({ conLenguaje = true }: { conLenguaje?: boolean }) {
  const [tema, setTema] = useTema();
  const [tam, setTam] = useTamano();
  const [lenguaje, setLenguaje] = useLenguajePorDefecto();
  const i = TAMANOS.indexOf(tam);
  const otro = tema === "claro" ? "oscuro" : "claro";

  return (
    <div className="flex items-center gap-2" role="toolbar" aria-label="Opciones de lectura">
      {conLenguaje && <MenuLenguaje nombre="Lenguaje por defecto" rotulo={false} valor={lenguaje} alElegir={setLenguaje} />}
      <button type="button" className="boton-lector" onClick={() => setTam(TAMANOS[i - 1])} disabled={i === 0} aria-label="Letra más pequeña">
        A−
      </button>
      <button type="button" className="boton-lector" onClick={() => setTam(TAMANOS[i + 1])} disabled={i === TAMANOS.length - 1} aria-label="Letra más grande">
        A+
      </button>
      <button type="button" className="boton-lector boton-tema" onClick={() => setTema(otro)} aria-label={`Cambiar a tema ${otro}`} title={`Tema ${otro}`}>
        <span aria-hidden />
      </button>
    </div>
  );
}
