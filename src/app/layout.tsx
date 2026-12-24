import type { Metadata } from "next";
import { Cormorant_Garamond, Open_Sans, Source_Serif_4 } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import Footer from "@/components/Footer";
import GuionInicial from "@/components/GuionInicial";
import Header from "@/components/Header";
import LuzDelCursor from "@/components/LuzDelCursor";
import Apuntadores from "@/components/libro/Apuntadores";
import { site } from "@/lib/site";
import { scriptTemaInicial } from "@/lib/tema-inicial";

const openSans = Open_Sans({ variable: "--font-open-sans", subsets: ["latin"] });

// Títulos de todo el sitio.
const cormorant = Cormorant_Garamond({ variable: "--font-cormorant", subsets: ["latin"] });

// Texto de los libros. Solo se descarga donde se usa.
const sourceSerif = Source_Serif_4({
  variable: "--font-source-serif",
  subsets: ["latin"],
  style: ["normal", "italic"],
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: site.nombre,
    template: `%s · ${site.nombreCorto}`,
  },
  description: site.descripcion,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${openSans.variable} ${cormorant.variable} ${sourceSerif.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <GuionInicial codigo={scriptTemaInicial} />
      </head>
      <body className="flex min-h-full flex-col">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
        <Apuntadores />
        <LuzDelCursor />
      </body>
    </html>
  );
}
