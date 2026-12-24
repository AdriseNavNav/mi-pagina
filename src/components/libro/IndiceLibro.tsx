import Link from "next/link";
import type { CapituloIndice, GrupoIndice } from "@/lib/zfc/indice";

const Html = ({ children }: { children: string }) => <span dangerouslySetInnerHTML={{ __html: children }} />;

function Capitulo({ ruta, capitulo: c }: { ruta: string; capitulo: CapituloIndice }) {
  const apartados = c.apartados.filter((a) => !a.trozo || a.trozo[0] === 1).length;
  return (
    <li>
      <Link href={`${ruta}/${c.id}`} prefetch={false} className="indice-capitulo">
        <span className="indice-numero">{c.numero}</span>
        <Html>{c.titulo}</Html>
      </Link>
      {apartados > 0 && (
        <details className="indice-mas">
          <summary>
            <span className="indice-ver">+ {apartados} apartados</span>
            <span className="indice-ocultar">− ocultar apartados</span>
          </summary>
          <ol className="indice-apartados">
            {c.apartados.map((a) => (
              <li key={a.id}>
                <Link href={`${ruta}/${a.id}`} prefetch={false} className="indice-apartado">
                  <span className="indice-numero">{a.numero}</span>
                  <Html>{`${a.titulo}${a.trozo ? ` (${a.trozo[0]} de ${a.trozo[1]})` : ""}`}</Html>
                </Link>
              </li>
            ))}
          </ol>
        </details>
      )}
    </li>
  );
}

/** Índice completo del libro para su página: cada parte en su recuadro, con sus capítulos y apartados. */
export default function IndiceLibro({ ruta, indice }: { ruta: string; indice: GrupoIndice[] }) {
  return (
    <div className="indice indice-libro">
      {indice.map((g, i) => {
        const capitulos = (
          <ol>
            {g.capitulos.map((c) => (
              <Capitulo key={c.id} ruta={ruta} capitulo={c} />
            ))}
          </ol>
        );
        if (!g.titulo) return <div key={i}>{capitulos}</div>;
        return (
          <details key={i} open className="indice-parte">
            <summary>
              <Html>{g.numero ? `Parte ${g.numero} · ${g.titulo}` : g.titulo}</Html>
            </summary>
            {g.id && (
              <Link href={`${ruta}/${g.id}`} prefetch={false} className="indice-capitulo indice-lamina">
                <span className="indice-numero" />
                Portada de la parte
              </Link>
            )}
            {capitulos}
          </details>
        );
      })}
    </div>
  );
}
