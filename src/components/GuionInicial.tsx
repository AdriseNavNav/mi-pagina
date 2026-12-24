"use client";

/** Script que corre antes de pintar la página. Solo se ejecuta en el HTML que manda el servidor. */
export default function GuionInicial({ codigo }: { codigo: string }) {
  return <script type={typeof window === "undefined" ? "text/javascript" : "text/plain"} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: codigo }} />;
}
