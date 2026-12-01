import DATOS from './datos/puertos-interior.json';
import ADUANAS from './datos/aduanas.json';
import { añoDe as añoDeHoras, añoDecimal, horasDeFecha } from './calendario';
import { comercioDe, TIPOS_CARGA, type ComercioPuerto, type TipoCarga } from './comercioMar';
import { HORAS_POR_MES, type Caja } from './obras';
import { federalDe } from './presupuesto';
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
  /** What it does once in service, besides its capacity (`crece`, `terminal`) and freeing the works that require it. */
  efectos?: EfectosObra;
  real: string;
  fuentes: string[];
};

/** A port work's benefits in play. */
export type EfectosObra = {
  /** The port's depth (m) once it's done: ships draw more and load more (`cargaPorCalado`). */
  calado?: number;
  /** Ships' hours at its berths, by class, times this (0.8: a fifth less). */
  muelle?: Partial<Record<'contenedores' | 'granel' | 'roro' | 'tanque' | 'abastecedor', number>>;
  /** Share of the days the port closes for weather that it takes away (0.5: half). */
  abrigo?: number;
  /** The days the cargo waits in the port to be cleared, times this, once it's done (0.5: half). */
  despacho?: number;
  /** What it makes possible: «cruceros» (more cruise passengers), «tren-terminal» (its containers go by train). */
  habilita?: ('cruceros' | 'tren-terminal')[];
  /** Why, with its figures and sources: shown on its card. */
  dato?: string;
};

export type Dato = { dato: string; fuentes: string[] };

export type PuertoInterior = {
  administra: string;
  linea: string;
  aduana: { punto: [number, number] } | null;
  /** Its draft limit before its works (m): its commercial berths', and its oil terminal's if that's apart. */
  calado?: Dato & { m: number; tanque?: number };
  /** Days a year it closes for weather, in which months (with each month's weight) and for how many days each time. */
  cierre?: Dato & { dias: number; meses: number[]; pesos?: number[]; duracion: number };
  /** Days its customs takes to clear the cargo before its works. */
  despacho?: Dato & { dias: number };
  /** Cruise passengers a year, what the port charges each one, and how many more its works let in (0.3 = 30 % more). */
  cruceros?: Dato & { pasajeros: number; pesosPasajero: number; crece: number };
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
  /** Each ship class's draft with the game's load (m) and the share of it it gives up per metre the port lacks. */
  calado?: { clases: Partial<Record<string, { m: number; perdida: number }>>; minimo: number; dato: string; fuentes: string[] };
  /** The federal government's net total spending by year (millions of pesos), to share the extra customs revenue. */
  recaudacion: { gastoNetoMdp: Record<string, number>; dato: string; fuentes: string[] };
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
export function comercioCon(clave: string, e: EstadoPuerto | undefined, ahora: number, cesion?: Partial<Record<TipoCarga, number>>): ComercioPuerto | null {
  const c = obrasEn(clave, e, ahora);
  return c && cesion ? conCesiones(c, cesion) : c;
}

/** The port's trade with what its stopped terminals take away (`factoresCesion`): each kind times what's left of it. */
function conCesiones(c: ComercioPuerto, f: Partial<Record<TipoCarga, number>>): ComercioPuerto {
  if (TIPOS_CARGA.every((t) => (f[t] ?? 1) === 1)) return c;
  const exp = { ...c.exp };
  const imp = { ...c.imp };
  for (const t of TIPOS_CARGA) {
    exp[t] *= f[t] ?? 1;
    imp[t] *= f[t] ?? 1;
  }
  const k = f[c.deTren] ?? 1;
  return { ...c, exp, imp, trenExp: c.trenExp * k, trenImp: c.trenImp * k };
}

function obrasEn(clave: string, e: EstadoPuerto | undefined, ahora: number): ComercioPuerto | null {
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
  // With the track into the terminal, the containers its works add leave by train (cargo for the player's trains).
  const puerto = clave.slice('puerto:'.length);
  const base = c.exp.contenedores + c.imp.contenedores;
  const porTren = habilitado(puerto, e, ahora, 'tren-terminal') ? mas.contenedores * (base > 0 ? c.imp.contenedores / base : 0.5) : 0;
  return { ...c, exp, imp, trenExp: c.trenExp * f, trenImp: c.trenImp * f + porTren };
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
export function aportePuerto(puerto: string, e: EstadoPuerto | undefined, horas: number, ajuste = 0): { ingresos: number; contratos: number } {
  const mas = agregadoAhora(puerto, e, horas);
  const añadido = TIPOS_CARGA.reduce((s, t) => s + mas[t], 0) * INGRESO_POR_TONELADA + crucerosExtra(puerto, e, horas);
  // `ajuste`: what its terminals' contracts change (`ajusteCesiones`).
  const ingresos = Math.max(0, ingresoPuerto(puerto, horas) + añadido + ajuste) * D.reglas.parteInversion;
  const contratos = (puertoInterior(puerto)?.obras ?? []).reduce((s, o) => s + pagoContrato(o, e?.[o.id], horas), 0);
  return { ingresos, contratos };
}

/** Millions of pesos a year the port's cruise works add to its income: the passengers they let in, at its fee. */
export function crucerosExtra(puerto: string, e: EstadoPuerto | undefined, horas: number): number {
  const c = puertoInterior(puerto)?.cruceros;
  if (!c) return 0;
  const obra = conEfecto(puerto, e, horas, 'habilita').find((o) => o.efectos!.habilita!.includes('cruceros'));
  return obra ? ((c.pasajeros * c.crece * c.pesosPasajero) / 1e6) * llenado(obra, e?.[obra.id], horas) : 0;
}

// ---- what each work is for ---------------------------------------------------------------------

/** One thing a work does: a short tag for its row, and the sentence for its card. */
export type Beneficio = { tipo: 'libera' | 'carga' | 'contrato' | 'calado' | 'muelle' | 'abrigo' | 'despacho' | 'cruceros' | 'tren' | 'recaudacion'; corto: string; largo: string };

const entero = (n: number) => Math.round(n).toLocaleString('es-MX');
const millones = (n: number) =>
  n >= 1000 ? `${(n / 1000).toLocaleString('es-MX', { maximumFractionDigits: 1 })} mil millones de pesos` : `${entero(n)} millones de pesos`;

/** What a work is for: the works it frees, and each of its benefits in play. Every work has at least one. */
export function beneficiosObra(puerto: string, o: ObraPuerto): Beneficio[] {
  const p = puertoInterior(puerto);
  if (!p) return [];
  const out: Beneficio[] = [];
  const libera = p.obras.filter((x) => x.requiere === o.id);
  if (libera.length)
    out.push({
      tipo: 'libera',
      corto: `Libera: ${libera.map((x) => x.corto).join(', ')}`,
      largo: `Sin ella no se puede empezar ${libera.map((x) => `«${x.nombre}»`).join(' ni ')}.`,
    });
  const mas = agregaObra(puerto, o);
  const t = TIPOS_CARGA.reduce((s, k) => s + mas[k], 0);
  if (o.terminal)
    out.push({
      tipo: 'contrato',
      corto: 'Abre el contrato de una terminal',
      largo: `Una terminal de ${entero(o.terminal.ha)} ha y ${entero(o.terminal.teu)} TEU al año, que construye y opera quien gane el contrato, y le paga al puerto.`,
    });
  else if (t > 0) out.push({ tipo: 'carga', corto: 'Más carga', largo: `El comercio del puerto crece ${entero(t / 1000)} mil toneladas al año cuando se llena.` });
  const ef = o.efectos ?? {};
  // Deeper: only if some class of the game's ships gains (a port that already takes them all doesn't change).
  if (ef.calado !== undefined && p.calado) {
    const ganan = clasesQueGanan(p.calado.m, ef.calado);
    const m = (n: number) => n.toLocaleString('es-MX', { maximumFractionDigits: 2 });
    if (ganan.length)
      out.push({
        tipo: 'calado',
        corto: 'Barcos más grandes',
        largo: `El calado pasa de ${m(p.calado.m)} a ${m(ef.calado)} m: ${ganan.join(', ')} entran con toda su carga, o con más.`,
      });
  }
  if (ef.muelle !== undefined) {
    const NOMBRE: Record<string, string> = { contenedores: 'portacontenedores', granel: 'graneleros', roro: 'barcos de carga general', tanque: 'buques tanque', abastecedor: 'abastecedores' };
    const partes = Object.entries(ef.muelle).map(([c, f]) => `los ${NOMBRE[c] ?? c}, ${Math.round((1 - (f ?? 1)) * 100)} %`);
    out.push({ tipo: 'muelle', corto: 'Barcos más rápidos', largo: `Pasan menos horas en el muelle: ${partes.join('; ')} menos.` });
  }
  if (ef.abrigo !== undefined) {
    const dias = p.cierre?.dias;
    out.push({
      tipo: 'abrigo',
      corto: 'Cierra menos por mal tiempo',
      largo: dias
        ? `Abrigado, el puerto cierra unos ${entero(dias * (1 - ef.abrigo))} días al año por mal tiempo en vez de ${entero(dias)}.`
        : `El puerto cierra ${Math.round(ef.abrigo * 100)} % menos por mal tiempo.`,
    });
  }
  if (ef.despacho !== undefined) {
    const antes = p.despacho?.dias;
    const dias = (n: number) => n.toLocaleString('es-MX', { maximumFractionDigits: 1 });
    out.push({
      tipo: 'despacho',
      corto: 'Despacho más rápido',
      largo: `La carga espera ${Math.round((1 - ef.despacho) * 100)} % menos en el puerto${antes !== undefined ? `: de ${dias(antes)} a ${dias(antes * ef.despacho)} días` : ''}. Los barcos y tus trenes la encuentran lista antes.`,
    });
  }
  if (ef.habilita?.includes('cruceros') && p.cruceros)
    out.push({
      tipo: 'cruceros',
      corto: 'Cruceros mayores',
      largo: `Recibe cruceros más grandes: ${Math.round(p.cruceros.crece * 100)} % más pasajeros, a ${entero(p.cruceros.pesosPasajero)} pesos cada uno para el puerto.`,
    });
  if (ef.habilita?.includes('tren-terminal'))
    out.push({ tipo: 'tren', corto: 'Carga para tus trenes', largo: 'Los contenedores que suma la terminal se van por tren: tus trenes del istmo se los llevan.' });
  const porT = recaudacionPorTonelada(puerto);
  if (t > 0 && porT > 0)
    out.push({
      tipo: 'recaudacion',
      corto: 'Más recaudación',
      largo: `Con la carga que suma, la aduana recauda ${millones(t * porT)} más al año. Es de la Federación: a la caja de Infraestructura le llega la parte del presupuesto que va a los trenes.`,
    });
  return out;
}

/** What reaches the ports' till in a month, millions of pesos. */
export function cajaPuertosMes(puertos: ReadonlyMap<string, EstadoPuerto>, horas: number, ajuste: (id: string) => number = () => 0): number {
  let total = 0;
  for (const id of PUERTOS_INTERIOR) {
    const a = aportePuerto(id, puertos.get(id), horas, ajuste(id));
    total += a.ingresos + a.contratos;
  }
  return total / 12;
}

// ---- customs -----------------------------------------------------------------------------------

type AduanaJson = { id: string; nombre: string; sitio: string | null; recaudacion2025: number; valorOperaciones2025: number };

// ---- what the works do in play ------------------------------------------------------------------

const enServicio = (puerto: string, o: ObraPuerto, e: EstadoPuerto | undefined, ahora: number) =>
  !!e && faseObraPuerto(puerto, o, e, ahora) === 'en-servicio';

/** The works of a port in service now that have a given effect. */
const conEfecto = <K extends keyof EfectosObra>(puerto: string, e: EstadoPuerto | undefined, ahora: number, k: K) =>
  (puertoInterior(puerto)?.obras ?? []).filter((o) => o.efectos?.[k] !== undefined && enServicio(puerto, o, e, ahora));

/**
 * The port's draft limit now (m) for a ship of class `clase`: its own (a tanker's at its oil
 * terminal, where it has one), or the deepest its works in service dredged. Null without data.
 */
export function caladoPuerto(puerto: string, e: EstadoPuerto | undefined, ahora: number, clase?: string): number | null {
  const c = puertoInterior(puerto)?.calado;
  if (!c) return null;
  const base = clase === 'tanque' && c.tanque !== undefined ? c.tanque : c.m;
  return conEfecto(puerto, e, ahora, 'calado').reduce((m, o) => Math.max(m, o.efectos!.calado!), base);
}

/**
 * The share of its load a ship can carry into or out of a port whose draft limit is `calado` (m):
 * all of it if the ship draws no more; for each metre short, its class's `perdida` less, down to
 * `minimo`.
 */
export function cargaPorCalado(clase: string, calado: number | null): number {
  const c = D.reglas.calado;
  const k = c?.clases[clase];
  if (!c || !k || calado === null) return 1;
  return Math.max(c.minimo, Math.min(1, 1 - Math.max(0, k.m - calado) * k.perdida));
}

/** The game's ship classes a draft limit `antes` → `despues` lets carry more, by name. */
function clasesQueGanan(antes: number, despues: number): string[] {
  const NOMBRE: Record<string, string> = { contenedores: 'portacontenedores', granel: 'graneleros', roro: 'ro-ro', tanque: 'buques tanque', abastecedor: 'abastecedores' };
  return Object.entries(D.reglas.calado?.clases ?? {})
    .filter(([, k]) => k && k.m > antes && despues > antes)
    .map(([c]) => NOMBRE[c] ?? c);
}

/** Hours a ship of class `clase` spends at the port's berths, times this: the product of its works in service. */
export function factorMuelle(puerto: string, e: EstadoPuerto | undefined, ahora: number, clase: string): number {
  return conEfecto(puerto, e, ahora, 'muelle').reduce((f, o) => f * ((o.efectos!.muelle as Record<string, number>)[clase] ?? 1), 1);
}

/** Days a year the port closes for weather now: its own, less what its breakwaters in service shelter. */
export function diasCierre(puerto: string, e: EstadoPuerto | undefined, ahora: number): number {
  const base = puertoInterior(puerto)?.cierre?.dias ?? 0;
  return conEfecto(puerto, e, ahora, 'abrigo').reduce((d, o) => d * (1 - o.efectos!.abrigo!), base);
}

/** Days the cargo waits in the port to be cleared now: its own, less what its works in service save. Null without data. */
export function diasDespacho(puerto: string, e: EstadoPuerto | undefined, ahora: number): number | null {
  const base = puertoInterior(puerto)?.despacho?.dias;
  if (base === undefined) return null;
  return conEfecto(puerto, e, ahora, 'despacho').reduce((d, o) => d * o.efectos!.despacho!, base);
}

/** Whether a function is on at the port now (a work in service makes it possible). */
export const habilitado = (puerto: string, e: EstadoPuerto | undefined, ahora: number, f: 'cruceros' | 'tren-terminal') =>
  conEfecto(puerto, e, ahora, 'habilita').some((o) => o.efectos!.habilita!.includes(f));

/** A small deterministic generator: the same port and year always close on the same days. */
function aleatorio(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const semillaDe = (texto: string) => [...texto].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);

/**
 * The port's weather closures in a year, as [start, end) game hours: episodes of `duracion` days,
 * each in a stormy month picked by its weight, at the same places every time. With fewer days a
 * year (a breakwater) the last episodes drop: the ones that stay are the same.
 */
export function cierresDelAño(puerto: string, año: number, dias: number): [number, number][] {
  const c = puertoInterior(puerto)?.cierre;
  if (!c || dias <= 0 || !c.meses.length) return [];
  const azar = aleatorio(semillaDe(`${puerto}:${año}`));
  // The stormy months as stretches of game hours, with their weights.
  const tramos = c.meses.map((m, i) => {
    const desde = horasDeFecha(`${año}-${String(m).padStart(2, '0')}-01`);
    const hasta = horasDeFecha(new Date(Date.UTC(año, m, 1)).toISOString().slice(0, 10));
    return { desde, hasta, peso: c.pesos?.[i] ?? hasta - desde };
  });
  const totalPeso = tramos.reduce((s, t) => s + t.peso, 0);
  const n = Math.round(dias / c.duracion);
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    // Two draws per episode: which month (by weight), and where in it.
    let x = azar() * totalPeso;
    const dentro = azar();
    const t = tramos.find((t) => (x -= t.peso) < 0) ?? tramos[tramos.length - 1];
    const a = t.desde + dentro * (t.hasta - t.desde);
    out.push([a, a + c.duracion * 24]);
  }
  return out.sort((p, q) => p[0] - q[0]);
}

/** Hours until the port reopens if it's closed for weather at game hour `horas` (0 if it's open). */
export function horasCerrado(puerto: string, e: EstadoPuerto | undefined, horas: number): number {
  const dias = diasCierre(puerto, e, horas);
  if (dias <= 0) return 0;
  const año = añoDeHoras(horas);
  let hasta = 0;
  for (const [a, b] of cierresDelAño(puerto, año, dias)) if (horas >= a && horas < b) hasta = Math.max(hasta, b);
  return hasta > horas ? hasta - horas : 0;
}

const aduanaDe = (puerto: string) => (ADUANAS.aduanas as unknown as AduanaJson[]).find((x) => x.sitio === `puerto:${puerto}`) ?? null;

/** Millions of pesos a port's customs collects per tonne of its trade: its 2025 revenue (ANAM) over its 2024 tonnes (SEMAR). */
export function recaudacionPorTonelada(puerto: string): number {
  const a = aduanaDe(puerto);
  const c = comercioDe(`puerto:${puerto}`);
  const t = c ? TIPOS_CARGA.reduce((s, k) => s + c.exp[k] + c.imp[k], 0) : 0;
  return a && t > 0 ? a.recaudacion2025 / t : 0;
}

/** Millions of pesos a year the works in service add to a port's customs revenue: their added tonnes at its rate. */
export function recaudacionExtra(puerto: string, e: EstadoPuerto | undefined, ahora: number): number {
  const mas = agregadoAhora(puerto, e, ahora);
  return TIPOS_CARGA.reduce((s, t) => s + mas[t], 0) * recaudacionPorTonelada(puerto);
}

/**
 * Of each peso the federal government takes in, what the game's Infraestructura till gets: the
 * year's rail budget over the year's net total spending (past the data, the last year's).
 */
export function parteDeInfraestructura(año: number): number {
  const g = D.reglas.recaudacion.gastoNetoMdp;
  const años = Object.keys(g).map(Number);
  const a = Math.min(Math.max(año, Math.min(...años)), Math.max(...años));
  return federalDe(año).mdp / g[String(a)];
}

/** What the extra customs revenue of every port puts into the Infraestructura till in a month, millions of pesos. */
export function aduanasInfraestructuraMes(puertos: ReadonlyMap<string, EstadoPuerto>, horas: number, año: number): number {
  let total = 0;
  for (const id of PUERTOS_INTERIOR) total += recaudacionExtra(id, puertos.get(id), horas);
  return (total * parteDeInfraestructura(año)) / 12;
}

/** The port's customs house (ANAM, 2025), and what its works in service add to its revenue. */
export function aduanaDelPuerto(puerto: string, e: EstadoPuerto | undefined, ahora: number) {
  const a = aduanaDe(puerto);
  if (!a) return null;
  let sube = 0;
  let esperado = 0;
  for (const o of puertoInterior(puerto)?.obras ?? []) {
    if (!o.recaudacion) continue;
    esperado += o.recaudacion;
    if (e && faseObraPuerto(puerto, o, e, ahora) === 'en-servicio') sube += o.recaudacion;
  }
  const extra = recaudacionExtra(puerto, e, ahora);
  return {
    nombre: a.nombre,
    recaudacion: a.recaudacion2025,
    valor: a.valorOperaciones2025,
    sube,
    esperado,
    conObras: a.recaudacion2025 * (1 + sube),
    /** What its works add now, a year, and what of it reaches the Infraestructura till. */
    extra,
    aInfraestructura: extra * parteDeInfraestructura(añoDeHoras(ahora)),
  };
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
