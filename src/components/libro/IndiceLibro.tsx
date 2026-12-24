import Link from "next/link";
import type { GrupoIndice } from "@/lib/zfc/indice";

/** Índice completo del libro para su página: partes, capítulos y apartados. */
export default function IndiceLibro({ ruta, indice }: { ruta: string; indice: GrupoIndice[] }) {
  return indice.map((g, i) => (
    <section key={i} className="indice-libro">
      {g.titulo && (
        <h3>
          {g.id ? (
            <Link href={`${ruta}/${g.id}`} prefetch={false}>
              <small>Parte {g.numero}</small>
              <span dangerouslySetInnerHTML={{ __html: g.titulo }} />
            </Link>
          ) : (
            g.titulo
          )}
        </h3>
      )}
      <ol>
        {g.capitulos.map((c) => (
          <li key={c.id}>
            <Link href={`${ruta}/${c.id}`} prefetch={false} className="indice-libro-capitulo">
              <span className="indice-numero">{c.numero}</span>
              <span dangerouslySetInnerHTML={{ __html: c.titulo }} />
            </Link>
            {c.apartados.length > 0 && (
              <details>
                <summary>{c.apartados.filter((a) => !a.trozo || a.trozo[0] === 1).length} apartados</summary>
                <ol>
                  {c.apartados.map((a) => (
                    <li key={a.id}>
                      <Link href={`${ruta}/${a.id}`} prefetch={false}>
                        <span className="indice-numero">{a.numero}</span>
                        <span dangerouslySetInnerHTML={{ __html: `${a.titulo}${a.trozo ? ` (${a.trozo[0]} de ${a.trozo[1]})` : ""}` }} />
                      </Link>
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </li>
        ))}
      </ol>
    </section>
  ));
}
