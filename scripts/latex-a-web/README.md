# De LaTeX a la web

`convertir.py` lee el proyecto LaTeX de un libro y genera su versión web en
`src/content/libros/<carpeta>/`. El PDF no cambia: sigue saliendo de `make` y se
publica aparte en `public/libros/<carpeta>/`.

## Uso

Desde la raíz del repositorio (solo necesita Python 3.9+, sin paquetes extra):

```bash
python scripts/latex-a-web/convertir.py "C:/ruta/a/libro-zfc"
```

Después revisa con `npm run dev` y haz commit de lo que cambió en
`src/content/libros/zfc/`. El script avisa de lo que no pudo convertir
(comandos o entornos desconocidos, referencias rotas, figuras TikZ).

Genera:

| Archivo | Qué es |
| --- | --- |
| `<slug>.mdx` | una página por capítulo, apéndice, prólogo y notación, más el índice de axiomas y la bibliografía |
| `macros.json` | las macros de `preambulo/macros.tex`, traducidas para KaTeX |
| `indice.json` | partes, capítulos y secciones (conserva las páginas del PDF del índice anterior) |
| `capitulos.ts` | el registro de páginas que usa `src/lib/libros.ts` |

No edites esos archivos a mano: se sobrescriben en cada conversión.

## Qué convierte

- Teoremas, lemas, definiciones, ejemplos, observaciones, ejercicios (con su numeración).
- Cajas de axioma, de formalización y de derivación formal (Fitch).
- Demostraciones (se pueden ocultar en la web).
- `\cref`, `\ref`, `\parencite`, `\textcite` → enlaces a la página y al punto exacto.
- Listas, tablas (`tabular`, `tabularx`, `longtable`), árboles de `bussproofs`.
- Las figuras TikZ todavía no: en su lugar aparece un enlace a esa página del PDF.

## Contenido solo para la web

Para poner animaciones, desplegables u otros elementos interactivos a mitad del
texto sin que cambie el PDF, agrega esto al preámbulo (por ejemplo en
`preambulo/macros.tex`):

```latex
% --- Contenido solo para la web (el PDF lo ignora) ---------------------
\newcommand{\web}[1]{}
\NewDocumentEnvironment{desplegable}{m}{\par\noindent\textbf{#1}\par}{\par}
```

y úsalo en cualquier capítulo:

```latex
\web{<Animacion src="/videos/biyeccion-cantor.mp4" titulo="La biyección de Cantor" />}

\begin{desplegable}{Una prueba alternativa}
  Texto que en la web aparece plegado y en el PDF se imprime normal.
\end{desplegable}
```

`\web{...}` copia su contenido tal cual en la página. Puedes usar cualquier
componente registrado en `src/mdx-components.tsx`, por ejemplo `<Animacion>` (video
de Manim en `public/videos/`) o `<Desplegable titulo="...">`.
