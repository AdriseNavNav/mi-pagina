import type { Metadata } from "next";
import "../../lector.css";
import "./grafo.css";
import GrafoFormal from "@/components/grafo/GrafoFormal";
import { ProveedorMacros } from "@/components/libro/Texto";
import { libroZfc } from "@/lib/zfc/libro";

export const metadata: Metadata = {
  title: "Grafo formal de las matemáticas",
  description: "Elige qué axiomas o teoremas aceptas y mira qué parte de las matemáticas se enciende. Hecho con las demostraciones verificadas de «Teoría formal de conjuntos: ZFC».",
};

export default function PaginaGrafo() {
  return (
    <ProveedorMacros macros={libroZfc().macros}>
      <GrafoFormal />
    </ProveedorMacros>
  );
}
