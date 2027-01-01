// Datos generales del sitio. Edita aquí nombre, descripción y enlaces.
export const site = {
  nombre: "Carlos Adrián Navarro Navarro",
  nombreCorto: "Adrián Navarro",
  descripcion:
    "Estudiante de Matemáticas Aplicadas y Física en la Facultad de Ciencias, UABC. Investigación, proyectos y documentos.",
  ubicacion: "Playas de Rosarito, Baja California",
  github: "https://github.com/AdriseNavNav",
  blog: "https://blogpleyades.wordpress.com/",
};

export const navegacion = [
  { href: "/", label: "Inicio" },
  { href: "/sobre-mi", label: "Sobre mí" },
  { href: "/investigacion", label: "Investigación" },
  { href: "/proyectos", label: "Proyectos" },
  { href: "/libros", label: "Libros" },
  { href: "/documentos", label: "Documentos y CV" },
] as const;

// Redes sociales. Deja la URL vacía ("") para ocultar una red.
export type Red = {
  id: "github" | "linkedin" | "instagram" | "youtube" | "wattpad" | "wordpress";
  nombre: string;
  url: string;
};

export const redes: Red[] = [
  { id: "github", nombre: "GitHub", url: site.github },
  { id: "linkedin", nombre: "LinkedIn", url: "" }, // TODO(Adrián): tu perfil de LinkedIn
  { id: "youtube", nombre: "YouTube", url: "https://www.youtube.com/@YetAnotherAlgebra" },
  { id: "instagram", nombre: "Instagram", url: "https://www.instagram.com/axiomandtheorem" },
  { id: "wattpad", nombre: "Wattpad", url: "https://www.wattpad.com/user/AdriseNav" },
  { id: "wordpress", nombre: "WordPress", url: site.blog },
];
