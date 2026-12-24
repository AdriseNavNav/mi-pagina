import "../lector.css";
import BotonesLector from "@/components/libro/BotonesLector";
import { ProveedorMacros } from "@/components/libro/Texto";
import { hayFuentes } from "@/lib/zfc/fuentes";
import { libroZfc } from "@/lib/zfc/libro";

export default function Resultados({ children }: LayoutProps<"/math">) {
  if (!hayFuentes()) return children;
  return (
    <ProveedorMacros macros={libroZfc().macros}>
      <div className="lector">
        <div className="lector-pagina">
          <div className="lector-barra">
            <span />
            <BotonesLector />
          </div>
          {children}
        </div>
      </div>
    </ProveedorMacros>
  );
}
