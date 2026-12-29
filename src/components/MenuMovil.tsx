"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { navegacion } from "@/lib/site";

/** Menú de pantallas angostas. Se abre sin JavaScript; se cierra al elegir, al tocar fuera o con Escape. */
export default function MenuMovil() {
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const cerrar = () => {
      if (menu.current) menu.current.open = false;
    };
    const alTocar = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) cerrar();
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !menu.current?.open) return;
      cerrar();
      menu.current.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", alTocar);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", alTocar);
      document.removeEventListener("keydown", tecla);
    };
  }, []);

  return (
    <details ref={menu} className="relative md:hidden">
      <summary className="cursor-pointer list-none rounded px-2 py-1 text-2xl leading-none text-white" aria-label="Menú">
        ☰
      </summary>
      <ul className="absolute right-0 mt-2 w-52 rounded-lg border border-white/10 bg-muro p-2 shadow-xl">
        {navegacion.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={() => {
                if (menu.current) menu.current.open = false;
              }}
              className="block rounded px-3 py-2 text-sm text-texto-suave hover:bg-white/5 hover:text-texto"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
