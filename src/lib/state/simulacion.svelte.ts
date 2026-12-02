import { browser } from '$app/environment';
import { CLASES_BARCO, COLORES_BARCO, crearBarco, ESTANCIA_LEJANA_H, NOMBRES_BARCO, SERVICIOS_BARCO, type Barco, type ClaseBarco } from '$lib/domain/barcos';
import { construirMar, rutaMar, type Mar, type RutasMarJson } from '$lib/domain/mar';
import {
  barrilesPorPetrolero,
  cuentaCrudoVacia,
  fleteMdpPorBarril,
  KMH_PETROLERO,
  rutasPetroleras,
  type CuentaCrudo,
  type Petrolero,
} from '$lib/domain/petroleros';
import type { Trayecto } from '$lib/domain/trayecto';
import { construirRed, type Red, type RedJson } from '$lib/domain/red';
import { aplicarSaturacion, costoConUso, trenesDelJugador, usoDe, type Uso } from '$lib/domain/saturacion';
import {
  avanzarObraVia,
  medirObras,
  OBRAS_VIA,
  obraVia,
  obraViaNueva,
  personasEnObraVia,
  presupuestarVia,
  type Medida,
  type ObraViaEstado,
  type PresupuestoVia,
} from '$lib/domain/obrasVia';
import { añoDe, fechaCorta, horaDelDia, horasDeFecha, horasDeHoy, mesDe } from '$lib/domain/calendario';
import { mensualidad, type Mensualidad } from '$lib/domain/presupuesto';
import {
  CAJA_CFE_MES,
  estadoEnergia,
  gasDisponible,
  mwDelPolo,
  OBRAS_ENERGIA,
  obraEnergia,
  presupuestarGasoducto,
  presupuestarPlanta,
  regionDelPolo,
  type EstadoRegion,
  ENERGIA,
} from '$lib/domain/energia';
import { OBRAS_GAS, obraGas } from '$lib/domain/ductos';
import { clavePolo, estadoReal, type EstadoReal } from '$lib/domain/realidad';
import {
  cajaPemexDelMes,
  COMPRA_DEER_PARK,
  HORAS_COMPRA_DEER_PARK,
  OBRAS_PEMEX,
  obraPemex,
  presupuestarObraPemex,
  refinacionJuego,
  type Refinacion,
} from '$lib/domain/petroleo';
import { COMPRA_IBERDROLA, COSTO_IBERDROLA_MDP, HORAS_COMPRA_IBERDROLA } from '$lib/domain/iberdrola';
import { fertilizantesJuego, obraFert, OBRAS_FERT, presupuestarObraFert, type Fertilizantes } from '$lib/domain/fertilizantes';
import { ESTADOS_FERT, flujosFert, generalEstado, REGLAS_DIST, type OrigenFert } from '$lib/domain/fertDistribucion';
import { activoEn, costoMdp, ESTADOS_BIEN, programaActivo, programaDe, PROGRAMA_APAGADO, REGLAS_BIEN, type EstadoPrograma } from '$lib/domain/fertBienestar';
import { distanceKm, type LonLat } from '$lib/domain/geo';
import { avanzar } from '$lib/domain/servicio';
import {
  abastoJuego,
  barrilesEn,
  BARRILES_POR_PIPA,
  BARRILES_POR_TANQUE,
  DEER_PARK_MX,
  PARTE_DEER_PARK_A_MEXICO,
  usdPorBarrilDeerPark,
  CONCENTRADORES,
  concentradorDe,
  costaDe,
  cuentaVacia,
  DIAS_EN_PATIO,
  DIAS_POR_SURTIR,
  DESABASTO,
  EN_PIPAS,
  estadosQueSurte,
  llegadaPipas,
  MDP_POR_PIPA,
  PESOS_POR_BARRIL_PIPA,
  PARTE_RENTADOS,
  POR_TIERRA,
  PUERTA_MAR,
  PUERTAS_ZONA,
  REFINERIA_DEL_PUERTO,
  REFINERIAS_DE_COSTA,
  T_POR_BARRIL,
  topeImportacion,
  UMBRAL_DESABASTO,
  type Abasto,
  type Cuenta,
} from '$lib/domain/combustibles';
import {
  abastoDiario,
  BASES_ABASTO,
  COMPLEJOS,
  DIAS_MEMORIA,
  DIAS_RESERVA,
  produccionComplejo,
  produccionFuera,
  produccionJuego,
  TONELADAS_ABASTECEDOR,
} from '$lib/domain/plataformas';
import {
  CARGA_POR_TREN,
  DIAS_EN_ESPERA,
  ESTADOS_EXPORTADORES,
  ESTADOS_PRODUCTIVOS,
  flujoDelEstado,
  flujoNacional,
  SALIDAS,
} from '$lib/domain/exportaciones';
import {
  avanzarObra,
  empleosPermanentes,
  personasTrabajando,
  presupuestar,
  type ObraPolo,
} from '$lib/domain/obras';
import {
  cargaDeClase,
  comercioDe,
  DIAS_INICIO,
  DIAS_PATIO,
  flujoExportacion,
  flujoImportacion,
  flujoImportacionTren,
  PUERTOS_COMERCIO,
  TIPOS_CARGA,
  topeExportacion,
  toneladasDeClase,
  type TipoCarga,
} from '$lib/domain/comercioMar';
import { POLOS, puerta, SITIOS } from '$lib/domain/sitios';
import {
  avanzarInterior,
  cargaDelPolo,
  conEspuela,
  ESPUELA,
  SUBESTACION,
  fijarCuadrillas,
  mwEnUso,
  obraDelPolo,
  ocuparLotes,
  promoverLote,
  resumir,
} from '$lib/domain/interior';
import { DIAS_PATIO_POLO } from '$lib/domain/sectores';
import { COSTO_TREN_KM, cuentaTrenesVacia, kmPrivados, PASO_TREN_KM, PESOS_POR_TKM, type CuentaTrenes } from '$lib/domain/tarifas';
import {
  CENTRALES_CO,
  combustoleoJuego,
  cuentaCoVacia,
  DIAS_PATIO_CO,
  DIAS_RESERVA_CO,
  ENTREGAS_CO,
  mbdCentralCo,
  mwSinCombustoleo,
  PARTE_AUTOMATICA_CO,
  porDuctoCo,
  T_POR_BARRIL_CO,
  type Central,
  type CuentaCo,
} from '$lib/domain/combustoleo';
import { PARTE_ARMADORAS, PLANTAS_INSUMO, PLANTA_INSUMO, parteAutomatica, MEMORIA_DIAS, RESERVA_DIAS, salidaPlanta, insumosAño, ARMADORAS, DIAS_EN_PATIO as DIAS_PATIO_CADENA, FLUJO, FLUJOS, FLUJOS_DEL_ESTADO, autosAño, toneladasAño } from '$lib/domain/cadenas';

import {
  aduanaDelPuerto,
  avanzarPuerto,
  aduanasInfraestructuraMes,
  cajaPuertosMes,
  caladoPuerto,
  cargaPorCalado,
  diasDespacho,
  factorMuelle,
  horasCerrado,
  cederTerminal,
  comercioCon,
  faseObraPuerto,
  obraPuerto,
  presupuestoObraPuerto,
  puertoNuevo,
  puertoReal,
  PUERTOS_INTERIOR,
  ZONA_ADUANA,
  type EstadoPuerto,
  type ModoContrato,
} from '$lib/domain/puertosInterior';
import {
  ajusteCesiones,
  avanzarCesiones,
  cesionesNuevas,
  cesionesReales,
  factoresCesion,
  licitar,
  prorrogar,
  prorrogarConcesion,
  PUERTOS_CESIONES,
  type EstadoCesiones,
} from '$lib/domain/cesiones';

const SITIOS_POR_CLAVE = new Map(SITIOS.map((s) => [s.clave, s]));

/** Tonnes moved, in all, by year, by port and by kind of cargo. */
export type Registro = { total: number; porAño: Record<string, number>; porPuerto: Record<string, number>; porTipo: Record<string, number> };
const registroVacio = (): Registro => ({ total: 0, porAño: {}, porPuerto: {}, porTipo: {} });
/** A new record with `ton` more, that year, of that kind, shared out among the ports in `puertos`. */
function sumar(r: Registro, ton: number, año: string, puertos: Record<string, number>, tipo: string): Registro {
  const porPuerto = { ...r.porPuerto };
  for (const [p, t] of Object.entries(puertos)) porPuerto[p] = (porPuerto[p] ?? 0) + t;
  return {
    total: r.total + ton,
    porAño: { ...r.porAño, [año]: (r.porAño[año] ?? 0) + ton },
    porPuerto,
    porTipo: { ...r.porTipo, [tipo]: (r.porTipo[tipo] ?? 0) + ton },
  };
}
const porTipo = (f: (t: TipoCarga) => number) => Object.fromEntries(TIPOS_CARGA.map((t) => [t, f(t)])) as Record<TipoCarga, number>;
import { COLORES_TREN, crearTren, type Tren } from '$lib/domain/trenes';

/**
 * Simulated hours per real second at 1×. A freight train at 60 km/h then
 * covers 60 km a second — about 25 px on the whole-country board, slow enough
 * to follow, fast enough to see Manzanillo–CDMX done in a quarter of a minute.
 * Ships are slower and their voyages longer; 4× and 16× are there for them.
 */
const HORAS_POR_SEGUNDO = 1;

export const VELOCIDADES = [0, 0.25, 1, 4, 16] as const;

/** The game opens on 1 December 2018, the day the government took office, at six in the morning. */
const HORA_INICIAL = 6;

export type Unidad = Tren | Barco;

/**
 * Two ways to look at the same board. In **juego** the player is the State and
 * builds; in **realidad** nothing is played: the board shows what was really
 * announced, under way and open on a date (`realidad.ts`), today by default.
 */
export type Modo = 'juego' | 'realidad';

/**
 * The one clock and the one fleet. The board reads trains and ships from here
 * and draws them; nothing about a vehicle's state lives in a view.
 *
 * `trenes` and `barcos` are `$state.raw` on purpose: the step function mutates
 * them in place sixty times a second, and deep-proxying their route geometry
 * would cost more than everything else in a frame. The views that need to
 * re-render as they move also read `horas`, which changes every tick.
 *
 * The rAF loop is reference-counted (as in logistica-oceanica): the board and
 * the two world views `attach()` while they're mounted — ships sail on all
 * three — and with no viewer the clock stops.
 */
class Simulacion {
  estado = $state<'inactiva' | 'cargando' | 'lista' | 'error'>('inactiva');
  horas = $state(HORA_INICIAL);
  /** Index into VELOCIDADES; 0 is pause. */
  velocidad = $state(2);
  trenes = $state.raw<Tren[]>([]);
  barcos = $state.raw<Barco[]>([]);
  /** Id of the selected train or ship. */
  seleccion = $state<string | null>(null);

  /**
   * The State's money, millions of pesos. It comes in at the start of every
   * month (the year's federal rail budget and the concession fees, in twelfths:
   * `presupuesto.ts`) and works are paid out of it as they advance. What isn't
   * spent stays.
   */
  dinero = $state(0);
  /** The latest monthly payment, for the ledger. */
  ultimaMensualidad = $state.raw<Mensualidad | null>(null);
  /**
   * The CFE's till, millions of pesos: what it puts into its own plants each
   * month (`energia.ts`). Only its plants are paid from here.
   */
  dineroCfe = $state(0);
  /** Every CFE work of the catalog, by id — its plants and its gas pipeline (the Cuxtal II): phase, progress, payments. */
  obrasEnergia = $state.raw<Map<string, ObraViaEstado>>(new Map([...OBRAS_ENERGIA, ...OBRAS_GAS].map((o) => [o.id, obraViaNueva(o.id)])));
  /**
   * Each electricity region now: demand, available capacity and reserve
   * margins at the afternoon and night peaks. Recomputed once a game day and
   * whenever a plant is finished.
   */
  energia = $state.raw<EstadoRegion[]>([]);
  #diaEnergia = -1;
  /**
   * Pemex's till, millions of pesos: what the federal government puts into
   * refining each month (`petroleo.ts`). Only Pemex's works are paid from here.
   */
  dineroPemex = $state(0);
  /** This month's payment into Pemex's till, for the ledger. */
  cajaPemexMes = $state(0);
  /** Every Pemex work of the catalog, by id: phase, progress, payments. */
  obrasPemex = $state.raw<Map<string, ObraViaEstado>>(new Map(OBRAS_PEMEX.map((o) => [o.id, obraViaNueva(o.id)])));
  /** Pemex Fertilizantes' works (ammonia and urea plants brought back), paid from Pemex's till too. */
  obrasFert = $state.raw<Map<string, ObraViaEstado>>(new Map(OBRAS_FERT.map((o) => [o.id, obraViaNueva(o.id)])));
  /** What Pemex Fertilizantes makes with its plants as they stand. Recomputed with the refineries. */
  fertilizantes = $state.raw<Fertilizantes | null>(null);
  /**
   * The fertilizer the player's trains left in the states (`fertDistribucion.ts`): tonnes in all and
   * by year, the country's and imported, and tonne-km.
   */
  fertEntregado = $state.raw<{ total: number; nacional: number; importado: number; tkm: number; porAño: Record<string, number> }>({
    total: 0,
    nacional: 0,
    importado: 0,
    tkm: 0,
    porAño: {},
  });
  /** Fertilizer waiting for a train at each place it starts from (tonnes), and what each state's fields still ask the trains for. */
  #patiosFert = new Map<string, { nacional: number; importado: number }>();
  #pedidoFert = new Map<string, number>();
  /**
   * Fertilizantes para el Bienestar (`fertBienestar.ts`): how the player runs it, and what it
   * delivered and paid each year (tonnes, of them Pemex's, and millions of pesos).
   */
  programa = $state.raw<EstadoPrograma>(PROGRAMA_APAGADO);
  programaCuenta = $state.raw<Record<string, { t: number; pemex: number; pagadoMdp: number; aPemexMdp: number }>>({});
  /** The program's fertilizer waiting where it starts, what each state still asks for, and what each got lately (fading over a year). */
  #patiosProg = new Map<string, { nacional: number; importado: number }>();
  #pedidoProg = new Map<string, number>();
  #recibidoProg = new Map<string, number>();
  /** Which states each station serves (its own, and those with no station that get theirs there), for the network it was worked out for. */
  #enlaces: { red: Red | null; mapa: Map<string, string[]>; deEstado: Map<string, string> } = { red: null, mapa: new Map(), deEstado: new Map() };
  /**
   * The ports from inside (`puertosInterior.ts`): each port's works and
   * contracts. Their own till: the works' share of what the port
   * administrations take in, and what the contracts pay.
   */
  puertos = $state.raw<Map<string, EstadoPuerto>>(new Map(PUERTOS_INTERIOR.map((id) => [id, puertoNuevo(id)])));
  /**
   * The contracts of the terminals already working (`cesiones.ts`): when each
   * runs out and what was decided, and each administration's concession.
   */
  cesiones = $state.raw<Map<string, EstadoCesiones>>(new Map(PUERTOS_CESIONES.map((id) => [id, cesionesNuevas(id)])));
  dineroPuertos = $state(0);
  /** What reached the ports' till this month. */
  cajaPuertosMes = $state(0);
  /** What the works' extra customs revenue put into the Infraestructura till this month. */
  aduanasMes = $state(0);
  /** Deer Park is all Pemex's (Shell's half bought): what it makes counts for the country. */
  deerParkPropia = $state(false);
  /** Iberdrola's plants are the State's (bought, as in 2023): they count as the State's capacity. */
  iberdrolaEstatal = $state(false);
  /** What the refineries run and make with the works as they stand. Recomputed once a game day and when a work ends. */
  refinacion = $state.raw<Refinacion | null>(null);
  /** Months already paid in (0 is December 2018): the next one to pay. */
  #mesesCobrados = 0;
  /**
   * Every Polo del Bienestar's work and occupancy, by polo id. Mutated in place
   * by the clock like the fleet; views that show it also read `horas`.
   */
  obras = $state.raw<Map<string, ObraPolo>>(new Map(POLOS.map((p) => [p.id, obraDelPolo(p.id)])));
  /**
   * Every rail work of the State's catalog, by id: its phase, progress and
   * payments. Mutated in place by the clock like the polos.
   */
  obrasVia = $state.raw<Map<string, ObraViaEstado>>(new Map(OBRAS_VIA.map((o) => [o.id, obraViaNueva(o.id)])));
  /**
   * Each work measured once on the 2018 network: its km (what it costs) and its
   * lines (what the board draws for it). Set on load, before `estado` is 'lista'.
   */
  medidas: Map<string, Medida> = new Map();
  /** Bumped when the rail network is rebuilt (a finished polo got its station): the board re-bakes the track. */
  versionRed = $state(0);
  /** The camera keeps the selected vehicle centred. */
  siguiendo = $state(false);
  /**
   * What the player's trains have exported (`exportaciones.ts`): tonnes in all,
   * by year, by exit and by the state it came from. Replaced on every delivery.
   */
  exportacion = $state.raw<{ total: number; porAño: Record<string, number>; porSalida: Record<string, number>; porEstado: Record<string, number> }>({
    total: 0,
    porAño: {},
    porSalida: {},
    porEstado: {},
  });
  /** Export cargo waiting at each state's stations, tonnes. */
  #bodegas = new Map<string, number>();
  /**
   * The domestic cargo the player's trains have delivered: tonnes and
   * tonne-km, in all and by year. Replaced on every delivery.
   */
  cargaNacional = $state.raw<{ total: number; porAño: Record<string, number>; tkm: number; tkmPorAño: Record<string, number> }>({
    total: 0,
    porAño: {},
    tkm: 0,
    tkmPorAño: {},
  });
  /** Domestic cargo waiting at each state's stations, tonnes. */
  #bodegasNacional = new Map<string, number>();
  /** Each supply-chain flow's cargo waiting at its origin's station, tonnes (`cadenas.ts`). Mutated by the clock. */
  #patiosCadena = new Map<string, number>();
  /** Vehicles for export waiting at each carmaker's station, tonnes. */
  #patiosAutos = new Map<string, number>();
  /**
   * Chain inputs each plant that depends on them has in store, tonnes, and how it was supplied in
   * the last month (0 to 1), by site key (`cadenas.ts`, `PLANTAS_INSUMO`).
   */
  #reservasInsumo = new Map<string, number>();
  #surtidoInsumo = new Map<string, number>(PLANTAS_INSUMO.map((p) => [p.clave, 1]));
  /** Steel waiting at each mill's station for a train (what isn't bound for a carmaker), tonnes, and what the player's trains have taken. */
  #patiosAcero = new Map<string, number>();
  acero = $state.raw<Record<string, number>>({});
  /** Vehicles the player's trains have taken from each carmaker to an exit, tonnes. */
  autos = $state.raw<Record<string, number>>({});
  /** What the player's trains have delivered of each flow: tonnes and tonne-km, in all and by year. */
  cadena = $state.raw<Record<string, { t: number; tkm: number; porAño: Record<string, number> }>>({});
  /**
   * How fuel gets around now (`combustibles.ts`): each state's use, what its
   * pipelines bring, what it still lacks, what each refinery has left over.
   * Recomputed with the refineries, once a game day.
   */
  abasto = $state.raw<Abasto | null>(null);
  /** Fuel each refinery has waiting for a train or a tanker, barrels. Mutated by the clock. */
  #patios = new Map<string, number>();
  /**
   * Fuel in each state's terminals that came by train or tanker, barrels: it
   * covers what the pipelines don't, and when it runs out the state imports.
   */
  #inventarios = new Map<string, number>();
  /**
   * Fuel the player's tankers and trains left for what has to come to a state
   * coastwise, barrels: the country's, and imported. Kept for that: it covers
   * only what the state's ports can't import.
   */
  #inventariosCab = new Map<string, number>();
  #inventariosImp = new Map<string, number>();
  /**
   * Imported fuel waiting at each hub for the player's tankers and trains: the
   * half of the coastwise trade Pemex's rented tankers don't carry, barrels.
   */
  #patiosImp = new Map<string, number>();
  /**
   * What happened with fuel each year, the country's and each state's
   * (barrels), what had no way out of the refineries, the game hour the year
   * started being counted (the game opens on 1 December 2018), where its
   * imports came in (barrels by port, or `tierra`), and what of that each hub
   * imported for the coastwise trade.
   */
  #cuentas = new Map<
    string,
    {
      pais: Cuenta;
      estados: Map<string, Cuenta>;
      sinSalida: number;
      desde: number;
      porPuerta: Record<string, number>;
      cabotaje: Record<string, number>;
    }
  >();
  /**
   * A shortage's consequences (`combustibles.ts`, `DESABASTO`): the share of its fuel each state got
   * over the last week (its cargo goes with it), the share it lacked yesterday (its polos take no
   * companies while it lacks), its days in a row short, and what's being counted today.
   */
  #surtidoComb = new Map<string, number>();
  #faltaAyer = new Map<string, number>();
  #diasFalta = new Map<string, number>();
  #diaComb = new Map<string, { usa: number; falta: number; pipas: number; horas: number }>();
  /** What running the trucks has cost the State's till (millions of pesos), by state and by year. */
  #operacionPipas = new Map<string, number>();
  #operacionPipasAño = new Map<string, number>();
  #diaDesabasto = -1;
  /** The State's emergency tanker trucks, by state: how many, what they cost (millions of pesos) and each purchase. */
  pipas = $state.raw<Record<string, { n: number; mdp: number; compras: { horas: number; n: number; mdp: number }[] }>>({});
  /** The buyers' tankers at sea now, carrying the crude exported (`petroleros.ts`). Replaced when one sails or arrives. */
  petroleros = $state.raw<Petrolero[]>([]);
  /** Barrels each route (port → gateway) has waiting for its next tanker, and each route's path. */
  #cargaPetroleros = new Map<string, number>();
  /** What Deer Park left in Pemex's till each year, millions of pesos (negative: it lost). */
  #cuentasDeerPark = new Map<string, number>();
  /** Deer Park's fuel for Mexico waiting in Houston for Pemex's next tanker, barrels. */
  #cargaDeerPark = 0;
  #rutasPetroleros = new Map<string, Trayecto | null>();
  #siguientePetrolero = 1;
  /** What the State's trains charged and cost each year, millions of pesos (`tarifas.ts`). */
  #cuentasTrenes = new Map<string, CuentaTrenes>();
  /** The crude the player's tankers took abroad each year and the freight they charged (`petroleros.ts`). */
  #cuentasCrudo = new Map<string, CuentaCrudo>();
  /** Fuel oil each Mexican refinery makes now, Mbd (`combustoleo.ts`). Recomputed with the refineries. */
  combustoleo = $state.raw<Map<string, number>>(new Map());
  /** Fuel oil waiting in each refinery's yard, barrels. Mutated by the clock. */
  #patiosCo = new Map<string, number>();
  /** Fuel oil the player's trains and tankers left at each plant, barrels, and how each plant was supplied in the last month (0–1). */
  #reservasCo = new Map<string, number>();
  #surtidoCo = new Map<string, number>(CENTRALES_CO.map((c) => [c.id, 1]));
  /** What happened with fuel oil each year (barrels), and the game hour the year started being counted. */
  #cuentasCo = new Map<string, CuentaCo & { desde: number }>();
  /**
   * Sea trade (`comercioMar.ts`). What the player's ships have exported
   * (delivered at a gateway, by the port it was loaded at) and imported
   * (delivered at a port), replaced on every call.
   */
  comercio = $state.raw<{ exportado: Registro; importado: Registro }>({ exportado: registroVacio(), importado: registroVacio() });
  /** The imports the player's trains have taken inland from the ports: tonnes and tonne-km, by year and by port. */
  importacionTren = $state.raw<Registro & { tkm: number; tkmPorAño: Record<string, number> }>({ ...registroVacio(), tkm: 0, tkmPorAño: {} });
  /** Each port's exports waiting for a ship, by kind, tonnes. Mutated by the clock. */
  #patiosPuerto = new Map<string, Record<TipoCarga, number>>();
  /** Each port's imports asked for and not yet brought, by kind, tonnes. */
  #pedidos = new Map<string, Record<TipoCarga, number>>();
  /** Each port's imports waiting for a train, tonnes. */
  #patiosImportacion = new Map<string, number>();
  /** Each polo's freight from its companies waiting at its station for a train, tonnes. Mutated by the clock. */
  #patiosPolo = new Map<string, { exportacion: number; nacional: number }>();
  /** What the player's trains have taken from each polo's station: tonnes for export and for the country. */
  cargaPolos = $state.raw<Record<string, { exportacion: number; nacional: number }>>({});
  /** Lots are filled in the order they're promoted. */
  #ordenLotes = 0;
  /** Supplies stored at each offshore complex, tonnes (`plataformas.ts`). Mutated by the clock. */
  #reservas = new Map<string, number>(COMPLEJOS.map((c) => [c.id, abastoDiario(c.id, 2018) * DIAS_RESERVA * 0.5]));
  /** How well each complex has been supplied over the last month (0–1). Mutated by the clock. */
  #surtido = new Map<string, number>(COMPLEJOS.map((c) => [c.id, 1]));
  /**
   * Crude now: what each offshore complex produces (its real crude, less what
   * it loses for want of supplies), and Pemex's whole production with the
   * rest of its fields. Recomputed once a game day.
   */
  crudo = $state.raw<{ produccion: number; porComplejo: Map<string, { real: number; juego: number; surtido: number }> }>({
    produccion: 0,
    porComplejo: new Map(),
  });
  modo = $state<Modo>('juego');
  /** In Realidad, each rail work as it really stood on the date shown (`horas`). Empty in the game. */
  real = $state.raw<Map<string, EstadoReal>>(new Map());
  /** The game, set aside while Realidad is on. */
  #juego: {
    horas: number;
    obras: Map<string, ObraPolo>;
    obrasVia: Map<string, ObraViaEstado>;
    obrasEnergia: Map<string, ObraViaEstado>;
    obrasPemex: Map<string, ObraViaEstado>;
    obrasFert: Map<string, ObraViaEstado>;
    puertos: Map<string, EstadoPuerto>;
    cesiones: Map<string, EstadoCesiones>;
    programa: EstadoPrograma;
    deerParkPropia: boolean;
    iberdrolaEstatal: boolean;
    trenes: Tren[];
    barcos: Barco[];
  } | null = null;
  /**
   * The player's trains a day on each rail line (by `Via.base`). Recounted
   * whenever the fleet or the network changes; the board repaints line use
   * from it.
   */
  trenesPorVia = $state.raw<Map<number, number>>(new Map());

  /** The rail network with stations, and the sea lanes. Static once loaded, so not reactive. */
  red: Red | null = null;
  #redJson: RedJson | null = null;
  mar: Mar | null = null;

  #carga: Promise<void> | null = null;
  #siguienteTren = 1;
  #siguienteBarco = 1;
  #frame = 0;
  #ultimo = 0;
  #espectadores = 0;

  get multiplicador(): number {
    return VELOCIDADES[this.velocidad];
  }

  get corriendo(): boolean {
    // Realidad shows a date; its clock doesn't run.
    return this.estado === 'lista' && this.modo === 'juego' && this.multiplicador > 0;
  }

  /** "3 mar 2019": the game opens on 1 December 2018 (`calendario.ts`). */
  get fecha(): string {
    return fechaCorta(this.horas);
  }

  get reloj(): string {
    return horaDelDia(this.horas);
  }

  get unidades(): Unidad[] {
    return [...this.trenes, ...this.barcos];
  }

  get seleccionado(): Unidad | null {
    const id = this.seleccion;
    if (!id) return null;
    return this.trenes.find((t) => t.id === id) ?? this.barcos.find((b) => b.id === id) ?? null;
  }

  /** Load the rail network and the sea lanes, and lay on the opening fleet. Idempotent. */
  cargar(): Promise<void> {
    this.#carga ??= (async () => {
      this.estado = 'cargando';
      try {
        const [redRes, marRes] = await Promise.all([fetch('/data/red-ferroviaria.json'), fetch('/data/rutas-maritimas.json')]);
        if (!redRes.ok) throw new Error(`red ferroviaria: HTTP ${redRes.status}`);
        if (!marRes.ok) throw new Error(`rutas marítimas: HTTP ${marRes.status}`);
        this.#redJson = (await redRes.json()) as RedJson;
        this.red = construirRed(this.#redJson, SITIOS);
        this.medidas = medirObras(this.red);
        this.mar = construirMar((await marRes.json()) as RutasMarJson);

        // The player's trains start empty (the user's choice): they lay out every one. The private
        // railroads' traffic is on the track from the start (`vias.json`).
        const trenes: Tren[] = [];
        const barcos: Barco[] = [];
        for (const s of SERVICIOS_BARCO) {
          const b = this.#crearBarco(s.clase, s.paradas, { zarpando: true, desfase: s.desfase });
          if (b) barcos.push(b);
        }
        this.trenes = trenes;
        this.barcos = barcos;
        for (const e of ESTADOS_EXPORTADORES) this.#bodegas.set(e, flujoDelEstado(e, añoDe(this.horas)) * 24 * 7);
        for (const e of ESTADOS_PRODUCTIVOS) this.#bodegasNacional.set(e, flujoNacional(e, añoDe(this.horas)) * 24 * 7);
        for (const p of PLANTAS_INSUMO) {
          const h = this.horas;
          this.#reservasInsumo.set(p.clave, (insumosAño(p.clave, h, añoDe(h)) / 365.25) * RESERVA_DIAS * 0.5);
          if (p.sale === 'acero') this.#patiosAcero.set(p.id, ((salidaPlanta(p, h, 1) * (1 - PARTE_ARMADORAS)) / 365.25) * 7);
        }
        for (const p of ARMADORAS) this.#patiosAutos.set(p.id, (autosAño(p, this.horas, añoDe(this.horas)) / 365.25) * 7);
        for (const f of FLUJOS) this.#patiosCadena.set(f.id, ((toneladasAño(f, this.horas, añoDe(this.horas)) * (1 - parteAutomatica(f))) / 365.25) * 7);
        // The ports open with a week of their trade waiting, cleared, and what's still being cleared.
        for (const clave of PUERTOS_COMERCIO) {
          const p = comercioDe(clave)!;
          const h = 24 * DIAS_INICIO;
          const hd = h + 24 * this.#diasDespacho(clave);
          this.#patiosPuerto.set(clave, porTipo((t) => Math.min(flujoExportacion(p, t) * hd, topeExportacion(p, t))));
          this.#pedidos.set(clave, porTipo((t) => flujoImportacion(p, t) * h));
          this.#patiosImportacion.set(clave, flujoImportacionTren(p) * hd);
        }
        this.#saturar();
        this.#cobrar();
        this.#actualizarEnergia(true);
        // The refineries open with a week of what their zones can't take in the yard, and a
        // tanker that has just left a refinery's port sails loaded.
        for (const [id, mbd] of this.abasto?.sobrante ?? []) this.#patios.set(id, barrilesEn(mbd, 24 * 7));
        // A week of imported fuel at the hubs, and the terminals it reaches coastwise stocked as if the
        // trade were running (a tanker takes up to two weeks to come round).
        for (const [hub, mbd] of this.abasto?.porConcentrador ?? []) this.#patiosImp.set(hub, barrilesEn(mbd * (1 - PARTE_RENTADOS), 24 * 7));
        const cuenta = this.#cuentaDe(String(añoDe(this.horas)));
        for (const [e, mbd] of this.abasto?.cabotaje ?? []) {
          // Imported fuel already in the terminals counts as imported, through its hub.
          const b = barrilesEn(mbd * (1 - PARTE_RENTADOS), 24 * DIAS_POR_SURTIR);
          const hub = this.#concentradorDelEstado(e);
          this.#inventariosImp.set(e, b);
          this.#cuentaEstado(cuenta, e).importado += b;
          cuenta.pais.importado += b;
          if (hub) {
            cuenta.porPuerta[hub] = (cuenta.porPuerta[hub] ?? 0) + b;
            cuenta.cabotaje[hub] = (cuenta.cabotaje[hub] ?? 0) + b;
          }
        }
        // The refineries' fuel-oil yards full (what doesn't fit is being exported), and the plants with
        // all they keep of the half the player brings.
        for (const id of this.combustoleo.keys()) this.#patiosCo.set(id, this.#topePatioCo(id));
        for (const c of CENTRALES_CO) this.#reservasCo.set(c.id, this.#topeReservaCo(c));
        this.#sembrarPetroleros();
        // Its first stop is where its run ends (`destinos`' last).
        for (const b of barcos)
          if (b.clase === 'tanque') {
            this.#cargarLiquidos(b, b.paradas[0], b.destinos.length - 1);
            this.#cargarCrudo(b, b.paradas[0], b.destinos.length - 1);
          }
        // Half the complexes' storage full, and a supply vessel that has just left its base sails loaded.
        for (const b of barcos)
          if (b.clase === 'abastecedor' && BASES_ABASTO.has(b.paradas[0])) b.abasto = TONELADAS_ABASTECEDOR * this.#porCalado('abastecedor', b.paradas[0]);
        // A cargo ship sails with what it loaded at its first stop.
        for (const b of barcos) this.#comerciar(b, b.paradas[0], false);
        this.estado = 'lista';
      } catch (err) {
        console.error(err);
        this.estado = 'error';
        this.#carga = null;
      }
    })();
    return this.#carga;
  }

  #crearTren(paradas: string[], desfase = 0): Tren | null {
    if (!this.red) return null;
    const n = this.#siguienteTren;
    const t = crearTren(
      this.red,
      {
        id: `T-${String(n).padStart(2, '0')}`,
        color: COLORES_TREN[(n - 1) % COLORES_TREN.length],
        paradas,
        desfase,
      },
      this.costoRuta
    );
    if (t) this.#siguienteTren++;
    return t;
  }

  #crearBarco(clase: ClaseBarco, paradas: string[], opciones: { zarpando?: boolean; desfase?: number } = {}): Barco | null {
    if (!this.mar) return null;
    const n = this.#siguienteBarco;
    const b = crearBarco(this.mar, {
      id: `B-${String(n).padStart(2, '0')}`,
      nombre: NOMBRES_BARCO[(n - 1) % NOMBRES_BARCO.length],
      color: COLORES_BARCO[(n - 1) % COLORES_BARCO.length],
      clase,
      paradas,
      ...opciones,
      esperaEn: (d) => this.#horasEnPuerto(clase, d),
    });
    if (b) this.#siguienteBarco++;
    return b;
  }

  /** Hours a ship of class `clase` stays at stop `destino`: its class's, sped up by the port's works. */
  #horasEnPuerto(clase: ClaseBarco, destino: string): number {
    const base = CLASES_BARCO[clase].enPuerto;
    if (!destino.startsWith('puerto:')) return base;
    const id = destino.slice('puerto:'.length);
    return base * factorMuelle(id, this.puertos.get(id), this.horas, clase);
  }

  /** Days the cargo waits at port `clave` to be cleared (0 without data). */
  #diasDespacho(clave: string): number {
    if (!clave.startsWith('puerto:')) return 0;
    const id = clave.slice('puerto:'.length);
    return diasDespacho(id, this.puertos.get(id), this.horas) ?? 0;
  }

  /** The share of a ship's load it can carry at stop `destino`: a port short of depth takes less (`cargaPorCalado`). */
  #porCalado(clase: ClaseBarco, destino: string): number {
    if (!destino.startsWith('puerto:')) return 1;
    const id = destino.slice('puerto:'.length);
    return cargaPorCalado(clase, caladoPuerto(id, this.puertos.get(id), this.horas, clase));
  }

  /** Once a day, each ship's hours at its stops, as the ports' works stand (a work may have just ended). */
  #diaEsperas = -1;
  #ajustarEsperas() {
    const dia = Math.floor(this.horas / 24);
    if (dia === this.#diaEsperas) return;
    this.#diaEsperas = dia;
    for (const b of this.barcos) b.esperas = b.destinos.map((d) => (puerta(d) ? ESTANCIA_LEJANA_H : this.#horasEnPuerto(b.clase, d)));
  }

  /** Put a new train in service. Null when the stops can't be joined by rail. */
  agregarTren(paradas: string[]): Tren | null {
    const t = this.#crearTren(paradas);
    if (t) {
      this.trenes = [...this.trenes, t];
      this.#saturar();
    }
    return t;
  }

  /** Put a new ship in service, loading at its first port. */
  agregarBarco(clase: ClaseBarco, paradas: string[]): Barco | null {
    const b = this.#crearBarco(clase, paradas);
    if (b) this.barcos = [...this.barcos, b];
    return b;
  }

  retirar(id: string) {
    const antes = this.trenes.length;
    this.trenes = this.trenes.filter((t) => t.id !== id);
    if (this.trenes.length !== antes) this.#saturar();
    this.barcos = this.barcos.filter((b) => b.id !== id);
    if (this.seleccion === id) this.seleccionar(null);
  }

  seleccionar(id: string | null) {
    this.seleccion = id;
    if (!id) this.siguiendo = false;
  }

  // ---- Realidad ---------------------------------------------------------------------------------

  /**
   * Set the game aside and show the real board, as of today. The game's
   * fleet, works and clock wait untouched for `salirRealidad`; the money isn't
   * touched because nothing is paid or built here.
   */
  entrarRealidad() {
    if (this.modo === 'realidad' || this.estado !== 'lista') return;
    this.#juego = {
      horas: this.horas,
      obras: this.obras,
      obrasVia: this.obrasVia,
      obrasEnergia: this.obrasEnergia,
      obrasPemex: this.obrasPemex,
      obrasFert: this.obrasFert,
      puertos: this.puertos,
      cesiones: this.cesiones,
      programa: this.programa,
      deerParkPropia: this.deerParkPropia,
      iberdrolaEstatal: this.iberdrolaEstatal,
      trenes: this.trenes,
      barcos: this.barcos,
    };
    this.seleccionar(null);
    this.modo = 'realidad';
    // The game's trains and ships are made-up services: none of them here.
    this.trenes = [];
    this.barcos = [];
    this.obras = new Map(POLOS.map((p) => [p.id, obraDelPolo(p.id)]));
    this.irA(horasDeHoy(), true);
  }

  /** In Realidad, show the board as it stood at game hour `horas` (1 December 2018 to today). */
  irA(horas: number, forzar = false) {
    if (this.modo !== 'realidad') return;
    this.horas = Math.max(0, Math.min(horas, horasDeHoy()));
    const ids = [
      ...[...OBRAS_VIA, ...OBRAS_ENERGIA, ...OBRAS_GAS, ...OBRAS_PEMEX, ...OBRAS_FERT].map((o) => o.id),
      'deer-park-compra',
      COMPRA_IBERDROLA,
      ...POLOS.map((p) => clavePolo(p.id)),
    ];
    const real = new Map(ids.map((id) => [id, estadoReal(id, this.horas)]));
    const fase = (id: string) => {
      const e = real.get(id)!.etapa;
      return e === 'en-operacion' ? 'en-servicio' : e === 'en-obra' ? 'en-obra' : 'por-construir';
    };
    const enServicio = (m: Map<string, ObraViaEstado>) => [...m.values()].filter((o) => o.fase === 'en-servicio').map((o) => o.id).join();
    const antes = enServicio(this.obrasVia);
    this.obrasVia = new Map(OBRAS_VIA.map((o) => [o.id, { ...obraViaNueva(o.id), fase: fase(o.id), avance: real.get(o.id)!.avance ?? 0 }]));
    // The CFE's plants as they really stood: the map draws them and the regions count the ones in service.
    this.obrasEnergia = new Map(
      [...OBRAS_ENERGIA, ...OBRAS_GAS].map((o) => [o.id, { ...obraViaNueva(o.id), fase: fase(o.id), avance: real.get(o.id)!.avance ?? 0 }])
    );
    // Pemex's works too; the map and the bar read the refineries' real runs from `petroleo.ts`.
    this.obrasPemex = new Map(OBRAS_PEMEX.map((o) => [o.id, { ...obraViaNueva(o.id), fase: fase(o.id), avance: real.get(o.id)!.avance ?? 0 }]));
    this.obrasFert = new Map(OBRAS_FERT.map((o) => [o.id, { ...obraViaNueva(o.id), fase: fase(o.id), avance: real.get(o.id)!.avance ?? 0 }]));
    this.deerParkPropia = this.horas >= HORAS_COMPRA_DEER_PARK;
    this.iberdrolaEstatal = this.horas >= HORAS_COMPRA_IBERDROLA;
    // The ports' works by their real dates.
    this.puertos = new Map(PUERTOS_INTERIOR.map((id) => [id, puertoReal(id, this.horas)]));
    this.cesiones = new Map(PUERTOS_CESIONES.map((id) => [id, cesionesReales(id, this.horas)]));
    // Fertilizantes para el Bienestar, in the states it really reached by then.
    this.programa = { modo: 'real', estados: [] };
    // The polos too: built or not. How full they are isn't published, so they stay at 0 % (no demand, no jobs counted).
    // One built by fronts shows them at the real progress; a rail spur to it hasn't been reported.
    this.obras = new Map(
      POLOS.map((p) => {
        const f = fase(clavePolo(p.id));
        const o: ObraPolo = { ...obraDelPolo(p.id), fase: f === 'en-servicio' ? 'operando' : f };
        if (o.frentes) {
          const avance = f === 'en-servicio' ? 1 : f === 'en-obra' ? (real.get(clavePolo(p.id))!.avance ?? 0) : 0;
          for (const [id, e] of Object.entries(o.frentes)) e.avance = id === ESPUELA || id === SUBESTACION ? 0 : avance;
          resumir(o, p);
        }
        return [p.id, o];
      })
    );
    this.real = real;
    // The track itself changes only when a work opens (or, going back, un-opens).
    if (forzar || enServicio(this.obrasVia) !== antes) this.#reconstruirRed();
    this.#actualizarEnergia(true);
  }

  /** Back to the game, exactly where it was left. */
  salirRealidad() {
    const j = this.#juego;
    if (this.modo !== 'realidad' || !j) return;
    this.modo = 'juego';
    this.real = new Map();
    this.horas = j.horas;
    this.obras = j.obras;
    this.obrasVia = j.obrasVia;
    this.obrasEnergia = j.obrasEnergia;
    this.obrasPemex = j.obrasPemex;
    this.obrasFert = j.obrasFert;
    this.puertos = j.puertos;
    this.cesiones = j.cesiones;
    this.programa = j.programa;
    this.deerParkPropia = j.deerParkPropia;
    this.iberdrolaEstatal = j.iberdrolaEstatal;
    this.trenes = j.trenes;
    this.barcos = j.barcos;
    this.#juego = null;
    this.#reconstruirRed();
    this.#actualizarEnergia(true);
  }

  alternarPausa() {
    // Back to 1× rather than to whatever was on before: after scrubbing at
    // 16× you want to land somewhere you can watch.
    this.velocidad = this.velocidad === 0 ? 2 : 0;
  }

  // ---- the Polos del Bienestar ------------------------------------------------------------

  /** Order a polo built with `cuadrillas` crews. Paid as it advances; false if it can't start. */
  construirPolo(id: string, cuadrillas: number): boolean {
    const obra = this.obras.get(id);
    const polo = POLOS.find((p) => p.id === id);
    // A polo with its close-up is built front by front, from inside it.
    if (!obra || !polo || obra.fase !== 'por-construir' || obra.frentes) return false;
    obra.plan = presupuestar(polo, cuadrillas);
    obra.fase = 'en-obra';
    this.obras = new Map(this.obras);
    return true;
  }

  /**
   * Inside a polo: put `n` crews (0–4) on one of its fronts. The first crew
   * starts the work; paid as it advances, like any other.
   */
  cuadrillasEnFrente(id: string, frente: string, n: number): boolean {
    const obra = this.obras.get(id);
    const polo = POLOS.find((p) => p.id === id);
    if (!obra?.frentes || !polo || this.modo !== 'juego') return false;
    fijarCuadrillas(obra, polo, frente, n, presupuestar(polo, 1).empleosLleno);
    this.obras = new Map(this.obras);
    return true;
  }

  /**
   * Inside a polo: promote company lot `n` (its index) for a sector, or take
   * it off (null). Only a lot whose company hasn't come yet.
   */
  promoverLote(id: string, n: number, sector: string | null): boolean {
    const obra = this.obras.get(id);
    if (!obra?.lotes || this.modo !== 'juego') return false;
    promoverLote(obra, n, sector, ++this.#ordenLotes);
    this.obras = new Map(this.obras);
    return true;
  }

  /** A polo's freight waiting at its station, tonnes. */
  enPatioPolo(id: string): { exportacion: number; nacional: number } {
    return this.#patiosPolo.get(id) ?? { exportacion: 0, nacional: 0 };
  }

  /** Whether a train can reach the polo: it has its station on the network. */
  conectado(id: string): boolean {
    return !!this.red?.estaciones.has(`polo:${id}`);
  }

  /** People working on polo sites and rail works right now. */
  get empleosEnObra(): number {
    let n = 0;
    for (const o of this.obras.values()) n += personasTrabajando(o);
    for (const o of this.obrasVia.values()) n += personasEnObraVia(o);
    for (const o of this.obrasEnergia.values()) n += personasEnObraVia(o);
    for (const o of this.obrasPemex.values()) n += personasEnObraVia(o);
    for (const o of this.obrasFert.values()) n += personasEnObraVia(o);
    for (const e of this.puertos.values()) for (const o of Object.values(e)) n += personasEnObraVia(o.publica);
    return n;
  }

  // ---- the State's rail works ---------------------------------------------------------------

  /** What building work `id` with `cuadrillas` crews takes. Null until the network is measured. */
  presupuestoVia(id: string, cuadrillas: number): PresupuestoVia | null {
    const o = obraVia(id);
    const m = this.medidas.get(id);
    return o && m ? presupuestarVia(o, m.km, cuadrillas) : null;
  }

  /** Order a rail work built. Paid as it advances; false if it can't start. */
  construirObraVia(id: string, cuadrillas: number): boolean {
    const estado = this.obrasVia.get(id);
    const plan = this.presupuestoVia(id, cuadrillas);
    if (!estado || !plan || estado.fase !== 'por-construir') return false;
    estado.plan = plan;
    estado.fase = 'en-obra';
    this.obrasVia = new Map(this.obrasVia);
    return true;
  }

  /** How the player's trains weigh each tramo when choosing their way: line use now, the State's track first. */
  get costoRuta() {
    return this.red ? costoConUso(this.red, this.trenesPorVia) : undefined;
  }

  /** Permanent jobs in the operating polos right now. */
  get empleosPermanentes(): number {
    let n = 0;
    for (const p of POLOS) {
      const o = this.obras.get(p.id);
      if (o) n += empleosPermanentes(o, p);
    }
    return n;
  }

  /** Pay in every month that has begun and isn't paid yet (several, after a long frame at 16×). */
  #cobrar() {
    const mes = mesDe(this.horas);
    if (this.#mesesCobrados > mes) return;
    let caja = this.dinero;
    let cajaCfe = this.dineroCfe;
    let cajaPemex = this.dineroPemex;
    let pemexMes = 0;
    let cajaPuertos = this.dineroPuertos;
    // The ports' month, at today's trade and contracts.
    const puertosMes = cajaPuertosMes(this.puertos, this.horas, (id) => ajusteCesiones(id, this.cesiones.get(id), this.horas));
    // What the works' extra customs revenue brings Infraestructura (its share of the federal budget).
    const aduanasMes = aduanasInfraestructuraMes(this.puertos, this.horas, añoDe(this.horas));
    let ultima: Mensualidad | null = null;
    while (this.#mesesCobrados <= mes) {
      cajaPuertos += puertosMes;
      pemexMes = cajaPemexDelMes(this.#mesesCobrados);
      ultima = mensualidad(this.#mesesCobrados++);
      caja += ultima.total + aduanasMes;
      cajaCfe += CAJA_CFE_MES;
      cajaPemex += pemexMes;
    }
    this.dinero = caja;
    this.dineroCfe = cajaCfe;
    this.dineroPemex = cajaPemex;
    this.cajaPemexMes = pemexMes;
    this.dineroPuertos = cajaPuertos;
    this.cajaPuertosMes = puertosMes;
    this.aduanasMes = aduanasMes;
    this.ultimaMensualidad = ultima;
  }

  // ---- electricity ----------------------------------------------------------------------------

  /** What building CFE plant `id` with `cuadrillas` crews takes. */
  presupuestoPlanta(id: string, cuadrillas: number) {
    const o = obraEnergia(id);
    return o ? presupuestarPlanta(o, cuadrillas) : null;
  }

  /** Order a CFE plant built, paid from the CFE's till as it advances. */
  construirPlanta(id: string, cuadrillas: number): boolean {
    const estado = this.obrasEnergia.get(id);
    const plan = this.presupuestoPlanta(id, cuadrillas);
    if (!estado || !plan || estado.fase !== 'por-construir') return false;
    estado.plan = plan;
    estado.fase = 'en-obra';
    this.obrasEnergia = new Map(this.obrasEnergia);
    return true;
  }

  /** What building the CFE's gas work `id` takes. */
  presupuestoGasoducto(id: string, cuadrillas: number) {
    const o = obraGas(id);
    return o ? presupuestarGasoducto(o, cuadrillas) : null;
  }

  /** Order a CFE gas pipeline built, paid from the CFE's till as it advances. */
  construirGasoducto(id: string, cuadrillas: number): boolean {
    const estado = this.obrasEnergia.get(id);
    const plan = this.presupuestoGasoducto(id, cuadrillas);
    if (!estado || !plan || estado.fase !== 'por-construir' || this.modo !== 'juego') return false;
    estado.plan = plan;
    estado.fase = 'en-obra';
    this.obrasEnergia = new Map(this.obrasEnergia);
    return true;
  }

  /** The electricity region of a polo, now. */
  energiaDelPolo(id: string): EstadoRegion | null {
    const r = regionDelPolo(id);
    return this.energia.find((e) => e.region.id === r) ?? null;
  }

  /** Whether the polo's state has its fuel: companies don't move in while it lacks. */
  poloConCombustible(id: string): boolean {
    const e = POLOS.find((p) => p.id === id)?.estado;
    return !e || this.hayCombustible(e);
  }

  /** Whether companies can still move into the polo: its region has margin at both peaks. */
  hayEnergia(id: string): boolean {
    return this.energiaDelPolo(id)?.alcanza ?? true;
  }

  /** Recompute the regions and the refineries once a game day (or now, with `forzar`). */
  #actualizarEnergia(forzar = false) {
    const dia = Math.floor(this.horas / 24);
    if (!forzar && dia === this.#diaEnergia) return;
    this.#diaEnergia = dia;
    const hechas = OBRAS_ENERGIA.filter((o) => this.obrasEnergia.get(o.id)?.fase === 'en-servicio');
    const polos = new Map<string, number>();
    for (const o of this.obras.values()) {
      if (o.fase !== 'operando' || o.ocupacion <= 0) continue;
      // A polo with its lots: what its companies use, by their sector.
      const polo = o.lotes ? POLOS.find((p) => p.id === o.id) : null;
      polos.set(o.id, polo ? mwEnUso(o, polo) : mwDelPolo(o.id) * o.ocupacion);
    }
    const gas = gasDisponible((id) => this.obrasEnergia.get(id)?.fase === 'en-servicio');
    // A power plant short of its chain's fuel gives fewer MW to its region (Nava, without coal; the fuel-oil plants).
    const sinInsumo = new Map<string, number>();
    for (const p of PLANTAS_INSUMO) {
      if (p.sale !== 'electricidad' || !p.region || salidaPlanta(p, this.horas, 1) <= 0) continue;
      const faltan = p.plena - salidaPlanta(p, this.horas, this.surtido(p.clave));
      sinInsumo.set(p.region, (sinInsumo.get(p.region) ?? 0) + faltan);
    }
    for (const c of CENTRALES_CO) sinInsumo.set(c.region, (sinInsumo.get(c.region) ?? 0) + mwSinCombustoleo(c, this.surtidoCo(c.id)));
    this.energia = estadoEnergia(this.horas, hechas, polos, gas, sinInsumo);
    const pemex = {
      avance: (id: string) => {
        const o = this.obrasPemex.get(id);
        return !o ? 0 : o.fase === 'en-servicio' ? 1 : o.avance;
      },
      deerParkPropia: this.deerParkPropia,
    };
    this.refinacion = refinacionJuego(pemex);
    this.abasto = abastoJuego(this.refinacion);
    this.combustoleo = combustoleoJuego(this.refinacion, pemex);
    this.fertilizantes = fertilizantesJuego((id) => this.obrasFert.get(id)?.fase === 'en-servicio');
    // Offshore crude: in Realidad, the real one; in the game, each complex's as it's been supplied.
    const año = añoDe(this.horas);
    const porComplejo = new Map(
      COMPLEJOS.map((c) => {
        const surtido = this.modo === 'realidad' ? 1 : (this.#surtido.get(c.id) ?? 1);
        return [c.id, { real: produccionComplejo(c.id, año), juego: produccionJuego(c.id, this.horas, surtido), surtido }] as const;
      })
    );
    this.crudo = { produccion: produccionFuera(año) + [...porComplejo.values()].reduce((s, c) => s + c.juego, 0), porComplejo };
  }

  /** Crude exported now: what Pemex produces and the Mexican refineries don't run, Mbd. */
  get crudoExportado(): number {
    return Math.max(0, this.crudo.produccion - (this.refinacion?.proceso ?? 0));
  }

  /** Supplies stored at a complex, in days of what it takes. */
  diasDeReserva(id: string): number {
    const diario = abastoDiario(id, añoDe(this.horas));
    return diario > 0 ? (this.#reservas.get(id) ?? 0) / diario : 0;
  }

  // ---- oil ----------------------------------------------------------------------------------------

  /** What Pemex work `id` takes with `cuadrillas` crews. */
  presupuestoObraPemex(id: string, cuadrillas: number) {
    const o = obraPemex(id);
    return o ? presupuestarObraPemex(o, cuadrillas) : null;
  }

  /** Order a Pemex work, paid from Pemex's till as it advances. Deer Park's needs Deer Park bought first. */
  construirObraPemex(id: string, cuadrillas: number): boolean {
    const estado = this.obrasPemex.get(id);
    const plan = this.presupuestoObraPemex(id, cuadrillas);
    if (!estado || !plan || estado.fase !== 'por-construir' || this.modo !== 'juego') return false;
    if (obraPemex(id)?.refineria === 'deer-park' && !this.deerParkPropia) return false;
    estado.plan = plan;
    estado.fase = 'en-obra';
    this.obrasPemex = new Map(this.obrasPemex);
    return true;
  }

  /** What fertilizer work `id` takes with `cuadrillas` crews. */
  presupuestoObraFert(id: string, cuadrillas: number) {
    const o = obraFert(id);
    return o ? presupuestarObraFert(o, cuadrillas) : null;
  }

  /** Order a fertilizer plant brought back, paid from Pemex's till as it advances. */
  construirObraFert(id: string, cuadrillas: number): boolean {
    const estado = this.obrasFert.get(id);
    const plan = this.presupuestoObraFert(id, cuadrillas);
    if (!estado || !plan || estado.fase !== 'por-construir' || this.modo !== 'juego') return false;
    estado.plan = plan;
    estado.fase = 'en-obra';
    this.obrasFert = new Map(this.obrasFert);
    return true;
  }

  /** Buy Shell's half of Deer Park, paid at once from Pemex's till. False if there isn't the money. */
  comprarDeerPark(): boolean {
    if (this.deerParkPropia || this.modo !== 'juego' || this.dineroPemex < COMPRA_DEER_PARK.costoMdp) return false;
    this.dineroPemex -= COMPRA_DEER_PARK.costoMdp;
    this.deerParkPropia = true;
    this.#actualizarEnergia(true);
    return true;
  }

  /** Buy Iberdrola's plants, paid at once from the CFE's till. False if there isn't the money. */
  comprarIberdrola(): boolean {
    if (this.iberdrolaEstatal || this.modo !== 'juego' || this.dineroCfe < COSTO_IBERDROLA_MDP) return false;
    this.dineroCfe -= COSTO_IBERDROLA_MDP;
    this.iberdrolaEstatal = true;
    return true;
  }

  #avanzarObras(horas: number) {
    const caja = { mdp: this.dinero };
    // The CFE's till: its plants and, inside the polos, their substations.
    const cajaCfe = { mdp: this.dineroCfe };
    let terminadas = false;
    for (const o of this.obras.values()) {
      // A polo built by fronts: each front with crews advances (urbanized, or its spur done, changes the network).
      if (o.frentes && avanzarInterior(o, horas, caja, cajaCfe)) terminadas = true;
      if (o.fase === 'por-construir') continue;
      // Companies come only with a train, with electricity in the region and with fuel in the state.
      if (avanzarObra(o, horas, caja, this.conectado(o.id) && this.hayEnergia(o.id) && this.poloConCombustible(o.id))) terminadas = true;
      // Companies take the promoted lots.
      if (o.lotes) {
        const polo = POLOS.find((p) => p.id === o.id);
        if (polo) ocuparLotes(o, polo);
      }
    }
    let viasTerminadas = false;
    for (const o of this.obrasVia.values()) {
      if (o.fase !== 'en-obra') continue;
      if (avanzarObraVia(o, horas, caja, this.horas + horas)) viasTerminadas = true;
    }
    if (viasTerminadas) {
      this.obrasVia = new Map(this.obrasVia);
      terminadas = true;
    }
    if (caja.mdp !== this.dinero) this.dinero = caja.mdp;

    // CFE plants, from the CFE's own till.
    let plantasTerminadas = false;
    for (const o of this.obrasEnergia.values()) {
      if (o.fase !== 'en-obra') continue;
      if (avanzarObraVia(o, horas, cajaCfe, this.horas + horas)) plantasTerminadas = true;
    }
    if (cajaCfe.mdp !== this.dineroCfe) this.dineroCfe = cajaCfe.mdp;
    if (plantasTerminadas) {
      this.obrasEnergia = new Map(this.obrasEnergia);
      this.#actualizarEnergia(true);
    }

    // Pemex's works, from Pemex's own till.
    const cajaPemex = { mdp: this.dineroPemex };
    let pemexTerminadas = false;
    for (const o of this.obrasPemex.values()) {
      if (o.fase !== 'en-obra') continue;
      if (avanzarObraVia(o, horas, cajaPemex, this.horas + horas)) pemexTerminadas = true;
    }
    // Then the fertilizer plants, from the same till (what's left after the refineries).
    let fertTerminadas = false;
    for (const o of this.obrasFert.values()) {
      if (o.fase !== 'en-obra') continue;
      if (avanzarObraVia(o, horas, cajaPemex, this.horas + horas)) fertTerminadas = true;
    }
    if (cajaPemex.mdp !== this.dineroPemex) this.dineroPemex = cajaPemex.mdp;
    if (pemexTerminadas) this.obrasPemex = new Map(this.obrasPemex);
    if (fertTerminadas) this.obrasFert = new Map(this.obrasFert);
    if (pemexTerminadas || fertTerminadas) this.#actualizarEnergia(true);

    // The ports' works, from the ports' own till.
    const cajaPuertos = { mdp: this.dineroPuertos };
    let puertosCambian = false;
    for (const [id, e] of this.puertos) if (avanzarPuerto(id, e, horas, cajaPuertos, this.horas)) puertosCambian = true;
    if (cajaPuertos.mdp !== this.dineroPuertos) this.dineroPuertos = cajaPuertos.mdp;
    if (puertosCambian) this.puertos = new Map(this.puertos);
    // The tenders for the terminals' contracts, signed when their 15 months are up.
    let cesionesCambian = false;
    for (const e of this.cesiones.values()) if (avanzarCesiones(e, this.horas)) cesionesCambian = true;
    if (cesionesCambian) this.cesiones = new Map(this.cesiones);

    if (terminadas) this.#reconstruirRed();
    this.#actualizarEnergia();
  }

  // ---- the ports from inside --------------------------------------------------------------------

  /** A port's trade with what its works add (`comercioCon`). */
  #comercio(clave: string) {
    const id = clave.slice('puerto:'.length);
    return comercioCon(clave, this.puertos.get(id), this.horas, this.factoresCesion(id));
  }

  /** What's left of a port's capacity by kind, with its stopped terminals (`factoresCesion`). */
  factoresCesion(id: string) {
    return factoresCesion(id, this.cesiones.get(id), this.horas);
  }

  /** Pemex's terminal in the port works (or the port has none in the contracts). */
  #pemexAbre(clave: string) {
    return !clave.startsWith('puerto:') || this.factoresCesion(clave.slice('puerto:'.length)).petroleo > 0;
  }

  /** A port's fuel imports this hour's room: none with Pemex's terminal stopped. */
  #topeImportacion(clave: string) {
    return this.#pemexAbre(clave) ? topeImportacion(clave) : 0;
  }

  /** Prorrogate a terminal's contract about to run out. */
  prorrogarCesion(puerto: string, id: string): boolean {
    const e = this.cesiones.get(puerto);
    if (!e || this.modo !== 'juego' || !prorrogar(puerto, id, e, this.horas)) return false;
    this.cesiones = new Map(this.cesiones);
    return true;
  }

  /** Call a tender for a terminal's contract about to run out, or run out. */
  licitarCesion(puerto: string, id: string): boolean {
    const e = this.cesiones.get(puerto);
    if (!e || this.modo !== 'juego' || !licitar(puerto, id, e, this.horas)) return false;
    this.cesiones = new Map(this.cesiones);
    return true;
  }

  /** Prorrogate a port administration's concession, 50 years. */
  prorrogarConcesion(puerto: string): boolean {
    const e = this.cesiones.get(puerto);
    if (!e || this.modo !== 'juego' || !prorrogarConcesion(e)) return false;
    this.cesiones = new Map(this.cesiones);
    return true;
  }

  /** What the State's part of a port work takes with `cuadrillas` crews. */
  presupuestoObraPuerto(puerto: string, id: string, cuadrillas: number) {
    const o = obraPuerto(puerto, id);
    return o ? presupuestoObraPuerto(o, cuadrillas) : null;
  }

  /** Order a port work built, paid from the ports' till as it advances. */
  construirObraPuerto(puerto: string, id: string, cuadrillas: number): boolean {
    const o = obraPuerto(puerto, id);
    const e = this.puertos.get(puerto);
    const plan = this.presupuestoObraPuerto(puerto, id, cuadrillas);
    if (!o || !e || !plan || this.modo !== 'juego' || faseObraPuerto(puerto, o, e, this.horas) !== 'por-construir') return false;
    e[id].publica.plan = plan;
    e[id].publica.fase = 'en-obra';
    this.puertos = new Map(this.puertos);
    return true;
  }

  /** Give a terminal's contract: by tender or directly. */
  cederTerminal(puerto: string, id: string, modo: ModoContrato): boolean {
    const o = obraPuerto(puerto, id);
    const e = this.puertos.get(puerto);
    if (!o || !e || this.modo !== 'juego' || !cederTerminal(puerto, o, e, modo, this.horas)) return false;
    this.puertos = new Map(this.puertos);
    return true;
  }

  /** How a zone of a port's close-up stands now, for its drawing: its phase, progress and a line for its card. */
  zonaPuerto(puerto: string, zona: string): { fase: 'por-construir' | 'en-obra' | 'en-servicio'; avance: number; texto: string } {
    const e = this.puertos.get(puerto);
    if (zona === ZONA_ADUANA) {
      const a = aduanaDelPuerto(puerto, e, this.horas);
      return { fase: 'en-servicio', avance: 1, texto: a ? `Aduana de ${a.nombre} · en operación` : 'En operación' };
    }
    const o = obraPuerto(puerto, zona);
    if (!o || !e) return { fase: 'por-construir', avance: 0, texto: '' };
    const f = faseObraPuerto(puerto, o, e, this.horas);
    const s = e[zona];
    const c = s.contrato;
    const pct = (x: number) => `${Math.round(x * 100)} %`;
    const terminal = c ? Math.max(0, Math.min(1, (this.horas - c.firma) / (c.opera - c.firma))) : 0;
    switch (f) {
      case 'en-servicio':
        return { fase: 'en-servicio', avance: 1, texto: 'En servicio' };
      case 'en-obra':
        return { fase: 'en-obra', avance: s.publica.avance, texto: `En construcción · ${pct(s.publica.avance)}${s.publica.detenida ? ' · detenida: no hay dinero' : ''}` };
      case 'terminal-en-obra':
        return { fase: 'en-obra', avance: terminal, texto: `El operador construye la terminal · ${pct(terminal)}` };
      case 'en-concurso':
        return { fase: 'en-obra', avance: 0, texto: 'En concurso público' };
      case 'por-ceder':
        return { fase: 'por-construir', avance: 0, texto: 'Lista para dar el contrato de la terminal' };
      case 'bloqueada':
        return { fase: 'por-construir', avance: 0, texto: `Necesita antes: ${obraPuerto(puerto, o.requiere ?? '')?.nombre ?? ''}` };
      default:
        return { fase: 'por-construir', avance: 0, texto: 'Por construir' };
    }
  }

  /**
   * A finished polo within reach of the track gets its spur and station; a
   * finished rail work changes the track. Rebuild the network with all of it,
   * and let every train find its way again on it.
   */
  #reconstruirRed() {
    if (!this.#redJson) return;
    // In Realidad a polo gets no spur: whether a real one has rail isn't in the data.
    const enServicio = new Set(
      this.modo === 'realidad'
        ? []
        : [...this.obras.values()].filter((o) => o.fase === 'operando' && (!o.frentes || conEspuela(o))).map((o) => `polo:${o.id}`)
    );
    const hechas = OBRAS_VIA.filter((o) => this.obrasVia.get(o.id)?.fase === 'en-servicio');
    this.red = construirRed(this.#redJson, SITIOS, enServicio, hechas);
    this.#rerutear();
    this.#saturar();
    this.versionRed++;
  }

  /**
   * Every train re-plans its route on the new network, keeping its place in
   * the timetable: same leg, same share of it run, same wait.
   */
  #rerutear() {
    if (!this.red) return;
    const costo = this.costoRuta;
    this.trenes = this.trenes.map((viejo) => {
      const nuevo = crearTren(this.red!, { id: viejo.id, color: viejo.color, paradas: viejo.paradas }, costo);
      if (!nuevo || nuevo.piernas.length !== viejo.piernas.length) return viejo;
      const antes = viejo.piernas[viejo.pierna];
      const ahora = nuevo.piernas[viejo.pierna];
      nuevo.pierna = viejo.pierna;
      nuevo.estado = viejo.estado;
      nuevo.espera = viejo.espera;
      nuevo.km = antes.km > 0 ? (viejo.km / antes.km) * ahora.km : 0;
      nuevo.odometro = viejo.odometro;
      nuevo.llegadas = [];
      nuevo.carga = viejo.carga;
      nuevo.cargaDe = viejo.cargaDe;
      nuevo.exportado = viejo.exportado;
      nuevo.cargaNacional = viejo.cargaNacional;
      nuevo.movidoNacional = viejo.movidoNacional;
      nuevo.cadena = viejo.cadena;
      nuevo.entregadoCadena = viejo.entregadoCadena;
      nuevo.fertNacional = viejo.fertNacional;
      nuevo.fertImportado = viejo.fertImportado;
      nuevo.entregadoFert = viejo.entregadoFert;
      nuevo.fertProgNac = viejo.fertProgNac;
      nuevo.fertProgImp = viejo.fertProgImp;
      nuevo.combustible = viejo.combustible;
      nuevo.combustibleDe = viejo.combustibleDe;
      nuevo.entregadoCombustible = viejo.entregadoCombustible;
      nuevo.combustibleImp = viejo.combustibleImp;
      nuevo.combustibleImpDe = viejo.combustibleImpDe;
      nuevo.entregadoImp = viejo.entregadoImp;
      nuevo.combustoleo = viejo.combustoleo;
      nuevo.combustoleoDe = viejo.combustoleoDe;
      nuevo.entregadoCombustoleo = viejo.entregadoCombustoleo;
      nuevo.cobrado = viejo.cobrado;
      nuevo.gastado = viejo.gastado;
      nuevo.importacion = viejo.importacion;
      nuevo.importacionDe = viejo.importacionDe;
      nuevo.importado = viejo.importado;
      return nuevo;
    });
  }

  // ---- exports ---------------------------------------------------------------------------------

  /** Each state's export cargo piles up at its stations, up to a month of it. */
  #producir(horas: number) {
    const año = añoDe(this.horas);
    const autosEstado = new Map<string, number>();
    for (const p of ARMADORAS) {
      const h = autosAño(p, this.horas, año) / (365.25 * 24);
      autosEstado.set(p.estado, (autosEstado.get(p.estado) ?? 0) + h);
      this.#patiosAutos.set(p.id, Math.min((this.#patiosAutos.get(p.id) ?? 0) + h * horas, h * 24 * DIAS_PATIO_CADENA));
    }
    for (const e of ESTADOS_EXPORTADORES) {
      // The cars leave from their plants: they come out of the state's generic export cargo.
      // A state short of fuel makes that much less cargo (`DESABASTO`).
      const f = Math.max(0, flujoDelEstado(e, año) - (autosEstado.get(e) ?? 0)) * this.surtidoCombustible(e);
      this.#bodegas.set(e, Math.min((this.#bodegas.get(e) ?? 0) + f * horas, f * 24 * DIAS_EN_ESPERA));
    }
    const surtidoDe = (clave: string) => this.surtido(clave);
    for (const f of FLUJOS) {
      const ta = toneladasAño(f, this.horas, año, surtidoDe);
      // What gets there without the player (a belt, the private railroads' share) goes straight to its destination: a plant stores it.
      const auto = parteAutomatica(f);
      if (auto > 0 && PLANTA_INSUMO.has(f.destino)) this.#guardarInsumo(f.destino, ((ta * auto) / (365.25 * 24)) * horas, año);
      const h = (ta * (1 - auto)) / (365.25 * 24);
      this.#patiosCadena.set(f.id, Math.min((this.#patiosCadena.get(f.id) ?? 0) + h * horas, h * 24 * DIAS_PATIO_CADENA));
    }
    // The plants that depend on their chain use up their inputs; how they were supplied sets what they make.
    const aceroEstado = new Map<string, number>();
    for (const p of PLANTAS_INSUMO) {
      const pide = (insumosAño(p.clave, this.horas, año) / (365.25 * 24)) * horas;
      const hay = this.#reservasInsumo.get(p.clave) ?? 0;
      const cubierto = pide > 0 ? Math.min(1, hay / pide) : 1;
      this.#reservasInsumo.set(p.clave, Math.max(0, hay - pide));
      const s = this.#surtidoInsumo.get(p.clave) ?? 1;
      const peso = Math.min(1, horas / (24 * MEMORIA_DIAS));
      const surtido = this.modo === 'realidad' ? 1 : s + (cubierto - s) * peso;
      this.#surtidoInsumo.set(p.clave, surtido);
      if (p.sale !== 'acero') continue;
      // A mill's steel: the carmakers' share leaves as their flows; the rest waits as domestic cargo.
      const h = (salidaPlanta(p, this.horas, surtido) * (1 - PARTE_ARMADORAS)) / (365.25 * 24);
      const estado = SITIOS_POR_CLAVE.get(p.clave)?.estado ?? '';
      aceroEstado.set(estado, (aceroEstado.get(estado) ?? 0) + salidaPlanta(p, this.horas, 1) / (365.25 * 24));
      this.#patiosAcero.set(p.id, Math.min((this.#patiosAcero.get(p.id) ?? 0) + h * horas, h * 24 * DIAS_PATIO_CADENA));
    }
    for (const e of ESTADOS_PRODUCTIVOS) {
      // The chains' domestic flows and the mills' steel come out of the state's generic cargo: the yearbook's total stays.
      const enCadena = (FLUJOS_DEL_ESTADO.get(e) ?? []).reduce((s, x) => s + toneladasAño(x, this.horas, año), 0) / (365.25 * 24) + (aceroEstado.get(e) ?? 0);
      // Fertilizantes para el Bienestar: the farmers it served grow more maize, cargo of the state.
      const maiz = this.programaEn(e).maiz / (365.25 * 24);
      const f = (Math.max(0, flujoNacional(e, año) - enCadena) + maiz) * this.surtidoCombustible(e);
      this.#bodegasNacional.set(e, Math.min((this.#bodegasNacional.get(e) ?? 0) + f * horas, f * 24 * DIAS_EN_ESPERA));
    }
    // Fertilizer: the market's half and all of the program's wait where they start; each state's fields ask for theirs.
    {
      const k = REGLAS_DIST.parteJugador / (365.25 * 24);
      const kp = 1 / (365.25 * 24);
      const tope = 24 * REGLAS_DIST.diasPatio;
      const programa = this.modo === 'juego' ? programaActivo(this.programa, this.horas) : new Map<string, number>();
      const flujos = flujosFert(this.fertilizantes?.urea ?? 0, programa);
      const llenar = (patios: Map<string, { nacional: number; importado: number }>, lista: OrigenFert[], kk: number) => {
        for (const o of lista) {
          const p = patios.get(o.clave) ?? { nacional: 0, importado: 0 };
          p.nacional = Math.min(p.nacional + o.nacional * kk * horas, o.nacional * kk * tope);
          p.importado = Math.min(p.importado + o.importado * kk * horas, o.importado * kk * tope);
          patios.set(o.clave, p);
        }
      };
      llenar(this.#patiosFert, flujos.general, k);
      llenar(this.#patiosProg, flujos.programa, kp);
      for (const e of ESTADOS_FERT) {
        const f = generalEstado(e, programa) * k;
        this.#pedidoFert.set(e, Math.min((this.#pedidoFert.get(e) ?? 0) + f * horas, f * tope));
        const fp = (programa.get(e) ?? 0) * kp;
        this.#pedidoProg.set(e, Math.min((this.#pedidoProg.get(e) ?? 0) + fp * horas, fp * tope));
      }
      const olvido = Math.exp(-horas / (365.25 * 24));
      for (const [e, v] of this.#recibidoProg) this.#recibidoProg.set(e, v * olvido);
    }
    // The ports: exports come by road to the yard, imports are asked for, and what leaves by rail waits for a train.
    for (const clave of PUERTOS_COMERCIO) {
      const p = this.#comercio(clave)!;
      const patio = this.#patiosPuerto.get(clave);
      const pedido = this.#pedidos.get(clave);
      if (!patio || !pedido) continue;
      for (const t of TIPOS_CARGA) {
        patio[t] = Math.min(patio[t] + flujoExportacion(p, t) * horas, topeExportacion(p, t));
        const f = flujoImportacion(p, t);
        pedido[t] = Math.min(pedido[t] + f * horas, f * 24 * DIAS_PATIO);
      }
      const ft = flujoImportacionTren(p);
      this.#patiosImportacion.set(clave, Math.min((this.#patiosImportacion.get(clave) ?? 0) + ft * horas, ft * 24 * DIAS_PATIO));
    }
    // The polos' companies: their freight waits at the polo's station, up to a month of it.
    for (const o of this.obras.values()) {
      if (!o.lotes || o.ocupacion <= 0) continue;
      const polo = POLOS.find((p) => p.id === o.id);
      if (!polo) continue;
      const año = cargaDelPolo(o, polo);
      const h = 365.25 * 24;
      const patio = this.#patiosPolo.get(o.id) ?? { exportacion: 0, nacional: 0 };
      patio.exportacion = Math.min(patio.exportacion + (año.exportacion / h) * horas, (año.exportacion / 365.25) * DIAS_PATIO_POLO);
      patio.nacional = Math.min(patio.nacional + (año.nacional / h) * horas, (año.nacional / 365.25) * DIAS_PATIO_POLO);
      this.#patiosPolo.set(o.id, patio);
    }
  }

  /** At a polo's station, a train takes the polo's own freight first (`cual`: export or domestic). */
  #cargarDelPolo(t: Tren, destino: string, cual: 'exportacion' | 'nacional'): number {
    if (!destino.startsWith('polo:')) return 0;
    const id = destino.slice('polo:'.length);
    const patio = this.#patiosPolo.get(id);
    if (!patio || patio[cual] < 1) return 0;
    const sube = Math.min(this.#espacioTren(t), patio[cual]);
    if (sube <= 0) return 0;
    patio[cual] -= sube;
    const c = this.cargaPolos[id] ?? { exportacion: 0, nacional: 0 };
    this.cargaPolos = { ...this.cargaPolos, [id]: { ...c, [cual]: c[cual] + sube } };
    return sube;
  }

  /** Export cargo waiting in a state, tonnes. */
  enEspera(estado: string): number {
    return this.#bodegas.get(estado) ?? 0;
  }

  /**
   * A train got to a stop. It delivers the domestic cargo and the imports it
   * brought from the last one (counted in tonnes and tonne-km). At an exit it
   * unloads its export cargo (that's an export; at a port it waits there for a
   * ship); anywhere else it loads the exports its state has waiting. Then
   * fuel: it leaves what it carries where the state lacks it and, at a
   * refinery, loads what is waiting in the yard. At a port it loads the
   * imports waiting for a train. Domestic cargo fills the room left, for its
   * next stop.
   */
  #atenderLlegadas(t: Tren) {
    const llegadas = t.llegadas!;
    while (llegadas.length) {
      const pierna = llegadas.shift()!;
      const destino = t.destinos[pierna];
      this.#cobrarPierna(t, pierna);
      this.#entregarNacional(t, t.piernas[pierna].km);
      this.#entregarImportacion(t, t.piernas[pierna].km);
      this.#moverCadena(t, destino, t.piernas[pierna].km);
      this.#exportar(t, destino);
      this.#descargarCombustible(t, destino, pierna);
      this.#descargarCombustoleo(t, destino);
      // Once everything bound here is off: the fertilizer loads with the train's whole room free.
      this.#moverFertilizante(t, destino, t.piernas[pierna].km);
      this.#cargarLiquidos(t, destino, pierna);
      this.#cargarImportacion(t, destino);
      this.#cargarNacional(t, destino);
    }
  }

  /**
   * A train finished a leg: it charges the tonnes it had aboard by the leg's km, pays the km it ran
   * and its trackage rights on private track, all into and out of the State's till (`tarifas.ts`).
   */
  #cobrarPierna(t: Tren, pierna: number) {
    const p = t.piernas[pierna];
    if (!p || !this.red || this.modo !== 'juego') return;
    const cadena = Object.values(t.cadena).reduce((s, x) => s + x, 0);
    const ton =
      t.carga + t.importacion + t.cargaNacional + cadena + t.fertNacional + t.fertImportado + t.fertProgNac + t.fertProgImp + (t.combustible + t.combustibleImp) * T_POR_BARRIL + t.combustoleo * T_POR_BARRIL_CO;
    const ingreso = (ton * p.km * PESOS_POR_TKM) / 1e6;
    const costo = (p.km * COSTO_TREN_KM) / 1e6;
    const paso = (kmPrivados(p, this.red) * PASO_TREN_KM) / 1e6;
    this.dinero += ingreso - costo - paso;
    t.cobrado += ingreso;
    t.gastado += costo + paso;
    const año = String(añoDe(this.horas));
    const c = this.#cuentasTrenes.get(año) ?? cuentaTrenesVacia();
    c.ingreso += ingreso;
    c.costo += costo;
    c.paso += paso;
    c.tkm += ton * p.km;
    c.km += p.km;
    this.#cuentasTrenes.set(año, c);
  }

  // ---- the buyers' tankers ------------------------------------------------------------------

  #rutaPetrolera(origen: string, destino: string): Trayecto | null {
    const k = `${origen}|${destino}`;
    if (!this.#rutasPetroleros.has(k)) this.#rutasPetroleros.set(k, this.mar ? rutaMar(this.mar, origen, destino, KMH_PETROLERO) : null);
    return this.#rutasPetroleros.get(k) ?? null;
  }

  /**
   * An hour of Deer Park, once Pemex's: what it gains or loses per barrel of fuel it makes, that
   * year's (`usdPorBarrilDeerPark`), goes into or out of Pemex's till.
   */
  #cobrarDeerPark(horas: number) {
    if (this.modo !== 'juego' || !this.deerParkPropia) return;
    const año = añoDe(this.horas);
    const barriles = barrilesEn(this.refinacion?.porRefineria.get('deer-park')?.combustibles ?? 0, horas);
    const mdp = (barriles * usdPorBarrilDeerPark(año) * ENERGIA.tipoCambio) / 1e6;
    if (!mdp) return;
    this.dineroPemex += mdp;
    this.#cuentasDeerPark.set(String(año), (this.#cuentasDeerPark.get(String(año)) ?? 0) + mdp);
  }

  /** What Deer Park left in Pemex's till in `año`, millions of pesos (negative: it lost). Read it with `horas`. */
  deerParkAño(año: number): number {
    return this.#cuentasDeerPark.get(String(año)) ?? 0;
  }

  /** Deer Park's fuel that goes to Mexico now on Pemex's tankers, Mbd (0 while it isn't Pemex's). */
  get deerParkAMexico(): number {
    return this.#mbdDeerParkMexico();
  }

  /** Deer Park's fuel that goes to Mexico now, Mbd: its share of what it makes, once it's Pemex's. */
  #mbdDeerParkMexico(): number {
    return (this.refinacion?.porRefineria.get('deer-park')?.combustibles ?? 0) * PARTE_DEER_PARK_A_MEXICO;
  }

  #petroleroDeerPark(t: Trayecto, salida: number): Petrolero {
    return {
      id: this.#siguientePetrolero++,
      origen: DEER_PARK_MX.puerto,
      destino: DEER_PARK_MX.entra,
      trayecto: t,
      salida,
      barriles: BARRILES_POR_TANQUE,
      carga: 'combustible',
    };
  }

  /** The game opens with the tankers that would be at sea already, spread along each route, and part of the next load waiting. */
  #sembrarPetroleros() {
    const nuevos: Petrolero[] = [];
    rutasPetroleras(this.crudoExportado).forEach((r, i) => {
      const t = this.#rutaPetrolera(r.origen, r.destino);
      const carga = barrilesPorPetrolero(r.destino);
      if (!t || r.mbd <= 0) return;
      const cada = (carga / (r.mbd * 1000)) * 24;
      const fase = (i * 0.618) % 1;
      for (let atras = cada * fase; atras < t.horas; atras += cada)
        nuevos.push({ id: this.#siguientePetrolero++, origen: r.origen, destino: r.destino, trayecto: t, salida: this.horas - atras, barriles: carga, carga: 'crudo' });
      this.#cargaPetroleros.set(`${r.origen}|${r.destino}`, carga * (1 - fase));
    });
    // Pemex's tankers with Deer Park's fuel, if it's Pemex's.
    const dp = this.#mbdDeerParkMexico();
    const t = this.#rutaPetrolera(DEER_PARK_MX.puerto, DEER_PARK_MX.entra);
    if (t && dp > 0) {
      const cada = (BARRILES_POR_TANQUE / (dp * 1000)) * 24;
      for (let atras = cada * 0.4; atras < t.horas; atras += cada)
        nuevos.push(this.#petroleroDeerPark(t, this.horas - atras));
      this.#cargaDeerPark = BARRILES_POR_TANQUE * 0.6;
    }
    this.petroleros = nuevos;
  }

  /** The crude exported piles up on each route; a full load sails, and a tanker that arrived is gone. */
  #despacharPetroleros(horas: number) {
    if (this.modo !== 'juego' || !this.mar) return;
    const nuevos: Petrolero[] = [];
    for (const r of rutasPetroleras(this.crudoExportado)) {
      const k = `${r.origen}|${r.destino}`;
      const carga = barrilesPorPetrolero(r.destino);
      let hay = (this.#cargaPetroleros.get(k) ?? 0) + barrilesEn(r.mbd, horas);
      while (hay >= carga) {
        const t = this.#rutaPetrolera(r.origen, r.destino);
        if (t) nuevos.push({ id: this.#siguientePetrolero++, origen: r.origen, destino: r.destino, trayecto: t, salida: this.horas, barriles: carga, carga: 'crudo' });
        hay -= carga;
      }
      this.#cargaPetroleros.set(k, hay);
    }
    // Deer Park's part for Mexico sails from Houston on Pemex's tankers, a full one at a time.
    this.#cargaDeerPark += barrilesEn(this.#mbdDeerParkMexico(), horas);
    while (this.#cargaDeerPark >= BARRILES_POR_TANQUE) {
      const t = this.#rutaPetrolera(DEER_PARK_MX.puerto, DEER_PARK_MX.entra);
      if (t) nuevos.push(this.#petroleroDeerPark(t, this.horas));
      this.#cargaDeerPark -= BARRILES_POR_TANQUE;
    }
    const siguen = this.petroleros.filter((p) => this.horas - p.salida < p.trayecto.horas);
    if (nuevos.length || siguen.length !== this.petroleros.length) this.petroleros = [...siguen, ...nuevos];
  }

  /**
   * A player's tanker at a port the country exports crude from, with a gateway ahead on its run: it
   * loads, with the room the country's fuel and fuel oil leave, the crude waiting there for the
   * buyers' tankers of that gateway (the first one ahead). That much less sails on theirs.
   */
  #cargarCrudo(b: Barco, destino: string, pierna: number) {
    if (b.clase !== 'tanque' || this.modo !== 'juego') return;
    const n = b.destinos.length;
    let salida: string | null = null;
    for (let k = 1; k < n && !salida; k++) {
      const p = b.destinos[(pierna + k) % n];
      if (puerta(p)) salida = p;
    }
    if (!salida || (b.crudoA && b.crudoA !== salida)) return;
    const k = `${destino}|${salida}`;
    const hay = this.#cargaPetroleros.get(k) ?? 0;
    const sube = Math.min(hay, this.#tanqueEn(b) - b.combustible - b.combustibleImp - b.combustoleo - b.crudo);
    if (sube < 1) return;
    this.#cargaPetroleros.set(k, hay - sube);
    b.crudo += sube;
    b.crudoA = salida;
  }

  /** At a gateway a tanker delivers the crude aboard and charges its freight into the State's till. */
  #entregarCrudo(b: Barco, destino: string) {
    if (b.crudo <= 0 || !puerta(destino)) return;
    const mdp = b.crudo * fleteMdpPorBarril(destino);
    this.dinero += mdp;
    b.flete += mdp;
    b.entregadoCrudo += b.crudo;
    const año = String(añoDe(this.horas));
    const c = this.#cuentasCrudo.get(año) ?? cuentaCrudoVacia();
    c.barriles += b.crudo;
    c.mdp += mdp;
    c.porPuerta[destino] = (c.porPuerta[destino] ?? 0) + b.crudo;
    this.#cuentasCrudo.set(año, c);
    b.crudo = 0;
    b.crudoA = null;
  }

  /** A year of the crude the player's tankers took abroad and the freight they charged. Read it with `horas`. */
  cuentaCrudo(año: number): CuentaCrudo {
    return this.#cuentasCrudo.get(String(año)) ?? cuentaCrudoVacia();
  }

  /** A year of the State's trains: charged, run and trackage rights (millions of pesos), tonne-km and train-km. Read it with `horas`. */
  cuentaTrenes(año: number): CuentaTrenes {
    return this.#cuentasTrenes.get(String(año)) ?? cuentaTrenesVacia();
  }

  /** Tonnes a train still has room for: exports, imports, fuel and domestic cargo share its net load. */
  #espacioTren(t: Tren): number {
    const cadena = Object.values(t.cadena).reduce((s, x) => s + x, 0);
    return Math.max(0, CARGA_POR_TREN - t.carga - t.importacion - t.cargaNacional - cadena - t.fertNacional - t.fertImportado - t.fertProgNac - t.fertProgImp - (t.combustible + t.combustibleImp) * T_POR_BARRIL - t.combustoleo * T_POR_BARRIL_CO);
  }

  /**
   * Supply chains at a stop: the flows aboard ran the leg (tonne-km), those bound here are
   * delivered, and the flows that start here board if the train will stop at their destination.
   */
  #moverCadena(t: Tren, destino: string, km: number) {
    const año = String(añoDe(this.horas));
    let cuenta = this.cadena;
    for (const [id, ton] of Object.entries(t.cadena)) {
      if (ton <= 0) continue;
      const c = cuenta[id] ?? { t: 0, tkm: 0, porAño: {} };
      const llega = FLUJO.get(id)?.destino === destino;
      cuenta = {
        ...cuenta,
        [id]: { t: c.t + (llega ? ton : 0), tkm: c.tkm + ton * km, porAño: llega ? { ...c.porAño, [año]: (c.porAño[año] ?? 0) + ton } : c.porAño },
      };
      if (llega) {
        if (PLANTA_INSUMO.has(destino)) this.#guardarInsumo(destino, ton, añoDe(this.horas));
        t.entregadoCadena += ton;
        delete t.cadena[id];
      }
    }
    this.cadena = cuenta;
    for (const f of FLUJOS) {
      if (f.origen !== destino || !t.destinos.includes(f.destino) || f.destino === destino) continue;
      const hay = this.#patiosCadena.get(f.id) ?? 0;
      const sube = Math.min(this.#espacioTren(t), hay);
      if (sube < 1) continue;
      this.#patiosCadena.set(f.id, hay - sube);
      t.cadena[f.id] = (t.cadena[f.id] ?? 0) + sube;
    }
  }

  /**
   * Fertilizer at a stop. What's aboard ran the leg (tonne-km). The states this station serves take
   * what they still ask for: Fertilizantes para el Bienestar's first, paid from the Infraestructura
   * till as it's delivered (what came from Pemex is Pemex's money; with the till empty it waits
   * aboard), then the market's. Where fertilizer starts (a plant's port, a port of entry), the train
   * loads what the states of its other stops ask for: the program's first, and the country's first.
   */
  #moverFertilizante(t: Tren, destino: string, km: number) {
    const atiende = this.#atiende(destino);
    const año = String(añoDe(this.horas));
    let prog = t.fertProgNac + t.fertProgImp;
    let abordo = t.fertNacional + t.fertImportado;
    if (prog + abordo > 0) this.fertEntregado = { ...this.fertEntregado, tkm: this.fertEntregado.tkm + (prog + abordo) * km };
    for (const e of atiende) {
      if (prog < 1) break;
      const pide = this.#pedidoProg.get(e) ?? 0;
      const baja = Math.min(prog, pide, (Math.max(0, this.dinero) * 1e6) / REGLAS_BIEN.precioPorT);
      if (baja < 1) continue;
      const nac = (baja * t.fertProgNac) / prog;
      t.fertProgNac -= nac;
      t.fertProgImp -= baja - nac;
      t.entregadoFert += baja;
      prog -= baja;
      this.#pedidoProg.set(e, pide - baja);
      this.#recibidoProg.set(e, (this.#recibidoProg.get(e) ?? 0) + baja);
      const pago = costoMdp(baja);
      const aPemex = costoMdp(nac);
      this.dinero -= pago;
      this.dineroPemex += aPemex;
      const c = this.programaCuenta[año] ?? { t: 0, pemex: 0, pagadoMdp: 0, aPemexMdp: 0 };
      this.programaCuenta = { ...this.programaCuenta, [año]: { t: c.t + baja, pemex: c.pemex + nac, pagadoMdp: c.pagadoMdp + pago, aPemexMdp: c.aPemexMdp + aPemex } };
    }
    for (const e of atiende) {
      if (abordo < 1) break;
      const pide = this.#pedidoFert.get(e) ?? 0;
      const baja = Math.min(abordo, pide);
      if (baja < 1) continue;
      const nac = (baja * t.fertNacional) / abordo;
      t.fertNacional -= nac;
      t.fertImportado -= baja - nac;
      t.entregadoFert += baja;
      abordo -= baja;
      this.#pedidoFert.set(e, pide - baja);
      const fe = this.fertEntregado;
      this.fertEntregado = { ...fe, total: fe.total + baja, nacional: fe.nacional + nac, importado: fe.importado + baja - nac, porAño: { ...fe.porAño, [año]: (fe.porAño[año] ?? 0) + baja } };
    }
    const pp = this.#patiosProg.get(destino);
    const pg = this.#patiosFert.get(destino);
    if (!pp && !pg) return;
    const estados = new Set(t.paradas.filter((p) => p !== destino).flatMap((p) => this.#atiende(p)));
    let espacio = this.#espacioTren(t);
    const cargar = (patio: { nacional: number; importado: number } | undefined, pedido: Map<string, number>, ya: number) => {
      if (!patio) return [0, 0] as const;
      let piden = 0;
      for (const x of estados) piden += pedido.get(x) ?? 0;
      const sube = Math.min(espacio, patio.nacional + patio.importado, piden - ya);
      if (sube < 1) return [0, 0] as const;
      const nac = Math.min(sube, patio.nacional);
      patio.nacional -= nac;
      patio.importado -= sube - nac;
      espacio -= sube;
      return [nac, sube - nac] as const;
    };
    const [pn, pi] = cargar(pp, this.#pedidoProg, prog);
    t.fertProgNac += pn;
    t.fertProgImp += pi;
    const [gn, gi] = cargar(pg, this.#pedidoFert, abordo);
    t.fertNacional += gn;
    t.fertImportado += gi;
  }

  /** The states a station serves: its own, and those with no station of their own whose nearest station it is. */
  #atiende(clave: string): string[] {
    if (this.#enlaces.red !== this.red) this.#enlaces = this.#calcularEnlaces();
    return this.#enlaces.mapa.get(clave) ?? [];
  }

  /** The station (site key) where a state with no station of its own gets its fertilizer, or null if it has one. */
  enlaceDe(estado: string): string | null {
    if (this.#enlaces.red !== this.red) this.#enlaces = this.#calcularEnlaces();
    return this.#enlaces.deEstado.get(estado) ?? null;
  }

  #calcularEnlaces() {
    const red = this.red;
    const mapa = new Map<string, string[]>();
    const deEstado = new Map<string, string>();
    if (!red) return { red, mapa, deEstado };
    const con = new Set<string>();
    const estaciones: { clave: string; lonLat: LonLat }[] = [];
    for (const clave of red.estaciones.keys()) {
      const s = SITIOS_POR_CLAVE.get(clave);
      if (!s?.estado) continue;
      con.add(s.estado);
      mapa.set(clave, [s.estado]);
      // A hand-off for a state with no station is a city's or a port's station, not a plant's.
      if (s.tipo === 'ciudad' || s.tipo === 'puerto') estaciones.push({ clave, lonLat: s.lonLatEstacion ?? s.lonLat });
    }
    // A state with no station: the station nearest to any of its cities (from there, by truck).
    for (const e of ESTADOS_FERT) {
      if (con.has(e)) continue;
      let mejor: string | null = null;
      let d = Infinity;
      for (const s of SITIOS) {
        if (s.estado !== e || s.tipo !== 'ciudad') continue;
        for (const x of estaciones) {
          const dd = distanceKm(s.lonLat, x.lonLat);
          if (dd < d) ((d = dd), (mejor = x.clave));
        }
      }
      if (mejor) {
        mapa.get(mejor)!.push(e);
        deEstado.set(e, mejor);
      }
    }
    return { red, mapa, deEstado };
  }

  // ---- Fertilizantes para el Bienestar ----------------------------------------------------------

  /** Run the program as it really went, in the whole country, or nowhere. */
  programaComo(modo: 'real' | 'todo' | 'nada') {
    if (this.modo !== 'juego') return;
    this.programa = modo === 'real' ? { modo: 'real', estados: [] } : { modo: 'elegido', estados: modo === 'todo' ? [...ESTADOS_BIEN] : [] };
  }

  /** Turn the program on or off in one state (from then on, the states picked). */
  alternarPrograma(estado: string) {
    if (this.modo !== 'juego') return;
    const activos = ESTADOS_BIEN.filter((e) => activoEn(this.programa, e, this.horas));
    this.programa = { modo: 'elegido', estados: activos.includes(estado) ? activos.filter((e) => e !== estado) : [...activos, estado] };
  }

  /**
   * How the program stands in a state now: what it asks for a year (tonnes, farmers), what got there
   * in the last year, how much of it that is, the farmers served and their extra maize (tonnes a year).
   */
  programaEn(estado: string) {
    const p = programaDe(estado);
    const recibido = this.#recibidoProg.get(estado) ?? 0;
    const cumple = p.t > 0 ? Math.min(1, recibido / p.t) : 0;
    const atendidos = p.productores * cumple;
    return {
      ...p,
      activo: activoEn(this.programa, estado, this.horas),
      recibido,
      cumple,
      atendidos,
      maiz: REGLAS_BIEN.maizPorProductor * atendidos,
      pendiente: this.#pedidoProg.get(estado) ?? 0,
    };
  }

  /** The program's fertilizer waiting for a train at a place (tonnes), or null if none starts there. */
  progEnPatio(clave: string): { nacional: number; importado: number } | null {
    return this.#patiosProg.get(clave) ?? null;
  }

  /** Fertilizer waiting for a train at a place (tonnes), or null if none starts there. Read it with `horas` for it to move. */
  fertEnPatio(clave: string): { nacional: number; importado: number } | null {
    return this.#patiosFert.get(clave) ?? null;
  }
  /** Fertilizer a state's fields still ask the trains for, tonnes. */
  fertPedido(estado: string): number {
    return this.#pedidoFert.get(estado) ?? 0;
  }

  /** A plant stores the inputs that reach it, up to `RESERVA_DIAS` of them. */
  #guardarInsumo(clave: string, ton: number, año: number) {
    const tope = (insumosAño(clave, this.horas, año) / 365.25) * RESERVA_DIAS;
    this.#reservasInsumo.set(clave, Math.min(tope, (this.#reservasInsumo.get(clave) ?? 0) + ton));
  }

  /** How a plant that depends on its chain was supplied in the last month (0 to 1), and its inputs in store (tonnes), by site key. */
  surtido(clave: string): number {
    return this.modo === 'realidad' ? 1 : (this.#surtidoInsumo.get(clave) ?? 1);
  }
  reservaInsumo(clave: string): number {
    return this.#reservasInsumo.get(clave) ?? 0;
  }
  /** Steel waiting at a mill's station (the part not bound for a carmaker), tonnes. */
  enPatioAcero(id: string): number {
    return this.#patiosAcero.get(id) ?? 0;
  }

  /** Vehicles waiting at a carmaker's station, tonnes. */
  enPatioAutos(id: string): number {
    return this.#patiosAutos.get(id) ?? 0;
  }

  /** A flow's cargo waiting at its origin, tonnes. */
  enPatioCadena(id: string): number {
    return this.#patiosCadena.get(id) ?? 0;
  }

  #entregarImportacion(t: Tren, km: number) {
    if (t.importacion <= 0) return;
    const r = this.importacionTren;
    const año = String(añoDe(this.horas));
    const ton = t.importacion;
    this.importacionTren = {
      ...sumar(r, ton, año, t.importacionDe ? { [t.importacionDe]: ton } : {}, 'tren'),
      tkm: r.tkm + ton * km,
      tkmPorAño: { ...r.tkmPorAño, [año]: (r.tkmPorAño[año] ?? 0) + ton * km },
    };
    t.importado += ton;
    t.importacion = 0;
    t.importacionDe = null;
  }

  /** At a port, load the imports waiting for a train, for the next stop. */
  #cargarImportacion(t: Tren, destino: string) {
    const hay = this.#patiosImportacion.get(destino) ?? 0;
    // What's still being cleared stays: the last days' worth of what leaves by rail.
    const p = this.#comercio(destino);
    const enDespacho = p ? flujoImportacionTren(p) * 24 * this.#diasDespacho(destino) : 0;
    const sube = Math.min(this.#espacioTren(t), Math.max(0, hay - enDespacho));
    if (sube < 1) return;
    this.#patiosImportacion.set(destino, hay - sube);
    t.importacion += sube;
    t.importacionDe = destino;
  }

  /**
   * A tanker got to a port: it leaves its fuel where the state lacks it and
   * its fuel oil at the power plants that get it there, then loads at a
   * refinery's port. A supply vessel loads at a supply base and
   * unloads at the offshore complexes.
   */
  #atenderEscalas(b: Barco) {
    const llegadas = b.llegadas!;
    while (llegadas.length) {
      const pierna = llegadas.shift()!;
      const destino = b.destinos[pierna];
      // A port closed for weather: the ship waits at anchor until it reopens.
      if (destino.startsWith('puerto:') && b.estado === 'parada' && b.pierna === pierna) {
        const id = destino.slice('puerto:'.length);
        const cerrado = horasCerrado(id, this.puertos.get(id), this.horas);
        if (cerrado > 0) {
          b.espera += cerrado;
          b.fondeadoHasta = this.horas + cerrado;
        }
      }
      if (b.clase === 'abastecedor') {
        this.#abastecerEscala(b, destino);
        continue;
      }
      if (b.clase === 'tanque') {
        // With Pemex's terminal stopped there's nowhere to load or unload petroleum.
        if (!this.#pemexAbre(destino)) continue;
        this.#entregarCrudo(b, destino);
        this.#descargarCombustible(b, destino, pierna);
        this.#descargarCombustoleo(b, destino);
        this.#cargarLiquidos(b, destino, pierna);
        this.#cargarCrudo(b, destino, pierna);
        continue;
      }
      this.#comerciar(b, destino);
    }
  }

  // ---- sea trade ---------------------------------------------------------------------------------

  /**
   * A container ship, bulk carrier or car carrier at a stop. At a gateway it
   * delivers the exports aboard (that's an export by sea) and loads imports
   * for the ports of its loop. At a port it unloads the imports asked for
   * there, then loads exports of its kind — only if its loop leads to a
   * gateway: between Mexican ports it would be cabotage, which isn't counted
   * yet. `contar` false only loads (the opening fleet).
   */
  #comerciar(b: Barco, destino: string, contar = true) {
    const tipo = cargaDeClase(b.clase);
    if (!tipo) return;
    const cabe = toneladasDeClase(b.clase);
    const año = String(añoDe(this.horas));
    if (puerta(destino)) {
      if (b.exportacion > 0 && contar) {
        this.comercio = { ...this.comercio, exportado: sumar(this.comercio.exportado, b.exportacion, año, b.exportacionDe, tipo) };
        b.exportado += b.exportacion;
      }
      b.exportacion = 0;
      b.exportacionDe = {};
      // It brings as much as the shallowest port of its loop that asks for imports lets it.
      const piden = b.paradas.filter((p) => (comercioDe(p)?.imp[tipo] ?? 0) > 0);
      if (piden.length) b.importacion = Math.max(b.importacion, cabe * Math.min(...piden.map((p) => this.#porCalado(b.clase, p))));
      return;
    }
    const pedido = this.#pedidos.get(destino);
    const patio = this.#patiosPuerto.get(destino);
    if (!pedido || !patio) return;
    const baja = Math.min(b.importacion, pedido[tipo]);
    if (baja >= 1) {
      pedido[tipo] -= baja;
      b.importacion -= baja;
      b.importado += baja;
      this.comercio = { ...this.comercio, importado: sumar(this.comercio.importado, baja, año, { [destino]: baja }, tipo) };
    }
    if (!b.paradas.some((p) => puerta(p))) return;
    // What's still being cleared stays in the yard: the last days' worth of what reaches it.
    const p = this.#comercio(destino);
    const llega = p ? (p.exp[tipo] * p.caminoExp + (tipo === p.deTren ? p.trenExp : 0)) / (365.25 * 24) : 0;
    const listo = Math.max(0, patio[tipo] - llega * 24 * this.#diasDespacho(destino));
    const sube = Math.min(listo, cabe * this.#porCalado(b.clase, destino) - b.importacion - b.exportacion);
    if (sube < 1) return;
    patio[tipo] -= sube;
    b.exportacion += sube;
    b.exportacionDe[destino] = (b.exportacionDe[destino] ?? 0) + sube;
  }

  /** A port's trade now (tonnes): exports waiting for a ship and imports asked for, by kind, and imports waiting for a train. */
  puertoAhora(clave: string): { exportacion: Record<TipoCarga, number>; pedido: Record<TipoCarga, number>; tren: number } | null {
    const exportacion = this.#patiosPuerto.get(clave);
    const pedido = this.#pedidos.get(clave);
    return exportacion && pedido ? { exportacion, pedido, tren: this.#patiosImportacion.get(clave) ?? 0 } : null;
  }

  // ---- offshore supplies ------------------------------------------------------------------------

  #abastecerEscala(b: Barco, destino: string) {
    if (BASES_ABASTO.has(destino)) {
      b.abasto = TONELADAS_ABASTECEDOR * this.#porCalado('abastecedor', destino);
      return;
    }
    if (!destino.startsWith('plataforma:') || b.abasto <= 0) return;
    const id = destino.slice('plataforma:'.length);
    const tope = abastoDiario(id, añoDe(this.horas)) * DIAS_RESERVA;
    const hay = this.#reservas.get(id) ?? 0;
    const baja = Math.min(b.abasto, Math.max(0, tope - hay));
    if (baja <= 0) return;
    this.#reservas.set(id, hay + baja);
    b.abasto -= baja;
    b.entregadoAbasto += baja;
  }

  /**
   * An hour on the platforms: each complex uses its supplies; when they run
   * short, how well it has been supplied (remembered over a month) drops, and
   * its crude with it.
   */
  #consumirAbasto(horas: number) {
    const año = añoDe(this.horas);
    const peso = Math.min(1, horas / (24 * DIAS_MEMORIA));
    for (const c of COMPLEJOS) {
      const usa = (abastoDiario(c.id, año) * horas) / 24;
      const hay = this.#reservas.get(c.id) ?? 0;
      const cubierto = usa > 0 ? Math.min(1, hay / usa) : 1;
      this.#reservas.set(c.id, Math.max(0, hay - usa));
      const s = this.#surtido.get(c.id) ?? 1;
      this.#surtido.set(c.id, s + (cubierto - s) * peso);
    }
  }

  // ---- fuel ------------------------------------------------------------------------------------

  #cuentaDe(año: string) {
    let c = this.#cuentas.get(año);
    if (!c) {
      c = { pais: cuentaVacia(), estados: new Map(), sinSalida: 0, desde: this.horas, porPuerta: {}, cabotaje: {} };
      this.#cuentas.set(año, c);
    }
    return c;
  }

  #cuentaEstado(c: { estados: Map<string, Cuenta> }, estado: string): Cuenta {
    let e = c.estados.get(estado);
    if (!e) {
      e = cuentaVacia();
      c.estados.set(estado, e);
    }
    return e;
  }

  /**
   * An hour of fuel. Every state uses its share, and what its pipelines bring
   * counts as the country's. Pemex's rented tankers bring their half of what
   * has to come to it coastwise: what the refineries of its coast have left
   * over, or else imported at the hub. Then goes the country's fuel the
   * player's trains and tankers left in its terminals. The rest is imported:
   * what its zones lack, through the ports at the head of their pipelines up to
   * their room and by land past that; what comes by rail, by land; what comes
   * by sea, through its own ports up to their room and, past that, what the
   * player brought from a hub. What's still lacking is counted as missing.
   * What the zones can't take piles up in the refineries' yards (past their
   * room it has no way out), and what the rented tankers don't carry waits at
   * the hubs for the player's.
   */
  #abastecer(horas: number) {
    const a = this.abasto;
    if (!a || this.modo === 'realidad') return;
    const cuenta = this.#cuentaDe(String(añoDe(this.horas)));
    const pais = cuenta.pais;
    const entra = (puerta: string, b: number) => {
      if (b > 0) cuenta.porPuerta[puerta] = (cuenta.porPuerta[puerta] ?? 0) + b;
    };
    const importar = (c: Cuenta, b: number) => {
      c.importado += b;
      pais.importado += b;
    };
    const porZona = new Map<string, number>();
    const porMar = new Map<string, number>();
    const faltaEstado = new Map<string, number>();
    const pipasEstado = new Map<string, number>();
    for (const [estado, mbd] of a.consumo) {
      const c = this.#cuentaEstado(cuenta, estado);
      const usa = barrilesEn(mbd, horas);
      const ducto = barrilesEn(a.porDucto.get(estado) ?? 0, horas);
      c.consumo += usa;
      c.ducto += ducto;
      pais.consumo += usa;
      pais.ducto += ducto;
      let mar = barrilesEn(a.porMar.get(estado) ?? 0, horas);
      let tren = barrilesEn(a.porTren.get(estado) ?? 0, horas);
      const zonas = [...(a.faltaZona.get(estado) ?? [])].map(([z, mbdZ]) => [z, barrilesEn(mbdZ, horas)] as [string, number]);
      // Pemex's rented tankers: their half of what has to come coastwise.
      const rentado = Math.min(mar, barrilesEn((a.cabotaje.get(estado) ?? 0) * PARTE_RENTADOS, horas));
      if (rentado > 0) {
        const hub = this.#concentradorDelEstado(estado);
        const propio = this.#tomarDeRefinerias(hub, rentado);
        c.rentados += propio;
        pais.rentados += propio;
        importar(c, rentado - propio);
        if (hub && rentado - propio > 0) {
          entra(hub, rentado - propio);
          cuenta.cabotaje[hub] = (cuenta.cabotaje[hub] ?? 0) + rentado - propio;
        }
        mar -= rentado;
      }
      // The country's fuel the player left in its terminals goes first: by sea, by rail, then what its zones lack.
      let hay = this.#inventarios.get(estado) ?? 0;
      const cubrir = (b: number) => {
        const u = Math.min(hay, b);
        hay -= u;
        return b - u;
      };
      mar = cubrir(mar);
      tren = cubrir(tren);
      for (const z of zonas) z[1] = cubrir(z[1]);
      this.#inventarios.set(estado, hay);
      // The rest is imported: by rail, it comes by land; a zone's, through its ports; by sea, through the state's own.
      importar(c, tren);
      entra(POR_TIERRA, tren);
      for (const [z, b] of zonas) {
        importar(c, b);
        porZona.set(z, (porZona.get(z) ?? 0) + b);
      }
      if (mar > 0) porMar.set(estado, mar);
    }
    // A zone's imports come through its ports, up to their room this hour (a hub keeps
    // what its coast needs coastwise), and by land past that.
    const libre = (p: string) => barrilesEn(Math.max(0, this.#topeImportacion(p) - (a.porConcentrador.get(p) ?? 0)), horas);
    for (const [z, b] of porZona) {
      const puertas = PUERTAS_ZONA.get(z) ?? [];
      const cabe = puertas.reduce((s, p) => s + libre(p), 0);
      const porPuertos = Math.min(b, cabe);
      for (const p of puertas) entra(p, cabe > 0 ? (porPuertos * libre(p)) / cabe : 0);
      entra(POR_TIERRA, b - porPuertos);
    }
    // By sea, each port imports up to its room this hour, shared by the states it supplies...
    const pide = new Map<string, number>();
    for (const [estado, b] of porMar) for (const [p, f] of PUERTA_MAR.get(estado) ?? []) pide.set(p, (pide.get(p) ?? 0) + b * f);
    for (const [estado, b] of porMar) {
      const c = this.#cuentaEstado(cuenta, estado);
      let directo = 0;
      for (const [p, f] of PUERTA_MAR.get(estado) ?? []) {
        const total = pide.get(p) ?? 0;
        const x = total > 0 ? b * f * Math.min(1, barrilesEn(this.#topeImportacion(p), horas) / total) : 0;
        directo += x;
        entra(p, x);
      }
      importar(c, directo);
      // ...and past that goes what the player left for the coastwise trade, the country's first and then imported
      // (counted when it was delivered); the rest is missing.
      let falta = b - directo;
      for (const inv of [this.#inventariosCab, this.#inventariosImp]) {
        const hayAqui = inv.get(estado) ?? 0;
        const u = Math.min(hayAqui, falta);
        inv.set(estado, hayAqui - u);
        falta -= u;
      }
      // The State's emergency tanker trucks in service in this state bring what they can (imported), as far as
      // its till pays their running.
      const pipas = this.pipasEnServicio(estado);
      if (pipas > 0 && falta > 0 && this.dinero > 0) {
        const u = Math.min(falta, barrilesEn((pipas * BARRILES_POR_PIPA) / 1000, horas), (this.dinero * 1e6) / PESOS_POR_BARRIL_PIPA);
        falta -= u;
        c.pipas += u;
        pais.pipas += u;
        importar(c, u);
        entra(EN_PIPAS, u);
        pipasEstado.set(estado, u);
        const mdp = (u * PESOS_POR_BARRIL_PIPA) / 1e6;
        this.dinero -= mdp;
        this.#operacionPipas.set(estado, (this.#operacionPipas.get(estado) ?? 0) + mdp);
        const año = String(añoDe(this.horas));
        this.#operacionPipasAño.set(año, (this.#operacionPipasAño.get(año) ?? 0) + mdp);
      }
      if (falta > 1e-6) {
        c.faltante += falta;
        pais.faltante += falta;
        faltaEstado.set(estado, falta);
      }
    }
    // What the rented tankers don't carry waits at the hubs for the player's, up to some days of it.
    for (const [hub, mbd] of a.porConcentrador) {
      const h = mbd * (1 - PARTE_RENTADOS);
      this.#patiosImp.set(hub, Math.min(barrilesEn(h, 24 * DIAS_EN_PATIO), (this.#patiosImp.get(hub) ?? 0) + barrilesEn(h, horas)));
    }
    for (const [id, mbd] of a.sobrante) {
      const r = this.refinacion?.porRefineria.get(id);
      const tope = barrilesEn(r?.combustibles ?? 0, 24 * DIAS_EN_PATIO);
      let p = (this.#patios.get(id) ?? 0) + barrilesEn(mbd, horas);
      if (p > tope) {
        // Past its yard's room Deer Park's is sold in the United States: it has a way out.
        if (id !== 'deer-park') cuenta.sinSalida += p - tope;
        p = tope;
      }
      this.#patios.set(id, p);
    }
    this.#contarDesabasto(a, faltaEstado, pipasEstado, horas);
  }

  /**
   * What a state lacked this hour: a week's memory of it slows its cargo, and each new day settles
   * the one before (`#cerrarDiaDesabasto`).
   */
  #contarDesabasto(a: Abasto, faltaEstado: ReadonlyMap<string, number>, pipasEstado: ReadonlyMap<string, number>, horas: number) {
    const dia = Math.floor(this.horas / 24);
    if (dia !== this.#diaDesabasto) {
      if (this.#diaDesabasto >= 0) this.#cerrarDiaDesabasto();
      this.#diaDesabasto = dia;
    }
    const peso = Math.min(1, horas / (24 * DESABASTO.memoriaDias));
    for (const [estado, mbd] of a.consumo) {
      const usa = barrilesEn(mbd, horas);
      const falta = faltaEstado.get(estado) ?? 0;
      const s = this.#surtidoComb.get(estado) ?? 1;
      this.#surtidoComb.set(estado, s + ((usa > 0 ? 1 - falta / usa : 1) - s) * peso);
      const d = this.#diaComb.get(estado) ?? { usa: 0, falta: 0, pipas: 0, horas: 0 };
      d.usa += usa;
      d.falta += falta;
      d.pipas += pipasEstado.get(estado) ?? 0;
      d.horas += horas;
      this.#diaComb.set(estado, d);
    }
  }

  /**
   * A day of fuel is over. A state short of it that day (past `UMBRAL_DESABASTO`) adds a day in a
   * row; after `DESABASTO.diasParaPipas` of them the State buys the tanker trucks that cover what
   * it lacks, besides the ones it has (on their way too), as many as its till can pay, and the
   * count starts again.
   */
  #cerrarDiaDesabasto() {
    for (const [estado, d] of this.#diaComb) {
      const parte = d.usa > 0 ? d.falta / d.usa : 0;
      this.#faltaAyer.set(estado, parte);
      const dias = parte > UMBRAL_DESABASTO ? (this.#diasFalta.get(estado) ?? 0) + 1 : 0;
      this.#diasFalta.set(estado, dias);
      if (dias < DESABASTO.diasParaPipas) continue;
      this.#diasFalta.set(estado, 0);
      // What it would lack without trucks, a day: the trucks it needs, less the ones it has.
      const porDia = d.horas > 0 ? ((d.falta + d.pipas) * 24) / d.horas : 0;
      const n = Math.min(Math.ceil(porDia / BARRILES_POR_PIPA) - (this.pipas[estado]?.n ?? 0), Math.floor(this.dinero / MDP_POR_PIPA));
      if (n <= 0) continue;
      const mdp = n * MDP_POR_PIPA;
      this.dinero -= mdp;
      const p = this.pipas[estado] ?? { n: 0, mdp: 0, compras: [] };
      this.pipas = { ...this.pipas, [estado]: { n: p.n + n, mdp: p.mdp + mdp, compras: [...p.compras, { horas: this.horas, n, mdp }] } };
    }
    this.#diaComb.clear();
  }

  /** Share of its fuel a state got over the last week (0-1): its cargo goes with it. Whole in Realidad. */
  surtidoCombustible(estado: string): number {
    return this.modo === 'realidad' ? 1 : (this.#surtidoComb.get(estado) ?? 1);
  }
  /** Share of its fuel a state lacked yesterday, and whether that left it short: then its polos take no companies. */
  faltaAyer(estado: string): number {
    return this.modo === 'realidad' ? 0 : (this.#faltaAyer.get(estado) ?? 0);
  }
  hayCombustible(estado: string): boolean {
    return this.faltaAyer(estado) <= UMBRAL_DESABASTO;
  }
  /** A state's trucks already in service: each purchase's come in over the months after it (`llegadaPipas`). */
  pipasEnServicio(estado: string): number {
    const p = this.pipas[estado];
    if (!p) return 0;
    return p.compras.reduce((s, c) => s + c.n * llegadaPipas((this.horas - c.horas) / 24), 0);
  }
  /** What running the trucks has cost the State's till, millions of pesos: in a state, or all of them in a year. */
  operacionPipas(estado: string): number {
    return this.#operacionPipas.get(estado) ?? 0;
  }
  operacionPipasDelAño(año: number): number {
    return this.#operacionPipasAño.get(String(año)) ?? 0;
  }

  /** Days in a row a state has been short of fuel (the State buys tanker trucks at `DESABASTO.diasParaPipas`). */
  diasSinCombustible(estado: string): number {
    return this.modo === 'realidad' ? 0 : (this.#diasFalta.get(estado) ?? 0);
  }

  /** Fuel the player left in a state's terminals for the coastwise trade, the country's and imported, barrels. */
  #paraCabotaje(estado: string): number {
    return (this.#inventariosCab.get(estado) ?? 0) + (this.#inventariosImp.get(estado) ?? 0);
  }

  /** Barrels a state's terminals can still take: some days of what its pipelines and Pemex's rented tankers don't bring. */
  #cabeEn(estado: string): number {
    const a = this.abasto;
    const falta = (a?.hueco.get(estado) ?? 0) - (a?.cabotaje.get(estado) ?? 0) * PARTE_RENTADOS;
    return Math.max(0, barrilesEn(falta, 24 * DIAS_POR_SURTIR) - (this.#inventarios.get(estado) ?? 0) - this.#paraCabotaje(estado));
  }

  /** Barrels a state's terminals can still take of what has to come to it coastwise and the rented tankers don't bring. */
  #cabeCabotaje(estado: string): number {
    const c = (this.abasto?.cabotaje.get(estado) ?? 0) * (1 - PARTE_RENTADOS);
    return c > 0 ? Math.max(0, barrilesEn(c, 24 * DIAS_POR_SURTIR) - this.#paraCabotaje(estado)) : 0;
  }

  /** The hub a sea-fed state's coastwise fuel comes from (the one of its main port's coast). */
  #concentradorDelEstado(estado: string): string | null {
    const p = PUERTA_MAR.get(estado)?.[0]?.[0];
    return p ? concentradorDe(p) : null;
  }

  /** Pemex's rented tankers take the country's fuel first, from the yards of the refineries of the hub's coast: what they got, barrels. */
  #tomarDeRefinerias(hub: string | null, barriles: number): number {
    const costa = hub ? costaDe(hub) : null;
    const ids = costa ? (REFINERIAS_DE_COSTA.get(costa) ?? []) : [];
    const hay = ids.reduce((s, id) => s + (this.#patios.get(id) ?? 0), 0);
    const toma = Math.min(barriles, hay);
    if (toma <= 0) return 0;
    for (const id of ids) {
      const x = this.#patios.get(id) ?? 0;
      this.#patios.set(id, x - (toma * x) / hay);
    }
    return toma;
  }

  /** Spread `cuanto` barrels over states by the room each has (none past it); returns what came off. */
  #repartir(cabe: readonly (readonly [string, number])[], cuanto: number, dejar: (estado: string, barriles: number) => void): number {
    const total = cabe.reduce((s, [, c]) => s + c, 0);
    const baja = Math.min(cuanto, total);
    if (baja < 1) return 0;
    for (const [estado, c] of cabe) if (c > 0) dejar(estado, (baja * c) / total);
    return baja;
  }

  /**
   * Room for coastwise fuel at the rest of a vehicle's run, after the stop at
   * leg `pierna` and before it gets back to where its fuel came from, as it
   * will be when the vehicle gets to each stop: the country's fuel keeps that
   * much aboard for them.
   */
  #cabotajeAdelante(u: Tren | Barco, pierna: number, origen: string | null): number {
    const n = u.destinos.length;
    const aqui = SITIOS_POR_CLAVE.get(u.destinos[pierna])?.estado;
    const vistos = new Set(aqui ? estadosQueSurte(u.destinos[pierna], aqui) : []);
    let suma = 0;
    let horas = u.esperas[pierna] ?? 0;
    for (let k = 1; k < n; k++) {
      const j = (pierna + k) % n;
      horas += u.piernas[j]?.horas ?? 0;
      const parada = u.destinos[j];
      if (origen && (parada === `refineria:${origen}` || REFINERIA_DEL_PUERTO.get(parada) === origen)) break;
      const propio = SITIOS_POR_CLAVE.get(parada)?.estado;
      for (const e of propio ? estadosQueSurte(parada, propio) : []) {
        if (vistos.has(e)) continue;
        vistos.add(e);
        const ritmo = (this.abasto?.cabotaje.get(e) ?? 0) * (1 - PARTE_RENTADOS);
        if (ritmo > 0) suma += Math.min(barrilesEn(ritmo, 24 * DIAS_POR_SURTIR), this.#cabeCabotaje(e) + barrilesEn(ritmo, horas));
      }
      horas += u.esperas[j] ?? 0;
    }
    return suma;
  }

  /**
   * Room for the country's fuel at the rest of a vehicle's run, after the stop at leg `pierna` and
   * before it gets back to its refinery: what each state's terminals can take, coastwise and to save
   * imports, as it will be when the vehicle gets there (each state once, up to its days of stock).
   */
  #cabeAdelante(u: Tren | Barco, pierna: number, origen: string): number {
    const n = u.destinos.length;
    const aqui = SITIOS_POR_CLAVE.get(u.destinos[pierna])?.estado;
    const vistos = new Set(aqui ? estadosQueSurte(u.destinos[pierna], aqui) : []);
    let suma = 0;
    let horas = u.esperas[pierna] ?? 0;
    for (let k = 1; k < n; k++) {
      const j = (pierna + k) % n;
      horas += u.piernas[j]?.horas ?? 0;
      const parada = u.destinos[j];
      if (parada === `refineria:${origen}` || REFINERIA_DEL_PUERTO.get(parada) === origen) break;
      const propio = SITIOS_POR_CLAVE.get(parada)?.estado;
      for (const e of propio ? estadosQueSurte(parada, propio) : []) {
        if (vistos.has(e)) continue;
        vistos.add(e);
        const ritmo = this.abasto?.hueco.get(e) ?? 0;
        suma += Math.min(barrilesEn(ritmo, 24 * DIAS_POR_SURTIR), this.#cabeEn(e) + this.#cabeCabotaje(e) + barrilesEn(ritmo, horas));
      }
      horas += u.esperas[j] ?? 0;
    }
    return suma;
  }

  /** Whether a vehicle's run calls somewhere fuel has to come coastwise, other than `hub`. */
  #llevaCabotaje(u: Tren | Barco, hub: string): boolean {
    return u.paradas.some((p) => {
      const propio = p !== hub ? SITIOS_POR_CLAVE.get(p)?.estado : undefined;
      return !!propio && estadosQueSurte(p, propio).some((e) => (this.abasto?.cabotaje.get(e) ?? 0) > 0);
    });
  }

  /**
   * Leave fuel where it's lacking, at the stop of leg `pierna`. Imported fuel
   * only where it has to come coastwise. The country's goes there first and,
   * past what the rest of the run needs that way, anywhere it saves an import
   * (never back at the refinery it came from). A port that also supplies its
   * neighbours (Progreso the peninsula, Mazatlán Nayarit) shares what comes
   * off by the room each one has.
   */
  #descargarCombustible(u: Tren | Barco, destino: string, pierna: number) {
    if (u.combustible <= 0 && u.combustibleImp <= 0) return;
    const propio = SITIOS_POR_CLAVE.get(destino)?.estado;
    if (!propio) return;
    const estados = estadosQueSurte(destino, propio);
    const cuenta = this.#cuentaDe(String(añoDe(this.horas)));
    if (u.combustibleImp > 0) {
      const hub = u.combustibleImpDe;
      const baja = this.#repartir(
        estados.map((e) => [e, this.#cabeCabotaje(e)] as const),
        u.combustibleImp,
        (e, x) => {
          this.#inventariosImp.set(e, (this.#inventariosImp.get(e) ?? 0) + x);
          this.#cuentaEstado(cuenta, e).importado += x;
        }
      );
      if (baja > 0) {
        cuenta.pais.importado += baja;
        if (hub) {
          cuenta.porPuerta[hub] = (cuenta.porPuerta[hub] ?? 0) + baja;
          cuenta.cabotaje[hub] = (cuenta.cabotaje[hub] ?? 0) + baja;
        }
        u.entregadoImp += baja;
        u.combustibleImp -= baja;
        if (u.combustibleImp < 1) {
          u.combustibleImp = 0;
          u.combustibleImpDe = null;
        }
      }
    }
    const origen = u.combustibleDe;
    if (u.combustible <= 0 || (origen && (destino === `refineria:${origen}` || REFINERIA_DEL_PUERTO.get(destino) === origen))) return;
    const modo = u.tipo === 'tren' ? 'tren' : 'barco';
    const dejarEn = (inv: Map<string, number>) => (e: string, x: number) => {
      inv.set(e, (inv.get(e) ?? 0) + x);
      this.#cuentaEstado(cuenta, e)[modo] += x;
    };
    let baja = this.#repartir(estados.map((e) => [e, this.#cabeCabotaje(e)] as const), u.combustible, dejarEn(this.#inventariosCab));
    const sobra = u.combustible - baja - this.#cabotajeAdelante(u, pierna, origen);
    if (sobra >= 1) baja += this.#repartir(estados.map((e) => [e, this.#cabeEn(e)] as const), sobra, dejarEn(this.#inventarios));
    if (baja <= 0) return;
    cuenta.pais[modo] += baja;
    u.entregadoCombustible += baja;
    u.combustible -= baja;
    if (u.combustible < 1) {
      u.combustible = 0;
      u.combustibleDe = null;
    }
  }

  /**
   * Load at a stop the liquids a vehicle carries: first the fuel the rest of
   * the run needs coastwise, then the fuel oil its power plants can take,
   * then fuel to save imports with the room left (`#cargarCombustible`
   * keeps the fuel oil's room for it).
   */
  #cargarLiquidos(u: Tren | Barco, destino: string, pierna: number) {
    if (u.tipo === 'barco' && u.clase !== 'tanque') return;
    const quiere = this.#combustoleoQuiere(u, destino, pierna);
    // The fuel oil's room in barrels of fuel: a tanker's are barrels, a train's tonnes.
    const reservar = u.tipo === 'tren' ? (quiere * T_POR_BARRIL_CO) / T_POR_BARRIL : quiere;
    const cabe =
      u.tipo === 'tren' ? u.combustible + u.combustibleImp + this.#espacioTren(u) / T_POR_BARRIL : this.#tanqueEn(u) - u.combustoleo - u.crudo;
    this.#cargarCombustible(u, destino, cabe, pierna, reservar);
    this.#cargarCombustoleo(u, destino, quiere);
  }

  /**
   * Load fuel, up to `cabe` barrels of fuel aboard in all. At a refinery (a
   * train at its station or at its port, the coastal ones'; a tanker at its
   * port), what waits in its yard: one refinery's fuel at a time, keeping
   * `reservar` barrels of room for fuel oil unless the run needs it for what
   * has to come coastwise. Then at a hub, imported fuel for the coastwise
   * trade, if the run calls where it has to come that way.
   */
  #cargarCombustible(u: Tren | Barco, destino: string, cabe: number, pierna: number, reservar = 0) {
    if (u.tipo === 'barco' && u.clase !== 'tanque') return;
    const id = destino.startsWith('refineria:') ? destino.slice('refineria:'.length) : REFINERIA_DEL_PUERTO.get(destino);
    // Only for a run that calls somewhere else in the country: on one that only goes abroad it would ride along for good.
    const dejaEn = (p: string) => !!SITIOS_POR_CLAVE.get(p)?.estado && p !== `refineria:${id}` && REFINERIA_DEL_PUERTO.get(p) !== id;
    if (id && u.paradas.some(dejaEn) && !(u.combustibleDe && u.combustibleDe !== id && u.combustible > 0)) {
      const hay = this.#patios.get(id) ?? 0;
      const libre = cabe - u.combustible - u.combustibleImp;
      const cabotaje = reservar > 0 ? Math.max(0, this.#cabotajeAdelante(u, pierna, id) - u.combustible) : 0;
      let sube = Math.min(hay, Math.max(Math.min(cabotaje, libre), libre - reservar));
      // A tanker whose run goes abroad takes no more than its stops can take before it's back: the
      // rest would ride along and keep the room of the crude it can export.
      if (u.tipo === 'barco' && u.paradas.some((p) => puerta(p))) sube = Math.min(sube, Math.max(0, this.#cabeAdelante(u, pierna, id) - u.combustible));
      if (sube >= 1) {
        this.#patios.set(id, hay - sube);
        u.combustible += sube;
        u.combustibleDe = id;
      }
    }
    if (!CONCENTRADORES.has(destino) || !this.#llevaCabotaje(u, destino)) return;
    if (u.combustibleImpDe && u.combustibleImpDe !== destino && u.combustibleImp > 0) return;
    const hay = this.#patiosImp.get(destino) ?? 0;
    // No more than the rest of the run can leave coastwise: what it couldn't would ride along and take another vehicle's.
    const pide = Math.max(0, this.#cabotajeAdelante(u, pierna, null) - u.combustible - u.combustibleImp);
    const sube = Math.min(hay, cabe - u.combustible - u.combustibleImp, pide);
    if (sube < 1) return;
    this.#patiosImp.set(destino, hay - sube);
    u.combustibleImp += sube;
    u.combustibleImpDe = destino;
  }

  // ---- fuel oil ----------------------------------------------------------------------------------

  #cuentaCoDe(año: string) {
    let c = this.#cuentasCo.get(año);
    if (!c) {
      c = { ...cuentaCoVacia(), desde: this.horas };
      this.#cuentasCo.set(año, c);
    }
    return c;
  }

  /** Thousand barrels a day of a plant's fuel oil that wait for the player's trains and tankers: half of what its pipeline doesn't bring. */
  ritmoJugadorCo(c: Central): number {
    const año = añoDe(this.horas);
    return (mbdCentralCo(c, año) - porDuctoCo(c, this.combustoleo, año)) * (1 - PARTE_AUTOMATICA_CO);
  }

  /** The most a plant keeps of what the player brings, barrels. */
  #topeReservaCo(c: Central): number {
    return barrilesEn(this.ritmoJugadorCo(c), 24 * DIAS_RESERVA_CO);
  }

  /** The most a refinery keeps in its yard: some days of what it makes and its pipelines don't take, barrels. */
  #topePatioCo(id: string): number {
    const año = añoDe(this.horas);
    const ducto = CENTRALES_CO.reduce((s, c) => s + (c.ducto === id ? porDuctoCo(c, this.combustoleo, año) : 0), 0);
    return barrilesEn(Math.max(0, (this.combustoleo.get(id) ?? 0) - ducto), 24 * DIAS_PATIO_CO);
  }

  /**
   * An hour of fuel oil. The refineries make it, and the plants next to one
   * take theirs by pipeline. Of the rest each plant burns, half comes on its
   * own — Pemex's rented tankers or the private railroads take it from the
   * refineries' yards, the nearest first, or import it when they're empty —
   * and half from what the player's trains and tankers left at the plant;
   * what isn't there is missing. How a plant was supplied over the last
   * month sets its MW. What doesn't fit in a refinery's yard is exported.
   */
  #abastecerCombustoleo(horas: number) {
    if (this.modo === 'realidad') return;
    const cuenta = this.#cuentaCoDe(String(añoDe(this.horas)));
    const hecho = new Map<string, number>();
    for (const [id, mbd] of this.combustoleo) {
      const b = barrilesEn(mbd, horas);
      hecho.set(id, b);
      cuenta.producido += b;
    }
    const año = añoDe(this.horas);
    const porDucto = new Map<string, number>();
    for (const c of CENTRALES_CO) {
      if (!c.ducto) continue;
      const d = Math.min(barrilesEn(mbdCentralCo(c, año), horas), hecho.get(c.ducto) ?? 0);
      hecho.set(c.ducto, (hecho.get(c.ducto) ?? 0) - d);
      porDucto.set(c.id, d);
    }
    for (const [id, b] of hecho) this.#patiosCo.set(id, (this.#patiosCo.get(id) ?? 0) + b);
    const tomar = (c: Central, b: number) => {
      let falta = b;
      for (const id of c.fuentes) {
        const hay = this.#patiosCo.get(id) ?? 0;
        const u = Math.min(hay, falta);
        this.#patiosCo.set(id, hay - u);
        falta -= u;
        if (falta <= 0) break;
      }
      return b - falta;
    };
    const peso = Math.min(1, horas / (24 * MEMORIA_DIAS));
    for (const c of CENTRALES_CO) {
      const pide = barrilesEn(mbdCentralCo(c, año), horas);
      const ducto = porDucto.get(c.id) ?? 0;
      const resto = pide - ducto;
      const auto = resto * PARTE_AUTOMATICA_CO;
      const propio = tomar(c, auto);
      const jugador = resto - auto;
      const hay = this.#reservasCo.get(c.id) ?? 0;
      const usa = Math.min(hay, jugador);
      this.#reservasCo.set(c.id, hay - usa);
      const falta = jugador - usa > 1e-6 ? jugador - usa : 0;
      cuenta.ducto += ducto;
      cuenta[c.llega === 'barco' ? 'rentados' : 'privados'] += propio;
      cuenta.importado += auto - propio;
      cuenta.faltante += falta;
      cuenta.quemado += pide - falta;
      const k = (cuenta.centrales[c.id] ??= { pide: 0, quema: 0 });
      k.pide += pide;
      k.quema += pide - falta;
      const cubierto = pide > 0 ? (pide - falta) / pide : 1;
      const s = this.#surtidoCo.get(c.id) ?? 1;
      this.#surtidoCo.set(c.id, s + (cubierto - s) * peso);
    }
    for (const id of this.combustoleo.keys()) {
      const tope = this.#topePatioCo(id);
      const hay = this.#patiosCo.get(id) ?? 0;
      if (hay <= tope) continue;
      cuenta.exportado += hay - tope;
      cuenta.exportadoDe[id] = (cuenta.exportadoDe[id] ?? 0) + hay - tope;
      this.#patiosCo.set(id, tope);
    }
  }

  /**
   * Fuel oil the rest of a vehicle's run can leave at power plants, after the
   * stop of leg `pierna` and before it gets back to the refinery `origen`, as
   * their stores will be when it gets to each one, barrels.
   */
  #combustoleoAdelante(u: Tren | Barco, pierna: number, origen: string): number {
    const n = u.destinos.length;
    const vistas = new Set<string>();
    let suma = 0;
    let horas = u.esperas[pierna] ?? 0;
    for (let k = 1; k < n; k++) {
      const j = (pierna + k) % n;
      horas += u.piernas[j]?.horas ?? 0;
      const parada = u.destinos[j];
      if (parada === `refineria:${origen}` || REFINERIA_DEL_PUERTO.get(parada) === origen) break;
      for (const c of ENTREGAS_CO.get(parada) ?? []) {
        if (vistas.has(c.id)) continue;
        vistas.add(c.id);
        const ritmo = this.ritmoJugadorCo(c);
        const tope = this.#topeReservaCo(c);
        if (ritmo > 0) suma += Math.min(tope, tope - (this.#reservasCo.get(c.id) ?? 0) + barrilesEn(ritmo, horas));
      }
      horas += u.esperas[j] ?? 0;
    }
    return suma;
  }

  /** The refinery whose yard a stop loads from: its station, or a coastal one's port. */
  #refineriaDe(destino: string): string | undefined {
    return destino.startsWith('refineria:') ? destino.slice('refineria:'.length) : REFINERIA_DEL_PUERTO.get(destino);
  }

  /** Fuel oil a vehicle should load at this stop for the plants on its run, barrels: one refinery's at a time. */
  /** The barrels a tanker can carry: its capacity, as much as the shallowest port of its loop lets it in with. */
  #tanqueEn(u: Tren | Barco): number {
    if (u.tipo !== 'barco') return BARRILES_POR_TANQUE;
    return BARRILES_POR_TANQUE * Math.min(1, ...u.paradas.map((p) => this.#porCalado('tanque', p)));
  }

  #combustoleoQuiere(u: Tren | Barco, destino: string, pierna: number): number {
    const id = this.#refineriaDe(destino);
    const hay = id ? (this.#patiosCo.get(id) ?? 0) : 0;
    if (!id || hay < 1 || (u.combustoleoDe && u.combustoleoDe !== id && u.combustoleo > 0)) return 0;
    return Math.max(0, Math.min(hay, this.#combustoleoAdelante(u, pierna, id) - u.combustoleo));
  }

  #cargarCombustoleo(u: Tren | Barco, destino: string, quiere: number) {
    const id = this.#refineriaDe(destino);
    if (!id || quiere < 1) return;
    const libre = u.tipo === 'tren' ? this.#espacioTren(u) / T_POR_BARRIL_CO : this.#tanqueEn(u) - u.combustible - u.combustibleImp - u.combustoleo - u.crudo;
    const sube = Math.min(quiere, this.#patiosCo.get(id) ?? 0, libre);
    if (sube < 1) return;
    this.#patiosCo.set(id, (this.#patiosCo.get(id) ?? 0) - sube);
    u.combustoleo += sube;
    u.combustoleoDe = id;
  }

  /** Leave fuel oil for the power plants that get it at this stop, by the room each has (never back at its refinery). */
  #descargarCombustoleo(u: Tren | Barco, destino: string) {
    if (u.combustoleo < 1) return;
    const centrales = ENTREGAS_CO.get(destino);
    const origen = u.combustoleoDe;
    if (!centrales || (origen && this.#refineriaDe(destino) === origen)) return;
    const cabe = centrales.map((c) => [c, Math.max(0, this.#topeReservaCo(c) - (this.#reservasCo.get(c.id) ?? 0))] as const);
    const total = cabe.reduce((s, [, x]) => s + x, 0);
    const baja = Math.min(u.combustoleo, total);
    if (baja < 1) return;
    for (const [c, x] of cabe) if (x > 0) this.#reservasCo.set(c.id, (this.#reservasCo.get(c.id) ?? 0) + (baja * x) / total);
    this.#cuentaCoDe(String(añoDe(this.horas)))[u.tipo === 'tren' ? 'tren' : 'barco'] += baja;
    u.entregadoCombustoleo += baja;
    u.combustoleo -= baja;
    if (u.combustoleo < 1) {
      u.combustoleo = 0;
      u.combustoleoDe = null;
    }
  }

  /** Fuel oil in a refinery's yard, and what a plant keeps of what the player brought, barrels. */
  enPatioCo(id: string): number {
    return this.#patiosCo.get(id) ?? 0;
  }
  reservaCo(id: string): number {
    return this.#reservasCo.get(id) ?? 0;
  }

  /** How a fuel-oil plant was supplied in the last month (0–1); whole in Realidad. */
  surtidoCo(id: string): number {
    return this.modo === 'realidad' ? 1 : (this.#surtidoCo.get(id) ?? 1);
  }

  /** A year of fuel oil (barrels). Read it with `horas` for it to move. */
  cuentaCombustoleo(año: number): CuentaCo {
    return this.#cuentasCo.get(String(año)) ?? cuentaCoVacia();
  }

  /** Days of that year the fuel oil has been counted so far (never less than an hour). */
  diasContadosCo(año: number): number {
    const c = this.#cuentasCo.get(String(año));
    if (!c) return 1 / 24;
    const fin = añoDe(this.horas) === año ? this.horas : horasDeFecha(`${año + 1}-01-01`);
    return Math.max(1 / 24, (fin - c.desde) / 24);
  }

  /** Fuel waiting in a refinery's yard, barrels. */
  enPatio(id: string): number {
    return this.#patios.get(id) ?? 0;
  }

  /** Fuel in a state's terminals that came by train or tanker, barrels: the country's, and imported (brought coastwise). */
  enTerminales(estado: string): number {
    return (this.#inventarios.get(estado) ?? 0) + (this.#inventariosCab.get(estado) ?? 0);
  }
  enTerminalesImp(estado: string): number {
    return this.#inventariosImp.get(estado) ?? 0;
  }

  /** Imported fuel waiting at a hub for the player's tankers and trains, barrels. */
  enPatioImp(hub: string): number {
    return this.#patiosImp.get(hub) ?? 0;
  }

  /** Where a year's fuel imports came in, barrels by port key (and `tierra`). Read it with `horas` for it to move. */
  importadoPorPuerta(año: number): Record<string, number> {
    return this.#cuentas.get(String(año))?.porPuerta ?? {};
  }
  /** What of that each hub imported for the coastwise trade, barrels. */
  importadoParaCabotaje(año: number): Record<string, number> {
    return this.#cuentas.get(String(año))?.cabotaje ?? {};
  }

  /** A year of fuel, the country's or one state's (barrels). Read it with `horas` for it to move. */
  cuentaCombustibles(año: number, estado?: string): Cuenta {
    const c = this.#cuentas.get(String(año));
    if (!c) return cuentaVacia();
    return estado ? (c.estados.get(estado) ?? cuentaVacia()) : c.pais;
  }

  /** Barrels the refineries made that year and had no way out. */
  sinSalida(año: number): number {
    return this.#cuentas.get(String(año))?.sinSalida ?? 0;
  }

  /** Days of that year the fuel has been counted so far (never less than an hour), for its daily averages. */
  diasContados(año: number): number {
    const c = this.#cuentas.get(String(año));
    if (!c) return 1 / 24;
    const fin = añoDe(this.horas) === año ? this.horas : horasDeFecha(`${año + 1}-01-01`);
    return Math.max(1 / 24, (fin - c.desde) / 24);
  }

  #entregarNacional(t: Tren, km: number) {
    if (t.cargaNacional <= 0) return;
    const c = this.cargaNacional;
    const año = String(añoDe(this.horas));
    const ton = t.cargaNacional;
    this.cargaNacional = {
      total: c.total + ton,
      porAño: { ...c.porAño, [año]: (c.porAño[año] ?? 0) + ton },
      tkm: c.tkm + ton * km,
      tkmPorAño: { ...c.tkmPorAño, [año]: (c.tkmPorAño[año] ?? 0) + ton * km },
    };
    t.movidoNacional += ton;
    t.cargaNacional = 0;
  }

  #cargarNacional(t: Tren, destino: string) {
    const estado = SITIOS_POR_CLAVE.get(destino)?.estado;
    if (!estado) return;
    t.cargaNacional += this.#cargarDelPolo(t, destino, 'nacional');
    // A steel mill's steel boards first: it's domestic cargo, delivered at the next stop.
    if (destino.startsWith('industria:')) {
      const id = destino.slice('industria:'.length);
      const hayAcero = this.#patiosAcero.get(id) ?? 0;
      const subeAcero = Math.min(this.#espacioTren(t), hayAcero);
      if (subeAcero >= 1) {
        this.#patiosAcero.set(id, hayAcero - subeAcero);
        t.cargaNacional += subeAcero;
        this.acero = { ...this.acero, [id]: (this.acero[id] ?? 0) + subeAcero };
      }
    }
    const hay = this.#bodegasNacional.get(estado) ?? 0;
    const sube = Math.min(this.#espacioTren(t), hay);
    if (sube <= 0) return;
    this.#bodegasNacional.set(estado, hay - sube);
    t.cargaNacional += sube;
  }

  /** Export cargo at a stop: unloaded at an exit, loaded anywhere else. */
  #exportar(t: Tren, destino: string) {
    if (SALIDAS.has(destino)) {
      if (t.carga <= 0) return;
      const e = this.exportacion;
      const año = String(añoDe(this.horas));
      const porEstado = { ...e.porEstado };
      for (const [edo, ton] of Object.entries(t.cargaDe)) porEstado[edo] = (porEstado[edo] ?? 0) + ton;
      this.exportacion = {
        total: e.total + t.carga,
        porAño: { ...e.porAño, [año]: (e.porAño[año] ?? 0) + t.carga },
        porSalida: { ...e.porSalida, [destino]: (e.porSalida[destino] ?? 0) + t.carga },
        porEstado,
      };
      t.exportado += t.carga;
      // At a port it waits in the yard for a ship, as the kind the port exports most.
      const p = this.#comercio(destino);
      const patio = this.#patiosPuerto.get(destino);
      if (p && patio) patio[p.deTren] = Math.min(patio[p.deTren] + t.carga, topeExportacion(p, p.deTren));
      t.carga = 0;
      t.cargaDe = {};
      return;
    }
    const estado = SITIOS_POR_CLAVE.get(destino)?.estado;
    // Exports only board a train whose run reaches an exit: otherwise they'd ride along for good.
    if (!estado || !t.paradas.some((p) => SALIDAS.has(p))) return;
    // A carmaker's vehicles first.
    if (destino.startsWith('industria:')) {
      const id = destino.slice('industria:'.length);
      const hay = this.#patiosAutos.get(id) ?? 0;
      const sube = Math.min(this.#espacioTren(t), hay);
      if (sube >= 1) {
        this.#patiosAutos.set(id, hay - sube);
        t.carga += sube;
        t.cargaDe[estado] = (t.cargaDe[estado] ?? 0) + sube;
        this.autos = { ...this.autos, [id]: (this.autos[id] ?? 0) + sube };
      }
    }
    // A polo's companies' exports first.
    const delPolo = this.#cargarDelPolo(t, destino, 'exportacion');
    if (delPolo > 0) {
      t.carga += delPolo;
      t.cargaDe[estado] = (t.cargaDe[estado] ?? 0) + delPolo;
    }
    const hay = this.#bodegas.get(estado) ?? 0;
    // Domestic cargo was delivered on arrival; fuel still aboard keeps its room.
    const sube = Math.min(this.#espacioTren(t), hay);
    if (sube <= 0) return;
    this.#bodegas.set(estado, hay - sube);
    t.carga += sube;
    t.cargaDe[estado] = (t.cargaDe[estado] ?? 0) + sube;
  }

  /** Recount the player's trains on every line and slow each train down where its lines are full. */
  #saturar() {
    if (!this.red) return;
    const porVia = trenesDelJugador(this.trenes);
    aplicarSaturacion(this.red, this.trenes, porVia);
    this.trenesPorVia = porVia;
  }

  /** How full a rail line is (by `Via.base`): private trains, the player's, and what fits. */
  uso(base: number): Uso | null {
    const v = this.red?.vias[base];
    return v ? usoDe(v, this.trenesPorVia) : null;
  }

  /** Register a viewer; returns the teardown, so call sites read `$effect(() => sim.attach())`. */
  attach(): () => void {
    if (!browser) return () => {};
    this.#espectadores++;
    if (this.#espectadores === 1) this.#arrancar();
    return () => {
      this.#espectadores--;
      if (this.#espectadores === 0) this.#detener();
    };
  }

  #arrancar() {
    this.#ultimo = performance.now();
    const tick = (now: number) => {
      // Clamp the delta: a backgrounded tab hands back a multi-second frame
      // and every vehicle would teleport down the line.
      const dt = Math.min(0.1, (now - this.#ultimo) / 1000);
      this.#ultimo = now;
      const horas = this.corriendo ? dt * HORAS_POR_SEGUNDO * this.multiplicador : 0;
      if (horas > 0) {
        this.#producir(horas);
        this.#abastecer(horas);
        this.#abastecerCombustoleo(horas);
        this.#despacharPetroleros(horas);
        this.#cobrarDeerPark(horas);
        this.#consumirAbasto(horas);
        for (const t of this.trenes) {
          avanzar(t, horas);
          if (t.llegadas?.length) this.#atenderLlegadas(t);
        }
        for (const b of this.barcos) {
          avanzar(b, horas);
          if (b.llegadas?.length) this.#atenderEscalas(b);
        }
        this.#cobrar();
        this.#avanzarObras(horas);
        this.horas += horas;
        this.#ajustarEsperas();
      }
      this.#frame = requestAnimationFrame(tick);
    };
    this.#frame = requestAnimationFrame(tick);
  }

  #detener() {
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
  }
}

export const sim = new Simulacion();
