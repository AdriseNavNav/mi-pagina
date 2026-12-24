"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { LENGUAJES, NOMBRES, type Lenguaje } from "@/lib/lenguaje";

type Props = {
  valor: Lenguaje;
  alElegir: (l: Lenguaje) => void;
  opciones?: readonly Lenguaje[];
  /** Por qué no se puede elegir alguna. */
  faltan?: Partial<Record<Lenguaje, string>>;
  nombre?: string;
  /** Si el botón lleva escrito su nombre, además del lenguaje. */
  rotulo?: boolean;
  /** A qué resultado se aplica, para lectores de pantalla: "Teorema 6.6". */
  de?: string;
};

/** Botón «Lenguaje» que abre las opciones: Natural, Fórmulas y Código. */
export default function MenuLenguaje({ valor, alElegir, opciones = LENGUAJES, faltan = {}, nombre = "Lenguaje", rotulo = true, de }: Props) {
  const [abierto, setAbierto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const id = useId();

  // Next conserva la página al salir de ella: que al volver no siga abierto.
  useLayoutEffect(() => () => setAbierto(false), []);

  useEffect(() => {
    if (!abierto) return;
    const elegido = raiz.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    elegido?.focus({ preventScroll: true });
    const fuera = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener("pointerdown", fuera);
    return () => document.removeEventListener("pointerdown", fuera);
  }, [abierto]);

  function cerrar() {
    setAbierto(false);
    raiz.current?.querySelector("button")?.focus({ preventScroll: true });
  }

  function teclas(e: React.KeyboardEvent) {
    if (!abierto) return;
    if (e.key === "Escape") cerrar();
    else if (e.key === "Tab") setAbierto(false);
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const botones = [...raiz.current!.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
      const i = botones.indexOf(document.activeElement as HTMLElement) + (e.key === "ArrowDown" ? 1 : -1);
      botones[(i + botones.length) % botones.length].focus();
    }
  }

  return (
    <div ref={raiz} className="menu-lenguaje" onKeyDown={teclas}>
      <button
        type="button"
        className="boton-lector"
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-controls={abierto ? id : undefined}
        title={rotulo ? undefined : nombre}
        aria-label={`${nombre}${de ? ` de ${de}` : ""}: ${NOMBRES[valor]}`}
        onClick={() => setAbierto((a) => !a)}
      >
        {rotulo && <span className="menu-lenguaje-rotulo">{nombre}</span>}
        <span className="menu-lenguaje-valor">{NOMBRES[valor]}</span>
        <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden>
          <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </button>
      {abierto && (
        <ul id={id} role="menu" aria-label={nombre} className="menu-lenguaje-opciones">
          {opciones.map((l) => (
            <li key={l} role="none">
              <button
                type="button"
                role="menuitemradio"
                aria-checked={valor === l}
                aria-disabled={l in faltan}
                tabIndex={-1}
                onClick={() => {
                  if (l in faltan) return;
                  alElegir(l);
                  cerrar();
                }}
              >
                <span>{NOMBRES[l]}</span>
                {faltan[l] && <small>{faltan[l]}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
