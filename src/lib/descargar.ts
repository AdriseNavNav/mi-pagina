/** Guarda en el equipo un archivo hecho en el navegador. */
export function guardar(contenido: Blob, nombre: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(contenido);
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
