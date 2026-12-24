"use client";

// Lenguaje en que se muestra cada resultado: uno para toda la página y, si se quiere, otro para un resultado.

import { useSyncExternalStore } from "react";

export const LENGUAJES = ["natural", "formulas", "codigo"] as const;
export type Lenguaje = (typeof LENGUAJES)[number];
export const NOMBRES: Record<Lenguaje, string> = { natural: "Natural", formulas: "Fórmulas", codigo: "Código" };

const GENERAL = "lector-lenguaje"; // localStorage: se recuerda siempre
const PROPIOS = "lector-lenguaje-resultados"; // sessionStorage: mientras dure la pestaña

type Estado = { general: Lenguaje; propios: Record<string, Lenguaje> };
const INICIAL: Estado = { general: "natural", propios: {} };
let estado: Estado | undefined;
const oyentes = new Set<() => void>();

function leer(): Estado {
  if (estado) return estado;
  estado = INICIAL;
  try {
    const general = localStorage.getItem(GENERAL) as Lenguaje;
    estado = {
      general: LENGUAJES.includes(general) ? general : "natural",
      propios: JSON.parse(sessionStorage.getItem(PROPIOS) ?? "{}"),
    };
  } catch {
    // Sin almacenamiento disponible: no se recuerda.
  }
  return estado;
}

function cambiar(nuevo: Estado) {
  estado = nuevo;
  try {
    localStorage.setItem(GENERAL, nuevo.general);
    sessionStorage.setItem(PROPIOS, JSON.stringify(nuevo.propios));
  } catch {}
  for (const o of oyentes) o();
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

export function useLenguajeGeneral() {
  const general = useSyncExternalStore(suscribir, () => leer().general, () => INICIAL.general);
  // Al cambiar el de toda la página se olvidan los de cada resultado.
  return [general, (l: Lenguaje) => cambiar({ general: l, propios: {} })] as const;
}

export function useLenguaje(carpeta: string) {
  const lenguaje = useSyncExternalStore(
    suscribir,
    () => leer().propios[carpeta] ?? leer().general,
    () => INICIAL.general,
  );
  return [lenguaje, (l: Lenguaje) => cambiar({ ...leer(), propios: { ...leer().propios, [carpeta]: l } })] as const;
}
