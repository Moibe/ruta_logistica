import DATOS from './datos/fertilizantes-bienestar.json';
import { horasDeFecha } from './calendario';

/**
 * Fertilizantes para el Bienestar (`datos/fertilizantes-bienestar.json`): the
 * State gives urea and DAP to small farmers, up to 600 kg each. The player
 * turns it on state by state, or as it really went (Guerrero in 2019, the
 * whole country from 2023). In each state it asks for what it had assigned in
 * 2024 (ASF). Its fertilizer is Pemex's first (the urea of Pro-Agroindustria,
 * Fertinal's DAP), imported past that; only the player's trains carry it, ahead
 * of the rest of their cargo, and it counts once it's in the state. Each tonne
 * delivered is paid from the Infraestructura till; what came from Pemex goes
 * into Pemex's till. Each farmer served grows some 700 kg more maize a year
 * (the only impact evaluation), domestic cargo of the state.
 */

type Json = {
  corte: string;
  nota: string;
  fuentes: Record<string, { fuente: string; url: string }>;
  reglas: {
    precioPorT: number;
    precioDato: string;
    parteUrea: number;
    mezclaDato: string;
    fertinalT: number;
    origenDato: string;
    kgProductor: number;
    maizPorProductor: number;
    efectoDato: string;
    cumplimientoDato: string;
    tamanoDato: string;
    sinViaDato: string;
    soloTrenDato: string;
    diasPatio: number;
  };
  calendario: Record<string, string>;
  calendarioDato: string;
  estados: Record<string, { nombre: string; productores: number; t: number }>;
  anual: Record<string, { aprobadoMdp: number; ejercidoMdp: number; t: number; productores: number; hectareas: number | null; comunicado?: boolean }>;
};

const D = DATOS as unknown as Json;
export const REGLAS_BIEN = D.reglas;
export const CALENDARIO_DATO = D.calendarioDato;
export const FUENTES_BIEN = Object.values(D.fuentes);
export const ESTADOS_BIEN = Object.keys(D.estados);
export const programaDe = (estado: string) => D.estados[estado] ?? { nombre: estado, productores: 0, t: 0 };
export const TOTAL_BIEN = {
  t: Object.values(D.estados).reduce((s, e) => s + e.t, 0),
  productores: Object.values(D.estados).reduce((s, e) => s + e.productores, 0),
};

/** The game hour the program really reached a state (DOF). */
export const fechaReal = (estado: string) => horasDeFecha(D.calendario[estado] ?? D.calendario.resto);

/** How the player runs it: as it really went, or in the states picked. */
export type EstadoPrograma = { modo: 'real' | 'elegido'; estados: string[] };
export const PROGRAMA_APAGADO: EstadoPrograma = { modo: 'elegido', estados: [] };

export const activoEn = (p: EstadoPrograma, estado: string, horas: number) =>
  p.modo === 'real' ? horas >= fechaReal(estado) : p.estados.includes(estado);

/** The states where it runs at game hour `horas`, with the tonnes a year it asks for in each. */
export function programaActivo(p: EstadoPrograma, horas: number): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of ESTADOS_BIEN) if (activoEn(p, e, horas)) out.set(e, D.estados[e].t);
  return out;
}

/** What the program really did in year `año` (the last year published up to it), or null before it existed. */
export function programaReal(año: number) {
  const años = Object.keys(D.anual)
    .map(Number)
    .filter((a) => a <= año)
    .sort((a, b) => b - a);
  const a = años[0];
  return a === undefined ? null : { año: a, ...D.anual[String(a)] };
}
export const ANUAL_BIEN = D.anual;

/** Million pesos that `t` tonnes delivered cost. */
export const costoMdp = (t: number) => (t * D.reglas.precioPorT) / 1e6;
