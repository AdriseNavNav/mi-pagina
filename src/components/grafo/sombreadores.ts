// Programas de WebGL del grafo. Todo se suma sobre el fondo oscuro, como luz: por eso el alfa es 0.

/** Ancho de las texturas que guardan un dato por nodo. */
export const FILA = 128;

/**
 * Color de lo demostrado según lo lejos que esté de lo aceptado: del verde del tronco al violeta y
 * magenta de las puntas. El azul queda para lo aceptado y el rojo para lo negado.
 */
export const PALETA: [number, [number, number, number]][] = [
  [0, [0.74, 1, 0.55]],
  [0.16, [0.24, 0.95, 0.52]],
  [0.42, [0.08, 0.8, 0.68]],
  [0.62, [0.42, 0.5, 1]],
  [0.8, [0.72, 0.36, 1]],
  [1, [1, 0.32, 0.72]],
];

export function colorDeNivel(l: number): [number, number, number] {
  const k = Math.max(1, PALETA.findIndex(([hasta]) => l <= hasta));
  const [[a, ca], [b, cb]] = [PALETA[k - 1], PALETA[k]];
  const t = Math.max(0, Math.min(1, (l - a) / (b - a)));
  return [0, 1, 2].map((i) => ca[i] + (cb[i] - ca[i]) * t) as [number, number, number];
}

const vec3 = (c: number[]) => `vec3(${c.map((x) => x.toFixed(3)).join(",")})`;
const PALETA_GLSL = PALETA.slice(1).map(([hasta, c], k) => `c = mix(c, ${vec3(c)}, smoothstep(${PALETA[k][0].toFixed(3)}, ${hasta.toFixed(3)}, l));`).join("\n  ");

// Lo que comparten: la cámara y cómo brilla cada nodo según su estado.
const COMUN = `#version 300 es
precision highp float;
uniform vec2 uVista;       // px
uniform vec3 uCamara;      // x, y, px por unidad
uniform vec2 uCentro;      // px, dónde cae la cámara
uniform float uDpr;
uniform sampler2D uAntes;  // estado, nivel (0..1), cuánto está encendido lo que cuelga
uniform sampler2D uAhora;
uniform sampler2D uFoco;   // 1 raíz, 2 rama, 3 el elegido
uniform float uEnfocado;   // 0..1
uniform float uDesde;      // segundos desde el último cambio
uniform float uOleada;     // segundos que tarda la luz en llegar al último nivel

vec4 aPantalla(vec2 px) { return vec4(px.x / uVista.x * 2. - 1., 1. - px.y / uVista.y * 2., 0., 1.); }
vec2 lugar(vec2 p) { return (p - uCamara.xy) * uCamara.z + uCentro; }
ivec2 celda(int i) { return ivec2(i % ${FILA}, i / ${FILA}); }
float foco(int i) { return floor(texelFetch(uFoco, celda(i), 0).r * 255. + .5); }

struct Luz { vec3 color; float brillo; float destello; float estado; float nivel; };

vec3 deNivel(float l) {
  vec3 c = ${vec3(PALETA[0][1])};
  ${PALETA_GLSL}
  return c;
}
// Con un nodo elegido: dorado, lo que usa; violeta, lo que lo usa.
const vec3 ORIGEN = vec3(1., .72, .24);
const vec3 DESTINO = vec3(.70, .42, 1.);
vec3 tinte(float estado, float nivel) {
  if (estado == 0.) return vec3(.40, .50, .50);
  if (estado == 1.) return vec3(.40, .72, 1.);
  if (estado == 2.) return vec3(1., .20, .25);
  if (estado == 4.) return vec3(1., .45, .18);
  if (estado == 5.) return vec3(1., .85, .30);
  return deNivel(nivel);
}
float fuerza(float estado) { return estado == 0. ? .22 : estado == 3. ? 1. : 1.15; }
Luz luz(int i, float oculto) {
  vec3 a = texelFetch(uAntes, celda(i), 0).rgb, b = texelFetch(uAhora, celda(i), 0).rgb;
  float ea = floor(a.x * 255. + .5), eb = floor(b.x * 255. + .5);
  // La luz llega a cada nodo según su nivel: se enciende por oleadas.
  float llega = eb >= 3. ? b.y * uOleada : 0.;
  float m = smoothstep(llega, llega + .4, uDesde);
  float destello = ea != eb && eb != 0. ? exp(-pow((uDesde - llega - .25) / .3, 2.)) : 0.;
  // Una punta con ramas plegadas brilla según lo que haya encendido dentro.
  float fa = fuerza(ea) * mix(1., .3 + .7 * a.z, oculto), fb = fuerza(eb) * mix(1., .3 + .7 * b.z, oculto);
  return Luz(mix(tinte(ea, a.y), tinte(eb, b.y), m), mix(fa, fb, m), destello, m > .5 ? eb : ea, b.y);
}
`;

/** Una rama por instancia: una curva de Bézier con grosor. */
export const RAMAS_V = `${COMUN}
layout(location=0) in vec2 aForma;   // t, lado
layout(location=1) in vec4 aPuntas;  // padre, hijo
layout(location=2) in vec2 aControl;
layout(location=3) in vec4 aDatos;   // grosor en cada punta, índices
layout(location=4) in vec2 aModo;    // opacidad, y la fuerza si es un arco de lo elegido
out vec3 vColor; out float vLado; out float vNucleo; out float vMedio; out float vNivel;
void main() {
  int a = int(aDatos.z), b = int(aDatos.w);
  Luz la = luz(a, 0.), lb = luz(b, 0.);
  float t = aForma.x, u = 1. - t;
  float fa = foco(a), fb = foco(b);
  bool juntos = fa > 0. && fb > 0. && (fa == fb || fa == 3. || fb == 3.);
  // Una rama solo está viva si lo están sus dos extremos.
  float viva = la.estado == 0. || lb.estado == 0. ? 0. : 1.;
  float brillo = mix(la.brillo, lb.brillo, t) * mix(.5, 1., viva) + 1.4 * mix(la.destello, lb.destello, t);
  brillo *= mix(1., juntos ? 1.35 : .12, uEnfocado) * aModo.x;
  if (aModo.y > 0.) brillo = juntos ? max(brillo, .35) * aModo.y * uEnfocado : 0.;
  vec3 color = mix(la.color, lb.color, t);
  if (juntos) color = mix(color, fa == 1. || fb == 1. ? ORIGEN : DESTINO, .9 * uEnfocado);
  vColor = color * brillo;
  vNivel = viva * (1. + mix(la.nivel, lb.nivel, t));
  float grosor = mix(aDatos.x, aDatos.y, t) * pow(uCamara.z / uDpr / .25, .5) * .5 * uDpr;
  vNucleo = max(grosor, .55 * uDpr);
  vMedio = vNucleo * 2.6 + 2. * uDpr;
  vLado = aForma.y * vMedio;
  vec2 p = u * u * aPuntas.xy + 2. * u * t * aControl + t * t * aPuntas.zw;
  vec2 d = u * (aControl - aPuntas.xy) + t * (aPuntas.zw - aControl);
  vec2 n = vec2(-d.y, d.x) / max(length(d), .0001);
  gl_Position = aPantalla(lugar(p) + n * vLado);
}`;

export const RAMAS_F = `#version 300 es
precision mediump float;
uniform float uPulso;   // fuerza de los pulsos: se apagan solos
uniform highp float uReloj;
in vec3 vColor; in float vLado; in float vNucleo; in float vMedio; in highp float vNivel;
out vec4 sale;
void main() {
  float d = abs(vLado);
  float nucleo = 1. - smoothstep(vNucleo - .7, vNucleo + .7, d);
  float borde = 1. - d / vMedio;
  float pulso = 0.;
  if (uPulso > 0. && vNivel > 0.) {
    float fase = fract(vNivel * 7. - uReloj * .45);
    pulso = uPulso * smoothstep(.72, 1., fase) * smoothstep(1., .985, fase);
  }
  sale = vec4(vColor * (nucleo * (.5 + 1.1 * pulso) + borde * borde * (.2 + .5 * pulso)), 0.);
}`;

/** Una punta de flecha en cada rama: va de lo que se usa a lo que se demuestra con ello. */
export const FLECHAS_V = `${COMUN}
layout(location=1) in vec4 aPuntas;
layout(location=2) in vec2 aControl;
layout(location=3) in vec4 aDatos;
layout(location=4) in vec2 aModo;
out vec3 vColor; out vec2 vPunta;
void main() {
  int a = int(aDatos.z), b = int(aDatos.w);
  Luz la = luz(a, 0.), lb = luz(b, 0.);
  float fa = foco(a), fb = foco(b);
  bool juntos = fa > 0. && fb > 0. && (fa == fb || fa == 3. || fb == 3.);
  float viva = la.estado == 0. || lb.estado == 0. ? .5 : 1.;
  float brillo = mix(la.brillo, lb.brillo, .5) * viva * mix(1., juntos ? 1.35 : .12, uEnfocado) * aModo.x;
  if (aModo.y > 0.) brillo = juntos ? max(brillo, .5) * min(1., aModo.y * 2.) * uEnfocado : 0.;
  vec3 color = mix(la.color, lb.color, .5);
  if (juntos) color = mix(color, fa == 1. || fb == 1. ? ORIGEN : DESTINO, .9 * uEnfocado);
  // Si la rama es muy corta en pantalla no cabe una flecha.
  float largo = length(aPuntas.zw - aPuntas.xy) * uCamara.z / uDpr;
  float cabe = smoothstep(13., 24., largo);
  vColor = mix(color, vec3(1.), .15) * brillo * cabe;
  float grosor = mix(aDatos.x, aDatos.y, .5) * pow(uCamara.z / uDpr / .25, .5) * .5;
  float talla = min(grosor * 1.4 + 2.3, largo * .22) * uDpr;
  const float t = .56;
  vec2 p = (1. - t) * (1. - t) * aPuntas.xy + 2. * (1. - t) * t * aControl + t * t * aPuntas.zw;
  vec2 d = (1. - t) * (aControl - aPuntas.xy) + t * (aPuntas.zw - aControl);
  d /= max(length(d), .0001);
  // Tres esquinas: la punta y las dos de atrás.
  vPunta = gl_VertexID == 0 ? vec2(1.4, 0.) : vec2(-1., gl_VertexID == 1 ? 1. : -1.);
  gl_Position = cabe * brillo <= 0. ? vec4(2., 2., 0., 1.) : aPantalla(lugar(p) + (d * vPunta.x + vec2(-d.y, d.x) * vPunta.y) * talla);
}`;

export const FLECHAS_F = `#version 300 es
precision mediump float;
in vec3 vColor; in vec2 vPunta;
out vec4 sale;
void main() {
  // Hueca por detrás, para que se lea como flecha y no como un nodo.
  float muesca = smoothstep(.0, .25, vPunta.x + 1. - .8 * (1. - abs(vPunta.y) / max(.001, (1.4 - vPunta.x) / 2.4)));
  sale = vec4(vColor * muesca, 0.);
}`;

export const ESTRELLAS_V = `${COMUN}
uniform float uTope;                 // tamaño máximo de un punto
layout(location=0) in vec4 aPos;     // x, y, índice, radio
layout(location=1) in vec3 aModo;    // axioma, opacidad, si tiene ramas plegadas
out vec3 vColor; out float vNucleo; out float vMitad; flat out vec2 vForma;
void main() {
  int i = int(aPos.z);
  Luz l = luz(i, aModo.z);
  float f = foco(i);
  bool puesta = l.estado == 1. || l.estado == 2. || l.estado == 5.;
  float radio = puesta ? max(aPos.w, 3.4) : aPos.w;
  if (l.estado == 0.) radio *= .85;
  if (f == 3.) radio *= 1. + .35 * uEnfocado;
  vNucleo = radio * pow(uCamara.z / uDpr / .25, .42) * uDpr * (1. + .5 * l.destello);
  float picos = puesta || aModo.x > .5 ? 1. : 0.;
  vMitad = min(picos > 0. ? vNucleo * 6. : vNucleo * 3.4 + 2. * uDpr, uTope * .5);
  vec3 color = l.color;
  if (!puesta && f > 0. && f < 3.) color = mix(color, f == 1. ? ORIGEN : DESTINO, .75 * uEnfocado);
  vColor = color * l.brillo * mix(1., f > 0. ? 1.25 : .12, uEnfocado) * (1. + 2.2 * l.destello) * aModo.y;
  vForma = vec2(l.estado == 2. || l.estado == 5. ? 1. : 0., picos * (l.estado == 0. ? .25 : 1.));
  gl_PointSize = vMitad * 2.;
  gl_Position = aPantalla(lugar(aPos.xy));
}`;

export const ESTRELLAS_F = `#version 300 es
precision mediump float;
in vec3 vColor; in float vNucleo; in float vMitad; flat in vec2 vForma;
out vec4 sale;
void main() {
  vec2 p = (gl_PointCoord * 2. - 1.) * vMitad;
  float r = length(p);
  float borde = max(0., 1. - r / vMitad);
  float centro = 1. - smoothstep(vNucleo - 1., vNucleo + 1., r);
  // Lo negado es un anillo.
  if (vForma.x > .5) centro = 1. - smoothstep(vNucleo * .22, vNucleo * .22 + 1.5, abs(r - vNucleo * 1.1));
  float luz = centro + borde * borde * borde * .55;
  if (vForma.y > 0.) {
    vec2 q = abs(p) / vNucleo;
    luz += vForma.y * (exp(-q.x * 5. - q.y * .55) + exp(-q.y * 5. - q.x * .55)) * borde;
  }
  sale = vec4(vColor * luz + dot(vColor, vec3(.33)) * centro * (1. - vForma.x) * .35, 0.);
}`;

/** Resplandor de fondo: una imagen pequeña, difuminada de antemano, que se estira. */
export const NIEBLA_V = `${COMUN}
uniform vec4 uCaja;  // x, y, ancho, alto
out vec2 vLugar;
void main() {
  vLugar = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = aPantalla(lugar(uCaja.xy + vLugar * uCaja.zw));
}`;

export const NIEBLA_F = `#version 300 es
precision mediump float;
uniform sampler2D uNieblaAntes;
uniform sampler2D uNiebla;
uniform float uMezcla;
uniform float uFuerza;
in vec2 vLugar; out vec4 sale;
void main() { sale = vec4(mix(texture(uNieblaAntes, vLugar).rgb, texture(uNiebla, vLugar).rgb, uMezcla) * uFuerza, 0.); }`;
