import type { Metadata } from "next";
import Hero from "@/components/Hero";

export const metadata: Metadata = { title: "Proyectos" };

// TODO(Adrián): completa nombre, descripción y enlaces de cada proyecto.
const proyectos = [
  {
    titulo: "Fangame en Python",
    descripcion:
      "Juego hecho con Python y pygame-ce. [Descripción pendiente.] Se podrá descargar como ejecutable (.exe) desde GitHub Releases.",
    etiquetas: ["Python", "pygame-ce"],
    enlace: null as string | null,
  },
  {
    titulo: "Animaciones con Manim",
    descripcion:
      "Animaciones matemáticas que acompañan mi investigación sobre sumas con una cantidad compleja de sumandos.",
    etiquetas: ["Python", "Manim"],
    enlace: "/investigacion/sumas-complejas",
  },
];

export default function Proyectos() {
  return (
    <>
      <Hero titulo="Proyectos">
        <p>Programación, animaciones y otros proyectos personales.</p>
      </Hero>
      <div className="mx-auto grid max-w-5xl gap-6 px-5 py-12 md:grid-cols-2">
        {proyectos.map((p) => (
          <article key={p.titulo} className="rounded-lg border border-white/10 bg-white/[0.02] p-6">
            <h2 className="font-slab text-xl text-acento">{p.titulo}</h2>
            <p className="mt-3 leading-relaxed text-texto-suave">{p.descripcion}</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {p.etiquetas.map((e) => (
                <li key={e} className="rounded-full border border-white/15 px-3 py-0.5 text-xs text-neutral-300">
                  {e}
                </li>
              ))}
            </ul>
            {p.enlace && (
              <a href={p.enlace} className="enlace mt-4 inline-block text-sm">
                Ver más →
              </a>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
