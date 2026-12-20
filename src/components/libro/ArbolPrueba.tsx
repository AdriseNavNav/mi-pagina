import { renderTex } from "./Mate";

export type Nodo = {
  /** Conclusión (LaTeX). */
  c: string;
  /** Premisas. */
  h?: Nodo[];
  /** Etiqueta a la derecha de la línea (texto, puede llevar $...$). */
  d?: string;
  /** Etiqueta a la izquierda. */
  i?: string;
};

function etiquetaHtml(t: string) {
  return t
    .split(/(\$[^$]+\$)/g)
    .map((p) => (p.startsWith("$") ? renderTex(p.slice(1, -1)) : p.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)))
    .join("");
}

function Rama({ nodo }: { nodo: Nodo }) {
  const conclusion = <span className="arbol-formula" dangerouslySetInnerHTML={{ __html: renderTex(nodo.c) }} />;
  if (!nodo.h) return <div className="arbol-hoja">{conclusion}</div>;
  return (
    <div className="arbol-nodo">
      <div className="arbol-premisas">
        {nodo.h.map((h, k) => (
          <Rama key={k} nodo={h} />
        ))}
      </div>
      <div className="arbol-linea">
        {nodo.i && <span className="arbol-etq arbol-etq-izq" dangerouslySetInnerHTML={{ __html: etiquetaHtml(nodo.i) }} />}
        {nodo.d && <span className="arbol-etq arbol-etq-der" dangerouslySetInnerHTML={{ __html: etiquetaHtml(nodo.d) }} />}
      </div>
      <div className="arbol-conclusion">{conclusion}</div>
    </div>
  );
}

/** Árbol de prueba (como los del paquete bussproofs). */
export default function ArbolPrueba({ arbol }: { arbol: Nodo }) {
  return (
    <span className="arbol-prueba">
      <Rama nodo={arbol} />
    </span>
  );
}
