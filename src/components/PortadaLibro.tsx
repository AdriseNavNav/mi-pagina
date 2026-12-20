import { site } from "@/lib/site";

type Props = {
  titulo: string;
  subtitulo?: string;
  simbolo: string;
  /** "sm" para la lista de libros, "lg" para la página del libro. */
  tam?: "sm" | "lg";
};

/**
 * Portada generada con CSS, para no depender de una imagen.
 * Si más adelante quieres usar la portada real, exporta portada.tex a PNG y cámbiala aquí.
 */
export default function PortadaLibro({ titulo, subtitulo, simbolo, tam = "lg" }: Props) {
  const grande = tam === "lg";
  return (
    <div
      aria-hidden
      className={`portada-libro relative flex aspect-[2/3] flex-col justify-between overflow-hidden rounded-md border border-white/15 shadow-2xl shadow-black ${
        grande ? "w-full max-w-64 p-6" : "w-28 shrink-0 p-3"
      }`}
    >
      <div>
        <p className={`font-slab leading-tight text-white ${grande ? "text-xl" : "text-[0.7rem]"}`}>{titulo}</p>
        {subtitulo && (
          <p className={`mt-1 font-slab font-bold tracking-widest text-acento ${grande ? "text-3xl" : "text-sm"}`}>
            {subtitulo}
          </p>
        )}
      </div>
      <span
        className={`pointer-events-none absolute -right-2 bottom-6 font-serif leading-none text-acento/25 ${
          grande ? "text-[9rem]" : "text-[4.5rem]"
        }`}
      >
        {simbolo}
      </span>
      <p className={`relative text-neutral-300 ${grande ? "text-xs" : "text-[0.5rem]"}`}>{site.nombre}</p>
    </div>
  );
}
