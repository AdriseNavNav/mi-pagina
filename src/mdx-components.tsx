import type { MDXComponents } from "mdx/types";
import VideoManim from "@/components/VideoManim";
import * as Cajas from "@/components/libro/Cajas";
import Fitch from "@/components/libro/Fitch";
import ArbolPrueba from "@/components/libro/ArbolPrueba";
import { M } from "@/components/libro/Mate";

// Componentes disponibles en todos los archivos .mdx sin necesidad de importarlos.
const components: MDXComponents = {
  VideoManim,
  // Para libros: <Axioma>, <Enunciado> (y atajos <Teorema>, <Definicion>...), <Formalizacion>,
  // <Demostracion>, <Derivacion>, <Fitch>, <ArbolPrueba>, <Desplegable>, <Seccion>, <Lista>/<Item>,
  // <Flotante>, <FiguraPdf>, <M> (fórmula suelta) y <Animacion> (video de Manim).
  ...Cajas,
  Fitch,
  ArbolPrueba,
  M,
  Animacion: VideoManim,
};

export function useMDXComponents(): MDXComponents {
  return components;
}
