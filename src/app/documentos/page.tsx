import type { Metadata } from "next";
import { existsSync } from "node:fs";
import path from "node:path";
import Hero from "@/components/Hero";

export const metadata: Metadata = { title: "Documentos y CV" };

// Coloca los PDF (exportados desde Overleaf) en public/docs/ y regístralos aquí.
const documentos = [
  { titulo: "Currículum vitae", archivo: "/docs/cv.pdf", descripcion: "Versión en PDF." },
];

function existe(ruta: string) {
  return existsSync(path.join(process.cwd(), "public", ruta));
}

export default function Documentos() {
  return (
    <>
      <Hero titulo="Documentos y CV" simbolo="∫">
        <p>Currículum, apuntes y otros documentos escritos en LaTeX.</p>
      </Hero>
      <div className="mx-auto max-w-3xl px-5 py-12">
        <ul className="divide-y divide-white/10">
          {documentos.map((d) => {
            const disponible = existe(d.archivo);
            return (
              <li key={d.archivo} className="flex items-center justify-between gap-4 py-5">
                <div>
                  <h2 className="font-titulo text-2xl text-white">{d.titulo}</h2>
                  <p className="text-sm text-texto-suave">{d.descripcion}</p>
                </div>
                {disponible ? (
                  <a href={d.archivo} className="enlace shrink-0 text-sm" target="_blank" rel="noreferrer">
                    Abrir PDF
                  </a>
                ) : (
                  <span className="shrink-0 text-sm text-texto-suave italic">Próximamente</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
