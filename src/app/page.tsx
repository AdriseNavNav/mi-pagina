import Hero from "@/components/Hero";
import Tarjeta from "@/components/Tarjeta";
import { site } from "@/lib/site";

export default function Inicio() {
  return (
    <>
      <Hero titulo={site.nombre} grande>
        <p>
          Estudiante de la Licenciatura en Matemáticas Aplicadas y de la Licenciatura en Física
          en la Facultad de Ciencias de la UABC.
        </p>
        <p className="mt-3 text-neutral-400">
          Aquí reúno mi investigación, mis proyectos y mis documentos.
        </p>
      </Hero>

      <section className="mx-auto max-w-5xl px-5 py-14">
        <div className="text-center">
          <h2 className="font-slab text-2xl font-bold text-acento">Bienvenido</h2>
          <p className="mt-3 italic text-texto-suave">
            Mecánica cuántica, estadística, laboratorio experimental, metodología de la
            investigación y didáctica.
          </p>
        </div>

        <div className="mt-12 grid gap-8 md:grid-cols-2">
          <Tarjeta href="/sobre-mi" titulo="Sobre mí" simbolo="ψ">
            Quién soy, qué estudio y qué temas de la física y las matemáticas me interesan.
          </Tarjeta>
          <Tarjeta href="/investigacion" titulo="Investigación" simbolo="∑">
            Notas y avances de mi investigación personal, con fórmulas y animaciones hechas en
            Manim.
          </Tarjeta>
          <Tarjeta href="/proyectos" titulo="Proyectos" simbolo="λ">
            Proyectos de programación, entre ellos un juego en Python con pygame-ce.
          </Tarjeta>
          <Tarjeta href="/libros" titulo="Libros" simbolo="∈">
            Libros que he escrito, como «Teoría formal de conjuntos: ZFC», para leer en línea o
            descargar.
          </Tarjeta>
          <Tarjeta href="/documentos" titulo="Documentos y CV" simbolo="∫">
            Currículum, apuntes y documentos escritos en LaTeX, listos para descargar.
          </Tarjeta>
        </div>
      </section>
    </>
  );
}
