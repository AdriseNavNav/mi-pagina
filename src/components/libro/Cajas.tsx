import type { ReactNode } from "react";
import { TextoMate } from "./Mate";

type Hijos = { children: ReactNode };

/** Caja azul de axioma, con nombre y abreviatura: <Axioma nombre="Axioma de Extensionalidad" sigla="Ext">. */
export function Axioma({ nombre, sigla, id, children }: Hijos & { nombre: string; sigla?: string; id?: string }) {
  return (
    <section id={id} className="caja-axioma my-6 scroll-mt-24 overflow-hidden rounded-lg">
      <header className="flex items-center justify-between gap-3 px-4 py-1.5 text-sm font-semibold">
        <span>{nombre}</span>
        {sigla && <span>({sigla})</span>}
      </header>
      <div className="px-4 py-3">{children}</div>
    </section>
  );
}

type PropsEnunciado = Hijos & {
  /** "Teorema", "Definición", ... */
  tipo: string;
  /** Número, por ejemplo "6.2". */
  numero?: string;
  /** Nombre entre paréntesis, por ejemplo "Inclusión" (puede llevar $...$). */
  nombre?: string;
  /** teorema: cuerpo en cursiva · definicion: cuerpo recto · observacion: encabezado en cursiva. */
  estilo?: "teorema" | "definicion" | "observacion";
  id?: string;
};

/** Teorema, lema, definición, ejemplo, observación, ejercicio... El encabezado va en la misma línea que el texto. */
export function Enunciado({ tipo, numero, nombre, estilo = "teorema", id, children }: PropsEnunciado) {
  return (
    <div id={id} className={`enunciado enunciado-${estilo} my-5 scroll-mt-24`}>
      <span className="enunciado-titulo">
        {tipo}
        {numero && ` ${numero}`}
        {nombre && (
          <>
            {" ("}
            <TextoMate>{nombre}</TextoMate>
            {")"}
          </>
        )}
        .
      </span>{" "}
      <div className="enunciado-cuerpo">{children}</div>
    </div>
  );
}

type PropsAtajo = Omit<PropsEnunciado, "tipo" | "estilo">;
export const Definicion = (p: PropsAtajo) => <Enunciado tipo="Definición" estilo="definicion" {...p} />;
export const Teorema = (p: PropsAtajo) => <Enunciado tipo="Teorema" {...p} />;
export const Lema = (p: PropsAtajo) => <Enunciado tipo="Lema" {...p} />;
export const Corolario = (p: PropsAtajo) => <Enunciado tipo="Corolario" {...p} />;
export const Ejemplo = (p: PropsAtajo) => <Enunciado tipo="Ejemplo" estilo="definicion" {...p} />;
export const Observacion = (p: PropsAtajo) => <Enunciado tipo="Observación" estilo="observacion" {...p} />;

/** Caja gris con la fórmula de L∈ que expresa un enunciado. */
export function Formalizacion({ children }: Hijos) {
  return (
    <aside className="caja-formalizacion my-4 rounded-r-md px-4 py-2">
      <p className="text-xs font-semibold">Formalización.</p>
      <div>{children}</div>
    </aside>
  );
}

/** Caja ocre que contiene una derivación formal (normalmente un <Fitch />). */
export function Derivacion({ children }: Hijos) {
  return (
    <aside className="caja-derivacion my-5 rounded-md px-4 py-3">
      <p className="mb-2 text-xs font-semibold">Derivación formal.</p>
      <div className="overflow-x-auto">{children}</div>
    </aside>
  );
}

/** Demostración que se puede ocultar. Termina con ■. */
export function Demostracion({ children, titulo = "Demostración", abierta = true }: Hijos & { titulo?: string; abierta?: boolean }) {
  return (
    <details open={abierta} className="demostracion group my-4">
      <summary className="cursor-pointer list-none select-none">
        <em>{titulo}.</em>
        <span className="ml-2 text-xs opacity-60 group-open:hidden">(mostrar)</span>
        <span className="ml-2 hidden text-xs opacity-60 group-open:inline">(ocultar)</span>
      </summary>
      <div className="demostracion-cuerpo">
        {children}
        <p className="text-right" aria-label="Fin de la demostración">
          ■
        </p>
      </div>
    </details>
  );
}

/** Bloque desplegable genérico, para material opcional, soluciones, detalles, etc. */
export function Desplegable({ titulo, children, abierto = false }: Hijos & { titulo: string; abierto?: boolean }) {
  return (
    <details open={abierto} className="desplegable group my-5 rounded-lg">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 font-semibold select-none">
        {titulo}
        <span aria-hidden className="transition-transform group-open:rotate-90">
          ›
        </span>
      </summary>
      <div className="px-4 pb-3">{children}</div>
    </details>
  );
}

/** Encabezado de sección con ancla, para que el índice pueda enlazar a él: <Seccion numero="6.1">Título</Seccion>. */
export function Seccion({ numero, id, nivel = "h2", children }: Hijos & { numero?: string; id?: string; nivel?: "h2" | "h3" }) {
  const Tag = nivel;
  return (
    <Tag id={id ?? (numero ? `s${numero}` : undefined)} className="seccion scroll-mt-24">
      {numero && <span className="seccion-numero">{numero}</span>}
      {children}
    </Tag>
  );
}

/** Lista numerada, con viñetas, de descripción o bibliografía. Cada elemento es un <Item etiqueta="(1)">. */
export function Lista({ tipo = "numerada", enLinea = false, children }: Hijos & { tipo?: string; enLinea?: boolean }) {
  return <ul className={`lista lista-${tipo} ${enLinea ? "lista-en-linea" : ""}`}>{children}</ul>;
}

export function Item({ etiqueta, id, children }: Hijos & { etiqueta?: string; id?: string }) {
  return (
    <li id={id} className="scroll-mt-24">
      {etiqueta && (
        <span className="item-etiqueta">
          <TextoMate>{etiqueta}</TextoMate>
        </span>
      )}
      <div className="item-cuerpo">{children}</div>
    </li>
  );
}

/** Cuadro o figura con su pie. */
export function Flotante({ tipo, numero, id, pie, children }: Hijos & { tipo: string; numero: string; id?: string; pie?: string }) {
  return (
    <figure id={id} className="flotante my-8 scroll-mt-24">
      <div className="overflow-x-auto">{children}</div>
      {pie !== undefined && (
        <figcaption className="mt-3 text-center text-[0.88em]">
          <strong>
            {tipo} {numero}.
          </strong>{" "}
          <TextoMate>{pie}</TextoMate>
        </figcaption>
      )}
    </figure>
  );
}

/** Figura que todavía no se dibuja en la web (TikZ): enlaza al PDF. */
export function FiguraPdf({ href }: { href: string }) {
  return (
    <div className="desplegable flex flex-col items-center gap-1 rounded-lg px-4 py-6 text-center text-[0.9em]">
      <span>Esta figura por ahora solo está en el PDF.</span>
      <a href={href} target="_blank" rel="noreferrer">
        Verla en el PDF
      </a>
    </div>
  );
}
