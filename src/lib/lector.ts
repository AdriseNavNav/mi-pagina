"use client";

// Tema y tamaño de letra del lector. Se guardan en el navegador y se aplican en <html data-tema data-tam>.

import { useSyncExternalStore } from "react";

export type Tema = "claro" | "oscuro";
export const TAMANOS = ["minimo", "pequeno", "normal", "grande", "enorme", "maximo"] as const;
export type Tamano = (typeof TAMANOS)[number];

const oyentes = new Set<() => void>();
const suscribir = (o: () => void) => {
  oyentes.add(o);
  return () => oyentes.delete(o);
};
const datos = () => document.documentElement.dataset;

function poner(clave: "tema" | "tam", valor: string) {
  datos()[clave] = valor;
  try {
    localStorage.setItem(`lector-${clave}`, valor);
  } catch {}
  for (const o of oyentes) o();
}

export function useTema() {
  const tema = useSyncExternalStore<Tema | null>(suscribir, () => (datos().tema === "claro" ? "claro" : "oscuro"), () => null);
  return [tema, (t: Tema) => poner("tema", t)] as const;
}

export function useTamano() {
  const tam = useSyncExternalStore<Tamano>(
    suscribir,
    () => (TAMANOS.includes(datos().tam as Tamano) ? (datos().tam as Tamano) : "normal"),
    () => "normal",
  );
  return [tam, (t: Tamano) => poner("tam", t)] as const;
}
