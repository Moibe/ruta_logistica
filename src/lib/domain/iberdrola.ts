import DATOS from './datos/iberdrola.json';
import ENERGIA_JSON from './datos/energia.json';
import { horasDeFecha } from './calendario';

/**
 * Iberdrola's power plants in Mexico, which the State bought in 2023
 * (`datos/iberdrola.json`, every figure with its source). In the game it's a
 * purchase like Deer Park's: paid at once from the CFE's till, and from then
 * on those plants are the State's. They already run (their MW count in their
 * region from the start); what changes is whose they are: the owners' pie and
 * the map.
 */

type Fuente = { fuente: string; url: string };

export type PlantaIberdrola = {
  nombre: string;
  mw: number;
  tecnologia: string;
  estado: string;
  /** Before the sale: an independent producer selling all to the CFE (PIE), or a private plant (self-supply, cogeneration). */
  modalidad: 'pie' | 'privada';
  /** The plant on the game's map it is (or is part of): its name in `energia.json`; null if the game doesn't draw it. */
  juego: string | null;
  /** That plant on the map is a bundle and this is only part of it (Altamira, the Oaxaca wind farms). */
  parcial?: boolean;
  /** In service from (a private plant that came after 2018); null if it already ran in 2018. */
  desde: string | null;
  nota?: string;
};

type IberdrolaJson = {
  corte: string;
  costoMusd: number;
  costoDato: string;
  anuncio: string;
  firma: string;
  cierre: string;
  mw: number;
  plantas: PlantaIberdrola[];
  dato: string;
  fuentes: Record<string, Fuente>;
  citas: string[];
  realidad: Record<string, unknown>;
};

export const IBERDROLA = DATOS as unknown as IberdrolaJson;
/** The purchase's card in the catalog of works (and its real record). */
export const COMPRA_IBERDROLA = 'iberdrola-compra';
/** What it costs in the game, millions of pesos: the price at the CFE's exchange rate. */
export const COSTO_IBERDROLA_MDP = IBERDROLA.costoMusd * (ENERGIA_JSON as unknown as { tipoCambio: number }).tipoCambio;
/** The game hour the plants really changed hands (Realidad). */
export const HORAS_COMPRA_IBERDROLA = horasDeFecha(IBERDROLA.cierre);
export const fuenteIberdrola = (k: string) => IBERDROLA.fuentes[k];

/**
 * MW of the sold plants running at game hour `horas`, by the group the owners' pie counted them in:
 * `pie`, the independent producers of 2018; `privados`, the other private plants of 2018 and every
 * plant that came in after 2018 (the pie adds those as private on their dates, whatever their permit).
 */
export function mwIberdrola(horas: number): { pie: number; privados: number } {
  let pie = 0;
  let privados = 0;
  for (const p of IBERDROLA.plantas) {
    if (p.desde && horasDeFecha(p.desde) > horas) continue;
    if (p.modalidad === 'pie' && !p.desde) pie += p.mw;
    else privados += p.mw;
  }
  return { pie, privados };
}

/** Of a plant on the game's map (by its name), the MW that were Iberdrola's: a bundle may be only part of it. */
export const MW_IBERDROLA_EN_JUEGO = (() => {
  const m = new Map<string, { mw: number; nombres: string[]; parcial: boolean }>();
  for (const p of IBERDROLA.plantas) {
    if (!p.juego) continue;
    const x = m.get(p.juego) ?? { mw: 0, nombres: [], parcial: false };
    x.mw += p.mw;
    x.nombres.push(p.nombre);
    x.parcial ||= !!p.parcial;
    m.set(p.juego, x);
  }
  return m;
})();
