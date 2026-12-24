import type { NextConfig } from "next";
import createMDX from "@next/mdx";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Los .tex y .proof solo se leen al construir la web; no hay que copiarlos al servidor.
  outputFileTracingExcludes: { "/**": ["./math/**"] },
  // La primera teoría del grafo es la que se abre sin elegir otra.
  redirects: async () => [{ source: "/proyectos/grafo-formal", destination: "/proyectos/grafo-formal/zfc", permanent: false }],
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
    rehypePlugins: [["rehype-katex", { strict: false, throwOnError: false }]],
  },
});

export default withMDX(nextConfig);
