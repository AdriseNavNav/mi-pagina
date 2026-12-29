"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

/**
 * Los enlaces del libro como apuntadores: llevan a su destino sin recargar la página y se
 * recuerda de dónde se salió, para poder regresar paso a paso aunque se hayan seguido varios.
 * Un enlace a la misma página solo lleva a su posición, y cada resultado está una sola vez en el camino.
 *
 * Cuentan como apuntadores los enlaces dentro de un elemento con data-apuntadores="nombre de la página".
 */

type Salida = {
  url: string;
  /** Elemento con id que contiene el enlace, qué enlace suyo es y a qué altura de la ventana estaba. */
  id?: string;
  enlace: number;
  alto: number;
  titulo: string;
  /** Entrada del historial del navegador, si se puede volver a ella directamente. */
  clave?: string;
};

type Navegacion = { currentEntry?: { key: string }; entries(): { key: string }[]; traverseTo(clave: string): { finished?: Promise<unknown> } };
const navegacion = () => (window as unknown as { navigation?: Navegacion }).navigation;

const CLAVE = "lector-camino";
const MAXIMO = 50;
const VACIO: Salida[] = [];
let camino: Salida[] | undefined;
const oyentes = new Set<() => void>();
/** Saltos dentro de una página, por entrada del historial: no están en el camino, solo los usa «atrás» del navegador. */
const saltos = new Map<string, Salida>();

function leer(): Salida[] {
  if (!camino) {
    try {
      camino = JSON.parse(sessionStorage.getItem(CLAVE) ?? "[]") as Salida[];
    } catch {
      camino = VACIO;
    }
  }
  return camino;
}

function guardar(nuevo: Salida[]) {
  camino = nuevo.slice(-MAXIMO);
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify(camino));
  } catch {}
  for (const o of oyentes) o();
}

const suscribir = (o: () => void) => {
  oyentes.add(o);
  return () => oyentes.delete(o);
};

const aqui = () => location.pathname + location.search;
/** Next guarda ocultas las páginas anteriores: solo vale lo que se ve. */
const aLaVista = (el: Element | null | undefined): el is HTMLElement => el instanceof HTMLElement && el.getClientRects().length > 0;
const porId = (id: string) => [...document.querySelectorAll(`[id="${CSS.escape(id)}"]`)].find(aLaVista);
const region = () => [...document.querySelectorAll("[data-apuntadores]")].find(aLaVista);

let cancelar: (() => void) | undefined;

/**
 * Espera a que `buscar` encuentre su elemento y lo deja a `alto` píxeles del borde de la ventana.
 * Lo sostiene ahí un momento, porque las fórmulas de alrededor se componen después y mueven el texto.
 */
function colocar(buscar: () => HTMLElement | undefined, alto: number | undefined, clase: string) {
  cancelar?.();
  const inicio = performance.now();
  let encontrado: number | undefined;
  let marca = 0;
  const parar = () => {
    cancelAnimationFrame(marca);
    for (const e of ["wheel", "touchstart", "keydown", "pointerdown"]) removeEventListener(e, parar);
    cancelar = undefined;
  };
  const paso = (ahora: number) => {
    const el = buscar();
    if (el) {
      if (encontrado === undefined) {
        encontrado = ahora;
        el.classList.remove(clase);
        void el.offsetWidth; // para repetir la animación si ya la tenía
        el.classList.add(clase);
        setTimeout(() => el.classList.remove(clase), 2600);
      }
      const deseado = alto ?? parseFloat(getComputedStyle(el).scrollMarginTop);
      const diferencia = el.getBoundingClientRect().top - deseado;
      if (Math.abs(diferencia) > 1) scrollBy({ top: diferencia, behavior: "instant" });
    }
    if (ahora - (encontrado ?? inicio) > (encontrado === undefined ? 8000 : 900)) return parar();
    marca = requestAnimationFrame(paso);
  };
  for (const e of ["wheel", "touchstart", "keydown", "pointerdown"]) addEventListener(e, parar, { passive: true });
  cancelar = parar;
  marca = requestAnimationFrame(paso);
}

const irAlAncla = (url: URL) =>
  colocar(() => (location.pathname === url.pathname ? porId(decodeURIComponent(url.hash.slice(1))) : undefined), undefined, "destino");

const volverA = (s: Salida) =>
  colocar(
    () => {
      if (aqui() !== s.url) return undefined;
      const marco = s.id ? porId(s.id) : region();
      const enlace = marco?.querySelectorAll("a")[s.enlace];
      return aLaVista(enlace) ? enlace : aLaVista(marco) ? marco : undefined;
    },
    s.alto,
    "origen",
  );

export default function Apuntadores() {
  const router = useRouter();
  const pila = useSyncExternalStore(suscribir, leer, () => VACIO);

  useEffect(() => {
    const enlaceDe = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
      const a = (e.target as Element).closest?.("a");
      if (!a || a.target || a.hasAttribute("download") || a.origin !== location.origin) return null;
      return a;
    };
    // Antes de que nadie más atienda el clic: apuntar de dónde se sale.
    const alSalir = (e: MouseEvent) => {
      const a = enlaceDe(e);
      const pagina = a?.closest<HTMLElement>("[data-apuntadores]");
      if (!a || !pagina) return;
      const marco = a.closest<HTMLElement>("[id]") ?? pagina;
      const salida: Salida = {
        url: aqui(),
        id: marco.id || undefined,
        enlace: [...marco.querySelectorAll("a")].indexOf(a),
        alto: a.getBoundingClientRect().top,
        titulo: a.closest<HTMLElement>("[data-origen]")?.dataset.origen ?? pagina.dataset.apuntadores ?? "",
        clave: navegacion()?.currentEntry?.key,
      };
      if (a.pathname + a.search === salida.url) {
        if (salida.clave) saltos.set(salida.clave, salida);
        return;
      }
      guardar([...leer().filter((s) => s.url !== salida.url || s.titulo !== salida.titulo), salida]);
    };
    const alSeguir = (e: MouseEvent) => {
      const a = enlaceDe(e);
      if (!a) return;
      const url = new URL(a.href);
      // Los de <Link> ya los atendió Next.
      if (!e.defaultPrevented) {
        if (!a.closest("[data-apuntadores]")) return;
        e.preventDefault();
        router.push(url.pathname + url.search + url.hash);
      }
      if (url.hash) irAlAncla(url);
    };
    // El botón «atrás» del navegador también regresa: se quita del camino.
    const alRetroceder = () => {
      const pila = leer();
      const clave = navegacion()?.currentEntry?.key;
      const i = pila.findLastIndex((s, k) => (s.clave ? s.clave === clave : k === pila.length - 1 && s.url === aqui()));
      if (i < 0) {
        const salto = clave && saltos.get(clave);
        if (salto) volverA(salto);
        return;
      }
      guardar(pila.slice(0, i));
      volverA(pila[i]);
    };
    // Si se regresó cargando la página de nuevo, o el navegador la tenía guardada entera, no hay popstate.
    const alMostrar = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      camino = undefined;
      for (const o of oyentes) o();
      alRetroceder();
    };
    if (location.hash) irAlAncla(new URL(location.href));
    alRetroceder();
    document.addEventListener("click", alSalir, true);
    document.addEventListener("click", alSeguir);
    addEventListener("popstate", alRetroceder);
    addEventListener("pageshow", alMostrar);
    return () => {
      document.removeEventListener("click", alSalir, true);
      document.removeEventListener("click", alSeguir);
      removeEventListener("popstate", alRetroceder);
      removeEventListener("pageshow", alMostrar);
    };
  }, [router]);

  const ultima = pila.at(-1);
  if (!ultima) return null;

  function regresar() {
    if (!ultima) return;
    const nav = navegacion();
    // Si ya se está en esa página, basta con ir a la posición.
    if (ultima.url !== aqui() && ultima.clave && nav?.entries().some((e) => e.key === ultima.clave)) {
      nav.traverseTo(ultima.clave); // popstate hace lo demás
      return;
    }
    guardar(leer().slice(0, -1));
    if (ultima.url !== aqui()) router.push(ultima.url, { scroll: false });
    volverA(ultima);
  }

  return (
    <div className="regreso" role="navigation" aria-label="Regresar por los enlaces seguidos">
      <button type="button" className="regreso-boton" onClick={regresar}>
        <span aria-hidden>←</span>
        <span>
          Regresar a <strong>{ultima.titulo}</strong>
        </span>
        {pila.length > 1 && <span className="regreso-cuenta">{pila.length}</span>}
      </button>
      <button type="button" className="regreso-cerrar" onClick={() => guardar(VACIO)} aria-label="Olvidar el camino recorrido">
        ×
      </button>
    </div>
  );
}
