"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Texto from "@/components/libro/Texto";
import { ACEPTADO, CONTRADICCION, DEMOSTRADO, NEGADO, REFUTADO, RUTA, type Deduccion, type Eleccion, type Enunciado, type Teoria } from "@/lib/grafo/teoria";
import { conLenguaje, LENGUAJES, NOMBRES, type Lenguaje } from "@/lib/lenguaje";
import { anchoSimbolo, colorear } from "@/lib/proof";
import { detalle } from "./Buscador";

/** En una lista de cientos solo se muestran los que sostienen más cosas. */
const MAXIMO = 60;

const grupos = new Map<string, Promise<Record<string, Enunciado>>>();
function pedirGrupo(teoria: string, slug: string) {
  const ruta = `${RUTA}/${teoria}/enunciados/${slug}`;
  let c = grupos.get(ruta);
  if (!c) {
    c = fetch(ruta).then((r) => {
      if (!r.ok) throw new Error(`${r.status}`);
      return r.json();
    });
    grupos.set(ruta, c);
    c.catch(() => grupos.delete(ruta));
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
  const { nodos, requiere } = teoria.grafo;
  const n = nodos[nodo];
  const grupo = teoria.grafo.grupos[n.grupo];
  const slug = teoria.grafo.teoria.slug;
  const estado = deduccion.estado[nodo];
  const valor = eleccion.get(nodo);
  const [enunciado, setEnunciado] = useState<Enunciado | "error" | null>(null);
  // Cada enunciado se abre en natural, aunque en el libro se esté leyendo en otro lenguaje.
  const [preferido, setLenguaje] = useState<Lenguaje>("natural");

  useEffect(() => {
    let vigente = true;
    pedirGrupo(slug, grupo.slug).then(
      (c) => vigente && setEnunciado(c[n.id]),
      () => vigente && setEnunciado("error"),
    );
    return () => {
      vigente = false;
    };
  }, [slug, grupo.slug, n.id]);

  const listo = enunciado && enunciado !== "error" ? enunciado : null;
  const tiene = { natural: true, formulas: !listo || Boolean(listo.formulas), codigo: !listo || Boolean(listo.codigo) };
  const lenguaje = tiene[preferido] ? preferido : "natural";

  const axiomas = useMemo(() => teoria.axiomasDe(nodo), [teoria, nodo]);
  const faltan = axiomas.filter((a) => !eleccion.has(a) && deduccion.estado[a] !== DEMOSTRADO);
  const usan = teoria.usan[nodo];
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
    [DEMOSTRADO]: `Demostrado, a ${plural(pasos)} de lo que aceptas.`,
    [REFUTADO]: "Es falso en tu teoría: se demuestra su negación.",
  }[estado] ?? "No se sigue de lo que aceptas por las demostraciones que hay.";

  /** Los enlaces del enunciado llevan a su nodo. Lo que no está en el grafo se abre en otra pestaña. */
  function seguir(e: React.MouseEvent) {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    const destino = (e.target as Element).closest("a")?.getAttribute("href");
    if (!destino) return;
    e.preventDefault();
    const i = nodos.findIndex((x) => destino.endsWith(`/${x.id}`));
    if (i >= 0) alElegir(i);
    else window.open(conLenguaje(destino, lenguaje), "_blank", "noopener");
  }

  return (
    <aside className="grafo-panel lector" data-estado={estado} aria-label={n.rotulo}>
      <button type="button" className="grafo-cerrar" aria-label="Cerrar" onClick={() => alElegir(-1)}>
        ×
      </button>
      <p className="grafo-lugar">
        {detalle(n)} ·{" "}
        <Link href={grupo.href} prefetch={false} target="_blank">
          {grupo.texto}
        </Link>
      </p>
      <h2>{n.nombre ?? n.rotulo}</h2>
      <p className="grafo-situacion">{situacion}</p>

      <div className="grafo-decidir">
        <button type="button" data-valor="si" aria-pressed={valor === true} onClick={() => alDecidir([nodo], valor === true ? undefined : true)}>
          {valor === true ? "Aceptado" : "Aceptar como axioma"}
        </button>
        <button type="button" data-valor="no" aria-pressed={valor === false} onClick={() => alDecidir([nodo], valor === false ? undefined : false)}>
          {valor === false ? "Negado" : "Aceptar su negación"}
        </button>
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
      {listo && listo.nociones.length > 0 && (
        <p className="grafo-nociones">
          Definiciones:{" "}
          {listo.nociones.map((d, k) => (
            <span key={d.href}>
              {k > 0 && ", "}
              <a href={conLenguaje(d.href, lenguaje)} target="_blank" rel="noopener">{d.nombre}</a>
            </span>
          ))}
        </p>
      )}
      {listo && (
        <a className="grafo-demostracion" href={conLenguaje(listo.href, lenguaje)} target="_blank" rel="noopener">
          {n.axioma ? "Abrir su página" : "Ver la demostración completa"} <span aria-label="(en otra pestaña)">↗</span>
        </a>
      )}

      {!n.axioma && (
        <section>
          <h3>{axiomas.length > 0 ? "Depende de" : "No depende de ningún axioma"}</h3>
          {axiomas.length > 0 && (
            <p className="grafo-axiomas">
              {axiomas.map((a) => (
                <button key={a} type="button" className="grafo-sigla" data-estado={deduccion.estado[a]} data-propio={eleccion.has(a) || undefined} onClick={() => alElegir(a)}>
                  {eleccion.get(a) === false && "¬"}
                  {nodos[a].sigla ?? nodos[a].nombre ?? nodos[a].rotulo}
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
      <Vecinos lado="origen" titulo="Usa" lista={requiere[nodo]} teoria={teoria} deduccion={deduccion} alElegir={alElegir} />
      <Vecinos lado="destino" titulo="Lo usan" lista={usan} teoria={teoria} deduccion={deduccion} alElegir={alElegir} />
    </aside>
  );
}

const plural = (n: number) => (n === 1 ? "un paso" : `${n} pasos`);

function Vecinos({ lado, titulo, lista, teoria, deduccion, alElegir }: { lado: "origen" | "destino"; titulo: string; lista: number[]; teoria: Teoria; deduccion: Deduccion; alElegir: (i: number) => void }) {
  const { nodos } = teoria.grafo;
  if (lista.length === 0) return null;
  const orden = [...lista].sort((a, b) => nodos[b].peso - nodos[a].peso);
  return (
    <details className="grafo-vecinos" data-lado={lado}>
      <summary>
        {titulo} <span>{lista.length.toLocaleString("es-MX")}</span>
      </summary>
      <ul>
        {orden.slice(0, MAXIMO).map((i) => (
          <li key={i}>
            <button type="button" data-estado={deduccion.estado[i]} onClick={() => alElegir(i)}>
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
