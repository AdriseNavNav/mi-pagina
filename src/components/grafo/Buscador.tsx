"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Grafo, Nodo } from "@/lib/grafo/teoria";

const MAXIMO = 12;
const simple = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

type Props = { grafo: Grafo; estado: Uint8Array; alElegir: (nodo: number) => void };

/** Busca por nombre («Cantor»), por número («teorema 6.6») o por el nombre de la carpeta. */
export default function Buscador({ grafo, estado, alElegir }: Props) {
  const [texto, setTexto] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const campo = useRef<HTMLInputElement>(null);

  const indice = useMemo(
    () => grafo.nodos.map((n) => ({ nombre: simple(`${n.nombre ?? ""} ${n.sigla ?? ""}`), todo: simple(`${n.nombre ?? ""} ${n.sigla ?? ""} ${n.rotulo} ${n.carpeta.replace(/-/g, " ")}`) })),
    [grafo],
  );
  const hallados = useMemo(() => {
    const palabras = simple(texto).split(/\s+/).filter(Boolean);
    if (palabras.length === 0) return [];
    const puntos = (i: number) =>
      palabras.reduce((s, p) => s + (indice[i].nombre.includes(p) ? 1000 : 0) + (` ${indice[i].todo} `.includes(` ${p} `) ? 500 : 0), 0) + Math.min(400, grafo.nodos[i].peso) + (grafo.nodos[i].clase === "axioma" ? 600 : 0);
    return indice
      .flatMap((e, i) => (palabras.every((p) => e.todo.includes(p)) ? [i] : []))
      .sort((a, b) => puntos(b) - puntos(a))
      .slice(0, MAXIMO);
  }, [texto, indice, grafo]);

  useEffect(() => {
    const atajo = (e: KeyboardEvent) => {
      if (e.key !== "/" || (e.target as HTMLElement).closest("input, textarea")) return;
      e.preventDefault();
      campo.current?.focus();
    };
    document.addEventListener("keydown", atajo);
    return () => document.removeEventListener("keydown", atajo);
  }, []);

  function ir(i: number) {
    alElegir(i);
    setTexto("");
    setAbierto(false);
    campo.current?.blur();
  }

  const visible = abierto && texto.trim() !== "";
  return (
    <div className="grafo-buscador">
      <input
        ref={campo}
        type="search"
        role="combobox"
        aria-expanded={visible}
        aria-controls="grafo-hallados"
        aria-activedescendant={visible && hallados[activo] !== undefined ? `hallado-${hallados[activo]}` : undefined}
        aria-label="Buscar un enunciado"
        placeholder="Buscar: Cantor, Zorn, 11.40…"
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setActivo(0);
          setAbierto(true);
        }}
        onFocus={() => setAbierto(true)}
        onBlur={() => setAbierto(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") campo.current?.blur();
          else if (e.key === "Enter" && hallados[activo] !== undefined) ir(hallados[activo]);
          else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && hallados.length > 0) {
            e.preventDefault();
            setActivo((activo + (e.key === "ArrowDown" ? 1 : -1) + hallados.length) % hallados.length);
          }
        }}
      />
      {visible && (
        <ul id="grafo-hallados" role="listbox" aria-label="Enunciados hallados">
          {hallados.map((i, k) => {
            const n = grafo.nodos[i];
            return (
              // Con mousedown, para que el campo no se cierre antes de elegir.
              <li key={i} id={`hallado-${i}`} role="option" aria-selected={k === activo} data-estado={estado[i]} onMouseDown={(e) => { e.preventDefault(); ir(i); }}>
                <span>{n.nombre ?? n.rotulo}</span>
                <small>{detalle(n)}</small>
              </li>
            );
          })}
          {hallados.length === 0 && <li className="grafo-nada">No hay ningún enunciado con ese nombre.</li>}
        </ul>
      )}
    </div>
  );
}

/** Lo que acompaña al nombre. Los que no tienen nombre propio se reconocen por el de su carpeta: «omega-doble». */
export function detalle(n: Nodo) {
  return n.sigla ?? (n.nombre ? n.rotulo : n.carpeta.replace(/^[a-z]+-/, ""));
}
