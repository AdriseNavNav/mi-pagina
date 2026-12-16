// Datos generales del sitio. Edita aquí nombre, descripción y enlaces.
export const site = {
  nombre: "Carlos Adrián Navarro Navarro",
  nombreCorto: "Adrián Navarro",
  descripcion:
    "Estudiante de Matemáticas Aplicadas y Física en la Facultad de Ciencias, UABC. Investigación, proyectos y documentos.",
  ubicacion: "Playas de Rosarito, Baja California",
  github: "https://github.com/AdriseNavNav",
};

export const navegacion = [
  { href: "/", label: "Inicio" },
  { href: "/sobre-mi", label: "Sobre mí" },
  { href: "/investigacion", label: "Investigación" },
  { href: "/proyectos", label: "Proyectos" },
  { href: "/documentos", label: "Documentos y CV" },
] as const;
