// Programas de WebGL del grafo. Todo se suma sobre el muro oscuro, como luz: por eso el alfa es 0.

/** Ancho de las texturas que guardan un dato por nodo. */
export const FILA = 128;

// Lo que comparten: la cámara y cómo brilla cada nodo según su estado.
const COMUN = `#version 300 es
precision highp float;
uniform vec2 uVista;       // px
uniform vec3 uCamara;      // x, y, px por unidad
uniform vec2 uCentro;      // px, dónde cae la cámara
uniform float uDpr;
uniform sampler2D uAntes;  // estado, nivel
uniform sampler2D uAhora;
uniform sampler2D uFoco;   // 1 raíz, 2 rama, 3 el elegido
uniform float uEnfocado;   // 0..1
uniform float uDesde;      // segundos desde el último cambio
uniform float uRitmo;      // segundos por nivel

vec4 aPantalla(vec2 px) { return vec4(px.x / uVista.x * 2. - 1., 1. - px.y / uVista.y * 2., 0., 1.); }
vec2 lugar(vec2 p) { return (p - uCamara.xy) * uCamara.z + uCentro; }
ivec2 celda(int i) { return ivec2(i % ${FILA}, i / ${FILA}); }
float foco(int i) { return floor(texelFetch(uFoco, celda(i), 0).r * 255. + .5); }

struct Luz { vec3 color; float brillo; float destello; float estado; float nivel; };

vec3 tinte(float estado, float nivel, float definicion) {
  if (estado == 0.) return vec3(.42, .53, .47);
  if (estado == 1.) return vec3(.36, .70, 1.);
  if (estado == 2.) return vec3(1., .22, .27);
  if (estado == 4.) return vec3(1., .40, .26);
  if (estado == 5.) return vec3(1., .30, .62);
  float l = clamp(nivel / 70., 0., 1.);
  if (definicion > .5) return mix(vec3(1., .90, .50), vec3(.80, .58, .16), l);
  vec3 cerca = vec3(.80, 1., .62), medio = vec3(.20, .95, .50), lejos = vec3(.03, .58, .42);
  return l < .3 ? mix(cerca, medio, l / .3) : mix(medio, lejos, (l - .3) / .7);
}
float fuerza(float estado, float nivel) {
  if (estado == 0.) return .2;
  if (estado == 3.) return mix(1., .62, clamp(nivel / 70., 0., 1.));
  return 1.15;
}
Luz luz(int i, float definicion) {
  vec2 a = floor(texelFetch(uAntes, celda(i), 0).rg * 255. + .5), b = floor(texelFetch(uAhora, celda(i), 0).rg * 255. + .5);
  // La luz llega a cada nodo según su nivel: se enciende por oleadas.
  float llega = b.x >= 3. ? b.y * uRitmo : 0.;
  float m = smoothstep(llega, llega + .4, uDesde);
  float destello = a.x != b.x && b.x != 0. ? exp(-pow((uDesde - llega - .25) / .3, 2.)) : 0.;
  return Luz(mix(tinte(a.x, a.y, definicion), tinte(b.x, b.y, definicion), m), mix(fuerza(a.x, a.y), fuerza(b.x, b.y), m), destello, m > .5 ? b.x : a.x, b.y);
}
`;

export const RAMAS_V = `${COMUN}
layout(location=0) in vec2 aPos;
layout(location=1) in vec2 aNormal;
layout(location=2) in vec4 aDatos;  // lado, t, grosor, y la fuerza si es un arco de lo elegido
layout(location=3) in vec4 aNodos;  // padre, hijo, y si son definiciones
out vec3 vColor; out float vLado; out float vNucleo; out float vMedio; out float vNivel; out float vViva;
void main() {
  int a = int(aNodos.x), b = int(aNodos.y);
  Luz la = luz(a, aNodos.z), lb = luz(b, aNodos.w);
  float t = aDatos.y;
  float fa = foco(a), fb = foco(b);
  bool juntos = fa > 0. && fb > 0. && (fa == fb || fa == 3. || fb == 3.);
  float brillo = mix(la.brillo, lb.brillo, t);
  // Una rama solo está viva si lo están sus dos extremos.
  float viva = min(la.estado == 0. ? 0. : 1., lb.estado == 0. ? 0. : 1.);
  brillo *= mix(.5, 1., viva) + 1.4 * mix(la.destello, lb.destello, t);
  brillo *= mix(1., juntos ? 1.35 : .1, uEnfocado);
  if (aDatos.w > 0.) brillo = juntos ? max(brillo, .35) * aDatos.w * uEnfocado : 0.;
  vColor = mix(la.color, lb.color, t) * brillo;
  vNivel = mix(la.nivel, lb.nivel, t);
  vViva = viva;
  float grosor = aDatos.z * pow(uCamara.z / .25, .5) * .5 * uDpr;
  vNucleo = max(grosor, .55 * uDpr);
  vMedio = vNucleo * 3.2 + 2.5 * uDpr;
  vLado = aDatos.x * vMedio;
  gl_Position = aPantalla(lugar(aPos) + aNormal * vLado);
}`;

export const RAMAS_F = `#version 300 es
precision highp float;
uniform float uReloj;
in vec3 vColor; in float vLado; in float vNucleo; in float vMedio; in float vNivel; in float vViva;
out vec4 sale;
void main() {
  float d = abs(vLado);
  float nucleo = 1. - smoothstep(vNucleo - .7, vNucleo + .7, d);
  float halo = exp(-4. * d * d / (vMedio * vMedio)) - .018;
  // Pulsos que suben de los axiomas hacia los teoremas.
  float fase = fract(vNivel * .085 - uReloj * .3);
  float pulso = vViva * smoothstep(.72, 1., fase) * smoothstep(1., .985, fase);
  sale = vec4(vColor * (nucleo * (.42 + 1.1 * pulso) + max(halo, 0.) * (.15 + .5 * pulso)), 0.);
}`;

export const HILOS_V = `${COMUN}
uniform float uFuerza;
layout(location=0) in vec2 aPos;
layout(location=1) in vec4 aDatos;  // padre, hijo, t, atenuación
out vec3 vColor;
void main() {
  int a = int(aDatos.x), b = int(aDatos.y);
  Luz la = luz(a, 0.), lb = luz(b, 0.);
  float fa = foco(a), fb = foco(b);
  bool juntos = fa > 0. && fb > 0. && (fa == fb || fa == 3. || fb == 3.);
  float viva = la.estado == 0. || lb.estado == 0. ? .07 : 1.;
  float destello = aDatos.z < .5 ? la.destello : lb.destello;
  vColor = (aDatos.z < .5 ? la.color : lb.color) * viva * aDatos.w * uFuerza * (1. + 3. * destello) * mix(1., juntos ? 1.7 : .06, uEnfocado);
  gl_Position = aPantalla(lugar(aPos));
}`;

export const HILOS_F = `#version 300 es
precision highp float;
in vec3 vColor; out vec4 sale;
void main() { sale = vec4(vColor, 0.); }`;

export const ESTRELLAS_V = `${COMUN}
uniform float uReloj;
uniform float uNube;        // 1: solo el resplandor de fondo
uniform float uTope;        // tamaño máximo de un punto
layout(location=0) in vec2 aPos;
layout(location=1) in vec4 aDatos;  // índice, radio, clase (0 resultado, 1 definición, 2 axioma), azar
out vec3 vColor; out float vNucleo; out float vMitad; flat out vec4 vForma;
void main() {
  int i = int(aDatos.x);
  Luz l = luz(i, aDatos.z == 1. ? 1. : 0.);
  float f = foco(i);
  float brillo = l.brillo * mix(1., f > 0. ? 1.25 : .1, uEnfocado) * (1. + 2.2 * l.destello);
  bool puesta = l.estado == 1. || l.estado == 2. || l.estado == 5.;
  float radio = aDatos.y;
  if (puesta) radio = max(radio, 3.4);
  if (l.estado == 0.) radio *= .85;
  if (f == 3.) radio *= 1. + .35 * uEnfocado;
  vNucleo = radio * pow(uCamara.z / .25, .42) * uDpr * (1. + .5 * l.destello);
  float titila = 1. + .22 * sin(uReloj * (1. + 2. * aDatos.w) + aDatos.w * 40.) * (l.estado == 0. ? 0. : 1.);
  if (l.estado == 5.) titila = 1. + .6 * sin(uReloj * 7.);
  float picos = puesta || aDatos.z == 2. ? 1. : 0.;
  vMitad = picos > 0. ? vNucleo * 7. : vNucleo * 4.2 + 2. * uDpr;
  vColor = l.color * brillo * titila;
  if (uNube > .5) {
    vMitad = min(110. * pow(uCamara.z, .8) * uDpr, 190. * uDpr);
    vColor = l.estado == 0. ? vec3(0.) : l.color * brillo * .032 * smoothstep(3., .5, uCamara.z);
  }
  vMitad = min(vMitad, uTope * .5);
  // De lejos los puntos se amontonan: se quedan con menos halo para que no se vuelva todo blanco.
  float lejos = smoothstep(.12, .8, uCamara.z / uDpr);
  vForma = vec4(aDatos.z == 1. ? 1. : 0., l.estado == 2. || l.estado == 5. ? 1. : 0., picos * (l.estado == 0. ? .25 : 1.), max(lejos, picos));
  vColor *= mix(.62, 1., vForma.w);
  gl_PointSize = vMitad * 2.;
  gl_Position = aPantalla(lugar(aPos));
}`;

export const ESTRELLAS_F = `#version 300 es
precision highp float;
uniform float uNube;
in vec3 vColor; in float vNucleo; in float vMitad; flat in vec4 vForma;
out vec4 sale;
void main() {
  vec2 p = (gl_PointCoord * 2. - 1.) * vMitad;
  float r = length(p);
  float borde = max(0., 1. - r / vMitad);
  if (uNube > .5) { sale = vec4(vColor * borde * borde, 0.); return; }
  // Las definiciones son rombos; lo negado, un anillo.
  float d = vForma.x > .5 ? (abs(p.x) + abs(p.y)) * .82 : r;
  float centro = 1. - smoothstep(vNucleo - 1., vNucleo + 1., d);
  if (vForma.y > .5) centro = 1. - smoothstep(vNucleo * .22, vNucleo * .22 + 1.5, abs(r - vNucleo * 1.1));
  float halo = exp(-r / (vNucleo * 1.25)) * borde;
  vec2 q = abs(p) / vNucleo;
  float picos = vForma.z * (exp(-q.x * 5. - q.y * .55) + exp(-q.y * 5. - q.x * .55)) * borde;
  vec3 blanco = vec3(dot(vColor, vec3(.33))) * centro * (vForma.y > .5 ? 0. : .45 * vForma.w);
  sale = vec4(vColor * (centro + halo * mix(.22, .75, vForma.w) + picos * 1.1) + blanco, 0.);
}`;

/** Polvo de estrellas muy lejanas, que casi no se mueve con la cámara. */
export const POLVO_V = `${COMUN}
uniform float uReloj;
layout(location=0) in vec4 aPos;  // x, y, profundidad, azar
out float vBrillo;
void main() {
  vec2 p = fract(aPos.xy - vec2(-uCamara.x, -uCamara.y) * -.00006 * aPos.z);
  vBrillo = (.12 + .4 * aPos.w * aPos.w) * (.75 + .25 * sin(uReloj * (.4 + aPos.w) + aPos.x * 60.)) * mix(1., .5, uEnfocado);
  gl_PointSize = (1. + 1.4 * aPos.z * aPos.w) * uDpr;
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;

export const POLVO_F = `#version 300 es
precision highp float;
in float vBrillo; out vec4 sale;
void main() {
  float r = length(gl_PointCoord * 2. - 1.);
  sale = vec4(vec3(.72, .90, .80) * vBrillo * (1. - r * r), 0.) * step(r, 1.);
}`;
