import { renderTex } from "./Mate";

export type LineaFitch = {
  /** Fórmula en LaTeX. */
  f: string;
  /** Regla que justifica la línea, por ejemplo "∀E 1" (puede llevar $...$). */
  r?: string;
  /** Número de barras verticales (profundidad de la subderivación; la derivación principal es 1). */
  n: number;
  /** Hipótesis: se subraya y abre una barra. */
  h?: boolean;
  /** La subderivación empieza justo después de cerrar otra del mismo nivel: se separan las barras. */
  s?: boolean;
  /**
   * Variable (o constante) que se fija al abrir una subderivación, como `b` o `x`.
   * Un texto la pone en la barra más interna; un objeto { nivel: variable } permite
   * abrir varias a la vez, por ejemplo { 2: "x", 3: "y" }.
   */
  v?: string | Record<number, string>;
};

/** Derivación en notación de Fitch. Numera las líneas automáticamente. */
export default function Fitch({ lineas }: { lineas: LineaFitch[] }) {
  return (
    <table className="fitch mx-auto border-collapse">
      <tbody>
        {lineas.map((l, i) => (
          <tr key={i}>
            <td className="fitch-num pr-4 text-right align-top">{i + 1}</td>
            <td className="fitch-cuerpo align-top">
              <div className="flex">
                {Array.from({ length: l.n }, (_, k) => (
                  <span key={k} className="fitch-nivel flex">
                    <span className="fitch-var">
                      {variable(l, k + 1) && <span dangerouslySetInnerHTML={{ __html: renderTex(variable(l, k + 1)!) }} />}
                    </span>
                    <span className={`fitch-barra ${l.s && k === l.n - 1 ? "fitch-barra-nueva" : ""}`} />
                  </span>
                ))}
                <span
                  className={`fitch-formula pr-8 ${l.h ? "fitch-hipotesis" : ""}`}
                  dangerouslySetInnerHTML={{ __html: renderTex(l.f) }}
                />
              </div>
            </td>
            <td className="fitch-regla align-top whitespace-nowrap">
              {l.r && <span dangerouslySetInnerHTML={{ __html: reglaHtml(l.r) }} />}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function variable(l: LineaFitch, nivel: number) {
  if (!l.v) return undefined;
  if (typeof l.v === "string") return nivel === l.n ? l.v : undefined;
  return l.v[nivel];
}

function reglaHtml(r: string) {
  return r
    .split(/(\$[^$]+\$)/g)
    .map((p) => (p.startsWith("$") ? renderTex(p.slice(1, -1)) : p.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)))
    .join("");
}
