"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Texto from "@/components/libro/Texto";
import type { Enunciado } from "@/lib/grafo/datos";
import { ACEPTADO, CONTRADICCION, DEMOSTRADO, NEGADO, REFUTADO, type Deduccion, type Eleccion, type Teoria } from "@/lib/grafo/teoria";
import { LENGUAJES, NOMBRES, useLenguaje } from "@/lib/lenguaje";
import { anchoSimbolo, colorear } from "@/lib/proof";
import { detalle } from "./Buscador";

const RUTA = "/proyectos/grafo-formal";
const RESULTADOS = "/math/proposition";
const LIBRO = "/libros/teoria-formal-de-conjuntos-zfc";
/** En una lista de cientos solo se muestran los que sostienen más cosas. */
const MAXIMO = 60;

const capitulos = new Map<string, Promise<Record<string, Enunciado>>>();
function pedirCapitulo(slug: string) {
  let c = capitulos.get(slug);
  if (!c) {
    c = fetch(`${RUTA}/enunciados/${slug}`).then((r) => {
      if (!r.ok) throw new Error(`${r.status}`);
      return r.json();
    });
    capitulos.set(slug, c);
    c.catch(() => capitulos.delete(slug));
  }
  return c;
}

type Props = {
  nodo: number;
  teoria: Teoria;
  deduccion: Deduccion;
  eleccion: Eleccion;
  alElegir: (nodo: number) => void;
  alDecidir: (nodos: number[], valor: boolean | undefined) => void;
};

export default function Panel({ nodo, teoria, deduccion, eleccion, alElegir, alDecidir }: Props) {
  const { nodos, requiere, capitulos: indice } = teoria.grafo;
  const n = nodos[nodo];
  const capitulo = indice[n.capitulo];
  const estado = deduccion.estado[nodo];
  const valor = eleccion.get(nodo);
  const [enunciado, setEnunciado] = useState<Enunciado | "error" | null>(null);
  const [preferido, setLenguaje] = useLenguaje(n.carpeta);

  useEffect(() => {
    let vigente = true;
    pedirCapitulo(capitulo.slug).then(
      (c) => vigente && setEnunciado(c[n.carpeta]),
      () => vigente && setEnunciado("error"),
    );
    return () => {
      vigente = false;
    };
  }, [capitulo.slug, n.carpeta]);

  const listo = enunciado && enunciado !== "error" ? enunciado : null;
  const tiene = { natural: true, formulas: !listo || Boolean(listo.formulas), codigo: !listo || Boolean(listo.codigo) };
  const lenguaje = tiene[preferido] ? preferido : "natural";

  const axiomas = useMemo(() => teoria.axiomas(nodo), [teoria, nodo]);
  const faltan = axiomas.filter((a) => !eleccion.has(a) && deduccion.estado[a] !== DEMOSTRADO);
  const usan = useMemo(() => teoria.usan(nodo), [teoria, nodo]);
  // ¿Se seguiría igual si no se aceptara?
  const sobra = useMemo(() => {
    if (valor !== true) return false;
    const sin = new Map(eleccion);
    sin.delete(nodo);
    return teoria.deducir(sin).estado[nodo] === DEMOSTRADO;
  }, [valor, eleccion, nodo, teoria]);

  const pasos = deduccion.nivel[nodo];
  const situacion = {
    [ACEPTADO]: sobra ? "Lo aceptas como axioma, aunque ya se sigue de lo demás." : "Lo aceptas como axioma.",
    [NEGADO]: "Aceptas su negación.",
    [CONTRADICCION]: "Lo niegas, pero se demuestra con lo que aceptas.",
    [DEMOSTRADO]: n.clase === "definicion" ? `Disponible, a ${plural(pasos)} de lo que aceptas.` : `Demostrado, a ${plural(pasos)} de lo que aceptas.`,
    [REFUTADO]: "Es falso en tu teoría: se demuestra su negación.",
  }[estado] ?? "No se sigue de lo que aceptas por las demostraciones del libro.";

  /** Los enlaces del enunciado llevan al nodo, sin salir del grafo. */
  function seguir(e: React.MouseEvent) {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    const destino = (e.target as Element).closest("a")?.getAttribute("href");
    const carpeta = destino?.startsWith(`${RESULTADOS}/`) ? destino.slice(RESULTADOS.length + 1) : undefined;
    const i = carpeta ? nodos.findIndex((x) => x.carpeta === carpeta) : -1;
    if (i < 0) return;
    e.preventDefault();
    alElegir(i);
  }

  return (
    <aside className="grafo-panel lector" data-estado={estado} aria-label={n.rotulo}>
      <button type="button" className="grafo-cerrar" aria-label="Cerrar" onClick={() => alElegir(-1)}>
        ×
      </button>
      <p className="grafo-lugar">
        {detalle(n)} ·{" "}
        <Link href={`${LIBRO}/${capitulo.slug}`} prefetch={false}>
          Capítulo {capitulo.numero}
        </Link>
      </p>
      <h2>{n.nombre ?? n.rotulo}</h2>
      <p className="grafo-situacion">{situacion}</p>

      <div className="grafo-decidir">
        <button type="button" data-valor="si" aria-pressed={valor === true} onClick={() => alDecidir([nodo], valor === true ? undefined : true)}>
          {n.clase === "definicion" ? "Suponer disponible" : valor === true ? "Aceptado" : "Aceptar como axioma"}
        </button>
        {n.clase !== "definicion" && (
          <button type="button" data-valor="no" aria-pressed={valor === false} onClick={() => alDecidir([nodo], valor === false ? undefined : false)}>
            {valor === false ? "Negado" : "Aceptar su negación"}
          </button>
        )}
      </div>

      <div className="grafo-lenguajes" role="group" aria-label="Lenguaje del enunciado">
        {LENGUAJES.map((l) => (
          <button key={l} type="button" aria-pressed={l === lenguaje} disabled={!tiene[l]} onClick={() => setLenguaje(l)}>
            {NOMBRES[l]}
          </button>
        ))}
      </div>
      <div className="grafo-enunciado texto-libro" data-lenguaje={lenguaje} onClick={seguir}>
        {enunciado === "error" ? (
          <p>No se pudo cargar el enunciado.</p>
        ) : !listo ? (
          <p className="grafo-cargando">Cargando…</p>
        ) : lenguaje === "codigo" ? (
          <Codigo texto={listo.codigo!} />
        ) : (
          <Texto key={lenguaje} html={lenguaje === "formulas" ? listo.formulas! : listo.natural} />
        )}
      </div>
      <Link className="grafo-demostracion" href={`${RESULTADOS}/${n.carpeta}`} prefetch={false}>
        {n.clase === "resultado" ? "Ver la demostración completa" : "Abrir su página"} →
      </Link>

      {n.clase !== "axioma" && (
        <section>
          <h3>{axiomas.length > 0 ? "En el libro depende de" : "No depende de ningún axioma"}</h3>
          {axiomas.length > 0 && (
            <p className="grafo-axiomas">
              {axiomas.map((a) => (
                <button key={a} type="button" className="grafo-sigla" data-estado={deduccion.estado[a]} data-propio={eleccion.has(a) || undefined} onClick={() => alElegir(a)}>
                  {eleccion.get(a) === false && "¬"}
                  {nodos[a].sigla}
                </button>
              ))}
              {faltan.length > 0 && valor === undefined && estado !== DEMOSTRADO && (
                <button type="button" className="grafo-completar" onClick={() => alDecidir(faltan, true)}>
                  {faltan.length === 1 ? "Aceptar el que falta" : `Aceptar los ${faltan.length} que faltan`}
                </button>
              )}
            </p>
          )}
        </section>
      )}
      <Vecinos titulo="Usa" lista={n.clase === "axioma" ? [] : requiere[nodo]} teoria={teoria} deduccion={deduccion} alElegir={alElegir} />
      <Vecinos titulo="Lo usan" lista={usan} teoria={teoria} deduccion={deduccion} alElegir={alElegir} />
    </aside>
  );
}

const plural = (n: number) => (n === 1 ? "un paso" : `${n} pasos`);

function Vecinos({ titulo, lista, teoria, deduccion, alElegir }: { titulo: string; lista: number[]; teoria: Teoria; deduccion: Deduccion; alElegir: (i: number) => void }) {
  const { nodos } = teoria.grafo;
  if (lista.length === 0) return null;
  const orden = [...lista].sort((a, b) => nodos[b].peso - nodos[a].peso);
  return (
    <details className="grafo-vecinos">
      <summary>
        {titulo} <span>{lista.length.toLocaleString("es-MX")}</span>
      </summary>
      <ul>
        {orden.slice(0, MAXIMO).map((i) => (
          <li key={i}>
            <button type="button" data-estado={deduccion.estado[i]} data-clase={nodos[i].clase} onClick={() => alElegir(i)}>
              <span>{nodos[i].nombre ?? nodos[i].rotulo}</span>
              <small>{detalle(nodos[i])}</small>
            </button>
          </li>
        ))}
        {lista.length > MAXIMO && <li className="grafo-nada">y {(lista.length - MAXIMO).toLocaleString("es-MX")} más, iluminados en el grafo</li>}
      </ul>
    </details>
  );
}

/** Enunciado en el lenguaje .proof, con los colores y símbolos del lector. */
function Codigo({ texto }: { texto: string }) {
  return (
    <pre className="codigo-proof grafo-codigo">
      <code>
        {texto.split("\n").map((linea, k) => (
          <span key={k} className="grafo-linea">
            {colorear(linea, true).map((t, i) => {
              const dentro = t.simbolo ? (
                <span className="p-simbolo" style={{ width: `${anchoSimbolo(t.simbolo)}ch` }}>{t.simbolo}</span>
              ) : (
                <span className={t.clase && `p-${t.clase}`}>{t.texto}</span>
              );
              return <span key={i}>{dentro}</span>;
            })}
          </span>
        ))}
      </code>
    </pre>
  );
}
