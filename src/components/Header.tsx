import Link from "next/link";
import MenuMovil from "@/components/MenuMovil";
import { navegacion, site } from "@/lib/site";

export default function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-fondo">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-5">
        <Link href="/" className="flex items-center gap-2 font-titulo text-2xl font-semibold text-white">
          <span aria-hidden className="text-acento">∑</span>
          {site.nombreCorto}
        </Link>

        {/* Navegación de escritorio */}
        <nav className="hidden md:block" aria-label="Principal">
          <ul className="flex gap-6 text-sm">
            {navegacion.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="text-texto-suave decoration-acento underline-offset-8 transition-colors hover:text-texto hover:underline">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <MenuMovil />
      </div>
    </header>
  );
}
