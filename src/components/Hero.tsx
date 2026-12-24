import Mariposa from "./Mariposa";
import Muro from "./Muro";

type Props = {
  titulo: string;
  /** Símbolo de la sección, en su color. */
  simbolo?: string;
  tono?: "verde" | "azul" | "dorado" | "violeta";
  children?: React.ReactNode;
  grande?: boolean;
  mariposa?: boolean;
};

/** Encabezado de cada página: un muro de piedra con un círculo de luz detrás del título. */
export default function Hero({ titulo, simbolo, tono = "verde", children, grande = false, mariposa = true }: Props) {
  return (
    <Muro className={`hero tono-${tono} ${grande ? "hero-grande" : ""}`} encima={mariposa && <Mariposa />}>
      {(copia) => {
        const Titulo = copia ? "p" : "h1";
        return (
          <>
            {simbolo && (
              <span className="hero-simbolo" aria-hidden>
                {simbolo}
              </span>
            )}
            <Titulo className="hero-titulo">{titulo}</Titulo>
            {children && <div className="hero-texto">{children}</div>}
          </>
        );
      }}
    </Muro>
  );
}
