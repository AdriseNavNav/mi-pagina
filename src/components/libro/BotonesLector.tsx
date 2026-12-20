"use client";

import { useEffect, useState } from "react";

type Tema = "claro" | "oscuro";
const TAMANOS = ["pequeno", "normal", "grande", "enorme"] as const;

function lector() {
  return document.getElementById("lector-libro");
}

/** Botones del lector: tema claro/oscuro y tamaño de letra. Se guardan en el navegador. */
export default function BotonesLector() {
  const [tema, setTema] = useState<Tema | null>(null);
  const [tam, setTam] = useState<number>(1);

  useEffect(() => {
    // El script inicial ya aplicó la preferencia al cargar la página; esto cubre la navegación
    // dentro del sitio (donde ese script no vuelve a correr) y sincroniza los botones.
    const el = lector();
    if (!el) return;
    let t = el.dataset.tema as Tema | undefined;
    if (t !== "claro" && t !== "oscuro") {
      const guardado = localStorage.getItem("lector-tema");
      t = guardado === "claro" || guardado === "oscuro" ? guardado : matchMedia("(prefers-color-scheme: light)").matches ? "claro" : "oscuro";
      el.dataset.tema = t;
    }
    const s = el.dataset.tam ?? localStorage.getItem("lector-tam") ?? "normal";
    const i = Math.max(0, TAMANOS.indexOf(s as (typeof TAMANOS)[number]));
    el.dataset.tam = TAMANOS[i];
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTema(t);
    setTam(i);
  }, []);

  function cambiarTema() {
    const nuevo: Tema = tema === "claro" ? "oscuro" : "claro";
    setTema(nuevo);
    const el = lector();
    if (el) el.dataset.tema = nuevo;
    localStorage.setItem("lector-tema", nuevo);
  }

  function cambiarTam(delta: number) {
    const i = Math.min(TAMANOS.length - 1, Math.max(0, tam + delta));
    setTam(i);
    const el = lector();
    if (el) el.dataset.tam = TAMANOS[i];
    localStorage.setItem("lector-tam", TAMANOS[i]);
  }

  const boton =
    "flex h-9 min-w-9 items-center justify-center rounded-md border border-[var(--l-borde)] px-2 text-sm transition-colors hover:border-[var(--l-acento)] hover:text-[var(--l-acento)] disabled:opacity-40";

  return (
    <div className="flex items-center gap-2" role="toolbar" aria-label="Opciones de lectura">
      <button type="button" className={boton} onClick={() => cambiarTam(-1)} disabled={tam === 0} aria-label="Letra más pequeña">
        A−
      </button>
      <button
        type="button"
        className={boton}
        onClick={() => cambiarTam(1)}
        disabled={tam === TAMANOS.length - 1}
        aria-label="Letra más grande"
      >
        A+
      </button>
      <button
        type="button"
        className={boton}
        onClick={cambiarTema}
        aria-label={tema === "claro" ? "Cambiar a tema oscuro" : "Cambiar a tema claro"}
        title={tema === "claro" ? "Tema oscuro" : "Tema claro"}
      >
        {tema === "claro" ? "☾ Oscuro" : "☀ Claro"}
      </button>
    </div>
  );
}
