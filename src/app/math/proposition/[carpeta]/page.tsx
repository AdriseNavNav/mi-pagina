import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Resultado from "@/components/libro/Resultado";
import { TIPOS } from "@/lib/latex/conversor";
import { componer, textoPlano } from "@/lib/mate";
import { carpetasDeResultados, existeResultado } from "@/lib/zfc/fuentes";
import { nombreTrozo } from "@/lib/zfc/indice";
import { libroZfc } from "@/lib/zfc/libro";
import { datosResultado, RUTA_LIBRO, RUTA_RESULTADOS } from "@/lib/zfc/resultado";

type Props = PageProps<"/math/proposition/[carpeta]">;

export const ensureStatic = "navigation";
// Toda la página depende de la dirección: al navegar se espera a que llegue en vez de mostrar un hueco.
export const instant = false;

export function generateStaticParams() {
  return carpetasDeResultados().map((carpeta) => ({ carpeta }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { carpeta } = await params;
  if (!existeResultado(carpeta)) return {};
  const libro = libroZfc();
  const d = datosResultado(carpeta, "resultados");
  const nombre = d.titulo ? `${d.rotulo} (${textoPlano(d.titulo, libro.macros)})` : d.rotulo;
  const enunciado = textoPlano(d.enunciado.replace(/<\/p>/g, " "), libro.macros).replace(/\s+/g, " ").trim();
  return { title: `${nombre} · Teoría formal de conjuntos`, description: enunciado.slice(0, 200) || undefined };
}

/** Un resultado del libro en su propia página. La dirección es el nombre de su carpeta. */
export default async function PaginaResultado({ params }: Props) {
  const { carpeta } = await params;
  if (!existeResultado(carpeta)) notFound();
  const libro = libroZfc();
  const datos = datosResultado(carpeta, "resultados");
  const { ficha, capitulo } = libro.resultados.get(carpeta)!;
  const pagina = libro.paginas.get(libro.carpetas.get(carpeta)!.pagina)!;

  const nombre = (etiqueta: string) => {
    const e = libro.etiquetas.get(etiqueta)!;
    const r = libro.resultados.get(e.carpeta!)!;
    const rotulo = r.numero ? `${TIPOS[r.ficha.tipo][0]} ${r.numero}` : r.ficha.titulo;
    return { carpeta: e.carpeta!, rotulo };
  };
  const grupos = [
    ["Axiomas", ficha.requiere.axiomas],
    ["Definiciones", ficha.requiere.definiciones],
    ["Resultados", ficha.requiere.resultados],
  ].filter(([, lista]) => lista.length > 0) as [string, string[]][];

  return (
    <article className="texto-libro pagina-resultado" data-apuntadores={datos.rotulo}>
      <p className="pagina-lugar">
        <Link href={`${RUTA_LIBRO}/${pagina.id}#${carpeta}`} prefetch={false}>
          Capítulo {capitulo.split("-")[1]}, {pagina.numero ? `apartado ${pagina.numero}` : "apertura"}.{" "}
          <span dangerouslySetInnerHTML={{ __html: componer(pagina.titulo, libro.macros) + nombreTrozo(pagina.trozo) }} />
        </Link>
      </p>
      <Resultado datos={datos} propia />
      {grupos.length > 0 && (
        <section className="usa">
          <h2>Lo que usa</h2>
          <dl>
            {grupos.map(([titulo, lista]) => (
              <div key={titulo}>
                <dt>{titulo}</dt>
                <dd>
                  {lista.map((etiqueta) => {
                    const n = nombre(etiqueta);
                    return (
                      <Link key={etiqueta} href={`${RUTA_RESULTADOS}/${n.carpeta}`} prefetch={false}>
                        {n.rotulo}
                      </Link>
                    );
                  })}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </article>
  );
}
