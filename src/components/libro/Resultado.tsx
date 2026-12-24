"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Linea } from "@/lib/latex/conversor";
import { LENGUAJES, useLenguaje, type Lenguaje } from "@/lib/lenguaje";
import type { DatosResultado } from "@/lib/zfc/resultado";
import Codigo from "./Codigo";
import DescargarCaja from "./DescargarCaja";
import MenuLenguaje from "./MenuLenguaje";
import Texto from "./Texto";

const escapar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const formula = (f: string) => `<span class="tx">${escapar(f)}</span>`;

/** Derivación al estilo de Fitch: número, barras, fórmula y justificación. Las variables que fija una caja van a la izquierda de su barra. */
function htmlCuadro(lineas: Linea[]) {
  // Las columnas con varias variables («x,y,z») necesitan más espacio.
  const anchos: Record<number, string> = {};
  for (const l of lineas) {
    for (const [nivel, v] of Object.entries(l.v ?? {})) {
      const letras = v.replace(/\\[a-zA-Z]+/g, "x").replace(/[_^{}\\\s]/g, "").length;
      if (letras > 2) anchos[+nivel - 2] = `${(0.7 + 0.6 * letras).toFixed(1)}em`;
    }
  }
  const ancho = (k: number) => (anchos[k] ? ` style="--nivel:${anchos[k]}"` : "");
  const filas = lineas.map((l) => {
    const barras = Array.from({ length: l.d }, (_, k) => {
      const nueva = l.s && k === l.d - 1 ? " fitch-barra-nueva" : "";
      const variable = l.v?.[k + 2];
      return `<span class="fitch-nivel${nueva}"${ancho(k)}>${variable ? `<span class="fitch-variable">${formula(variable)}</span>` : ""}</span>`;
    }).join("");
    return (
      `<span class="fitch-numero">${l.n ?? ""}</span>` +
      `<span class="fitch-cuerpo">${barras}<span class="fitch-formula${l.h ? " fitch-hipotesis" : ""}"${ancho(l.d - 1)}>${formula(l.f)}</span></span>` +
      `<span class="fitch-regla">${l.r ?? ""}</span>`
    );
  });
  return `<div class="fitch">${filas.join("")}</div>`;
}

type Desplegable = { abierta: boolean; alAbrir: (abierta: boolean) => void };

function Demostracion({ titulo, html, abierta, alAbrir }: { titulo: string; html: string } & Desplegable) {
  return (
    <details open={abierta} onToggle={(e) => alAbrir(e.currentTarget.open)} className="demostracion">
      <summary>
        <Texto como="span" html={titulo} servidor />
      </summary>
      <div className="demostracion-cuerpo">
        <Texto html={html} />
      </div>
    </details>
  );
}

function Formulas({ datos, abierta, alAbrir }: { datos: DatosResultado } & Desplegable) {
  const { carpeta, rotulo, formal, cuadro, nota } = datos;
  const html = useMemo(() => (cuadro ? htmlCuadro(cuadro.lineas) : ""), [cuadro]);
  if (datos.estilo === "axioma") {
    // Un axioma ya va en su propia caja.
    return (
      <>
        <Texto className="resultado-formula" html={formal ?? ""} />
        {nota && <Texto html={nota} />}
      </>
    );
  }
  return (
    <>
      {formal && (
        <section className="caja-formal" data-caja>
          <h4 className="caja-rotulo">Enunciado formal</h4>
          <Texto html={formal} />
          <DescargarCaja nombre={`Enunciado formal: ${rotulo}`} archivo={`${carpeta}-enunciado`} />
        </section>
      )}
      {datos.requiere && <Texto className="requiere" html={`Requiere ${datos.requiere}.`} />}
      {cuadro && (
        // Cerrada es solo su nombre; al abrirla aparece el cuadro.
        <details open={abierta} onToggle={(e) => alAbrir(e.currentTarget.open)} className="caja-derivacion" data-caja>
          <summary className="caja-rotulo">Derivación formal</summary>
          {cuadro.requiere && <Texto className="requiere" html={`Requiere ${cuadro.requiere}.`} />}
          {cuadro.abreviaturas && <Texto className="requiere" html={`En ella, ${cuadro.abreviaturas}`} />}
          <Texto className="unidad derivacion" html={html} />
          <DescargarCaja nombre={`Derivación formal: ${rotulo}`} archivo={`${carpeta}-derivacion`} />
        </details>
      )}
    </>
  );
}

/** Los metarresultados hablan sobre el lenguaje formal: solo están en lenguaje natural. */
const SOLO_NATURAL: readonly Lenguaje[] = ["natural"];

function faltantes(datos: DatosResultado): Partial<Record<Lenguaje, string>> {
  return {
    ...(datos.formal ? {} : { formulas: "Este resultado no tiene fórmula." }),
    ...(datos.codigo ? {} : { codigo: "Este resultado no tiene archivo .proof." }),
  };
}

type Props = {
  datos: DatosResultado;
  /** Lo que se muestra aquí: dos metateoremas se demuestran más adelante en el capítulo. */
  modo?: "todo" | "enunciado" | "demostracion";
  /** En su propia página no se enlaza a sí mismo. */
  propia?: boolean;
};

/** Un resultado del libro, con el botón Lenguaje para verlo en palabras, en fórmulas o en código. */
export default function Resultado({ datos, modo = "todo", propia = false }: Props) {
  const [preferido, setLenguaje] = useLenguaje(datos.carpeta);
  // La demostración y su derivación se abren y se cierran juntas.
  const [abierta, setAbierta] = useState(true);
  const desplegable = { abierta, alAbrir: setAbierta };
  const { carpeta, estilo, rotulo, titulo, sigla } = datos;

  if (modo === "demostracion") return datos.demostracion ? <Demostracion {...datos.demostracion} {...desplegable} /> : null;

  const faltan = faltantes(datos);
  const opciones = rotulo.startsWith("Meta") ? SOLO_NATURAL : LENGUAJES;
  const lenguaje = opciones.includes(preferido) && !(preferido in faltan) ? preferido : "natural";
  // Un axioma va en una caja, salvo su código.
  const enCaja = estilo === "axioma" && lenguaje !== "codigo";
  const nombre = (
    <>
      <span className="resultado-rotulo">{propia ? rotulo : <Link href={`/math/proposition/${carpeta}`} prefetch={false} title="Abrir su página">{rotulo}</Link>}</span>
      {titulo && (
        <span className="resultado-titulo">
          {" "}
          (<Texto como="span" html={titulo} servidor />)
        </span>
      )}
      {sigla && <span className="resultado-sigla">{sigla}</span>}
    </>
  );

  return (
    <section id={propia ? undefined : carpeta} data-origen={rotulo} data-lenguaje={lenguaje} data-caja={enCaja || undefined} className={`resultado resultado-${estilo}`}>
      <header className="resultado-cabecera">
        <h3>{nombre}</h3>
        <div className="resultado-botones">
          {enCaja && <DescargarCaja nombre={rotulo} archivo={carpeta} />}
          <MenuLenguaje valor={lenguaje} alElegir={setLenguaje} opciones={opciones} faltan={faltan} de={rotulo} />
        </div>
      </header>
      <div className="resultado-cuerpo">
        {lenguaje === "natural" && (
          <>
            <Texto className="resultado-enunciado" html={datos.enunciado} servidor />
            {datos.formula && <Texto className="resultado-formula" html={datos.formula} servidor />}
            {datos.formula && datos.nota && <Texto html={datos.nota} servidor />}
            {!datos.formula && datos.requiere && <Texto className="requiere" html={`Requiere ${datos.requiere}.`} servidor />}
            {datos.demostracion && <Demostracion {...datos.demostracion} {...desplegable} />}
          </>
        )}
        {lenguaje === "formulas" && <Formulas datos={datos} {...desplegable} />}
        {lenguaje === "codigo" && datos.codigo && <Codigo carpeta={carpeta} {...datos.codigo} />}
      </div>
    </section>
  );
}
