import RedesSociales from "@/components/RedesSociales";
import { site } from "@/lib/site";

export default function Footer() {
  return (
    <footer className="mt-auto">
      <div className="junta" />
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-5 pb-8 pt-14 text-sm text-texto-suave sm:flex-row sm:items-center sm:justify-between">
        <p>
          {site.nombre} · {site.ubicacion}
        </p>
        <RedesSociales tamano="sm" />
      </div>
    </footer>
  );
}
