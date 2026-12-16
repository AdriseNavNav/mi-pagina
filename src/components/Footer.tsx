import { site } from "@/lib/site";

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-white/10">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-5 py-8 text-sm text-texto-suave sm:flex-row sm:items-center sm:justify-between">
        <p>
          {site.nombre} · {site.ubicacion}
        </p>
        <a href={site.github} className="enlace" target="_blank" rel="noreferrer">
          GitHub
        </a>
      </div>
    </footer>
  );
}
