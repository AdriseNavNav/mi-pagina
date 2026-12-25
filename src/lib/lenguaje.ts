"use client";

// Lenguaje en que se muestra cada resultado: el que se eligió para él o, si no se eligió ninguno, el de por defecto.

import { useSyncExternalStore } from "react";

export const LENGUAJES = ["natural", "formulas", "codigo"] as const;
export type Lenguaje = (typeof LENGUAJES)[number];
export const NOMBRES: Record<Lenguaje, string> = { natural: "Natural", formulas: "Fórmulas", codigo: "Código" };

// En sessionStorage: se recuerda mientras dure la pestaña. Una pestaña nueva empieza en el lenguaje que
// pida su dirección (?lenguaje=codigo) o, si no pide ninguno, en natural.
const DEFECTO = "lector-lenguaje-defecto";
const PROPIOS = "lector-lenguaje-resultados";

const PARAMETRO = "lenguaje";
/** Dirección que se abre en un lenguaje dado. */
export const conLenguaje = (ruta: string, l: Lenguaje) => (l === "natural" ? ruta : `${ruta}?${PARAMETRO}=${l}`);

type Estado = { defecto: Lenguaje; propios: Record<string, Lenguaje> };
const INICIAL: Estado = { defecto: "natural", propios: {} };
let estado: Estado | undefined;
const oyentes = new Set<() => void>();

function leer(): Estado {
  if (estado) return estado;
  estado = INICIAL;
  try {
    const defecto = (sessionStorage.getItem(DEFECTO) ?? new URLSearchParams(location.search).get(PARAMETRO)) as Lenguaje;
    estado = {
      defecto: LENGUAJES.includes(defecto) ? defecto : "natural",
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
    sessionStorage.setItem(DEFECTO, nuevo.defecto);
    sessionStorage.setItem(PROPIOS, JSON.stringify(nuevo.propios));
  } catch {}
  for (const o of oyentes) o();
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

/** El lenguaje por defecto. Cambiarlo no toca los resultados que tienen uno elegido. */
export function useLenguajePorDefecto() {
  const defecto = useSyncExternalStore(suscribir, () => leer().defecto, () => INICIAL.defecto);
  return [defecto, (l: Lenguaje) => cambiar({ ...leer(), defecto: l })] as const;
}

/** El lenguaje de un resultado. Al elegir el de por defecto, vuelve a seguirlo. */
export function useLenguaje(carpeta: string) {
  const lenguaje = useSyncExternalStore(
    suscribir,
    () => leer().propios[carpeta] ?? leer().defecto,
    () => INICIAL.defecto,
  );
  const elegir = (l: Lenguaje) => {
    const { defecto, propios } = leer();
    const nuevos = { ...propios, [carpeta]: l };
    if (l === defecto) delete nuevos[carpeta];
    cambiar({ defecto, propios: nuevos });
  };
  return [lenguaje, elegir] as const;
}
