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
- **Libros:** el registro está en `src/lib/libros.ts` y el PDF para descargar va en `public/libros/<carpeta>/`. La versión web sale directamente de los archivos de `math/` (ver abajo).
- **Proyectos:** edita la lista en `src/app/proyectos/page.tsx`.
- **Datos generales y menú:** `src/lib/site.ts`.

## El libro: de `math/` a la web

Los `.tex` y `.proof` son la única fuente. Al construir la web se leen tal cual; no hay archivos intermedios con su contenido.

- `math/libros/ZFC1/`: el texto del libro (`main.tex`, preámbulo, capítulos, apéndices y bibliografía).
- `math/resultados/ZFC1/<tipo>-<nombre>/`: una carpeta por resultado, con `enunciado.tex`, `formal.tex`, `demostracion.tex`, `cuadro.tex`, `demostracion.proof` y `ficha.json`. Los capítulos los llaman con `\resultado{...}`.
- `math/resultados/ZFC1/ZFC1.proof`: todas las demostraciones en un solo archivo.

Para actualizar el libro, copia encima los archivos nuevos y vuelve a construir. Si cambia una figura de TikZ o una portada, sácalas otra vez del PDF con `scripts/figuras-y-portadas.sh RUTA/libro.pdf`; son lo único que se guarda aparte, en `public/libros/zfc/`.

| Qué | Dónde está el código | Dirección |
| --- | --- | --- |
| Lector de LaTeX (texto, fórmulas, numeración, enlaces) | `src/lib/latex/`, `src/lib/zfc/` | |
| Colores del lenguaje `.proof` | `src/lib/proof.ts` | |
| Páginas del libro | `src/app/libros/[slug]/(lector)/` | `/libros/teoria-formal-de-conjuntos-zfc/capitulo-6/6-1` |
| Página de cada resultado | `src/app/math/proposition/[carpeta]/` | `/math/proposition/teorema-doble-inclusion` |
| Selector «Lenguaje», cuadros, visor de código y botón «Regresar» | `src/components/libro/` | |
| Descarga de una caja como SVG (se dibuja en el navegador) | `src/lib/caja-svg.ts` | |
| Estilo del lector | `src/app/lector.css` | |

En un `.tex` se puede insertar un componente de React con `\web{<Componente prop="valor" />}`.
