import DATOS from './datos/fertilizantes-distribucion.json';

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

/** Tonnes a year the country imports with `ureaKt` thousand tonnes of urea made here. */
export const importadoAño = (ureaKt: number) => Math.max(0, D.reglas.importacionT - ureaKt * 1000);

/** Tonnes a year of fertilizer that start at each place (a plant's port, a port of entry), all of it: the player's part and the rest. */
export function origenesFert(ureaKt: number): OrigenFert[] {
  const m = new Map<string, OrigenFert>();
  const de = (clave: string) => m.get(clave) ?? (m.set(clave, { clave, nacional: 0, importado: 0 }), m.get(clave)!);
  const imp = importadoAño(ureaKt);
  for (const [id, t] of Object.entries(D.puertos)) de(`puerto:${id}`).importado += (imp * t) / IMPORTADO_2020;
  de(D.reglas.origenes.urea).nacional += ureaKt * 1000;
  de(D.reglas.origenes.fosfatados).nacional += D.reglas.fertinalNacionalT;
  return [...m.values()];
}

/** A port's share of the imported fertilizer (0–1). */
export const partePuerto = (id: string) => (D.puertos[id] ?? 0) / IMPORTADO_2020;
