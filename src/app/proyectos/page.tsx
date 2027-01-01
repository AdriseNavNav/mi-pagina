import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Hero from "@/components/Hero";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Proyectos" };

// TODO(Adrián): completa nombre, descripción y enlaces de cada proyecto.
const proyectos: {
  titulo: string;
  descripcion: string;
  etiquetas: string[];
  enlace: string | null;
  textoEnlace?: string;
}[] = [
  {
    titulo: "Fangame en Python",
    descripcion:
      "Juego hecho con Python y pygame-ce. [Descripción pendiente.] Se podrá descargar como ejecutable (.exe) desde GitHub Releases.",
    etiquetas: ["Python", "pygame-ce"],
    enlace: null,
  },
  {
    titulo: "Animaciones con Manim",
    descripcion:
      "Animaciones matemáticas que acompañan mi investigación sobre sumas con una cantidad compleja de sumandos.",
    etiquetas: ["Python", "Manim"],
    enlace: "/investigacion/sumas-complejas",
  },
  {
    titulo: "Blog en WordPress",
    descripcion:
      "«Pléyades» es mi blog de divulgación. En «Simulación diaria» explico un fenómeno de la física o las matemáticas con una animación, y en «Noticias» resumo investigaciones recientes: qué se hizo, qué se observó y qué falta por comprobar, con enlace al artículo original.",
    etiquetas: ["WordPress", "Divulgación", "Simulaciones", "Noticias"],
    enlace: site.blog,
    textoEnlace: "Visitar el blog",
  },
];

export default function Proyectos() {
  return (
    <>
      <Hero titulo="Proyectos" simbolo="λ" tono="dorado">
        <p>Programación, animaciones y otros proyectos personales.</p>
      </Hero>
      <div className="mx-auto grid max-w-5xl gap-1.5 px-5 py-12 md:grid-cols-2">
        <Link href="/proyectos/grafo-formal/zfc" className="piedra group flex flex-col md:col-span-2">
          <Image
            src="/images/grafo-formal.webp"
            alt="Árbol luminoso con miles de teoremas que crecen desde los axiomas"
            width={1600}
            height={800}
            sizes="(max-width: 64rem) 100vw, 64rem"
            className="h-auto w-full"
            priority
          />
          <div className="p-6 pt-4">
            <h2 className="font-titulo text-4xl text-white decoration-acento decoration-1 underline-offset-8 group-hover:underline">Grafo formal de las matemáticas</h2>
            <p className="mt-3 max-w-3xl leading-relaxed text-texto-suave">
              Todos los axiomas y teoremas de «Teoría formal de conjuntos» en un solo árbol. Acepta o niega
              cualquiera de ellos y mira qué parte de las matemáticas se enciende.
            </p>
          </div>
        </Link>
        {proyectos.map((p) => (
          <article key={p.titulo} className="piedra p-6">
            <h2 className="font-titulo text-3xl text-white">{p.titulo}</h2>
            <p className="mt-3 leading-relaxed text-texto-suave">{p.descripcion}</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {p.etiquetas.map((e) => (
                <li key={e} className="rounded-full border border-white/15 px-3 py-0.5 text-xs text-texto-suave">
                  {e}
                </li>
              ))}
            </ul>
            {p.enlace && (
              <a
                href={p.enlace}
                className="enlace mt-4 inline-block text-sm"
                {...(p.enlace.startsWith("http") && { target: "_blank", rel: "noreferrer" })}
              >
                {p.textoEnlace ?? "Ver más"} →
              </a>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
