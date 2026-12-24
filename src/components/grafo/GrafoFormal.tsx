"use client";

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { ACEPTADO, CONTRADICCION, DEMOSTRADO, NEGADO, Teoria, type Eleccion, type Grafo } from "@/lib/grafo/teoria";
import Buscador from "./Buscador";
import { Cielo } from "./cielo";
import Panel from "./Panel";

const RUTA = "/proyectos/grafo-formal";
const cifra = (n: number) => n.toLocaleString("es-MX");

/** Las dos teorías del libro. En ZF falta el axioma de elección. */
const axiomasDe = (g: Grafo, sin: string[] = []) => g.nodos.flatMap((n, i) => (n.sigla && !sin.includes(n.sigla) ? [i] : []));
const aceptar = (nodos: number[]): Eleccion => new Map(nodos.map((i) => [i, true]));

export default function GrafoFormal() {
  const [grafo, setGrafo] = useState<Grafo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  const pedir = useCallback(() => {
    fetch(`${RUTA}/datos.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return r.json();
      })
      .then(setGrafo, () => setError("No se pudo cargar el grafo."));
  }, []);
  useEffect(pedir, [pedir]);

  return (
    <div className="grafo">
      <div className="grafo-titulo">
        <h1>Grafo formal de las matemáticas</h1>
        {grafo && (
          <p>
            {cifra(grafo.nodos.length)} enunciados y {cifra(grafo.dependencias)} dependencias
          </p>
        )}
      </div>
      {error ? (
        <p className="grafo-espera" role="alert">
          {error}{" "}
          <button type="button" className="enlace" onClick={() => { setError(null); pedir(); }}>
            Volver a intentar
          </button>
        </p>
      ) : grafo ? (
        <Escena key={intento} grafo={grafo} alFallar={setError} alRecuperar={() => setIntento((n) => n + 1)} />
      ) : (
        <p className="grafo-espera">Encendiendo el cielo…</p>
      )}
    </div>
  );
}

function Escena({ grafo, alFallar, alRecuperar }: { grafo: Grafo; alFallar: (e: string) => void; alRecuperar: () => void }) {
  const teoria = useMemo(() => new Teoria(grafo), [grafo]);
  const [eleccion, setEleccion] = useState<Eleccion>(() => aceptar(axiomasDe(grafo)));
  const [elegido, setElegido] = useState(() => {
    const carpeta = decodeURIComponent(location.hash.slice(1));
    return carpeta ? grafo.nodos.findIndex((n) => n.carpeta === carpeta) : -1;
  });
  const [ayuda, setAyuda] = useState(false);
  const deduccion = useMemo(() => teoria.deducir(eleccion), [teoria, eleccion]);

  const raiz = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const nombres = useRef<HTMLCanvasElement>(null);
  const mariposa = useRef<HTMLSpanElement>(null);
  const muro = useRef<HTMLDivElement>(null);
  const cielo = useRef<Cielo>(null);
  const recuperar = useEffectEvent(alRecuperar);

  useEffect(() => {
    try {
      cielo.current = new Cielo(lienzo.current!, nombres.current!, grafo, {
        alElegir: (i) => {
          setElegido(i);
          setAyuda(false);
        },
        alMover: (x, y, zoom) => {
          if (mariposa.current) mariposa.current.style.translate = `${x + 11 + zoom * 3}px ${y - 15 - zoom * 3}px`;
        },
        alRecuperar: () => recuperar(),
      });
    } catch (e) {
      console.error(e);
      alFallar("Este navegador no puede dibujar el grafo: necesita WebGL 2.");
    }
    return () => {
      cielo.current?.cerrar();
      cielo.current = null;
    };
  }, [grafo, alFallar]);

  useEffect(() => cielo.current?.ponerDeduccion(deduccion), [deduccion]);

  // El hueco que dejan el panel y la barra, para que lo elegido quede centrado en lo que se ve.
  useEffect(() => {
    const angosto = matchMedia("(max-width: 48rem)").matches;
    const alto = raiz.current!.clientHeight;
    const abierto = elegido >= 0;
    cielo.current?.ponerMargen({
      arriba: abierto && angosto ? 64 : angosto ? 118 : 24,
      izquierda: 12,
      derecha: abierto && !angosto ? 440 : 12,
      abajo: abierto && angosto ? alto * 0.56 : angosto ? 104 : 70,
    });
    if (abierto) cielo.current?.volarA(elegido);
    else cielo.current?.encuadrar();
    history.replaceState(history.state, "", abierto ? `#${grafo.nodos[elegido].carpeta}` : location.pathname);
  }, [elegido, grafo]);

  useEffect(() => {
    if (elegido < 0) return cielo.current?.enfocar(-1, new Set(), new Set(), []);
    cielo.current?.enfocar(elegido, teoria.raices(elegido, deduccion), teoria.ramas(elegido), [...grafo.requiere[elegido], ...teoria.usan(elegido)]);
  }, [elegido, deduccion, teoria, grafo]);

  useEffect(() => {
    const teclas = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !(e.target as HTMLElement).closest("input")) setElegido(-1);
    };
    document.addEventListener("keydown", teclas);
    return () => document.removeEventListener("keydown", teclas);
  }, []);

  /** Acepta (true), niega (false) o deja sin decidir (undefined). */
  const decidir = (nodos: number[], valor: boolean | undefined) => {
    const nueva = new Map(eleccion);
    for (const i of nodos) {
      if (valor === undefined) nueva.delete(i);
      else nueva.set(i, valor);
    }
    setEleccion(nueva);
  };

  const hayContradiccion = deduccion.contradicciones.length > 0;
  const culpables = useMemo(() => (hayContradiccion ? teoria.culpables(eleccion) : []), [hayContradiccion, teoria, eleccion]);
  const nombre = (i: number) => grafo.nodos[i].sigla ?? grafo.nodos[i].nombre ?? grafo.nodos[i].rotulo;
  const axiomas = axiomasDe(grafo);
  const otros = [...eleccion.keys()].filter((i) => !grafo.nodos[i].sigla);

  return (
    <div
      ref={raiz}
      className="grafo-escena"
      data-abierto={elegido >= 0 || undefined}
      onPointerMove={(e) => {
        if (e.pointerType === "touch" || !muro.current) return;
        const r = raiz.current!.getBoundingClientRect();
        muro.current.style.setProperty("--x", `${e.clientX - r.left}px`);
        muro.current.style.setProperty("--y", `${e.clientY - r.top}px`);
      }}
    >
      <div ref={muro} className="grafo-muro" aria-hidden />
      <canvas ref={lienzo} className="grafo-lienzo" tabIndex={0} role="application" aria-label="Grafo de dependencias. Flechas para moverse, más y menos para acercarse, 0 para verlo entero. Para elegir un enunciado, usa el buscador." />
      <canvas ref={nombres} className="grafo-nombres" aria-hidden />
      {elegido >= 0 && deduccion.estado[elegido] === DEMOSTRADO && (
        <span ref={mariposa} className="grafo-mariposa" aria-hidden>
          <span className="ala ala-izquierda" />
          <span className="ala ala-derecha" />
        </span>
      )}

      <div className="grafo-esquina">
        <Buscador grafo={grafo} estado={deduccion.estado} alElegir={setElegido} />
        <button type="button" className="grafo-boton" aria-expanded={ayuda} aria-label="Cómo se lee" onClick={() => setAyuda(!ayuda)}>
          ?
        </button>
        {ayuda && <Ayuda />}
      </div>

      <div className="grafo-zoom">
        <button type="button" className="grafo-boton" aria-label="Acercar" onClick={() => cielo.current?.acercar(1.6)}>+</button>
        <button type="button" className="grafo-boton" aria-label="Alejar" onClick={() => cielo.current?.acercar(1 / 1.6)}>−</button>
        <button type="button" className="grafo-boton" aria-label="Ver todo" title="Ver todo" onClick={() => cielo.current?.encuadrar()}>
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
        </button>
      </div>

      <div className="grafo-pie">
        {hayContradiccion && (
          <div className="grafo-contradiccion" role="alert">
            <p>
              <strong>Contradicción.</strong> Niegas {lista(deduccion.contradicciones.slice(0, 3).map(nombre))}, pero se demuestra con lo que aceptas.
            </p>
            {culpables.length > 0 && (
              <p className="grafo-salidas">
                Deja sin decidir:{" "}
                {culpables.map((i) => (
                  <button key={i} type="button" onClick={() => decidir([i], undefined)}>
                    {eleccion.get(i) ? "" : "¬"}
                    {nombre(i)}
                  </button>
                ))}
              </p>
            )}
          </div>
        )}
        <div className="grafo-teoria" aria-label="Tu teoría">
          <div className="grafo-formula">
            {[...axiomas, ...otros].map((i) => (
              <button key={i} type="button" className="grafo-sigla" data-estado={deduccion.estado[i]} data-propio={eleccion.has(i) || undefined} aria-pressed={i === elegido} title={`${grafo.nodos[i].rotulo}: ${estadoEnPalabras(deduccion.estado[i])}`} onClick={() => setElegido(i)}>
                {eleccion.get(i) === false && "¬"}
                {nombre(i)}
              </button>
            ))}
            <span className="grafo-cuenta" data-contradiccion={hayContradiccion || undefined} aria-live="polite">
              <span aria-label="demuestra">⊢</span> <strong>{hayContradiccion ? "⊥" : cifra(deduccion.demostrados)}</strong>
              {deduccion.refutados > 0 && <em>¬ {cifra(deduccion.refutados)}</em>}
            </span>
          </div>
          <div className="grafo-teorias">
            <button type="button" title="No aceptar nada" onClick={() => setEleccion(new Map())}>∅</button>
            <button type="button" title="Zermelo–Fraenkel, sin elección" onClick={() => setEleccion(aceptar(axiomasDe(grafo, ["AC"])))}>ZF</button>
            <button type="button" title="Zermelo–Fraenkel con elección" onClick={() => setEleccion(aceptar(axiomas))}>ZFC</button>
          </div>
        </div>
      </div>

      {elegido >= 0 && (
        <Panel
          key={elegido}
          nodo={elegido}
          teoria={teoria}
          deduccion={deduccion}
          eleccion={eleccion}
          alElegir={setElegido}
          alDecidir={decidir}
        />
      )}
    </div>
  );
}

export function estadoEnPalabras(e: number) {
  if (e === ACEPTADO) return "aceptado";
  if (e === NEGADO) return "negado";
  if (e === CONTRADICCION) return "contradicción";
  if (e === DEMOSTRADO) return "demostrado";
  return e ? "se demuestra su negación" : "sin decidir";
}

const lista = (nombres: string[]) => new Intl.ListFormat("es").format(nombres.map((n) => `«${n}»`));

function Ayuda() {
  return (
    <div className="grafo-ayuda">
      <p>
        Cada luz es un enunciado de <em>Teoría formal de conjuntos</em> y cada rama lleva a algo que se demuestra con él. Toca cualquiera y acéptalo o niégalo, aunque sea un teorema: el resto se enciende según lo que se siga.
      </p>
      <ul>
        <li><i data-luz="aceptado" />Lo aceptas</li>
        <li><i data-luz="negado" />Lo niegas</li>
        <li><i data-luz="demostrado" />Se demuestra: más intenso cuanto más cerca está de lo que aceptas</li>
        <li><i data-luz="definicion" />Definición disponible</li>
        <li><i data-luz="refutado" />Se demuestra su negación</li>
        <li><i data-luz="oscuro" />No se sigue de lo que aceptas por las demostraciones del libro</li>
      </ul>
      <p>
        Las dependencias salen de las fichas de cada resultado. Los metateoremas no aparecen porque hablan sobre el lenguaje y no registran dependencias.
      </p>
    </div>
  );
}
