#!/usr/bin/env bash
# Saca del PDF del libro lo que la web no puede componer desde los .tex:
# las figuras de TikZ (SVG) y las láminas de la portada y de las partes (JPG).
#
#   scripts/figuras-y-portadas.sh RUTA/libro.pdf
#
# Necesita poppler (pdftocairo y pdftoppm). Si cambia la edición del libro, revisa las páginas.
set -euo pipefail

pdf="$1"
destino="$(dirname "$0")/../public/libros/zfc"
mkdir -p "$destino/figuras" "$destino/portadas"

# número de la figura, página del PDF y recorte en puntos: x y ancho alto
figura() {
  pdftocairo -svg -f "$2" -l "$2" -x "$3" -y "$4" -W "$5" -H "$6" -paperw "$5" -paperh "$6" -nocenter \
    "$pdf" "$destino/figuras/figura-$1.svg"
}
figura 3.1 50 195 490 200 56
figura 11.1 706 184 74 220 126
figura 11.2 840 226 108 138 136

# nombre y página del PDF
lamina() {
  pdftoppm -jpeg -jpegopt quality=88,optimize=y -r 160 -singlefile -f "$2" -l "$2" "$pdf" "$destino/portadas/$1"
}
lamina portada 1
lamina parte-1 19
lamina parte-2 125
lamina parte-3 909
lamina parte-4 2291
