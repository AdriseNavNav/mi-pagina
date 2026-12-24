import Image from "next/image";
import Link from "next/link";
import Muro from "@/components/Muro";
import VideoManim from "@/components/VideoManim";
import type { Bloque } from "@/lib/latex/conversor";
import { componer } from "@/lib/mate";
import { nombreTrozo } from "@/lib/zfc/indice";
import type { LibroZfc, Pagina, Parte } from "@/lib/zfc/libro";
import { datosResultado, enlazar, RUTA_LIBRO } from "@/lib/zfc/resultado";
import Resultado from "./Resultado";
import Texto from "./Texto";

const esParte = (p: Pagina | Parte): p is Parte => "slug" in p;
const idDe = (p: Pagina | Parte) => (esParte(p) ? p.slug : p.id);

/** Anterior y siguiente en el orden de lectura. */
function Vecinas({ libro, id }: { libro: LibroZfc; id: string }) {
  const lectura = libro.lectura();
  const i = lectura.findIndex((p) => idDe(p) === id);
  const enlace = (p: Pagina | Parte | undefined, sentido: "prev" | "next") => {
    if (!p) return <span />;
    const numero = esParte(p) ? `Parte ${p.numero}` : p.numero;
    return (
      <Link href={`${RUTA_LIBRO}/${idDe(p)}`} rel={sentido} prefetch={false}>
        <small>{sentido === "prev" ? "← Anterior" : "Siguiente →"}</small>
        <span
          dangerouslySetInnerHTML={{
            __html: `${numero ? `${numero}${esParte(p) ? ". " : " "}` : ""}${componer(p.titulo, libro.macros)}${esParte(p) ? "" : nombreTrozo(p.trozo)}`,
          }}
        />
      </Link>
    );
  };
  return (
    <nav className="vecinas" aria-label="Páginas del libro">
      {enlace(lectura[i - 1], "prev")}
      {enlace(lectura[i + 1], "next")}
    </nav>
  );
}

function Bloques({ bloques }: { bloques: Bloque[] }) {
  return bloques.map((b, i) => {
    if (b.t === "resultado") return <Resultado key={b.carpeta + b.modo} datos={datosResultado(b.carpeta, "libro", b.modo)} modo={b.modo} />;
    if (b.t === "html" || b.t === "subseccion") return <Texto key={i} html={enlazar(b.html, "libro")} servidor />;
    // \web{<Animacion src="…" />} en el .tex
    if (b.t === "web" && b.componente === "Animacion") return <VideoManim key={i} src={b.props.src} titulo={b.props.titulo} poster={b.props.poster} />;
    return null;
  });
}

/** Una página del lector: la apertura de un capítulo o uno de sus apartados. */
export function PaginaLectura({ libro, pagina }: { libro: LibroZfc; pagina: Pagina }) {
  const capitulo = libro.capitulos.get(pagina.capitulo)!;
  const apertura = pagina.id === capitulo.slug;
  const parte = capitulo.parte === undefined ? undefined : libro.partes[capitulo.parte];
  const html = (t: string) => ({ __html: componer(t, libro.macros) });
  const apartados = apertura ? capitulo.paginas.slice(1) : [];
  const etiqueta = capitulo.numero && (/^\d/.test(capitulo.numero) ? `Capítulo ${capitulo.numero}` : `Apéndice ${capitulo.numero}`);

  return (
    <>
      <article className="texto-libro" data-apuntadores={pagina.numero ?? capitulo.titulo.replace(/<[^>]+>/g, "")}>
        {apertura ? (
          <Muro className="apertura" datos={{ "data-parte": capitulo.parte === undefined ? undefined : String(capitulo.parte + 1) }}>
            {(copia) => {
              const Titulo = copia ? "p" : "h1";
              return (
                <>
                  {parte && <p className="pagina-lugar">{`Parte ${parte.numero}. ${parte.titulo}`}</p>}
                  {capitulo.numero && (
                    <p className="apertura-numero">
                      <span className="sr-only">{etiqueta?.split(" ")[0]} </span>
                      {capitulo.numero}
                    </p>
                  )}
                  <Titulo className="apertura-titulo" dangerouslySetInnerHTML={html(pagina.titulo)} />
                </>
              );
            }}
          </Muro>
        ) : (
          <header className="pagina-cabecera">
            <p className="pagina-lugar">
              <Link href={`${RUTA_LIBRO}/${capitulo.slug}`} prefetch={false}>
                {etiqueta}. <span dangerouslySetInnerHTML={html(capitulo.titulo)} />
              </Link>
            </p>
            <h1>
              {pagina.numero && <span className="seccion-numero">{pagina.numero}</span>}
              <span dangerouslySetInnerHTML={html(pagina.titulo)} />
              {pagina.trozo && <span className="pagina-trozo">{nombreTrozo(pagina.trozo)}</span>}
            </h1>
          </header>
        )}

        <Bloques bloques={libro.bloques(pagina)} />

        {apartados.length > 0 && (
          <section className="apartados">
            <h2>En este capítulo</h2>
            <ol>
              {apartados.map((p) => (
                <li key={p.id}>
                  <Link href={`${RUTA_LIBRO}/${p.id}`} prefetch={false}>
                    <span className="indice-numero">{p.numero}</span>
                    <span dangerouslySetInnerHTML={{ __html: componer(p.titulo, libro.macros) + nombreTrozo(p.trozo) }} />
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        )}
      </article>
      <Vecinas libro={libro} id={pagina.id} />
    </>
  );
}

/** Lámina que abre una parte, con sus capítulos. */
export function PaginaParte({ libro, parte }: { libro: LibroZfc; parte: Parte }) {
  return (
    <>
      <article className="texto-libro lamina" data-apuntadores={`Parte ${parte.numero}`}>
        <h1 className="sr-only">
          Parte {parte.numero}. {parte.titulo}
        </h1>
        <Image
          src={`/libros/zfc/portadas/${parte.slug}.jpg`}
          alt={`Portada de la parte ${parte.numero}: un muro de piedra oscuro con un círculo de luz verde y una mariposa.`}
          width={1323}
          height={1871}
          sizes="(min-width: 48rem) 34rem, 92vw"
          preload
        />
        <section className="apartados">
          <h2>En esta parte</h2>
          <ol>
            {parte.capitulos.map((c) => (
              <li key={c.slug}>
                <Link href={`${RUTA_LIBRO}/${c.slug}`} prefetch={false}>
                  <span className="indice-numero">{c.numero}</span>
                  <span dangerouslySetInnerHTML={{ __html: componer(c.titulo, libro.macros) }} />
                </Link>
              </li>
            ))}
          </ol>
        </section>
      </article>
      <Vecinas libro={libro} id={parte.slug} />
    </>
  );
}
