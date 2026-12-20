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
- **Libros:** el registro está en `src/lib/libros.ts`. El PDF va en `public/libros/<carpeta>/` (para descargar) y la versión web se genera desde el proyecto LaTeX con `python scripts/latex-a-web/convertir.py RUTA/libro-zfc` (ver [scripts/latex-a-web/README.md](scripts/latex-a-web/README.md)). Cada capítulo se lee como página propia, con índice lateral, tema claro/oscuro y tamaño de letra.
- **Proyectos:** edita la lista en `src/app/proyectos/page.tsx`.
- **Datos generales y menú:** `src/lib/site.ts`.
