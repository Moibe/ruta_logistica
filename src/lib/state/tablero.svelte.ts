import { kmhDe, type ClaseBarco } from '$lib/domain/barcos';
import { rutaMar } from '$lib/domain/mar';
import { ruta } from '$lib/domain/red';
import { nombreCorto, puerta } from '$lib/domain/sitios';
import type { Trayecto } from '$lib/domain/trayecto';
import { sim } from './simulacion.svelte';

export type TipoUnidad = 'tren' | 'barco';

/** Where this browser keeps the layers left on, and the track owners hidden in «Dueño». */
const CLAVE_CAPAS = 'ruta-logistica:capas';
const CLAVE_DUEÑOS = 'ruta-logistica:duenos-ocultos';
const CLAVE_LISTAS = 'ruta-logistica:listas';

/**
 * The legend's group of a track owner: the State's own track (the Isthmus railway, the Tijuana–Tecate
 * short line and the player's works) is one row, «Del Estado»; each concessionaire, its own.
 */
export const grupoDueño = (dueño: string): string => (dueño === 'FIT' || dueño === 'EST' || dueño === 'ADMICARGA' ? 'estado' : dueño);

/** The board's layers, as the layers panel toggles them and the map draws them. */
export type Capa =
  | 'trenes'
  | 'barcos'
  | 'estados'
  | 'vias'
  | 'puertos'
  | 'aeropuertos'
  | 'ciudades'
  | 'polos'
  | 'industrias'
  | 'mineria'
  | 'energia'
  | 'refinerias'
  | 'fertilizantes'
  | 'plataformas'
  | 'ductos'
  | 'combustibles';

/**
 * UI state of the board that both the map and the panels touch: laying out a
 * new train or ship, and camera requests from the panels (the roster asks,
 * the map flies). Kept apart from `sim` so the simulation stays about the
 * simulation.
 */
class Tablero {
  /**
   * Which layers are on. Trains and ships are layers too: off, they leave the
   * map and the roster. All start off but the estados (the user's choice): the
   * board opens on the country and its states, and the player turns on what
   * they want to see. Each browser remembers the ones it left on (`recordarCapas`).
   */
  capas = $state<Record<Capa, boolean>>({
    trenes: false,
    barcos: false,
    estados: true,
    vias: false,
    puertos: false,
    aeropuertos: false,
    ciudades: false,
    polos: false,
    industrias: false,
    mineria: false,
    energia: false,
    refinerias: false,
    fertilizantes: false,
    plataformas: false,
    ductos: false,
    combustibles: false,
  });
  /** What the track's colour says: its class (the default), its owner, or how full it is. */
  modoVias = $state<'clase' | 'dueño' | 'uso'>('clase');
  /** In «Dueño», the owners' groups (`grupoDueño`) the player unchecked: their track leaves the map. */
  dueñosOcultos = $state.raw<string[]>([]);

  /** Show or hide an owner's track in «Dueño». Each browser remembers it. */
  alternarDueño(grupo: string) {
    this.dueñosOcultos = this.dueñosOcultos.includes(grupo) ? this.dueñosOcultos.filter((g) => g !== grupo) : [...this.dueñosOcultos, grupo];
    try {
      localStorage.setItem(CLAVE_DUEÑOS, JSON.stringify(this.dueñosOcultos));
    } catch {
      // No storage: for this visit only.
    }
  }
  /** The kind of vehicle being laid out: the one whose roster's "＋ Nuevo" was clicked. */
  tipoNuevo = $state<TipoUnidad>('tren');

  /**
   * Turn a layer on or off. Electricity and fuel paint the same states: one
   * at a time. Turning trains or ships off hides their roster and closes their
   * card and any route being laid out for them.
   */
  alternar(capa: Capa) {
    const on = !this.capas[capa];
    this.capas[capa] = on;
    if (on && capa === 'energia') this.capas.combustibles = false;
    if (on && capa === 'combustibles') this.capas.energia = false;
    this.#guardarCapas();
    if (on || (capa !== 'trenes' && capa !== 'barcos')) return;
    const tipo: TipoUnidad = capa === 'trenes' ? 'tren' : 'barco';
    if (sim.seleccionado?.tipo === tipo) sim.seleccionar(null);
    if (this.trazando && this.tipoNuevo === tipo) this.cancelar();
  }

  /**
   * The layers this browser left on, read after mounting (the board is rendered on the server, with
   * the defaults). A convenience: storage may come back empty (private window, cleared data), and
   * then the defaults stand. A layer the saved list doesn't know keeps its default.
   */
  recordarCapas() {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE_CAPAS) ?? 'null');
      if (!guardado || typeof guardado !== 'object') return;
      for (const c of Object.keys(this.capas) as Capa[]) if (typeof guardado[c] === 'boolean') this.capas[c] = guardado[c];
      if (this.capas.energia && this.capas.combustibles) this.capas.combustibles = false;
    } catch {
      // No storage: the defaults.
    }
    try {
      const listas = JSON.parse(localStorage.getItem(CLAVE_LISTAS) ?? 'null');
      if (listas && typeof listas === 'object') for (const t of ['tren', 'barco'] as const) if (typeof listas[t] === 'boolean') this.listas[t] = listas[t];
    } catch {
      // No storage: both rosters show.
    }
    try {
      const ocultos = JSON.parse(localStorage.getItem(CLAVE_DUEÑOS) ?? 'null');
      if (Array.isArray(ocultos)) this.dueñosOcultos = ocultos.filter((g) => typeof g === 'string');
    } catch {
      // No storage: every owner shows.
    }
  }

  #guardarCapas() {
    try {
      localStorage.setItem(CLAVE_CAPAS, JSON.stringify(this.capas));
    } catch {
      // No storage: they hold for this visit only.
    }
  }

  /**
   * Lay out a new vehicle of kind `tipo` (from its roster's "＋ Nuevo"). A train is laid out on the
   * track and a ship between ports: their layer turns on if it was off.
   */
  nuevo(tipo: TipoUnidad) {
    this.tipoNuevo = tipo;
    const capa: Capa = tipo === 'tren' ? 'vias' : 'puertos';
    if (!this.capas[capa]) this.alternar(capa);
    this.empezar();
  }

  /** The layer a kind of vehicle lives in. */
  capaDe = (tipo: TipoUnidad): Capa => (tipo === 'tren' ? 'trenes' : 'barcos');
  /** Picking stops on the map for a new vehicle of kind `tipoNuevo`. */
  trazando = $state(false);
  /** The kind of ship being laid out. */
  claseBarco = $state<ClaseBarco>('contenedores');
  /** Stops picked so far, as site keys, in order. */
  paradas = $state<string[]>([]);
  /** Site under the cursor while picking, if it would be a valid next stop. */
  candidato = $state<string | null>(null);
  /** One line of feedback for the last pick ("Sin estación…"), cleared on the next. */
  aviso = $state<string | null>(null);
  /** The legs between the stops already picked. */
  elegida = $state.raw<Trayecto[]>([]);
  /** The picked legs plus the leg to the candidate. Raw: route geometry is big and immutable. */
  previa = $state.raw<Trayecto[]>([]);
  /** The Polo del Bienestar whose card is open (its id), if any. */
  poloSel = $state<string | null>(null);
  /** The port whose card is open (its id), if any. */
  puertoSel = $state<string | null>(null);
  /** The State's catalog of rail works is open; with `obraSel`, on that work's card. */
  catalogo = $state(false);
  /**
   * The rosters open in the left column, each opened and closed from its action in the bottom bar
   * («Trenes», «Barcos»). They don't depend on the map's layers: a verb never hides with a view.
   */
  listas = $state<Record<TipoUnidad, boolean>>({ tren: true, barco: true });

  alternarLista(tipo: TipoUnidad) {
    // With the catalog or the programs over the column, the action brings the roster back.
    const abrir = this.catalogo || this.programas || !this.listas[tipo];
    if (this.catalogo) this.cerrarCatalogo();
    this.programas = false;
    this.listas[tipo] = abrir;
    try {
      localStorage.setItem(CLAVE_LISTAS, JSON.stringify(this.listas));
    } catch {
      // No storage: they hold for this visit only.
    }
  }
  /** The rail work whose card is open (its id), if any: the map shows its line. */
  obraSel = $state<string | null>(null);
  /** The work under the cursor in the catalog's list, if any: the map draws its line while it's there. */
  obraHover = $state<string | null>(null);
  /** Bumped to ask the map to fly to a vehicle; the map watches it. */
  irA = $state<{ id: string; n: number } | null>(null);

  #n = 0;

  empezar() {
    sim.seleccionar(null);
    this.poloSel = null;
    this.puertoSel = null;
    this.cerrarCatalogo();
    this.trazando = true;
    this.#limpiar();
  }

  /** The catalog opens on the left, where the tools are: a port's or a polo's card, on the right, stays. */
  abrirCatalogo() {
    sim.seleccionar(null);
    if (this.trazando) this.cancelar();
    this.programas = false;
    this.catalogo = true;
  }

  /** The State's programs (`Programas.svelte`) are open: on the left, in the column's place, like the catalog. */
  programas = $state(false);

  abrirProgramas() {
    if (this.catalogo) this.cerrarCatalogo();
    this.programas = true;
  }

  cerrarProgramas() {
    this.programas = false;
  }

  cerrarCatalogo() {
    this.catalogo = false;
    this.obraSel = null;
    this.obraHover = null;
  }

  cancelar() {
    this.trazando = false;
    this.#limpiar();
  }

  #limpiar() {
    this.paradas = [];
    this.candidato = null;
    this.aviso = null;
    this.elegida = [];
    this.previa = [];
  }

  /** Why `clave` can't be the next stop, or null if it can. */
  motivo(clave: string): string | null {
    if (clave.startsWith('polo:')) {
      const obra = sim.obras.get(clave.slice(5));
      if (obra?.fase === 'por-construir') return 'Polo por construir: todavía no recibe trenes';
      if (obra?.fase === 'en-obra') return 'Polo en construcción: recibirá trenes al terminarse';
      if (this.tipoNuevo === 'barco') return 'Los barcos solo hacen escala en puertos';
    }
    return this.tipoNuevo === 'tren' ? this.#motivoTren(clave) : this.#motivoBarco(clave);
  }

  #motivoTren(clave: string): string | null {
    const red = sim.red;
    if (!red) return 'La red aún no carga';
    if (clave.startsWith('puerta:')) return 'Es una salida por mar, no una estación';
    const e = red.estaciones.get(clave);
    if (!e) {
      const km = red.sinEstacion.get(clave);
      return `Sin estación: la vía más cercana está a ${Math.round(km ?? 0)} km`;
    }
    const ultima = this.paradas.at(-1);
    if (!ultima) return null;
    const u = red.estaciones.get(ultima)!;
    if (u.nodo === e.nodo) return 'Es la misma estación que la parada anterior';
    if (red.componente[u.nodo] !== red.componente[e.nodo]) {
      return `Sin conexión por vía con ${nombreCorto(ultima)}`;
    }
    return null;
  }

  #motivoBarco(clave: string): string | null {
    if (!sim.mar) return 'Las rutas marítimas aún no cargan';
    if (clave.startsWith('ciudad:')) return 'Los barcos solo hacen escala en puertos';
    if (clave.startsWith('plataforma:') && this.claseBarco !== 'abastecedor') return 'A las plataformas solo van los barcos abastecedores';
    if (clave === this.paradas.at(-1)) return 'Es la misma escala que la anterior';
    return null;
  }

  /** Hovering a site while picking: preview the leg to it when it's a valid stop. */
  señalar(clave: string | null) {
    const valido = clave !== null && this.motivo(clave) === null;
    const next = valido ? clave : null;
    if (next === this.candidato) return;
    this.candidato = next;
    const tramo = next ? this.#leg(this.paradas.at(-1), next) : null;
    // A ship's loop closes back on its first port: show that leg too.
    const cierre = next && this.tipoNuevo === 'barco' && this.paradas.length ? this.#leg(next, this.paradas[0]) : null;
    this.previa = [...this.elegida, ...(tramo ? [tramo] : []), ...(cierre ? [cierre] : [])];
  }

  /** Clicking a site while picking. */
  elegir(clave: string) {
    const problema = this.motivo(clave);
    if (problema) {
      this.aviso = problema;
      return;
    }
    const leg = this.#leg(this.paradas.at(-1), clave);
    if (leg) this.elegida = [...this.elegida, leg];
    this.paradas = [...this.paradas, clave];
    this.aviso = null;
    this.candidato = null;
    this.previa = this.elegida;
  }

  /** Changing the kind of ship re-times the legs picked so far (each class has its own speed). */
  cambiarClase(clase: ClaseBarco) {
    this.claseBarco = clase;
    const legs: Trayecto[] = [];
    for (let i = 1; i < this.paradas.length; i++) {
      const leg = this.#leg(this.paradas[i - 1], this.paradas[i]);
      if (leg) legs.push(leg);
    }
    this.elegida = legs;
    this.previa = legs;
    this.candidato = null;
  }

  quitarUltima() {
    if (!this.paradas.length) return;
    this.paradas = this.paradas.slice(0, -1);
    this.elegida = this.elegida.slice(0, Math.max(0, this.paradas.length - 1));
    this.previa = this.elegida;
    this.aviso = null;
  }

  /** Put the laid-out vehicle in service; returns its id. */
  despachar(): string | null {
    if (this.paradas.length < 2) return null;
    const unidad =
      this.tipoNuevo === 'tren' ? sim.agregarTren(this.paradas) : sim.agregarBarco(this.claseBarco, this.paradas);
    this.cancelar();
    if (!unidad) return null;
    sim.seleccionar(unidad.id);
    return unidad.id;
  }

  volarA(id: string) {
    this.irA = { id, n: ++this.#n };
  }

  /**
   * Into a polo: the camera dives onto it; the close-up opens when it gets
   * there (`FichaPolo`).
   */
  entrarPolo(id: string) {
    this.volarA(`polo:${id}`);
  }

  /** Back out of a polo: the board opens over it, its card up. */
  salirPolo(id: string) {
    this.poloSel = id;
    this.volarA(`polo-fuera:${id}`);
  }

  /** Into a port: the camera dives onto it; the close-up opens when it gets there (`FichaPuerto`). */
  entrarPuerto(id: string) {
    this.volarA(`puerto-dentro:${id}`);
  }

  /** Back out of a port: the board opens over it, its card up. */
  salirPuerto(id: string) {
    this.puertoSel = id;
    this.volarA(`puerto-fuera:${id}`);
  }

  /** Totals of the preview (picked legs + the leg to the candidate). */
  get kmPrevia(): number {
    return this.previa.reduce((s, t) => s + t.km, 0);
  }

  get horasPrevia(): number {
    return this.previa.reduce((s, t) => s + t.horas, 0);
  }

  /** Totals of the picked legs, plus a ship's closing leg back to its first port. */
  get kmElegida(): number {
    return [...this.elegida, ...this.#cierre()].reduce((s, t) => s + t.km, 0);
  }

  get horasElegida(): number {
    return [...this.elegida, ...this.#cierre()].reduce((s, t) => s + t.horas, 0);
  }

  #cierre(): Trayecto[] {
    if (this.tipoNuevo !== 'barco' || this.paradas.length < 2) return [];
    const c = this.#leg(this.paradas.at(-1), this.paradas[0]);
    return c ? [c] : [];
  }

  #leg(desde: string | undefined, hasta: string): Trayecto | null {
    if (!desde) return null;
    if (this.tipoNuevo === 'barco') {
      return sim.mar ? rutaMar(sim.mar, desde, hasta, kmhDe(this.claseBarco)) : null;
    }
    const red = sim.red;
    if (!red) return null;
    const a = red.estaciones.get(desde);
    const b = red.estaciones.get(hasta);
    return a && b ? ruta(red, a.nodo, b.nodo) : null;
  }

  /** Readable name of a stop, for the banner. A gateway is named by where it goes. */
  nombre(clave: string): string {
    const p = puerta(clave);
    return p ? `${p.hacia} (vía ${p.nombre})` : nombreCorto(clave);
  }
}

export const tablero = new Tablero();
