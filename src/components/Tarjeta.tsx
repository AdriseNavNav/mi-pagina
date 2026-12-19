import Link from "next/link";

type Props = {
  href: string;
  titulo: string;
  simbolo: string;
  children: React.ReactNode;
};

/** Tarjeta de sección: ícono a la izquierda, título en verde y una descripción breve. */
export default function Tarjeta({ href, titulo, simbolo, children }: Props) {
  return (
    <Link href={href} className="group flex gap-5 rounded-lg p-3 transition-colors hover:bg-white/[0.04]">
      <div
        aria-hidden
        className="flex h-28 w-24 shrink-0 items-center justify-center rounded-md border border-white/10 bg-gradient-to-br from-neutral-800 to-neutral-950 font-slab text-4xl text-acento"
      >
        {simbolo}
      </div>
      <div>
        <h3 className="font-slab text-lg font-bold text-acento underline decoration-acento/40 underline-offset-4 group-hover:decoration-acento">
          {titulo}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-texto-suave">{children}</p>
      </div>
    </Link>
  );
}
