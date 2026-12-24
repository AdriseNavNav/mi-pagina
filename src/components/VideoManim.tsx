import { existsSync } from "node:fs";
import path from "node:path";

type Props = {
  /** Ruta dentro de /public, por ejemplo "/videos/sumas-complejas.mp4". */
  src: string;
  /** Imagen fija que se muestra antes de reproducir (opcional). */
  poster?: string;
  /** Texto descriptivo debajo del video. */
  titulo?: string;
  /** Reproducir en bucle sin sonido, como un GIF. */
  bucle?: boolean;
};

function existeEnPublic(ruta: string) {
  return existsSync(path.join(process.cwd(), "public", ruta));
}

/**
 * Muestra una animación de Manim exportada como MP4 (H.264).
 * Si el archivo aún no existe en /public, muestra un recuadro de "video pendiente".
 */
export default function VideoManim({ src, poster, titulo, bucle = false }: Props) {
  const disponible = existeEnPublic(src);
  const posterValido = poster && existeEnPublic(poster) ? poster : undefined;

  return (
    <figure className="my-8">
      {disponible ? (
        <video
          className="w-full rounded-lg border border-white/10 bg-black"
          controls={!bucle}
          autoPlay={bucle}
          loop={bucle}
          muted={bucle}
          playsInline
          preload="metadata"
          poster={posterValido}
        >
          <source src={src} type="video/mp4" />
          Tu navegador no puede reproducir este video.
        </video>
      ) : (
        <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-aviso/40 bg-white/[0.03] p-6 text-center">
          <span className="font-titulo text-2xl text-aviso">Animación pendiente</span>
          <span className="text-sm text-texto-suave">
            Coloca el archivo en <code>public{src}</code> para mostrarlo aquí.
          </span>
        </div>
      )}
      {titulo && (
        <figcaption className="mt-2 text-center text-sm text-texto-suave">{titulo}</figcaption>
      )}
    </figure>
  );
}
