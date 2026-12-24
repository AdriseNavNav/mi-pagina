// Demostraciones que no están en las fichas porque el libro ya parte del axioma de elección.
//
// El libro demuestra «si vale el lema de Zorn, vale elección» y, aparte, el lema de Zorn con
// elección. Si en el grafo se acepta el lema de Zorn como axioma, lo primero ya da elección.
// Aquí se anota cada una de esas vueltas: [lo que se concluye, lo que se usa], con las etiquetas del libro.
export const EQUIVALENCIAS: [string, string[]][] = [
  ["ax:eleccion", ["teo:eleccion-exacta", "lema:eleccion-funcion", "lema:eleccion-valor", "prop:valor-par"]],
  ["teo:eleccion-exacta", ["teo:buen-orden", "prop:buen-orden-implica-eleccion"]],
  ["teo:eleccion-exacta", ["teo:zorn", "teo:zorn-implica-ac"]],
  ["teo:zorn", ["teo:hausdorff", "prop:hausdorff-implica-zorn"]],
  ["teo:buen-orden", ["teo:comparabilidad", "prop:comparabilidad-implica-buen-orden"]],
  ["teo:comparabilidad", ["teo:enumeracion", "prop:enumeracion-implica-comparabilidad"]],
];
