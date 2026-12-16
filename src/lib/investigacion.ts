// Registro de entradas de investigación.
// Para agregar una nueva: crea src/content/investigacion/<slug>.mdx
// (con `export const metadata = {...}`) y añade el slug a esta lista.
export const slugsInvestigacion = ["sumas-complejas"] as const;

export type MetadataEntrada = {
  titulo: string;
  resumen: string;
  fecha: string; // AAAA-MM-DD
  borrador?: boolean;
};

export async function cargarEntrada(slug: string) {
  const mod = await import(`@/content/investigacion/${slug}.mdx`);
  return {
    slug,
    Contenido: mod.default as React.ComponentType,
    metadata: mod.metadata as MetadataEntrada,
  };
}

export async function listarEntradas() {
  const entradas = await Promise.all(slugsInvestigacion.map(cargarEntrada));
  return entradas.sort((a, b) => b.metadata.fecha.localeCompare(a.metadata.fecha));
}

export function formatearFecha(fecha: string) {
  return new Date(`${fecha}T12:00:00`).toLocaleDateString("es-MX", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}
