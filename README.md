# mi-pagina

Página personal y profesional de Carlos Adrián Navarro Navarro. Hecha con Next.js (App Router, TypeScript, Tailwind) y MDX con KaTeX.

## Desarrollo

```bash
npm install
npm run dev   # http://localhost:3000
npm run build
```

## Cómo agregar contenido

- **Entrada de investigación:** crea `src/content/investigacion/<slug>.mdx` con `export const metadata = { titulo, resumen, fecha, borrador }` y agrega el slug en `src/lib/investigacion.ts`. Las fórmulas se escriben como en LaTeX: `$...$` en línea y `$$...$$` en bloque.
- **Video de Manim:** exporta el MP4 (H.264, por ejemplo `manim -qm`) a `public/videos/` y úsalo en el MDX con `<VideoManim src="/videos/archivo.mp4" poster="/videos/archivo.jpg" titulo="..." />`. Si el archivo aún no existe, se muestra un recuadro de "animación pendiente".
- **Documentos y CV:** coloca los PDF en `public/docs/` (por ejemplo `public/docs/cv.pdf`) y regístralos en `src/app/documentos/page.tsx`.
- **Libros:** el registro está en `src/lib/libros.ts` (título, descripción, índice por partes, apéndices y complementos). Compila el libro con `make` y copia el PDF a la ruta indicada en `pdf` (por ejemplo `public/libros/zfc/teoria-formal-de-conjuntos-zfc.pdf`). Si agregas `pagina: N` a un capítulo, el índice permite saltar a esa página en el visor. Mientras no exista el PDF se muestra "PDF próximamente".
- **Proyectos:** edita la lista en `src/app/proyectos/page.tsx`.
- **Datos generales y menú:** `src/lib/site.ts`.
