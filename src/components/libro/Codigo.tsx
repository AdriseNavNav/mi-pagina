"use client";

import { memo, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { anchoSimbolo, colorear } from "@/lib/proof";
import Texto from "./Texto";

const RAIZ = "/math/proposition";
/** Con más líneas que estas solo se dibujan las que se ven. */
const LINEAS_ENTERAS = 1200;
const ALTO = 20; // px por línea, igual que en globals.css

const archivos = new Map<string, Promise<string>>();
let definidos: Promise<Record<string, string>> | undefined;

function pedir(ruta: string) {
  return fetch(ruta).then((r) => {
    if (!r.ok) throw new Error(`${r.status} al pedir ${ruta}`);
    return r;
  });
}

function leerArchivo(carpeta: string) {
  let archivo = archivos.get(carpeta);
  if (!archivo) {
    archivo = pedir(`${RAIZ}/${carpeta}/demostracion.proof`).then((r) => r.text());
    archivos.set(carpeta, archivo);
    archivo.catch(() => archivos.delete(carpeta));
  }
  return archivo;
}

function leerDefinidos() {
  definidos ??= pedir("/math/simbolos.json").then((r) => r.json());
  // Sin la lista, el código se ve igual pero esos nombres no enlazan.
  return definidos.catch(() => {
    definidos = undefined;
    return {};
  });
}

// ¿Se dibujan los símbolos? Se recuerda para todos los archivos.
const CLAVE = "lector-simbolos";
const oyentes = new Set<() => void>();
let simbolos: boolean | undefined;
const leerSimbolos = () => (simbolos ??= localStorage.getItem(CLAVE) !== "no");
function cambiarSimbolos(si: boolean) {
  simbolos = si;
  localStorage.setItem(CLAVE, si ? "si" : "no");
  for (const o of oyentes) o();
}
const suscribir = (o: () => void) => {
  oyentes.add(o);
  return () => oyentes.delete(o);
};

/** Lo que ya se copió: el botón sigue diciéndolo aunque se cambie de lenguaje y se vuelva. */
const copiados = new Set<string>();

const Linea = memo(function Linea({ texto, numero, conSimbolos, nombres }: { texto: string; numero: number; conSimbolos: boolean; nombres: Record<string, string> }) {
  return (
    <div className="codigo-linea">
      <span className="codigo-numero" aria-hidden>
        {numero}
      </span>
      <code>
        {colorear(texto, conSimbolos, nombres).map((t, i) => {
          const clase = t.simbolo ? "p-simbolo" : t.clase && `p-${t.clase}`;
          const dentro = t.simbolo ? (
            <span className={clase} style={{ width: `${anchoSimbolo(t.simbolo)}ch` }} title={t.texto}>
              {t.simbolo}
            </span>
          ) : clase ? (
            <span className={clase}>{t.texto}</span>
          ) : (
            t.texto
          );
          return (
            <span key={i}>
              {t.hueco && <span style={{ display: "inline-block", width: `${t.hueco}ch` }} />}
              {t.carpeta ? <a href={`${RAIZ}/${t.carpeta}`}>{dentro}</a> : dentro}
            </span>
          );
        })}
      </code>
    </div>
  );
});

type Props = {
  carpeta: string;
  lineas: number;
  bytes: number;
  /** Axiomas de los que depende la demostración (HTML). */
  axiomas: string;
};

function tamano(bytes: number) {
  return bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1000)).toLocaleString("es-MX")} KB` : `${(bytes / 1e6).toLocaleString("es-MX", { maximumFractionDigits: 1 })} MB`;
}

/** Archivo .proof de un resultado, con los colores y símbolos de la extensión de VS Code. */
export default function Codigo({ carpeta, lineas, bytes, axiomas }: Props) {
  const [archivo, setArchivo] = useState<{ lineas: string[]; nombres: Record<string, string> } | "error" | null>(null);
  const [intento, setIntento] = useState(0);
  const [copiado, setCopiado] = useState(() => copiados.has(carpeta));
  const [veces, setVeces] = useState(0);
  const conSimbolos = useSyncExternalStore(suscribir, leerSimbolos, () => true);
  const marco = useRef<HTMLDivElement>(null);
  const [desde, setDesde] = useState(0);
  const url = `${RAIZ}/${carpeta}/demostracion.proof`;

  useEffect(() => {
    let vigente = true;
    Promise.all([leerArchivo(carpeta), leerDefinidos()]).then(
      ([texto, nombres]) => vigente && setArchivo({ lineas: texto.trimEnd().split("\n"), nombres }),
      () => vigente && setArchivo("error"),
    );
    return () => {
      vigente = false;
    };
  }, [carpeta, intento]);

  const listo = archivo !== null && archivo !== "error" ? archivo : null;
  const total = listo?.lineas.length ?? lineas;
  const porTramos = total > LINEAS_ENTERAS;
  // Se dibuja de 100 en 100 líneas para no hacerlo en cada paso del desplazamiento.
  const primera = porTramos ? Math.max(0, desde - 100) : 0;
  const ultima = porTramos ? Math.min(total, desde + 300) : total;
  const ancho = useMemo(() => Math.max(0, ...(listo && porTramos ? listo.lineas.map((l) => l.length) : [])), [listo, porTramos]);

  async function copiar() {
    await navigator.clipboard.writeText(await leerArchivo(carpeta));
    copiados.add(carpeta);
    setCopiado(true);
    setVeces((n) => n + 1);
  }

  return (
    <div className="codigo-proof">
      <div className="codigo-barra">
        <span className="codigo-nombre">{carpeta}.proof</span>
        <span className="codigo-datos">
          {lineas.toLocaleString("es-MX")} {lineas === 1 ? "línea" : "líneas"} · {tamano(bytes)}
        </span>
        <span className="codigo-botones">
          <button type="button" aria-pressed={conSimbolos} onClick={() => cambiarSimbolos(!conSimbolos)} title="Dibuja forall, exists, ->… como símbolos. El archivo no cambia.">
            ∀ Símbolos
          </button>
          <button type="button" onClick={copiar} disabled={!listo} className="codigo-copiar" data-recien={veces > 0 || undefined}>
            {/* La clave repite el efecto cada vez que se copia. */}
            <svg key={veces} viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              {copiado ? <path d="M2.5 8.5l3.6 3.6 7.4-8" pathLength="1" /> : <path d="M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3" />}
            </svg>
            <span aria-live="polite">{copiado ? "Copiado" : "Copiar"}</span>
          </button>
          <a href={url} target="_blank" rel="noreferrer">
            Abrir archivo
          </a>
        </span>
      </div>
      <div
        ref={marco}
        className="codigo-marco"
        tabIndex={0}
        role="region"
        aria-label={`Código de ${carpeta}`}
        onScroll={porTramos ? () => setDesde(Math.floor(marco.current!.scrollTop / ALTO / 100) * 100) : undefined}
      >
        {archivo === "error" ? (
          <p className="codigo-aviso">
            No se pudo cargar el archivo.{" "}
            <button
              type="button"
              onClick={() => {
                setArchivo(null);
                setIntento((n) => n + 1);
              }}
            >
              Volver a intentar
            </button>
          </p>
        ) : listo ? (
          <div
            className="codigo-lineas"
            style={porTramos ? { height: total * ALTO, paddingTop: primera * ALTO, minWidth: `calc(${ancho}ch + 6rem)` } : undefined}
          >
            {listo.lineas.slice(primera, ultima).map((l, i) => (
              <Linea key={primera + i} texto={l} numero={primera + i + 1} conSimbolos={conSimbolos} nombres={listo.nombres} />
            ))}
          </div>
        ) : (
          <p className="codigo-aviso" style={{ height: Math.min(lineas, 24) * ALTO }}>
            Cargando el código…
          </p>
        )}
      </div>
      {axiomas && <Texto className="codigo-axiomas" html={`Axiomas de los que depende: ${axiomas}.`} />}
    </div>
  );
}
