import Link from "next/link";
import { navegacion, site } from "@/lib/site";

export default function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-black/85 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-3">
        <Link href="/" className="flex items-center gap-2 font-slab text-lg text-white">
          <span aria-hidden className="text-acento">∑</span>
          {site.nombreCorto}
        </Link>

        {/* Navegación de escritorio */}
        <nav className="hidden md:block" aria-label="Principal">
          <ul className="flex gap-6 text-sm">
            {navegacion.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="text-texto-suave transition-colors hover:text-acento">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Menú móvil sin JavaScript */}
        <details className="relative md:hidden">
          <summary className="cursor-pointer list-none rounded px-2 py-1 text-2xl leading-none text-white" aria-label="Abrir menú">
            ☰
          </summary>
          <ul className="absolute right-0 mt-2 w-52 rounded-lg border border-white/10 bg-neutral-950 p-2 shadow-xl">
            {navegacion.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="block rounded px-3 py-2 text-sm text-texto-suave hover:bg-white/5 hover:text-acento">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      </div>
    </header>
  );
}
