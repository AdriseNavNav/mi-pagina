import type { Metadata } from "next";
import { existsSync } from "node:fs";
import path from "node:path";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import "../../lector.css";
import Hero from "@/components/Hero";
import DescargarProof from "@/components/libro/DescargarProof";
import IndiceLibro from "@/components/libro/IndiceLibro";
import { formatearFecha } from "@/lib/investigacion";
import { buscarLibro, libros } from "@/lib/libros";
import { indiceDe } from "@/lib/zfc/indice";

function existeEnPublic(ruta: string) {
  return existsSync(path.join(process.cwd(), "public", ruta));
}

export const ensureStatic = "navigation";
// Toda la página depende de la dirección: al navegar se espera a que llegue en vez de mostrar un hueco.
export const instant = false;

export function generateStaticParams() {
  return libros.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: PageProps<"/libros/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const libro = buscarLibro(slug);
  if (!libro) return {};
  return { title: libro.titulo, description: libro.resumen, openGraph: { images: [libro.portada] } };
}

export default async function PaginaLibro({ params }: PageProps<"/libros/[slug]">) {
  const { slug } = await params;
  const libro = buscarLibro(slug);
  if (!libro) notFound();

  const ruta = `/libros/${libro.slug}`;
  const contenido = libro.contenido();
  const primera = contenido.enOrden()[0].slug;
  const capitulos = contenido.partes.reduce((n, p) => n + p.capitulos.length, 0);
  const hayPdf = existeEnPublic(libro.pdf.ruta);
  const anexos = libro.anexos.map((a) => ({ ...a, disponible: a.pdf ? existeEnPublic(a.pdf) : false }));

  const datos: [string, string][] = [
    ["En la web", `${capitulos} capítulos y ${contenido.resultados.size.toLocaleString("es-MX")} resultados`],
    ["PDF", `${libro.pdf.paginas} páginas, versión del ${formatearFecha(libro.pdf.fecha)}`],
    ["Edición", libro.edicion],
    ["Idioma", libro.idioma],
  ];

  return (
    <>
      <Hero titulo={libro.titulo} mariposa={false}>
        {libro.subtitulo && <p>{libro.subtitulo}</p>}
      </Hero>

      <section className="mx-auto grid max-w-5xl gap-10 px-5 py-12 md:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="flex flex-col items-center gap-5 md:items-stretch">
          <Image
            src={libro.portada}
            alt={`Portada de «${libro.titulo}»: tres círculos de luz sobre un muro de piedra y una mariposa verde.`}
            width={1323}
            height={1871}
            sizes="18rem"
            preload
            className="h-auto w-full max-w-72 shadow-2xl shadow-black"
          />
          <div className="flex w-full max-w-72 flex-col gap-2">
            <Link href={`${ruta}/${primera}`} className="boton boton-principal">
              Leer en la web
            </Link>
            {hayPdf ? (
              <a href={libro.pdf.ruta} download className="boton">
                Descargar PDF
              </a>
            ) : (
              <span className="boton boton-apagado">PDF próximamente</span>
            )}
          </div>
        </div>

        <div>
          <div className="prosa">
            {libro.descripcion.map((p) => (
              <p key={p.slice(0, 32)} className="first:mt-0">
                {p}
              </p>
            ))}
          </div>

          <dl className="mt-8 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
            {datos.map(([k, v]) => (
              <div key={k}>
                <dt className="text-texto-suave">{k}</dt>
                <dd className="mt-0.5 text-white">{v}</dd>
              </div>
            ))}
          </dl>

          <ul className="mt-6 flex flex-wrap gap-2">
            {libro.etiquetas.map((e) => (
              <li key={e} className="rounded-full border border-white/15 px-3 py-1 text-xs text-texto-suave">
                {e}
              </li>
            ))}
          </ul>

          <h2 className="mt-10 font-titulo text-3xl text-white">Cómo se lee en la web</h2>
          <ul className="prosa mt-3">
            <li>
              Cada resultado tiene un botón <strong>Lenguaje</strong> para verlo en palabras, en fórmulas o en código. El
              botón de arriba cambia todos los que no tengan uno elegido.
            </li>
            <li>Las referencias llevan al resultado citado, y un botón regresa al punto de donde se salió.</li>
            <li>
              El código está escrito en .proof, un lenguaje para demostraciones. También se puede{" "}
              <DescargarProof ruta={libro.codigo}>descargar completo</DescargarProof>.
            </li>
          </ul>

          {anexos.length > 0 && (
            <div className="mt-10">
              <h2 className="font-titulo text-3xl text-white">Complementos</h2>
              <ul className="mt-3 divide-y divide-white/10">
                {anexos.map((a) => (
                  <li key={a.titulo} className="flex items-start justify-between gap-4 py-4">
                    <div>
                      <h3 className="text-sm font-semibold">{a.titulo}</h3>
                      <p className="mt-1 text-sm text-texto-suave">{a.descripcion}</p>
                    </div>
                    {a.disponible ? (
                      <a href={a.pdf} target="_blank" rel="noreferrer" className="enlace shrink-0 text-sm">
                        Abrir PDF
                      </a>
                    ) : (
                      <span className="shrink-0 text-sm text-texto-suave italic">Próximamente</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      <div className="junta" />
      <section id="indice" className="mx-auto max-w-3xl px-5 py-12">
        <h2 className="font-titulo text-4xl text-white">Índice</h2>
        <div className="mt-6">
          <IndiceLibro ruta={ruta} indice={indiceDe(contenido)} />
        </div>
        <p className="mt-10">
          <Link href="/libros" className="enlace">
            ← Volver a Libros
          </Link>
        </p>
      </section>
    </>
  );
}
