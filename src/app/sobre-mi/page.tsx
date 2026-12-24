import type { Metadata } from "next";
import Hero from "@/components/Hero";
import RedesSociales from "@/components/RedesSociales";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Sobre mí" };

const intereses = [
  "Mecánica cuántica",
  "Estadística",
  "Laboratorio experimental",
  "Metodología de la investigación",
  "Didáctica de las ciencias",
];

export default function SobreMi() {
  return (
    <>
      <Hero titulo="Sobre mí" simbolo="ψ" tono="violeta" />
      <div className="prosa mx-auto max-w-3xl px-5 py-12">
        <p>
          Soy {site.nombre}, estudiante de la Licenciatura en Matemáticas Aplicadas y de la
          Licenciatura en Física en la Facultad de Ciencias de la Universidad Autónoma de Baja
          California (UABC). Vivo en {site.ubicacion}.
        </p>
        {/* TODO(Adrián): agrega aquí una presentación más personal con tus propias palabras. */}
        <p className="text-texto-suave italic">
          [Espacio para una presentación personal: cómo llegaste a la física y las matemáticas,
          qué te motiva y en qué estás trabajando ahora.]
        </p>

        <h2>Intereses</h2>
        <ul>
          {intereses.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>

        <h2>Herramientas</h2>
        <ul>
          <li>Python (incluyendo pygame-ce y Manim)</li>
          <li>LaTeX (Overleaf)</li>
          <li>JavaScript / TypeScript, React y Next.js</li>
        </ul>

        <h2>Contacto</h2>
        <p>Puedes encontrarme en:</p>
        <div className="pt-10">
          <RedesSociales />
        </div>
        {/* TODO(Adrián): agrega un correo de contacto si quieres que aparezca públicamente. */}
      </div>
    </>
  );
}
