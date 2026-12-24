// Utilidades para leer LaTeX: comentarios, grupos, entornos y macros.

export function quitarComentarios(s: string): string {
  const salida: string[] = [];
  const lineas = s.replace(/\r\n?/g, "\n").split("\n");
  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i];
    let corte = -1;
    for (let j = 0; j < linea.length; j++) {
      if (linea[j] === "\\") j++;
      else if (linea[j] === "%") {
        corte = j;
        break;
      }
    }
    if (corte < 0) {
      salida.push(linea);
      continue;
    }
    const resto = linea.slice(0, corte);
    if (!resto.trim()) continue;
    // Un % al final pega la línea con la siguiente, como hace TeX.
    if (i + 1 < lineas.length) lineas[i + 1] = resto + lineas[i + 1].trimStart();
    else salida.push(resto);
  }
  return salida.join("\n");
}

const esLetra = (c: string | undefined) => c !== undefined && /[a-zA-Z]/.test(c);

/** Lee el argumento que empieza en i (salta espacios). Devuelve [contenido, posición siguiente]. */
export function leerGrupo(s: string, i: number): [string, number] {
  while (i < s.length && /\s/.test(s[i])) i++;
  if (i >= s.length) return ["", i];
  if (s[i] !== "{") {
    if (s[i] === "\\") {
      let j = i + 1;
      while (esLetra(s[j])) j++;
      if (j === i + 1) j++;
      return [s.slice(i, j), j];
    }
    return [s[i], i + 1];
  }
  let prof = 0;
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (c === "\\") j++;
    else if (c === "{") prof++;
    else if (c === "}" && --prof === 0) return [s.slice(i + 1, j), j + 1];
  }
  throw new Error(`Llave sin cerrar cerca de: ${s.slice(i, i + 60)}`);
}

/** Lee un argumento opcional [..] si lo hay. */
export function leerOpcional(s: string, i: number, saltarEspacios = false): [string | null, number] {
  let j = i;
  if (saltarEspacios) while (j < s.length && /\s/.test(s[j])) j++;
  if (s[j] !== "[") return [null, i];
  let prof = 0;
  for (let k = j; k < s.length; k++) {
    const c = s[k];
    if (c === "\\") k++;
    else if (c === "{") prof++;
    else if (c === "}") prof--;
    else if (c === "]" && prof === 0) return [s.slice(j + 1, k), k + 1];
  }
  throw new Error(`Corchete sin cerrar cerca de: ${s.slice(j, j + 60)}`);
}

/** Desde i (después de \begin{nombre}), devuelve [inicio de \end{nombre}, posición tras él]. */
export function finEntorno(s: string, i: number, nombre: string): [number, number] {
  const patron = new RegExp(`\\\\(begin|end)\\{${nombre.replace("*", "\\*")}\\}`, "g");
  patron.lastIndex = i;
  let prof = 1;
  for (let m = patron.exec(s); m; m = patron.exec(s)) {
    prof += m[1] === "begin" ? 1 : -1;
    if (prof === 0) return [m.index, patron.lastIndex];
  }
  throw new Error(`Falta \\end{${nombre}}`);
}

/**
 * s[i] es el $ que abre una fórmula: devuelve la posición del que la cierra.
 * Un $ dentro de llaves, como en \text{$x$ es transitivo}, pertenece a otra fórmula.
 */
export function finMate(s: string, i: number): number {
  let prof = 0;
  for (let j = i + 1; j < s.length; j++) {
    const c = s[j];
    if (c === "\\") j++;
    else if (c === "{") prof++;
    else if (c === "}") prof--;
    else if (c === "$" && prof <= 0) return j;
  }
  throw new Error(`Fórmula sin cerrar cerca de: ${s.slice(i, i + 60)}`);
}

/** Divide por un comando (\item, \\) o un carácter (&) que no esté dentro de llaves, fórmulas ni entornos. */
export function dividir(s: string, separador: string): string[] {
  const partes: string[] = [];
  const esComando = /^\\[a-z]/i.test(separador);
  let prof = 0;
  let entornos = 0;
  let actual = 0;
  let i = 0;
  while (i < s.length) {
    if (s.startsWith("\\begin{", i)) {
      entornos++;
      i += 7;
      prof++;
      continue;
    }
    if (s.startsWith("\\end{", i)) {
      entornos--;
      i += 5;
      prof++;
      continue;
    }
    if (prof === 0 && entornos === 0 && s.startsWith(separador, i) && !(esComando && esLetra(s[i + separador.length]))) {
      partes.push(s.slice(actual, i));
      i += separador.length;
      actual = i;
      continue;
    }
    const c = s[i];
    if (c === "\\") i++;
    else if (c === "$") i = finMate(s, i);
    else if (c === "{") prof++;
    else if (c === "}") prof--;
    i++;
  }
  partes.push(s.slice(actual));
  return partes;
}

/** Traduce las macros de preambulo/macros.tex a la lista que entiende KaTeX. */
export function macrosKatex(texto: string): Record<string, string> {
  const s = quitarComentarios(texto);
  const macros: Record<string, string> = {};
  const patron = /\\(newcommand|renewcommand|providecommand|DeclareMathOperator\*?|DeclarePairedDelimiter)(?![a-zA-Z])/g;
  for (let m = patron.exec(s); m; m = patron.exec(s)) {
    let i = patron.lastIndex;
    let nombre: string;
    [nombre, i] = leerGrupo(s, i);
    nombre = nombre.trim();
    let cuerpo: string;
    if (m[1].startsWith("DeclareMathOperator")) {
      [cuerpo, i] = leerGrupo(s, i);
      macros[nombre] = `\\operatorname${m[1].endsWith("*") ? "*" : ""}{${cuerpo}}`;
    } else if (m[1] === "DeclarePairedDelimiter") {
      let izq: string, der: string;
      [izq, i] = leerGrupo(s, i);
      [der, i] = leerGrupo(s, i);
      macros[nombre] = `\\mathopen{${izq}}#1\\mathclose{${der}}`;
      macros[`${nombre}Auto`] = `\\left${izq}#1\\right${der}`;
    } else {
      [, i] = leerOpcional(s, i, true);
      [, i] = leerOpcional(s, i, true);
      [cuerpo, i] = leerGrupo(s, i);
      macros[nombre] = cuerpo;
    }
    patron.lastIndex = i;
  }
  // Lo que KaTeX no acepta tal cual.
  macros["\\bigast"] = "\\mathop{\\ast}\\limits";
  macros["\\qedhere"] = "";
  macros["\\textup"] = "\\text{#1}";
  return macros;
}
