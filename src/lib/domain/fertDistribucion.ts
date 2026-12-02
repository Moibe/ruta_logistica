import DATOS from './datos/fertilizantes-distribucion.json';
import { REGLAS_BIEN } from './fertBienestar';

/**
 * Where the fertilizer goes (`datos/fertilizantes-distribucion.json`). The
 * fields of each state ask for their share of the country's fertilized area
 * (SIAP). The country makes Pro-Agroindustria's urea, as its plants come back,
 * and what Fertinal doesn't export; the rest is imported, through each port in
 * the share it came in by (SEMAR): a tonne of urea made here is one not
 * imported. Half of it all reaches the fields without the player, as in the
 * other chains; the other half waits at the plant's port or the port of entry
 * for the player's trains, which leave it at their stops in the states that
 * ask for it.
 */

type Json = {
  corte: string;
  fuentes: Record<string, { fuente: string; url: string }>;
  reglas: {
    consumoT: number;
    consumoDato: string;
    importacionT: number;
    importacionDato: string;
    fertinalNacionalT: number;
    fertinalDato: string;
    parteJugador: number;
    parteDato: string;
    repartoDato: string;
    puertosDato: string;
    origenes: { urea: string; fosfatados: string };
    origenesDato: string;
    diasPatio: number;
  };
  estados: Record<string, { fertilizada: number; sembrada: number }>;
  puertos: Record<string, number>;
};

const D = DATOS as unknown as Json;
export const REGLAS_DIST = D.reglas;
export const fuenteDist = (k: string) => D.fuentes[k];
export const FUENTES_DIST = Object.values(D.fuentes);
export const ESTADOS_FERT = Object.keys(D.estados);

const FERTILIZADA = Object.values(D.estados).reduce((s, e) => s + e.fertilizada, 0);
/** A state's share of the country's fertilized area (0–1). */
export const parteEstado = (estado: string) => (D.estados[estado]?.fertilizada ?? 0) / FERTILIZADA;
export const hectareasFertilizadas = (estado: string) => D.estados[estado]?.fertilizada ?? 0;

const IMPORTADO_2020 = Object.values(D.puertos).reduce((s, t) => s + t, 0);

export type OrigenFert = { clave: string; nacional: number; importado: number };

/** All the fertilizer that moves as cargo in a year, tonnes: what's imported and what Fertinal leaves in the country (with no urea made here). */
export const TOTAL_CARGA = D.reglas.importacionT + D.reglas.fertinalNacionalT;

export type FlujosFert = {
  /** The market's fertilizer, by where it starts (the player's trains carry half). */
  general: OrigenFert[];
  /** Fertilizantes para el Bienestar's, by where it starts (all of it for the player's trains). */
  programa: OrigenFert[];
  /** Tonnes a year imported in all. */
  importado: number;
  /** Tonnes a year the program gets from Pemex, and imports. */
  programaPemex: number;
  programaImportado: number;
};

/**
 * Where the fertilizer starts in a year, tonnes, with `ureaKt` thousand tonnes of urea made here and
 * Fertilizantes para el Bienestar asking for `programa` (tonnes a year by state). The program takes
 * Pemex's first, the urea of Pro-Agroindustria and Fertinal's DAP (even what Fertinal would export),
 * and imports the rest; the market keeps what's left of the country's and imports what its fields
 * still lack. With no program, it's part 2's: what's imported less the urea made here.
 */
export function flujosFert(ureaKt: number, programa: ReadonlyMap<string, number>): FlujosFert {
  const urea = ureaKt * 1000;
  const P = [...programa.values()].reduce((s, t) => s + t, 0);
  const U = P * REGLAS_BIEN.parteUrea;
  const Up = Math.min(U, urea);
  const Dp = Math.min(P - U, REGLAS_BIEN.fertinalT);
  const progImp = P - Up - Dp;
  const genUrea = urea - Up;
  const genFertinal = Math.max(0, D.reglas.fertinalNacionalT - Dp);
  const genImp = Math.max(0, TOTAL_CARGA - P - genUrea - genFertinal);
  const lista = (nacUrea: number, nacFos: number, imp: number) => {
    const m = new Map<string, OrigenFert>();
    const de = (clave: string) => m.get(clave) ?? (m.set(clave, { clave, nacional: 0, importado: 0 }), m.get(clave)!);
    for (const [id, t] of Object.entries(D.puertos)) de(`puerto:${id}`).importado += (imp * t) / IMPORTADO_2020;
    de(D.reglas.origenes.urea).nacional += nacUrea;
    de(D.reglas.origenes.fosfatados).nacional += nacFos;
    return [...m.values()];
  };
  return {
    general: lista(genUrea, genFertinal, genImp),
    programa: lista(Up, Dp, progImp),
    importado: genImp + progImp,
    programaPemex: Up + Dp,
    programaImportado: progImp,
  };
}

/** Tonnes a year a state's fields ask the market for: its share of all of it, less what the program brings it. */
export const generalEstado = (estado: string, programa: ReadonlyMap<string, number>) =>
  Math.max(0, TOTAL_CARGA * parteEstado(estado) - (programa.get(estado) ?? 0));

/** A port's share of the imported fertilizer (0–1). */
export const partePuerto = (id: string) => (D.puertos[id] ?? 0) / IMPORTADO_2020;
