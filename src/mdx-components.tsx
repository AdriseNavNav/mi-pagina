import type { MDXComponents } from "mdx/types";
import VideoManim from "@/components/VideoManim";

// Componentes disponibles en todos los archivos .mdx sin necesidad de importarlos.
const components: MDXComponents = {
  VideoManim,
};

export function useMDXComponents(): MDXComponents {
  return components;
}
