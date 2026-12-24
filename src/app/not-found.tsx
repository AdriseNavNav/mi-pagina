import type { Metadata } from "next";
import Link from "next/link";
import Hero from "@/components/Hero";

export const metadata: Metadata = { title: "Página no encontrada" };

export default function NoEncontrada() {
  return (
    <>
      <Hero titulo="Aquí no hay nada" simbolo="∅">
        <p>La dirección no corresponde a ninguna página del sitio.</p>
      </Hero>
      <div className="mx-auto flex max-w-5xl gap-6 px-5 py-12">
        <Link href="/" className="enlace">
          Ir al inicio
        </Link>
        <Link href="/libros" className="enlace">
          Ver los libros
        </Link>
      </div>
    </>
  );
}
