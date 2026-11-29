import DATOS from './datos/puertos-interior.json';
import ADUANAS from './datos/aduanas.json';
import { añoDecimal, horasDeFecha } from './calendario';
import { comercioDe, TIPOS_CARGA, type ComercioPuerto, type TipoCarga } from './comercioMar';
import { HORAS_POR_MES, type Caja } from './obras';
import { avanzarObraVia, obraViaNueva, presupuestarObra, type ObraViaEstado, type PresupuestoObra } from './obrasVia';

/**
 * A port from inside (`datos/puertos-interior.json`, every figure with its
 * source): what the State decides there.
 *
 * - **Works.** The real enlargements since 2018, at their official cost and
 *   time, built with crews like every State work and paid from the ports'
 *   own till. One that adds capacity makes the port's trade grow until the
 *   new capacity is full.
 * - **Contracts.** A work that ends in a terminal needs someone to build and
 *   run it: a *cesión parcial de derechos*, by public tender (15 months, full
 *   price) or awarded directly (at once, for less). The operator pays the
 *   port a fee by area and by TEU.
 * - **The till.** The ports pay their works from what their administrations
 *   (ASIPONA) take in: the share of their real income that goes into works,
 *   growing with the trade, plus what the contracts pay.
 * - **Customs.** Each port's customs house with its real revenue; the works
 *   the government expects more revenue from say how much.
 */

type Fuente = { fuente: string; url: string };

export type ObraPuerto = {
  id: string;
  nombre: string;
  corto: string;
  punto: [number, number];
  principal?: boolean;
  que: string;
  /** The State's part, millions of pesos (0: the whole work is the operator's). */
  publicoMdp: number;
  /** The terminal's part, paid by whoever gets the contract. */
  privadoMdp?: number;
  /** Months each part takes at the government's pace (4 crews). */
  meses: number;
  mesesDato: string;
  /** Real dates (ISO), for Realidad. */
  inicio: string | null;
  fin: string | null;
  /** Another work of the port that has to be in service first. */
  requiere?: string;
  /** The rise in customs revenue the government expects from the port's plan (1.2 = +120 %). */
  recaudacion?: number;
  /** Share of the port's present trade it adds, by kind. */
  crece?: Partial<Record<TipoCarga, number>>;
  /** TEU a year it adds without a contract of the game's (already awarded in reality). */
  agregaTeu?: number;
  creceDato?: string;
  /** The terminal a contract builds: its area and TEU a year. */
  terminal?: { ha: number; teu: number; haDato?: string };
  /** A customs work. */
  aduana?: boolean;
  real: string;
  fuentes: string[];
};

export type PuertoInterior = {
  administra: string;
  linea: string;
  aduana: { punto: [number, number] } | null;
  contratos?: string;
  contratosFuentes?: string[];
  obras: ObraPuerto[];
};

type Reglas = {
  parteInversion: number;
  parteInversionDato: string;
  tPorTeu: number;
  tPorTeuDato: string;
  añosLlenado: number;
  añosLlenadoDato: string;
  contrato: { pesosM2Mes: number; pesosTeu: number; pagoInicialMdp: number; mesesConcurso: number; parteDirecta: number; años: number; dato: string };
  fuentes: string[];
};

type Json = {
  corte: string;
  fuentes: Record<string, Fuente>;
  reglas: Reglas;
  ingresos: { dato: string; fuentes: string[]; porPuerto: Record<string, [number, number]> };
  puertos: Record<string, PuertoInterior>;
};

const D = DATOS as unknown as Json;
export const REGLAS_PUERTOS = D.reglas;
export const INGRESOS_PUERTOS = D.ingresos;
export const fuentePuerto = (k: string) => D.fuentes[k];
export const tieneInteriorPuerto = (id: string) => id in D.puertos;
export const puertoInterior = (id: string): PuertoInterior | null => D.puertos[id] ?? null;
export const PUERTOS_INTERIOR = Object.keys(D.puertos);
export const obraPuerto = (puerto: string, id: string) => D.puertos[puerto]?.obras.find((o) => o.id === id) ?? null;

const HORAS_AÑO = 365.25 * 24;

// ---- the view's zones --------------------------------------------------------------------------

export type ZonaPuerto = {
  id: string;
  tipo: 'ampliacion' | 'aduana';
  nombre: string;
  corto?: string;
  /** What its mark says. */
  letra: string;
  rotulo?: string;
  punto: [number, number];
  poligono?: [number, number][];
  aproximada?: boolean;
  principal?: boolean;
};

/** The customs house's zone id. */
export const ZONA_ADUANA = 'aduana-sitio';

/** What the game plays inside a port, each thing where it is: its works, numbered, and its customs house. */
export function zonasDe(id: string): ZonaPuerto[] {
  const p = puertoInterior(id);
  if (!p) return [];
  const zonas: ZonaPuerto[] = p.obras.map((o, i) => ({
    id: o.id,
    tipo: o.aduana ? 'aduana' : 'ampliacion',
    nombre: o.nombre,
    corto: o.corto,
    letra: String(i + 1),
    rotulo: o.que,
    punto: o.punto,
    aproximada: true,
    principal: o.principal,
  }));
  if (p.aduana) zonas.push({ id: ZONA_ADUANA, tipo: 'aduana', nombre: 'Aduana', letra: 'A', punto: p.aduana.punto, aproximada: true });
  return zonas;
}

// ---- a port's state ----------------------------------------------------------------------------

export type ModoContrato = 'concurso' | 'directa';

export type EstadoObraPuerto = {
  /** The State's part. A work without one is born with it in service. */
  publica: ObraViaEstado;
  /** The terminal's contract, once given: when it was decided, signed, and when the terminal opens. */
  contrato: { modo: ModoContrato; decidido: number; firma: number; opera: number; cobrado: boolean } | null;
};

export type EstadoPuerto = Record<string, EstadoObraPuerto>;

export function puertoNuevo(id: string): EstadoPuerto {
  const p = puertoInterior(id);
  return Object.fromEntries(
    (p?.obras ?? []).map((o) => [
      o.id,
      { publica: { ...obraViaNueva(o.id), ...(o.publicoMdp > 0 ? {} : { fase: 'en-servicio' as const, avance: 1, enServicioDesde: 0 }) }, contrato: null },
    ])
  );
}

export type FaseObraPuerto =
  | 'bloqueada'
  | 'por-construir'
  | 'en-obra'
  | 'por-ceder'
  | 'en-concurso'
  | 'terminal-en-obra'
  | 'en-servicio';

/** Where a work stands at game hour `ahora`. */
export function faseObraPuerto(puerto: string, o: ObraPuerto, e: EstadoPuerto, ahora: number): FaseObraPuerto {
  const s = e[o.id];
  if (!s) return 'por-construir';
  if (s.publica.fase === 'en-obra') return 'en-obra';
  if (s.publica.fase === 'por-construir') {
    const antes = o.requiere ? obraPuerto(puerto, o.requiere) : null;
    return antes && faseObraPuerto(puerto, antes, e, ahora) !== 'en-servicio' ? 'bloqueada' : 'por-construir';
  }
  if (!o.terminal) return 'en-servicio';
  if (!s.contrato) {
    const antes = o.requiere ? obraPuerto(puerto, o.requiere) : null;
    return antes && faseObraPuerto(puerto, antes, e, ahora) !== 'en-servicio' ? 'bloqueada' : 'por-ceder';
  }
  if (ahora < s.contrato.firma) return 'en-concurso';
  return ahora < s.contrato.opera ? 'terminal-en-obra' : 'en-servicio';
}

/** The game hour a work started giving its capacity, or null. */
function enServicioDesde(o: ObraPuerto, s: EstadoObraPuerto | undefined, ahora: number): number | null {
  if (!s || s.publica.fase !== 'en-servicio') return null;
  if (o.terminal) return s.contrato && ahora >= s.contrato.opera ? s.contrato.opera : null;
  return s.publica.enServicioDesde ?? 0;
}

/** How full a work's new capacity is (0–1): it fills evenly over `añosLlenado` years. */
export function llenado(o: ObraPuerto, s: EstadoObraPuerto | undefined, ahora: number): number {
  const desde = enServicioDesde(o, s, ahora);
  return desde === null ? 0 : Math.max(0, Math.min(1, (ahora - desde) / (D.reglas.añosLlenado * HORAS_AÑO)));
}

const baseDe = (c: ComercioPuerto | null, t: TipoCarga) => (c ? c.exp[t] + c.imp[t] : 0);

/** Tonnes a year a work adds to its port, by kind, with its capacity full. */
export function agregaObra(puerto: string, o: ObraPuerto): Record<TipoCarga, number> {
  const c = comercioDe(`puerto:${puerto}`);
  const out = { contenedores: 0, granel: 0, general: 0 } as Record<TipoCarga, number>;
  for (const t of TIPOS_CARGA) out[t] = (o.crece?.[t] ?? 0) * baseDe(c, t);
  out.contenedores += ((o.terminal?.teu ?? 0) + (o.agregaTeu ?? 0)) * D.reglas.tPorTeu;
  return out;
}

/** Tonnes a year a port's works add now, by kind. */
export function agregadoAhora(puerto: string, e: EstadoPuerto | undefined, ahora: number): Record<TipoCarga, number> {
  const out = { contenedores: 0, granel: 0, general: 0 } as Record<TipoCarga, number>;
  if (!e) return out;
  for (const o of puertoInterior(puerto)?.obras ?? []) {
    const ll = llenado(o, e[o.id], ahora);
    if (ll <= 0) continue;
    const a = agregaObra(puerto, o);
    for (const t of TIPOS_CARGA) out[t] += a[t] * ll;
  }
  return out;
}

/**
 * The port's trade with what its works add: each kind grows by its added
 * tonnes, shared between exports and imports as the port's own trade of that
 * kind is (half and half where it has none), and its rail cargo with it.
 */
export function comercioCon(clave: string, e: EstadoPuerto | undefined, ahora: number): ComercioPuerto | null {
  const c = comercioDe(clave);
  if (!c || !e) return c;
  const mas = agregadoAhora(clave.slice('puerto:'.length), e, ahora);
  if (TIPOS_CARGA.every((t) => mas[t] <= 0)) return c;
  const exp = { ...c.exp };
  const imp = { ...c.imp };
  for (const t of TIPOS_CARGA) {
    const base = c.exp[t] + c.imp[t];
    const parteExp = base > 0 ? c.exp[t] / base : 0.5;
    exp[t] += mas[t] * parteExp;
    imp[t] += mas[t] * (1 - parteExp);
  }
  const antes = TIPOS_CARGA.reduce((s, t) => s + c.exp[t] + c.imp[t], 0);
  const f = antes > 0 ? (antes + TIPOS_CARGA.reduce((s, t) => s + mas[t], 0)) / antes : 1;
  return { ...c, exp, imp, trenExp: c.trenExp * f, trenImp: c.trenImp * f };
}

/** How much bigger the port's trade is now than without works (1 = the same). */
export function factorComercio(puerto: string, e: EstadoPuerto | undefined, ahora: number): number {
  const c = comercioDe(`puerto:${puerto}`);
  const antes = c ? TIPOS_CARGA.reduce((s, t) => s + c.exp[t] + c.imp[t], 0) : 0;
  if (antes <= 0) return 1;
  const mas = agregadoAhora(puerto, e, ahora);
  return (antes + TIPOS_CARGA.reduce((s, t) => s + mas[t], 0)) / antes;
}

// ---- works -------------------------------------------------------------------------------------

/** What the State's part of a work takes with `n` crews. */
export function presupuestoObraPuerto(o: ObraPuerto, n: number): PresupuestoObra | null {
  return o.publicoMdp > 0 ? presupuestarObra(o.publicoMdp, o.meses, n) : null;
}

/** Move a port's works `horas` forward, paid from the ports' till. True when something changed phase. */
export function avanzarPuerto(puerto: string, e: EstadoPuerto, horas: number, caja: Caja, ahora: number): boolean {
  let cambio = false;
  for (const o of puertoInterior(puerto)?.obras ?? []) {
    const s = e[o.id];
    if (!s) continue;
    if (s.publica.fase === 'en-obra' && avanzarObraVia(s.publica, horas, caja, ahora + horas)) cambio = true;
    // A contract pays its first part the day it's signed.
    if (s.contrato && !s.contrato.cobrado && ahora + horas >= s.contrato.firma) {
      caja.mdp += D.reglas.contrato.pagoInicialMdp;
      s.contrato.cobrado = true;
      cambio = true;
    }
  }
  return cambio;
}

// ---- contracts ---------------------------------------------------------------------------------

export type OfertaContrato = {
  modo: ModoContrato;
  /** Months until it's signed. */
  mesesFirma: number;
  /** Months the operator takes to build the terminal after signing. */
  mesesObra: number;
  pagoInicialMdp: number;
  /** Millions of pesos a year for the area, and for the TEU with the terminal full. */
  fijaMdp: number;
  variableMdp: number;
};

/** What each way of giving a terminal's contract pays and takes. */
export function ofertas(o: ObraPuerto): OfertaContrato[] {
  if (!o.terminal) return [];
  const k = D.reglas.contrato;
  const fija = (o.terminal.ha * 1e4 * k.pesosM2Mes * 12) / 1e6;
  const variable = (o.terminal.teu * k.pesosTeu) / 1e6;
  return [
    { modo: 'concurso', mesesFirma: k.mesesConcurso, mesesObra: o.meses, pagoInicialMdp: k.pagoInicialMdp, fijaMdp: fija, variableMdp: variable },
    { modo: 'directa', mesesFirma: 0, mesesObra: o.meses, pagoInicialMdp: k.pagoInicialMdp, fijaMdp: fija * k.parteDirecta, variableMdp: variable * k.parteDirecta },
  ];
}

/** Give a terminal's contract. False if the work isn't waiting for one. */
export function cederTerminal(puerto: string, o: ObraPuerto, e: EstadoPuerto, modo: ModoContrato, ahora: number): boolean {
  if (faseObraPuerto(puerto, o, e, ahora) !== 'por-ceder') return false;
  const of = ofertas(o).find((x) => x.modo === modo);
  if (!of) return false;
  const firma = ahora + of.mesesFirma * HORAS_POR_MES;
  e[o.id].contrato = { modo, decidido: ahora, firma, opera: firma + of.mesesObra * HORAS_POR_MES, cobrado: false };
  return true;
}

/** Millions of pesos a year a work's contract pays now: the area from the signing, the TEU as the terminal fills. */
export function pagoContrato(o: ObraPuerto, s: EstadoObraPuerto | undefined, ahora: number): number {
  if (!s?.contrato || ahora < s.contrato.firma) return 0;
  const of = ofertas(o).find((x) => x.modo === s.contrato!.modo);
  return of ? of.fijaMdp + of.variableMdp * llenado(o, s, ahora) : 0;
}

// ---- the till ----------------------------------------------------------------------------------

/** A port administration's real income in the year of game hour `horas`, millions of pesos (0 without data). */
export function ingresoPuerto(puerto: string, horas: number): number {
  const v = D.ingresos.porPuerto[puerto];
  if (!v) return 0;
  const u = Math.max(0, Math.min(1, (añoDecimal(horas) - 2018) / (2024 - 2018)));
  return v[0] + (v[1] - v[0]) * u;
}

/**
 * Millions of pesos a port administration takes in per tonne of sea trade: the
 * administrations' income of 2024 over the 2024 trade of their ports. What a
 * work adds to a port's trade adds to its income at this rate.
 */
export const INGRESO_POR_TONELADA = (() => {
  let mdp = 0;
  let t = 0;
  for (const [id, v] of Object.entries(D.ingresos.porPuerto)) {
    const c = comercioDe(`puerto:${id}`);
    if (!c) continue;
    mdp += v[1];
    t += TIPOS_CARGA.reduce((s, k) => s + c.exp[k] + c.imp[k], 0);
  }
  return t > 0 ? mdp / t : 0;
})();

/**
 * What a port puts into the ports' till a year now: the works' share of its
 * income (its real income, plus what its works' added tonnes bring at the
 * country's average per tonne), and its contracts.
 */
export function aportePuerto(puerto: string, e: EstadoPuerto | undefined, horas: number): { ingresos: number; contratos: number } {
  const mas = agregadoAhora(puerto, e, horas);
  const añadido = TIPOS_CARGA.reduce((s, t) => s + mas[t], 0) * INGRESO_POR_TONELADA;
  const ingresos = (ingresoPuerto(puerto, horas) + añadido) * D.reglas.parteInversion;
  const contratos = (puertoInterior(puerto)?.obras ?? []).reduce((s, o) => s + pagoContrato(o, e?.[o.id], horas), 0);
  return { ingresos, contratos };
}

/** What reaches the ports' till in a month, millions of pesos. */
export function cajaPuertosMes(puertos: ReadonlyMap<string, EstadoPuerto>, horas: number): number {
  let total = 0;
  for (const id of PUERTOS_INTERIOR) {
    const a = aportePuerto(id, puertos.get(id), horas);
    total += a.ingresos + a.contratos;
  }
  return total / 12;
}

// ---- customs -----------------------------------------------------------------------------------

type AduanaJson = { id: string; nombre: string; sitio: string | null; recaudacion2025: number; valorOperaciones2025: number };

/** The port's customs house (ANAM, 2025), and what its works in service add to its revenue. */
export function aduanaDelPuerto(puerto: string, e: EstadoPuerto | undefined, ahora: number) {
  const a = (ADUANAS.aduanas as unknown as AduanaJson[]).find((x) => x.sitio === `puerto:${puerto}`);
  if (!a) return null;
  let sube = 0;
  let esperado = 0;
  for (const o of puertoInterior(puerto)?.obras ?? []) {
    if (!o.recaudacion) continue;
    esperado += o.recaudacion;
    if (e && faseObraPuerto(puerto, o, e, ahora) === 'en-servicio') sube += o.recaudacion;
  }
  return { nombre: a.nombre, recaudacion: a.recaudacion2025, valor: a.valorOperaciones2025, sube, esperado, conObras: a.recaudacion2025 * (1 + sube) };
}

// ---- Realidad ----------------------------------------------------------------------------------

/** A port's works as they really stood at game hour `horas`: by their real dates. */
export function puertoReal(id: string, horas: number): EstadoPuerto {
  const e = puertoNuevo(id);
  for (const o of puertoInterior(id)?.obras ?? []) {
    if (o.publicoMdp <= 0) continue;
    const ini = o.inicio ? horasDeFecha(o.inicio) : Infinity;
    const fin = o.fin ? horasDeFecha(o.fin) : Infinity;
    const s = e[o.id].publica;
    if (horas >= fin) Object.assign(s, { fase: 'en-servicio', avance: 1, enServicioDesde: fin });
    else if (horas >= ini) {
      // Without a real end, the official time from its real start (and never done before it's reported done).
      const hasta = Number.isFinite(fin) ? fin : ini + o.meses * HORAS_POR_MES;
      Object.assign(s, { fase: 'en-obra', avance: Math.min(0.95, (horas - ini) / (hasta - ini)) });
    }
  }
  return e;
}
