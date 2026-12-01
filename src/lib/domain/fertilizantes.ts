import DATOS from './datos/fertilizantes.json';
import { ENERGIA } from './energia';
import type { LonLat } from './geo';
import { presupuestarObra, type PresupuestoObra } from './obrasVia';

/**
 * Fertilizers: Pemex Fertilizantes (`datos/fertilizantes.json`, every figure
 * with its source). Natural gas makes ammonia at Cosoleacaque; ammonia and the
 * CO2 that comes off it make urea at Pro-Agroindustria, next door; Fertinal,
 * at Lázaro Cárdenas, makes phosphates with the rock of its own mine in Baja
 * California Sur.
 *
 * - **December 2018**: every ammonia plant stopped (no gas since September),
 *   so no urea either; Fertinal works.
 * - **Each ammonia or urea plant** comes back with a work paid from Pemex's
 *   till; once in service it makes what the first plant back really made.
 * - **Urea needs ammonia**: 0.567 t per tonne. Without Cosoleacaque, Pro-Agro
 *   stops, as it did in 2018.
 */

type Fuente = { fuente: string; url: string };
type FuenteDato = Fuente & { dato: string };

export type ProductoFert = 'amoniaco' | 'urea' | 'fosfatados' | 'roca';

export type SitioFert = {
  id: string;
  nombre: string;
  corto: string;
  estado: string;
  municipio: string;
  lonLat: LonLat;
  ubicacion: string;
  producto: ProductoFert;
  que: string;
  real: string;
  fuentes: string[];
};

export type ObraFert = {
  id: string;
  planta: string;
  producto: 'amoniaco' | 'urea';
  nombre: string;
  corto: string;
  /** Millions of pesos at the government's pace (4 crews). */
  costoMdp: number;
  costo: FuenteDato;
  /** Months it takes with 4 crews. */
  meses: number;
  tiempo: FuenteDato;
  /** How it stood in 2018. */
  real: string;
  fuentes: string[];
};

type Kt = { amoniaco: number; urea: number; fosfatados: number };

type FertJson = {
  corte: string;
  nota: string;
  fuentes: Record<string, Fuente>;
  reglas: {
    amoniaco: { capacidadKtPlanta: number; aprovechamiento: number; ktPlanta: number; dato: string; fuentes: string[] };
    urea: { capacidadTdPlanta: number; capacidadKtPlanta: number; aprovechamiento: number; ktPlanta: number; amoniacoPorUrea: number; dato: string; fuentes: string[] };
    fosfatados: { kt: number; capacidadKt: number; dato: string; fuentes: string[] };
    gas: { gjPorTonAmoniaco: number; gjPorMpc: number; dato: string; fuentes: string[] };
  };
  plantas: SitioFert[];
  obras: (Omit<ObraFert, 'costoMdp'> & { costoMusd: number })[];
  real: { anual: Record<string, Kt>; totales: Record<string, number>; dato: string; fuentes: string[] };
  realidad: Record<string, unknown>;
};

export const FERTILIZANTES = DATOS as unknown as FertJson;
export const REGLAS_FERT = FERTILIZANTES.reglas;
export const SITIOS_FERT = FERTILIZANTES.plantas;
export const sitioFert = (id: string) => SITIOS_FERT.find((s) => s.id === id) ?? null;
export const fuenteFert = (k: string) => FERTILIZANTES.fuentes[k];

export const OBRAS_FERT: ObraFert[] = FERTILIZANTES.obras.map((o) => ({
  ...o,
  costoMdp: o.costoMusd * ENERGIA.tipoCambio,
  costo: { ...o.costo, dato: `${o.costo.dato} ${o.costoMusd} millones de dólares a ${ENERGIA.tipoCambio} pesos por dólar (promedio de 2024).` },
}));
export const obraFert = (id: string) => OBRAS_FERT.find((o) => o.id === id) ?? null;
/** The works of each plant. */
export const OBRAS_DE_SITIO = new Map(SITIOS_FERT.map((s) => [s.id, OBRAS_FERT.filter((o) => o.planta === s.id)]));

export const presupuestarObraFert = (o: ObraFert, cuadrillas: number): PresupuestoObra => presupuestarObra(o.costoMdp, o.meses, cuadrillas);

// ---- what the plants make --------------------------------------------------------------------

export type Fertilizantes = {
  /** Thousand tonnes a year. */
  amoniaco: number;
  urea: number;
  fosfatados: number;
  /** Ammonia left once the urea plants take theirs, kt a year. */
  amoniacoLibre: number;
  /** Urea the plants in service could make if they had all the ammonia they need, kt a year. */
  ureaPosible: number;
  /** Gas Cosoleacaque burns, million cubic feet a day. */
  gasMMpcd: number;
  /** Plants in service, by work id. */
  operando: Set<string>;
};

/** Gas to make `kt` thousand tonnes of ammonia a year, in million cubic feet a day. */
export const gasDeAmoniaco = (kt: number) => (kt * 1000 * REGLAS_FERT.gas.gjPorTonAmoniaco) / 365 / REGLAS_FERT.gas.gjPorMpc / 1000;

/** What Pemex Fertilizantes makes with the works as they stand (`enServicio` says which plant is back). */
export function fertilizantesJuego(enServicio: (obraId: string) => boolean): Fertilizantes {
  const operando = new Set(OBRAS_FERT.filter((o) => enServicio(o.id)).map((o) => o.id));
  const n = (p: 'amoniaco' | 'urea') => OBRAS_FERT.filter((o) => o.producto === p && operando.has(o.id)).length;
  const amoniaco = n('amoniaco') * REGLAS_FERT.amoniaco.ktPlanta;
  const ureaPosible = n('urea') * REGLAS_FERT.urea.ktPlanta;
  const urea = Math.min(ureaPosible, amoniaco / REGLAS_FERT.urea.amoniacoPorUrea);
  return {
    amoniaco,
    urea,
    fosfatados: REGLAS_FERT.fosfatados.kt,
    amoniacoLibre: amoniaco - urea * REGLAS_FERT.urea.amoniacoPorUrea,
    ureaPosible,
    gasMMpcd: gasDeAmoniaco(amoniaco),
    operando,
  };
}

/** What Pemex really made in year `año` (the last year published up to it), kt; `total` only when the split isn't published. */
export function fertilizantesReales(año: number): { año: number; kt: Kt | null; total: number } | null {
  const años = [...new Set([...Object.keys(FERTILIZANTES.real.anual), ...Object.keys(FERTILIZANTES.real.totales)])]
    .map(Number)
    .filter((a) => a <= año)
    .sort((a, b) => b - a);
  const a = años[0];
  if (a === undefined) return null;
  const kt = FERTILIZANTES.real.anual[a] ?? null;
  return { año: a, kt, total: kt ? kt.amoniaco + kt.urea + kt.fosfatados : FERTILIZANTES.real.totales[a] };
}
