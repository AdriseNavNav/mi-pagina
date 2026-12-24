import type { ReactNode } from "react";

type Props = {
  /** Se dibuja dos veces: en blanco sobre la piedra a oscuras y en negro donde da la luz. */
  children: (copia: boolean) => ReactNode;
  className?: string;
  /** Lo que va encima del muro sin que lo cambie la luz. */
  encima?: ReactNode;
  /** Atributos data-… del muro. */
  datos?: Record<`data-${string}`, string | undefined>;
};

/**
 * Muro de piedra con un círculo de luz. El texto que cruza el borde de la luz cambia de
 * blanco a negro. La posición y el radio están en globals.css: --luz-x, --luz-y y --luz-r.
 */
export default function Muro({ children, className = "", encima, datos }: Props) {
  return (
    <div className={`muro ${className}`} {...datos}>
      <div className="muro-contenido">{children(false)}</div>
      <div className="muro-luz" aria-hidden inert>
        <div className="muro-contenido">{children(true)}</div>
      </div>
      {encima}
    </div>
  );
}
