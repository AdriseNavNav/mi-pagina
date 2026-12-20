import type { NextConfig } from "next";
import createMDX from "@next/mdx";
import { readFileSync } from "node:fs";

// Macros de LaTeX de los libros (traducidas de preambulo/macros.tex) para KaTeX.
const macrosLibros = JSON.parse(readFileSync("./src/content/libros/zfc/macros.json", "utf8"));

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Permite usar archivos .md y .mdx como páginas o importarlos como componentes.
  pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Con Turbopack los plugins se indican por nombre (cadena), no importados.
const withMDX = createMDX({
  options: {
    remarkPlugins: ["remark-math"],
    rehypePlugins: [["rehype-katex", { strict: false, throwOnError: false, macros: macrosLibros }]],
  },
});

export default withMDX(nextConfig);
