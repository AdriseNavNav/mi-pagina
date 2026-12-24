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
        <p className="mt-3 opacity-75">
          Aquí reúno mi investigación, mis proyectos y mis documentos.
        </p>
      </Hero>

      <section className="mx-auto max-w-5xl px-5 py-16">
        <div className="text-center">
          <h2 className="font-titulo text-4xl text-white">Bienvenido</h2>
          <p className="mt-3 italic text-texto-suave">
            Mecánica cuántica, estadística, laboratorio experimental, metodología de la
            investigación y didáctica.
          </p>
        </div>

        {/* Las tarjetas se traslapan como las piedras de un muro. */}
        <div className="mt-12 grid gap-1.5 md:grid-cols-12">
          <Tarjeta href="/sobre-mi" titulo="Sobre mí" simbolo="ψ" tono="violeta" className="md:col-span-5">
            Quién soy, qué estudio y qué temas de la física y las matemáticas me interesan.
          </Tarjeta>
          <Tarjeta href="/investigacion" titulo="Investigación" simbolo="∑" tono="azul" className="md:col-span-7">
            Notas y avances de mi investigación personal, con fórmulas y animaciones hechas en
            Manim.
          </Tarjeta>
          <Tarjeta href="/libros" titulo="Libros" simbolo="∈" className="md:col-span-7">
            Libros que he escrito, como «Teoría formal de conjuntos», para leer en línea o
            descargar.
          </Tarjeta>
          <Tarjeta href="/proyectos" titulo="Proyectos" simbolo="λ" tono="dorado" className="md:col-span-5">
            Proyectos de programación, entre ellos un juego en Python con pygame-ce.
          </Tarjeta>
          <Tarjeta href="/documentos" titulo="Documentos y CV" simbolo="∫" className="md:col-span-12">
            Currículum, apuntes y documentos escritos en LaTeX, listos para descargar.
          </Tarjeta>
        </div>
      </section>
    </>
  );
}
