type Props = {
  titulo: string;
  children?: React.ReactNode;
  grande?: boolean;
};

/** Banda de encabezado oscura con fondo de "cielo nocturno", al estilo del sitio de referencia. */
export default function Hero({ titulo, children, grande = false }: Props) {
  return (
    <section className={`hero relative overflow-hidden border-b border-white/10 ${grande ? "py-24 sm:py-32" : "py-14 sm:py-16"}`}>
      <div className="relative mx-auto max-w-5xl px-5">
        <h1 className={`font-slab text-white ${grande ? "text-3xl sm:text-5xl" : "text-3xl sm:text-4xl"}`}>{titulo}</h1>
        {children && <div className="mt-5 max-w-2xl text-base leading-relaxed text-neutral-200 sm:text-lg">{children}</div>}
      </div>
    </section>
  );
}
