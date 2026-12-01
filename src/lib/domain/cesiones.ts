import DATOS from './datos/cesiones.json';
import { añoDecimal, horasDeFecha } from './calendario';
import { HORAS_POR_MES } from './obras';
import { fuentePuerto, ingresoPuerto, REGLAS_PUERTOS } from './puertosInterior';

/**
 * The contracts of the terminals that already worked when the game starts
 * (`datos/cesiones.json`): each port administration cedes its terminals to
 * operators for a term, and when one runs out the State decides. Prorrogar:
 * the same operator, at the same pay, for as long as the contract lasted, never
 * past the port's own concession. Licitar: 15 months of tender; the winner pays
 * what a tender gets over a direct award (the ratio between the offers of
 * Lázaro Cárdenas's 2012 tender), and half the time it's another operator, who
 * runs the terminal at half for six months while it changes hands. Letting it
 * run out: the terminal stops, its share of the port's trade with it, and so
 * does what it pays; it can be tendered later. A Pemex terminal that stops
 * takes the port's fuel imports and its tankers' calls with it.
 */

export type TipoCesion = 'contenedores' | 'granel' | 'general' | 'fluidos' | 'petroleo' | 'otro';

type Real = { fecha: string; hasta: string; aprox?: boolean; dato: string };

export type Cesion = {
  id: string;
  /** A contract with the State itself. */
  del?: 'pemex' | 'cfe';
  cesionario: string;
  objeto: string;
  tipo: TipoCesion;
  registro: string;
  /** When it ran out as the game starts; null if it was never published. */
  vence: string | null;
  aprox?: boolean;
  /** Years a prórroga gives: what the contract lasted. */
  plazo: number;
  ha?: number;
  pago?: { mdp: number; año: number };
  pagoDato?: string;
  /** What really happened to it after December 2018. */
  real?: Real;
  dato?: string;
  fuentes: string[];
};

export type Concesion = { vence: string; aprox?: boolean; real?: Real; fuentes: string[] };

type PuertoCesiones = {
  parte?: { v: number; dato: string; fuentes: string[] };
  /** The list holds all of its cargo terminals' contracts. */
  completa?: boolean;
  /** How many contracts it has in all, when that's known. */
  total?: number;
  concesion: Concesion | null;
  concesionDato?: string;
  nota?: string;
  contratos: Cesion[];
};

type Json = {
  corte: string;
  fuentes: Record<string, { fuente: string; url?: string }>;
  reglas: {
    avisoMeses: number;
    avisoDato: string;
    plazoConcurso: number;
    plazoConcursoDato: string;
    plazoDato: string;
    pierde: number;
    transicionMeses: number;
    transicionCapacidad: number;
    transicionDato: string;
    parteDefecto: number;
    parteDefectoDato: string;
    concesionProrroga: number;
    concesionDato: string;
  };
  puertos: Record<string, PuertoCesiones>;
};

const D = DATOS as unknown as Json;
export const REGLAS_CESIONES = D.reglas;
export const PUERTOS_CESIONES = Object.keys(D.puertos);
export const cesionesDe = (id: string): PuertoCesiones | null => D.puertos[id] ?? null;
export const fuenteCesion = (k: string) => D.fuentes[k] ?? fuentePuerto(k);

const HORAS_AÑO = 365.25 * 24;
const años = (n: number) => n * HORAS_AÑO;
const AVISO = D.reglas.avisoMeses * HORAS_POR_MES;
const CONCURSO = REGLAS_PUERTOS.contrato.mesesConcurso * HORAS_POR_MES;
const TRANSICION = D.reglas.transicionMeses * HORAS_POR_MES;
/** A tender's winner pays this many times what the contract paid. */
export const PREMIO_CONCURSO = 1 / REGLAS_PUERTOS.contrato.parteDirecta;

// ---- state ---------------------------------------------------------------------------------------

export type EstadoCesion = {
  /** Game hour it runs out (null: not published, it doesn't in play). */
  vence: number | null;
  /** From this hour it pays a tender's price. */
  premioDesde: number | null;
  concurso: { desde: number; firma: number; gana: 'actual' | 'otro' } | null;
  /** Another operator taking over: the terminal at half. */
  transicion: { desde: number; hasta: number } | null;
  /** The last thing decided, for its card. */
  ultimo: { que: 'prorroga' | 'concurso' | 'real' | 'sin-dato'; en: number; dato?: string } | null;
};

export type EstadoCesiones = { concesion: number | null; concesionProrrogada: boolean; contratos: Record<string, EstadoCesion> };

const aHoras = (f: string | null) => (f === null ? null : horasDeFecha(f));

export function cesionesNuevas(id: string): EstadoCesiones {
  const p = cesionesDe(id);
  return {
    concesion: aHoras(p?.concesion?.vence ?? null),
    concesionProrrogada: false,
    contratos: Object.fromEntries(
      (p?.contratos ?? []).map((c) => [c.id, { vence: aHoras(c.vence), premioDesde: null, concurso: null, transicion: null, ultimo: null }])
    ),
  };
}

/**
 * How the contracts really stood at game hour `horas`: the prórrogas that
 * happened; a contract that ran out with nothing published kept working (its
 * terminal is there), as if prorrogated for its term.
 */
export function cesionesReales(id: string, horas: number): EstadoCesiones {
  const p = cesionesDe(id);
  const e = cesionesNuevas(id);
  const cr = p?.concesion?.real;
  if (cr && horasDeFecha(cr.fecha) <= horas) ((e.concesion = horasDeFecha(cr.hasta)), (e.concesionProrrogada = true));
  for (const c of p?.contratos ?? []) {
    const s = e.contratos[c.id];
    if (c.real && horasDeFecha(c.real.fecha) <= horas) {
      s.vence = horasDeFecha(c.real.hasta);
      s.ultimo = { que: 'real', en: horasDeFecha(c.real.fecha), dato: c.real.dato };
    }
    while (s.vence !== null && s.vence <= horas) {
      s.ultimo = { que: 'sin-dato', en: s.vence };
      s.vence += años(c.plazo);
    }
  }
  return e;
}

// ---- where each contract stands ------------------------------------------------------------------

export type FaseCesion = 'vigente' | 'por-vencer' | 'en-concurso' | 'vencido' | 'transicion' | 'sin-fecha';

export function faseCesion(s: EstadoCesion, ahora: number): FaseCesion {
  if (s.vence === null) return 'sin-fecha';
  if (s.transicion && ahora >= s.transicion.desde && ahora < s.transicion.hasta) return 'transicion';
  if (s.concurso) return 'en-concurso';
  if (ahora >= s.vence) return 'vencido';
  return ahora >= s.vence - AVISO ? 'por-vencer' : 'vigente';
}

/** The terminal stands still: its contract ran out and no new one is signed yet. */
export const parada = (s: EstadoCesion, ahora: number) => s.vence !== null && ahora >= s.vence;

/** A decision waiting: about to run out, or run out, with no tender under way. */
export const pideDecision = (s: EstadoCesion, ahora: number) => {
  const f = faseCesion(s, ahora);
  return f === 'por-vencer' || f === 'vencido';
};

/** How many of a port's contracts wait for a decision. */
export function pendientes(e: EstadoCesiones | undefined, ahora: number): number {
  return e ? Object.values(e.contratos).filter((s) => pideDecision(s, ahora)).length : 0;
}

/** Until when a prórroga would run (capped by the concession), or null if it can't. */
export function hastaProrroga(c: Cesion, s: EstadoCesion, e: EstadoCesiones): number | null {
  if (s.vence === null) return null;
  const hasta = Math.min(s.vence + años(c.plazo), e.concesion ?? Infinity);
  return hasta > s.vence + HORAS_POR_MES ? hasta : null;
}

/** Until when a tender's new contract would run, from `inicio`. */
export const hastaConcurso = (e: EstadoCesiones, inicio: number) => Math.min(inicio + años(D.reglas.plazoConcurso), e.concesion ?? Infinity);

/** Prorrogate a contract about to run out. False if it can't. */
export function prorrogar(id: string, cid: string, e: EstadoCesiones, ahora: number): boolean {
  const c = cesionesDe(id)?.contratos.find((x) => x.id === cid);
  const s = e.contratos[cid];
  if (!c || !s || faseCesion(s, ahora) !== 'por-vencer') return false;
  const hasta = hastaProrroga(c, s, e);
  if (hasta === null) return false;
  s.vence = hasta;
  s.ultimo = { que: 'prorroga', en: ahora };
  return true;
}

/** The same port, contract and hour always draw the same winner. */
function azar(texto: string): number {
  let h = 2166136261;
  for (const ch of texto) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Call a tender for a contract about to run out, or run out. False if it can't. */
export function licitar(id: string, cid: string, e: EstadoCesiones, ahora: number): boolean {
  const s = e.contratos[cid];
  if (!s || !pideDecision(s, ahora)) return false;
  const gana = azar(`${id}:${cid}:${Math.floor(ahora)}`) < D.reglas.pierde ? 'otro' : 'actual';
  s.concurso = { desde: ahora, firma: ahora + CONCURSO, gana };
  return true;
}

/** Prorrogate the port administration's own concession. False if it can't. */
export function prorrogarConcesion(e: EstadoCesiones): boolean {
  if (e.concesion === null || e.concesionProrrogada) return false;
  e.concesion += años(D.reglas.concesionProrroga);
  e.concesionProrrogada = true;
  return true;
}

/** Sign the tenders due by `ahora`. True when something changed. */
export function avanzarCesiones(e: EstadoCesiones, ahora: number): boolean {
  let cambio = false;
  for (const s of Object.values(e.contratos)) {
    if (!s.concurso || ahora < s.concurso.firma || s.vence === null) continue;
    const inicio = Math.max(s.vence, s.concurso.firma);
    s.premioDesde = inicio;
    s.transicion = s.concurso.gana === 'otro' ? { desde: inicio, hasta: inicio + TRANSICION } : null;
    s.ultimo = { que: 'concurso', en: s.concurso.firma, dato: s.concurso.gana };
    // The old contract runs to its end; the new one from there (or from the signing, if it had stopped).
    s.vence = hastaConcurso(e, inicio);
    s.concurso = null;
    cambio = true;
  }
  return cambio;
}

// ---- money ---------------------------------------------------------------------------------------

/** The share of what a port's administration takes in that its cessions are. */
export const parteCesiones = (id: string) => cesionesDe(id)?.parte?.v ?? D.reglas.parteDefecto;

/** Millions of pesos a year a port takes in from its cessions, in the year of game hour `horas`. */
export const cesionesAño = (id: string, horas: number) => ingresoPuerto(id, horas) * parteCesiones(id);

/** Mid-year of `año`, in game hours. */
const mitadDe = (año: number) => horasDeFecha(`${año}-07-01`);

/**
 * Each contract's share of what the port takes in from its cessions: what it
 * paid, over the port's cessions that year; the ones with no published figure
 * share what's left (by their area, if it's known), all of it if the list is
 * the port's whole, or their part of the contracts not accounted for.
 */
const PARTES = new Map<string, Map<string, number>>(
  PUERTOS_CESIONES.map((id) => {
    const p = cesionesDe(id)!;
    const out = new Map<string, number>();
    let conocida = 0;
    for (const c of p.contratos) {
      if (!c.pago) continue;
      const base = cesionesAño(id, mitadDe(c.pago.año));
      const x = base > 0 ? c.pago.mdp / base : 0;
      out.set(c.id, x);
      conocida += x;
    }
    const sin = p.contratos.filter((c) => !c.pago);
    if (sin.length) {
      const conPago = p.contratos.length - sin.length;
      const cuantos = p.completa ? 1 : p.total ? Math.min(1, sin.length / Math.max(1, p.total - conPago)) : 0.5;
      const resto = Math.max(0, 1 - conocida) * cuantos;
      const porArea = sin.every((c) => c.ha);
      const suma = sin.reduce((s, c) => s + (porArea ? c.ha! : 1), 0);
      for (const c of sin) out.set(c.id, (resto * (porArea ? c.ha! : 1)) / suma);
    }
    return [id, out];
  })
);

/** Millions of pesos a year a contract pays now, as it stands. */
export function pagoCesion(id: string, cid: string, s: EstadoCesion, ahora: number): number {
  if (parada(s, ahora)) return 0;
  const base = (PARTES.get(id)?.get(cid) ?? 0) * cesionesAño(id, ahora);
  return s.premioDesde !== null && ahora >= s.premioDesde ? base * PREMIO_CONCURSO : base;
}

/** What the port's decisions change in what it takes in a year, millions of pesos: stopped terminals, dearer tenders. */
export function ajusteCesiones(id: string, e: EstadoCesiones | undefined, ahora: number): number {
  if (!e) return 0;
  let d = 0;
  for (const [cid, s] of Object.entries(e.contratos)) {
    const base = (PARTES.get(id)?.get(cid) ?? 0) * cesionesAño(id, ahora);
    d += pagoCesion(id, cid, s, ahora) - base;
  }
  return d;
}

// ---- capacity ------------------------------------------------------------------------------------

export type Factores = { contenedores: number; granel: number; general: number; petroleo: number };
export const SIN_CAMBIO: Factores = { contenedores: 1, granel: 1, general: 1, petroleo: 1 };

/**
 * Each contract's share of its port's trade of its kind: by area among the
 * listed ones of that kind (by what they pay where the area isn't known, or
 * evenly), times the part of the port's contracts the list holds (a half, or
 * its count over the port's, when it's not the whole). Estimate of the game.
 * Pemex's terminal is the port's fuel: all of it.
 */
const CAPACIDAD = new Map<string, Map<string, number>>(
  PUERTOS_CESIONES.map((id) => {
    const p = cesionesDe(id)!;
    const out = new Map<string, number>();
    const cobertura = p.completa ? 1 : p.total ? Math.max(0.5, Math.min(1, p.contratos.length / p.total)) : 0.5;
    for (const tipo of ['contenedores', 'granel', 'general'] as const) {
      const de = p.contratos.filter((c) => c.tipo === tipo);
      const peso = de.every((c) => c.ha) ? (c: Cesion) => c.ha! : de.every((c) => c.pago) ? (c: Cesion) => c.pago!.mdp : () => 1;
      const suma = de.reduce((s, c) => s + peso(c), 0);
      for (const c of de) out.set(c.id, suma > 0 ? (peso(c) / suma) * cobertura : 0);
    }
    for (const c of p.contratos) if (c.tipo === 'petroleo' && c.del === 'pemex') out.set(c.id, 1);
    return [id, out];
  })
);

/** A contract's share of its port's trade of its kind (0 for fluids and the rest). */
export const capacidadCesion = (id: string, cid: string) => CAPACIDAD.get(id)?.get(cid) ?? 0;

/** What's left of the port's capacity by kind now, with its stopped terminals and those changing hands. */
export function factoresCesion(id: string, e: EstadoCesiones | undefined, ahora: number): Factores {
  if (!e) return SIN_CAMBIO;
  const p = cesionesDe(id);
  if (!p) return SIN_CAMBIO;
  const f: Factores = { ...SIN_CAMBIO };
  for (const c of p.contratos) {
    const s = e.contratos[c.id];
    if (!s) continue;
    const pierde = parada(s, ahora) ? 1 : faseCesion(s, ahora) === 'transicion' ? 1 - D.reglas.transicionCapacidad : 0;
    if (!pierde) continue;
    const k = c.tipo === 'petroleo' ? 'petroleo' : c.tipo === 'contenedores' || c.tipo === 'granel' || c.tipo === 'general' ? c.tipo : null;
    if (k) f[k] = Math.max(0, f[k] - pierde * capacidadCesion(id, c.id));
  }
  return f;
}

/** Years left (decimal) until game hour `h`, for the cards. */
export const añosHasta = (ahora: number, h: number) => añoDecimal(h) - añoDecimal(ahora);
