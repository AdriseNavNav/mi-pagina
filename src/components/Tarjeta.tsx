import Link from "next/link";

type Props = {
  href: string;
  titulo: string;
  simbolo: string;
  /** Color de la sección: solo en el símbolo y el subrayado. */
  tono?: "verde" | "azul" | "dorado" | "violeta";
  className?: string;
  children: React.ReactNode;
};

/** Tarjeta de sección: un bloque de piedra a oscuras que la luz revela al pasar el cursor. */
export default function Tarjeta({ href, titulo, simbolo, tono = "verde", className = "", children }: Props) {
  return (
    <Link href={href} className={`piedra tarjeta tono-${tono} ${className}`}>
      <span aria-hidden className="tarjeta-simbolo">
        {simbolo}
      </span>
      <div>
        <h3 className="tarjeta-titulo">{titulo}</h3>
        <p className="mt-2 text-sm leading-relaxed text-texto-suave">{children}</p>
      </div>
    </Link>
  );
}
