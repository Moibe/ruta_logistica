<script lang="ts">
  import { MAX_CUADRILLAS, HORAS_POR_MES, presupuestar } from '$lib/domain/obras';
  import { POLOS, PUERTOS } from '$lib/domain/sitios';
  import { faseObraPuerto, PUERTOS_INTERIOR, puertoInterior } from '$lib/domain/puertosInterior';
  import { GRUPOS_OBRA, obraVia, OBRAS_VIA, TIPOS_OBRA, type ObraVia, type ObraViaEstado, type PresupuestoObra } from '$lib/domain/obrasVia';
  import { COMPRA_IBERDROLA, COSTO_IBERDROLA_MDP, fuenteIberdrola, IBERDROLA } from '$lib/domain/iberdrola';
  import { fuenteFert, OBRAS_FERT, obraFert, REGLAS_FERT, sitioFert, type ObraFert } from '$lib/domain/fertilizantes';
  import { CAPACIDAD } from '$lib/domain/red';
  import { mesesAlRitmoDelDinero } from '$lib/domain/presupuesto';
  import { aporte, CAJA_CFE_MES, gasDeRegion, mesesConCajaCfe, OBRAS_ENERGIA, obraEnergia, quemaGas, type ObraEnergia } from '$lib/domain/energia';
  import { FACTOR_GAS, fuenteDucto, GAS_REGIONES, MMPCD_POR_MW, OBRAS_GAS, obraGas } from '$lib/domain/ductos';
  import { fechaLarga, horasDeFecha, mesDe } from '$lib/domain/calendario';
  import {
    COMPRA_DEER_PARK,
    DEER_PARK,
    fuentePetroleo,
    mesesConCajaPemex,
    OBRAS_PEMEX,
    obraPemex,
    procesoReal,
    refineria,
    rendimiento,
    type ObraPemex,
    type Refineria,
  } from '$lib/domain/petroleo';
  import { clavePolo, fechaEnPalabras, fichaReal, HORAS_DEL_CORTE, TEXTO_ETAPA } from '$lib/domain/realidad';
  import { sim } from '$lib/state/simulacion.svelte';
  import { tablero } from '$lib/state/tablero.svelte';
  import { horaDeJuego, km, mdp, meses, personas } from './formato';

  type FuenteDato = { dato: string; fuente: string; url: string };

  /** A till's money, short for its header: "2.30 mil M", "271 M". */
  const dineroCorto = (n: number) =>
    Math.abs(n) >= 1000
      ? `${(n / 1000).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} mil M`
      : `${Math.round(n).toLocaleString('es-MX')} M`;

  /** The catalog's groups open now: they all start folded (the user's choice). */
  let abiertos = $state<string[]>([]);
  const alternarGrupo = (id: string) => (abiertos = abiertos.includes(id) ? abiertos.filter((x) => x !== id) : [...abiertos, id]);
  /** A folded group still says what's going on in it: how many works, and how many under way or stopped. */
  const resumenGrupo = (lista: { estado?: { fase: string; detenida?: boolean } | null }[]) => {
    const enObra = lista.filter((x) => x.estado?.fase === 'en-obra');
    const detenidas = enObra.filter((x) => x.estado?.detenida).length;
    return { n: lista.length, enObra: enObra.length - detenidas, detenidas };
  };

  /** Hovering (or focusing) a work in the list draws its line on the map while it lasts. */
  const previa = (id: string) => ({
    onmouseenter: () => (tablero.obraHover = id),
    onmouseleave: () => tablero.obraHover === id && (tablero.obraHover = null),
    onfocus: () => (tablero.obraHover = id),
    onblur: () => tablero.obraHover === id && (tablero.obraHover = null),
  });

  /**
   * The State's catalog of rail works, at the right like a polo's card. A list
   * by group (Tren Maya, freight, the Interoceánico, passenger lines, dead
   * lines to bring back), each with what it costs at the government's pace and
   * where it stands; a work opens its card, where the player picks the crews
   * and builds it (confirmed in a dialog of the site's own, never the
   * browser's confirm()). The map shows the line of the work that's open.
   */

  let cuadrillas = $state(4);
  let confirmando = $state(false);

  const obra = $derived(tablero.obraSel ? obraVia(tablero.obraSel) : null);

  // Another work, or none: back to the government's pace, no dialog open.
  $effect(() => {
    tablero.obraSel;
    cuadrillas = 4;
    confirmando = false;
  });

  // A train or a ship picked elsewhere takes the panel's place: its roster lives in the same column.
  $effect(() => {
    if (sim.seleccion) tablero.cerrarCatalogo();
  });

  /** Each work with its state and what it costs, refreshed as the clock runs. */
  const filas = $derived.by(() => {
    sim.horas;
    sim.obrasVia;
    return GRUPOS_OBRA.map((g) => ({
      ...g,
      obras: OBRAS_VIA.filter((o) => o.grupo === g.id).map((o) => ({
        o,
        estado: sim.obrasVia.get(o.id),
        plan: sim.presupuestoVia(o.id, MAX_CUADRILLAS),
      })),
    }));
  });

  /** Every work in the catalog: rail, polos, ports, the CFE's and Pemex's. */
  const resumen = $derived.by(() => {
    sim.horas;
    const fases = [
      ...[...sim.obrasVia.values()].map((o) => o.fase),
      ...[...sim.obras.values()].map((o) => (o.fase === 'operando' ? 'en-servicio' : o.fase)),
      ...[...sim.obrasEnergia.values()].map((o) => o.fase),
      ...[...sim.obrasPemex.values()].map((o) => o.fase),
      ...[...sim.obrasFert.values()].map((o) => o.fase),
      // The ports' works the State pays: one born in service (all the operator's) doesn't count as done.
      ...[...sim.puertos.values()].flatMap((e) =>
        Object.values(e)
          .filter((x) => !(x.publica.fase === 'en-servicio' && !x.publica.enServicioDesde))
          .map((x) => x.publica.fase)
      ),
    ];
    return { enObra: fases.filter((f) => f === 'en-obra').length, enServicio: fases.filter((f) => f === 'en-servicio').length };
  });

  const ficha = $derived.by(() => {
    sim.horas;
    sim.obrasVia;
    const o = obra;
    if (!o) return null;
    const estado = sim.obrasVia.get(o.id);
    return estado ? { o, estado } : null;
  });

  const plan = $derived(obra ? sim.presupuestoVia(obra.id, cuadrillas) : null);

  // ---- the CFE's plants ---------------------------------------------------------------------

  const planta = $derived(tablero.obraSel ? obraEnergia(tablero.obraSel) : null);
  const planPlanta = $derived(planta ? sim.presupuestoPlanta(planta.id, cuadrillas) : null);

  const fichaPlanta = $derived.by(() => {
    sim.horas;
    sim.obrasEnergia;
    const o = planta;
    if (!o) return null;
    const estado = sim.obrasEnergia.get(o.id);
    const region = sim.energia.find((e) => e.region.id === o.region);
    if (!estado || !region) return null;
    // Where the gas reaching the region limits it, how much of this plant would count (`gasMW`).
    const g = region.gas && quemaGas(o) ? region.gas : null;
    const enServicio = estado.fase === 'en-servicio';
    const gasDespues = g ? (enServicio ? g : gasDeRegion(region.region.id, g.capacidad, g.nuevasMW + o.mw)) : null;
    const gasMW = gasDespues ? o.mw * gasDespues.factor : o.mw;
    // What the region's margins would be with the plant in service (what it adds, as far as its gas goes).
    const suma = (e: 'tarde' | 'noche') => (enServicio ? 0 : aporte(o, e) * (gasDespues?.factor ?? 1));
    const con = (e: 'tarde' | 'noche') => ((region.capacidad[e] + suma(e) - region.demanda) / region.demanda) * 100;
    // What it adds at each peak, as far as its gas goes.
    const agrega = { tarde: aporte(o, 'tarde') * (gasDespues?.factor ?? 1), noche: aporte(o, 'noche') * (gasDespues?.factor ?? 1) };
    return { o, estado, region, despues: { tarde: con('tarde'), noche: con('noche') }, gas: g, gasMW, agrega };
  });

  // ---- the CFE's gas works ------------------------------------------------------------------------

  const gasObra = $derived(tablero.obraSel ? obraGas(tablero.obraSel) : null);
  const planGas = $derived(gasObra ? sim.presupuestoGasoducto(gasObra.id, cuadrillas) : null);

  const fichaGas = $derived.by(() => {
    sim.horas;
    sim.obrasEnergia;
    const o = gasObra;
    if (!o) return null;
    const estado = sim.obrasEnergia.get(o.id);
    const config = GAS_REGIONES.get(o.region);
    const region = sim.energia.find((e) => e.region.id === o.region);
    if (!estado || !config || !region?.gas) return null;
    // With the work done: the same new combined cycles over the bigger flow.
    const con = gasDeRegion(o.region, config.capacidadConObra, region.gas.nuevasMW);
    // The catalog's combined cycles in the region, all of them built.
    const posibles = OBRAS_ENERGIA.filter((p) => p.region === o.region && quemaGas(p));
    return { o, estado, config, region, gas: region.gas, con, posibles };
  });

  const filasGas = $derived.by(() => {
    sim.horas;
    sim.obrasEnergia;
    return OBRAS_GAS.map((o) => ({ o, estado: sim.obrasEnergia.get(o.id), plan: sim.presupuestoGasoducto(o.id, MAX_CUADRILLAS) }));
  });

  function construirGasoducto() {
    if (!gasObra) return;
    sim.construirGasoducto(gasObra.id, cuadrillas);
    confirmando = false;
  }

  const filasEnergia = $derived.by(() => {
    sim.horas;
    sim.obrasEnergia;
    return OBRAS_ENERGIA.map((o) => ({ o, estado: sim.obrasEnergia.get(o.id), plan: sim.presupuestoPlanta(o.id, MAX_CUADRILLAS) }));
  });

  /** How long a plant really takes when the CFE's till sets the pace. */
  const alRitmoCfe = (p: { costoMdp: number; meses: number }) => mesesConCajaCfe(p.costoMdp, p.meses, sim.dineroCfe);

  const pct = (n: number) => `${n.toLocaleString('es-MX', { maximumFractionDigits: 1 })} %`;
  const nombreTec = (o: ObraEnergia) => o.tecnologia.toLowerCase();

  function construirPlanta() {
    if (!planta) return;
    sim.construirPlanta(planta.id, cuadrillas);
    confirmando = false;
  }

  // ---- Pemex's works ---------------------------------------------------------------------------

  /** Deer Park's purchase isn't a work with crews: its card has an id of its own. */
  const COMPRA = 'deer-park-compra';
  let confirmandoCompra = $state(false);
  $effect(() => {
    tablero.obraSel;
    confirmandoCompra = false;
  });

  const obraP = $derived(tablero.obraSel ? obraPemex(tablero.obraSel) : null);
  const planPemex = $derived(obraP ? sim.presupuestoObraPemex(obraP.id, cuadrillas) : null);

  const fichaPemex = $derived.by(() => {
    sim.horas;
    sim.obrasPemex;
    sim.refinacion;
    sim.deerParkPropia;
    const compra = tablero.obraSel === COMPRA;
    const o = obraP;
    if (!o && !compra) return null;
    const r = refineria(compra ? DEER_PARK : o!.refineria);
    if (!r) return null;
    return { o, r, compra, estado: o ? (sim.obrasPemex.get(o.id) ?? null) : null, ahora: sim.refinacion?.porRefineria.get(r.id) ?? null };
  });

  /** The Polos del Bienestar the player builds, paid from Infraestructura: each with its state and its cost with four crews. */
  const filasPolos = $derived.by(() => {
    sim.horas;
    sim.obras;
    return POLOS.map((p) => ({ p, estado: sim.obras.get(p.id), plan: presupuestar(p, MAX_CUADRILLAS) }));
  });

  /**
   * The ports with works of their own (their expansions, paid from the ports' till): one row each,
   * since a port's works are built from its own panel. Its state is its works': under way (stopped
   * if one is), all done, or how many there are and what the State's part costs.
   */
  const filasPuertos = $derived.by(() => {
    sim.horas;
    sim.puertos;
    return PUERTOS_INTERIOR.map((id) => {
      const d = puertoInterior(id);
      const p = PUERTOS.find((x) => x.id === id);
      if (!d || !p || !d.obras.length) return null;
      const e = sim.puertos.get(id);
      const fases = d.obras.map((o) => (e ? faseObraPuerto(id, o, e, sim.horas) : 'por-construir'));
      const enObra = d.obras.filter((o, i) => fases[i] === 'en-obra');
      const detenida = enObra.some((o) => e?.[o.id]?.publica.detenida);
      const terminadas = fases.filter((f) => f === 'en-servicio').length;
      const estado = enObra.length
        ? { fase: 'en-obra', detenida }
        : terminadas === d.obras.length
          ? { fase: 'en-servicio' }
          : { fase: 'por-construir' };
      const publico = d.obras.reduce((x, o) => x + o.publicoMdp, 0);
      return { id, nombre: p.nombre, obras: d.obras.length, enObra: enObra.length, terminadas, estado, publico };
    }).filter((x) => x !== null);
  });

  /** A port opens its card on the right (from it, its panel and its works), with the camera on it; the catalog stays. */
  function abrirPuerto(id: string) {
    tablero.poloSel = null;
    tablero.salirPuerto(id);
  }

  /** A polo opens its own card on the right (where it's built), with the camera on it; the catalog stays. */
  function abrirPolo(id: string) {
    tablero.puertoSel = null;
    tablero.salirPolo(id);
  }

  const filasPemex = $derived.by(() => {
    sim.horas;
    sim.obrasPemex;
    return OBRAS_PEMEX.map((o) => ({ o, estado: sim.obrasPemex.get(o.id), plan: sim.presupuestoObraPemex(o.id, MAX_CUADRILLAS) }));
  });

  /** How long a Pemex work really takes when Pemex's till sets the pace. */
  const alRitmoPemex = (p: { costoMdp: number; meses: number }) => mesesConCajaPemex(p.costoMdp, p.meses, sim.dineroPemex, mesDe(sim.horas));
  /** Thousand barrels a day, short for the card's figures. */
  const mbdCorto = (n: number) => `${Math.round(n).toLocaleString('es-MX')} mil b/d`;
  const mbd = (n: number) => `${Math.round(n).toLocaleString('es-MX')} mil barriles diarios`;

  /** What a Pemex work does, in one sentence. */
  function efectoPemex(o: ObraPemex, r: Refineria): string {
    if (o.tipo === 'rehabilitar')
      return `Lleva la refinería de ${mbd(r.proceso2018)} a ${mbd(r.optima)} conforme avanza la obra: unos ${Math.round((r.optima - r.proceso2018) * rendimiento(r))} mil barriles diarios más de gasolina, diésel y turbosina.`;
    if (o.tipo === 'nueva')
      return `Al terminarla procesa ${mbd(r.optima)} y da unos ${Math.round(r.optima * rendimiento(r))} mil de gasolina y diésel.`;
    if (o.tipo === 'coquizadora')
      return `Al terminarla, la refinería da ${mbd(o.combustiblesExtra ?? 0)} más de gasolina y diésel con el combustóleo que hoy le sobra.`;
    return `Lleva Deer Park de ${mbd(r.proceso2018)} a ${mbd(r.optima)} conforme avanza la obra.`;
  }

  function construirPemex() {
    if (!obraP) return;
    sim.construirObraPemex(obraP.id, cuadrillas);
    confirmando = false;
  }

  // ---- Pemex Fertilizantes' works -------------------------------------------------------------------

  const obraF = $derived(tablero.obraSel ? obraFert(tablero.obraSel) : null);
  const planFert = $derived(obraF ? sim.presupuestoObraFert(obraF.id, cuadrillas) : null);

  const fichaFert = $derived.by(() => {
    sim.horas;
    sim.obrasFert;
    const o = obraF;
    const sitio = o ? sitioFert(o.planta) : null;
    if (!o || !sitio) return null;
    return { o, sitio, estado: sim.obrasFert.get(o.id) ?? null, ahora: sim.fertilizantes };
  });

  const filasFert = $derived.by(() => {
    sim.horas;
    sim.obrasFert;
    return OBRAS_FERT.map((o) => ({ o, estado: sim.obrasFert.get(o.id), plan: sim.presupuestoObraFert(o.id, MAX_CUADRILLAS) }));
  });

  /** Thousand tonnes a year, short. */
  const kt = (n: number) => `${Math.round(n).toLocaleString('es-MX')} mil t al año`;

  /** What bringing a fertilizer plant back does, in one sentence. */
  function efectoFert(o: ObraFert): string {
    if (o.producto === 'amoniaco')
      return `Al terminarla, la planta vuelve a operar: unos ${kt(REGLAS_FERT.amoniaco.ktPlanta)} de amoniaco, con gas natural. Parte va a la urea de Pro-Agroindustria; el resto se vende.`;
    return `Al terminarla, la planta vuelve a operar: hasta ${kt(REGLAS_FERT.urea.ktPlanta)} de urea, el fertilizante que más importa el país, si Cosoleacaque le da el amoniaco (${REGLAS_FERT.urea.amoniacoPorUrea} t por tonelada) y su CO2.`;
  }

  /** A urea plant with no ammonia plant back or on its way: it would have nothing to work with. */
  const ureaSinAmoniaco = $derived.by(() => {
    sim.obrasFert;
    return !OBRAS_FERT.some((x) => x.producto === 'amoniaco' && sim.obrasFert.get(x.id)?.fase !== 'por-construir');
  });

  function construirFert() {
    if (!obraF) return;
    sim.construirObraFert(obraF.id, cuadrillas);
    confirmando = false;
  }

  // ---- buying Iberdrola's plants (the CFE's till) -----------------------------------------------

  let confirmandoIberdrola = $state(false);
  $effect(() => {
    tablero.obraSel;
    confirmandoIberdrola = false;
  });
  /** The plants of the sale, by technology: "12 ciclos combinados y 1 parque eólico". */
  const tecnologiasIberdrola = (() => {
    const n = new Map<string, number>();
    for (const p of IBERDROLA.plantas) n.set(p.tecnologia, (n.get(p.tecnologia) ?? 0) + 1);
    // "ciclo combinado" → "ciclos combinados": each word ends in a vowel.
    const plural = (t: string, k: number) => (k > 1 ? t.split(' ').map((w) => w + 's').join(' ') : t);
    return [...n].map(([t, k]) => `${k} ${plural(t.toLowerCase(), k)}`).join(' y ');
  })();

  function comprarIberdrola() {
    sim.comprarIberdrola();
    confirmandoIberdrola = false;
  }

  function comprarDeerPark() {
    if (sim.comprarDeerPark()) tablero.obraSel = 'deer-park-mejora';
    confirmandoCompra = false;
  }

  const capacidad = (o: ObraVia) =>
    o.capacidad === 'doble'
      ? `vía doble, ${CAPACIDAD.doble} trenes al día`
      : o.capacidad === 'centralizada'
        ? `control centralizado, ${CAPACIDAD.centralizada} trenes al día`
        : `vía sencilla, ${CAPACIDAD.sencilla} trenes al día`;

  /** What the work does to the network, in one sentence. */
  function efecto(o: ObraVia): string {
    if (o.tipo === 'nueva') return `Vía nueva del Estado por el trazo oficial (${capacidad(o)}).`;
    if (o.tipo === 'paralela')
      return `Doble vía del Estado junto a la vía de carga, para tus trenes: no la comparten con los privados (${CAPACIDAD.doble} trenes al día).`;
    if (o.tipo === 'modernizar') return `La vía pasa a ser troncal (60 km/h) y con control centralizado (${CAPACIDAD.centralizada} trenes al día).`;
    return `La vía vuelve al servicio y pasa al Estado (${capacidad(o)}).`;
  }

  /** In its group's list a work drops the group's name: "Tramo 1: Palenque–Escárcega". */
  function corto(nombre: string): string {
    const n = nombre.replace(/^Tren Maya, |^Interoceánico, |^Rehabilitar /, '');
    return n.charAt(0).toUpperCase() + n.slice(1);
  }

/** How long it really takes when the money sets the pace (`presupuesto.ts`). */
  const alRitmo = (p: { costoMdp: number; meses: number }) =>
    mesesAlRitmoDelDinero(p.costoMdp, p.meses, sim.dinero, sim.ultimaMensualidad?.mes ?? 0);

  function construir() {
    if (!obra) return;
    sim.construirObraVia(obra.id, cuadrillas);
    confirmando = false;
  }

  function onKey(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    if (confirmandoCompra) confirmandoCompra = false;
    else if (confirmando) confirmando = false;
    else if (tablero.obraSel) tablero.obraSel = null;
  }
</script>

{#snippet rubro(id: string, nombre: string, lista: { estado?: { fase: string; detenida?: boolean } | null }[], saldo: number, clase: string)}
  {@const r = resumenGrupo(lista)}
  <h2 class="rubro {clase}">
    <button class="grupo" aria-expanded={abiertos.includes(id)} onclick={() => alternarGrupo(id)}>
      <svg class="flecha" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M4.5 2.5 8 6l-3.5 3.5" /></svg>
      <span class="nombre-grupo">{nombre}</span>
      <span class="cuenta">
        {r.n} obras{#if sim.modo === 'juego'}{' · '}<span class="saldo mono">{dineroCorto(saldo)} en caja</span>{/if}{#if sim.modo === 'juego' && r.enObra}{' · '}<span class="en-obra">{r.enObra} en construcción</span>{/if}{#if sim.modo === 'juego' && r.detenidas}{' · '}<span class="detenida">{r.detenidas} detenida{r.detenidas > 1 ? 's' : ''}</span>{/if}
      </span>
    </button>
  </h2>
{/snippet}

{#snippet cabeza(id: string, nombre: string, lista: { estado?: { fase: string; detenida?: boolean } | null }[], clase = '')}
  {@const r = resumenGrupo(lista)}
  <h3 class={clase}>
    <button class="grupo" aria-expanded={abiertos.includes(id)} onclick={() => alternarGrupo(id)}>
      <svg class="flecha" viewBox="0 0 12 12" width="9" height="9" aria-hidden="true"><path d="M4.5 2.5 8 6l-3.5 3.5" /></svg>
      <span class="nombre-grupo">{nombre}</span>
      <span class="cuenta">
        {r.n}{#if sim.modo === 'juego' && r.enObra}{' · '}<span class="en-obra">{r.enObra} en construcción</span>{/if}{#if sim.modo === 'juego' && r.detenidas}{' · '}<span class="detenida">{r.detenidas} detenida{r.detenidas > 1 ? 's' : ''}</span>{/if}
      </span>
    </button>
  </h3>
{/snippet}


<svelte:window onkeydown={onKey} />

{#snippet etapaReal(id: string)}
  {@const r = sim.real.get(id)}
  {#if r}
    <span class="fase" class:en-obra={r.etapa === 'en-obra'} class:en-servicio={r.etapa === 'en-operacion'}>
      {TEXTO_ETAPA[r.etapa]}{r.etapa === 'en-obra' && r.avance !== null ? ` ${r.estimado ? '≈ ' : ''}${(r.avance * 100).toFixed(0)} %` : ''}
    </span>
  {/if}
{/snippet}

<!-- Where a work really stood on the date shown, with its dates and sources (Realidad). -->
{#snippet fichaRealidad(id: string)}
  {@const r = sim.real.get(id)}
  {@const fr = fichaReal(id)}
  {#if r}
    <p class="status" class:en-obra={r.etapa === 'en-obra'} class:en-servicio={r.etapa === 'en-operacion'}>
      {TEXTO_ETAPA[r.etapa].charAt(0).toUpperCase() + TEXTO_ETAPA[r.etapa].slice(1)} · al {fechaLarga(sim.horas)}
    </p>
    {#if r.etapa === 'en-obra' && r.avance !== null}
      <div class="barra"><span style:width="{r.avance * 100}%"></span></div>
    {/if}
    <dl>
      {#if r.etapa === 'en-obra' && r.avance !== null}
        <div>
          <dt>Avance{r.estimado ? ' (estimado entre datos oficiales)' : ''}</dt>
          <dd class="mono">{r.estimado ? '≈ ' : ''}{(r.avance * 100).toFixed(r.estimado ? 0 : 1)} %</dd>
        </div>
      {/if}
      {#if r.parcial}<div><dt>Ya abrió una parte</dt><dd>{r.parcial}</dd></div>{/if}
      {#if fr?.anuncio}<div><dt>Anunciada</dt><dd class="mono">{fechaEnPalabras(fr.anuncio)}</dd></div>{/if}
      {#if fr?.inicio}
        <div><dt>Inicio de obra</dt><dd class="mono">{fechaEnPalabras(fr.inicio)}</dd></div>
      {:else if fr?.enObraAl}
        <div>
          <dt>Inicio de obra</dt>
          <dd>no publicado; ya en construcción {fr.enObraAl.split('-').length === 3 ? 'el' : 'en'} {fechaEnPalabras(fr.enObraAl)}</dd>
        </div>
      {/if}
      {#each fr?.avances ?? [] as a (a.fecha)}
        <div><dt>Avance oficial al {fechaEnPalabras(a.fecha)}</dt><dd class="mono">{a.pct} %</dd></div>
      {/each}
      {#if fr?.operacion}
        <div>
          <dt>{sim.horas >= horasDeFecha(fr.operacion) ? 'En operación desde' : 'Entró en operación, más adelante, el'}</dt>
          <dd class="mono">{fechaEnPalabras(fr.operacion)}</dd>
        </div>
      {:else if fr?.prevista}
        <div><dt>Apertura prevista</dt><dd class="mono">{fr.prevista}</dd></div>
      {/if}
    </dl>
    {#if fr?.situacion && sim.horas >= HORAS_DEL_CORTE - 24 * 90}<p class="nota">{fr.situacion}</p>{/if}
    {#if fr?.nota}<p class="nota">{fr.nota}</p>{/if}
    {#if !fr}
      <p class="nota">No hay un proyecto oficial para esta obra: está en el catálogo del juego como obra posible.</p>
    {:else}
      <details class="fuentes" open>
        <summary>Fuentes</summary>
        {#each fr.fuentesCitadas as c (c.url + c.fuente)}
          <p><a href={c.url} target="_blank" rel="noopener noreferrer">{c.fuente}</a></p>
        {/each}
      </details>
    {/if}
  {/if}
{/snippet}

<!-- A refinery as it stands: in the game, with the player's works; in Realidad, what it really ran. -->
{#snippet bloqueRefineria(r: Refineria, ahora: { proceso: number; combustibles: number } | null)}
  <dl class="refineria">
    <div><dt>Capacidad</dt><dd class="mono">{mbdCorto(r.capacidad)}</dd></div>
    {#if sim.modo === 'realidad'}
      {@const pr = procesoReal(r, sim.horas)}
      <div>
        <dt>Procesó</dt>
        <dd class="mono">{pr ? `${mbdCorto(pr.mbd)} · ${pr.cuando}` : 'sin dato publicado por refinería'}</dd>
      </div>
    {:else if ahora}
      <div><dt>Procesa hoy</dt><dd class="mono">{mbdCorto(ahora.proceso)} · {Math.round((ahora.proceso / r.capacidad) * 100)} %</dd></div>
      <div>
        <dt>Combustibles para el país</dt>
        <dd class="mono">{r.extranjera && !sim.deerParkPropia ? 'no cuentan: es de Shell y Pemex' : mbdCorto(ahora.combustibles)}</dd>
      </div>
    {/if}
  </dl>
  {#if r.situacion2018}<p class="nota"><b>En 2018:</b> {r.situacion2018}</p>{/if}
{/snippet}

{#snippet etapasObraPemex(o: { costo: FuenteDato; tiempo: FuenteDato }, estado: ObraViaEstado | null | undefined, plan: PresupuestoObra | null, verbo: string)}
  {#if estado?.fase === 'por-construir' && plan}
          <div class="cuadrillas" role="radiogroup" aria-label="Cuadrillas">
            <span class="label">Cuadrillas</span>
            {#each Array.from({ length: MAX_CUADRILLAS }, (_, i) => i + 1) as n (n)}
              <button class="ctl" class:is-active={cuadrillas === n} role="radio" aria-checked={cuadrillas === n} onclick={() => (cuadrillas = n)}>
                {n}
              </button>
            {/each}
          </div>
          <dl>
            <div><dt>Costo (caja de Pemex)</dt><dd class="mono">{mdp(plan.costoMdp)}</dd></div>
            <div><dt>Duración</dt><dd class="mono">{meses(plan.meses)}</dd></div>
            <div><dt>Empleos en construcción</dt><dd class="mono">{personas(plan.personasEnObra)}</dd></div>
          </dl>
          <p class="nota">
            {cuadrillas === MAX_CUADRILLAS
              ? 'Cuatro cuadrillas: el ritmo y el costo del gobierno.'
              : 'Menos cuadrillas que el gobierno: más barata y más lenta.'}
          </p>
          {#if alRitmoPemex(plan) > plan.meses * 1.02}
            <p class="aviso">
              Ese ritmo cuesta {mdp(plan.costoMdp / plan.meses)} al mes y a Pemex le llegan {mdp(sim.cajaPemexMes)}: con lo que tiene
              ({mdp(sim.dineroPemex)}), tardaría unos {Number.isFinite(alRitmoPemex(plan)) ? meses(alRitmoPemex(plan)) : 'sin fin'}, si no
              hay otras obras de Pemex.
            </p>
          {/if}
          <details class="fuentes">
            <summary>De dónde salen las cifras</summary>
            <p><b>Costo:</b> {o.costo.dato} <a href={o.costo.url} target="_blank" rel="noopener noreferrer">{o.costo.fuente}</a></p>
            <p>
              <b>Tiempo:</b>
              {o.tiempo.dato}
              {#if o.tiempo.url}<a href={o.tiempo.url} target="_blank" rel="noopener noreferrer">{o.tiempo.fuente}</a>{/if}
            </p>
          </details>
          <div class="acciones">
            <button class="ctl construir" onclick={() => (confirmando = true)} disabled={sim.estado !== 'lista'}>
              {verbo} · {mdp(plan.costoMdp)}
            </button>
          </div>
        {:else if estado?.fase === 'en-obra' && estado.plan}
          {@const faltanMeses = ((1 - estado.avance) * estado.plan.horas) / HORAS_POR_MES}
          <p class="status" class:detenida={estado.detenida} class:en-obra={!estado.detenida}>
            {estado.detenida
              ? 'Construcción detenida: se acabó el dinero de Pemex'
              : `En construcción · ${estado.plan.cuadrillas} cuadrilla${estado.plan.cuadrillas > 1 ? 's' : ''}`}
          </p>
          <div class="barra"><span style:width="{estado.avance * 100}%"></span></div>
          <dl>
            <div><dt>Avance</dt><dd class="mono">{(estado.avance * 100).toFixed(1)} %</dd></div>
            <div><dt>Termina en</dt><dd class="mono">{meses(faltanMeses)}</dd></div>
            <div><dt>Pagado</dt><dd class="mono">{mdp(estado.pagadoMdp)} de {mdp(estado.plan.costoMdp)}</dd></div>
            <div><dt>Trabajando en la obra</dt><dd class="mono">{personas(estado.detenida ? 0 : estado.plan.personasEnObra)}</dd></div>
          </dl>
        {:else if estado?.fase === 'en-servicio'}
          <p class="status en-servicio">Terminada el {horaDeJuego(estado.enServicioDesde ?? 0)}</p>
          <dl>
            <div><dt>Costó</dt><dd class="mono">{mdp(estado.pagadoMdp)}</dd></div>
          </dl>
        {/if}
{/snippet}

{#if tablero.catalogo}
  <section class="catalogo panel">
    {#if fichaPemex}
      {@const { o, r, compra, estado, ahora } = fichaPemex}
      <header>
        <button class="volver" onclick={() => (tablero.obraSel = null)}>← Construir</button>
        <button class="close" onclick={() => tablero.cerrarCatalogo()} aria-label="Cerrar">×</button>
      </header>
      <h2>{compra ? 'Comprar la parte de Shell en Deer Park' : o!.nombre}</h2>
      <p class="label pemex">Pemex · {r.nombre}</p>
      {@render bloqueRefineria(r, ahora)}

      {#if compra}
        {#if sim.modo === 'realidad'}
          {@render fichaRealidad(COMPRA)}
          <p class="nota">{COMPRA_DEER_PARK.dato}</p>
        {:else if sim.deerParkPropia}
          <p class="status en-servicio">Ya es toda de Pemex: lo que produce cuenta para el país.</p>
          <div class="acciones">
            <button class="ctl construir" onclick={() => (tablero.obraSel = 'deer-park-mejora')}>Mejorar su confiabilidad →</button>
          </div>
        {:else}
          <p class="efecto">
            Pemex tiene el 49.995 % desde 1993. Con la parte de Shell, lo que Deer Park produce (unos {Math.round(r.proceso2018 * rendimiento(r))} mil
            barriles diarios de gasolina, diésel y turbosina) cuenta para el país, y se puede mejorar.
          </p>
          <p class="real">
            <span class="label">En la realidad</span> Pemex anunció la compra en mayo de 2021 y la cerró el 20 de enero de 2022, cuando el comité de inversión
            extranjera de Estados Unidos la aprobó.
          </p>
          <dl>
            <div><dt>Costo (caja de Pemex)</dt><dd class="mono">{mdp(COMPRA_DEER_PARK.costoMdp)}</dd></div>
            <div><dt>Pemex tiene</dt><dd class="mono">{mdp(sim.dineroPemex)}</dd></div>
          </dl>
          {#if sim.dineroPemex < COMPRA_DEER_PARK.costoMdp}
            <p class="aviso">
              A Pemex le faltan {mdp(COMPRA_DEER_PARK.costoMdp - sim.dineroPemex)}; le llegan {mdp(sim.cajaPemexMes)} al mes, si no las gasta en otras obras.
            </p>
          {/if}
          <details class="fuentes">
            <summary>De dónde salen las cifras</summary>
            <p>
              {COMPRA_DEER_PARK.dato}
              {#each COMPRA_DEER_PARK.fuentes as k (k)}
                <a href={fuentePetroleo(k).url} target="_blank" rel="noopener noreferrer">{fuentePetroleo(k).fuente}</a>.
              {/each}
            </p>
          </details>
          <div class="acciones">
            <button
              class="ctl construir"
              onclick={() => (confirmandoCompra = true)}
              disabled={sim.estado !== 'lista' || sim.dineroPemex < COMPRA_DEER_PARK.costoMdp}
            >
              Comprar · {mdp(COMPRA_DEER_PARK.costoMdp)}
            </button>
          </div>
        {/if}
      {:else if o}
        {#if sim.modo === 'juego'}<p class="efecto">{efectoPemex(o, r)}</p>{/if}
        {#if r.optimaDato && sim.modo === 'juego'}<p class="nota">{r.optimaDato}</p>{/if}
        <p class="real"><span class="label">En la realidad</span> {o.real}</p>

        {#if sim.modo === 'realidad'}
          {@render fichaRealidad(o.id)}
        {:else if estado?.fase === 'por-construir' && r.extranjera && !sim.deerParkPropia}
          <p class="aviso">Primero hay que comprar la parte de Shell: mientras sea de los dos, Pemex no decide sus obras.</p>
          <div class="acciones">
            <button class="ctl construir" onclick={() => (tablero.obraSel = COMPRA)}>Comprar Deer Park →</button>
          </div>
        {:else}
          {@render etapasObraPemex(o, estado, planPemex, o.tipo === 'rehabilitar' || o.tipo === 'mejora' ? 'Rehabilitar' : 'Construir')}
        {/if}
      {/if}
    {:else if fichaFert}
      {@const { o, sitio, estado, ahora } = fichaFert}
      <header>
        <button class="volver" onclick={() => (tablero.obraSel = null)}>← Construir</button>
        <button class="close" onclick={() => tablero.cerrarCatalogo()} aria-label="Cerrar">×</button>
      </header>
      <h2>{o.nombre}</h2>
      <p class="label pemex">Pemex Fertilizantes · {sitio.nombre}</p>
      <p class="nota">{sitio.que}</p>
      {#if sim.modo === 'juego' && ahora}
        <dl>
          {#if o.producto === 'amoniaco'}
            <div><dt>Amoniaco hoy</dt><dd class="mono">{ahora.amoniaco > 0 ? kt(ahora.amoniaco) : 'parada'}</dd></div>
            <div><dt>Gas que usa</dt><dd class="mono">{ahora.gasMMpcd.toLocaleString('es-MX', { maximumFractionDigits: 1 })} MMpcd</dd></div>
          {:else}
            <div><dt>Urea hoy</dt><dd class="mono">{ahora.urea > 0 ? kt(ahora.urea) : 'parada'}</dd></div>
            <div><dt>Amoniaco de Cosoleacaque</dt><dd class="mono">{ahora.amoniaco > 0 ? kt(ahora.amoniaco) : 'ninguno'}</dd></div>
          {/if}
        </dl>
        <p class="efecto">{efectoFert(o)}</p>
        {#if o.producto === 'urea' && ureaSinAmoniaco && estado?.fase === 'por-construir'}
          <p class="aviso">Ninguna planta de amoniaco opera ni se rehabilita: sin el amoniaco y el CO2 de Cosoleacaque, la urea no tendrá con qué.</p>
        {/if}
      {/if}
      <p class="real"><span class="label">En 2018</span> {o.real}</p>
      {#if sim.modo === 'realidad'}
        {@render fichaRealidad(o.id)}
      {:else}
        {@render etapasObraPemex(o, estado, planFert, 'Rehabilitar')}
        <details class="fuentes">
          <summary>Lo que produce, de dónde sale</summary>
          <p>
            {REGLAS_FERT[o.producto].dato}
            {#each REGLAS_FERT[o.producto].fuentes as k (k)}
              <a href={fuenteFert(k).url} target="_blank" rel="noopener noreferrer">{fuenteFert(k).fuente}</a>.
            {/each}
          </p>
          {#if o.producto === 'amoniaco'}
            <p>
              {REGLAS_FERT.gas.dato}
              {#each REGLAS_FERT.gas.fuentes as k (k)}
                <a href={fuenteFert(k).url} target="_blank" rel="noopener noreferrer">{fuenteFert(k).fuente}</a>.
              {/each}
            </p>
          {/if}
        </details>
      {/if}
    {:else if tablero.obraSel === COMPRA_IBERDROLA}
      <header>
        <button class="volver" onclick={() => (tablero.obraSel = null)}>← Construir</button>
        <button class="close" onclick={() => tablero.cerrarCatalogo()} aria-label="Cerrar">×</button>
      </header>
      <h2>Comprar las centrales de Iberdrola</h2>
      <p class="label energia">CFE · {IBERDROLA.plantas.length} centrales · {personas(IBERDROLA.mw)} MW</p>
      {#if sim.modo === 'realidad'}
        {@render fichaRealidad(COMPRA_IBERDROLA)}
        <p class="nota">{IBERDROLA.dato}</p>
      {:else if sim.iberdrolaEstatal}
        <p class="status en-servicio">Ya son del Estado: su capacidad cuenta como del Estado en el panel de Electricidad.</p>
      {:else}
        <p class="efecto">
          Iberdrola tiene en México {tecnologiasIberdrola}: {personas(IBERDROLA.mw)} MW. Ya generan, y su capacidad ya cuenta en su región;
          compradas, son del Estado y dejan de contar como privadas.
        </p>
        <p class="real"><span class="label">En la realidad</span> {IBERDROLA.dato}</p>
        <dl>
          <div><dt>Costo (caja de la CFE)</dt><dd class="mono">{mdp(COSTO_IBERDROLA_MDP)}</dd></div>
          <div><dt>La CFE tiene</dt><dd class="mono">{mdp(sim.dineroCfe)}</dd></div>
        </dl>
        {#if sim.dineroCfe < COSTO_IBERDROLA_MDP}
          <p class="aviso">
            A la CFE le faltan {mdp(COSTO_IBERDROLA_MDP - sim.dineroCfe)}; le llegan {mdp(CAJA_CFE_MES)} al mes, si no los gasta en centrales:
            unos {meses((COSTO_IBERDROLA_MDP - sim.dineroCfe) / CAJA_CFE_MES)}.
          </p>
        {/if}
      {/if}
      <details class="fuentes">
        <summary>Las centrales ({IBERDROLA.plantas.length})</summary>
        <ul class="plantas-ib">
          {#each IBERDROLA.plantas as p (p.nombre)}
            <li>
              <span>{p.nombre}</span>
              <span class="mono">{personas(p.mw)} MW · {p.estado}{p.modalidad === 'pie' ? ' · le vendía todo a la CFE' : ''}</span>
            </li>
          {/each}
        </ul>
      </details>
      <details class="fuentes">
        <summary>De dónde salen las cifras</summary>
        <p>
          {IBERDROLA.costoDato}
          {#each IBERDROLA.citas as k (k)}
            <a href={fuenteIberdrola(k).url} target="_blank" rel="noopener noreferrer">{fuenteIberdrola(k).fuente}</a>.
          {/each}
        </p>
      </details>
      {#if sim.modo === 'juego' && !sim.iberdrolaEstatal}
        <div class="acciones">
          <button
            class="ctl construir"
            onclick={() => (confirmandoIberdrola = true)}
            disabled={sim.estado !== 'lista' || sim.dineroCfe < COSTO_IBERDROLA_MDP}
          >
            Comprar · {mdp(COSTO_IBERDROLA_MDP)}
          </button>
        </div>
      {/if}
    {:else if fichaGas}
      {@const { o, estado, config, gas, con, posibles } = fichaGas}
      <header>
        <button class="volver" onclick={() => (tablero.obraSel = null)}>← Construir</button>
        <button class="close" onclick={() => tablero.cerrarCatalogo()} aria-label="Cerrar">×</button>
      </header>
      <h2>{o.nombre}</h2>
      <p class="label gas">Gasoducto de la CFE · {personas(o.km)} km · {personas(o.capacidad)} millones de pies cúbicos diarios</p>
      <p class="efecto">
        A la península el gas solo le llega por el Mayakan: {personas(gas.capacidad)} millones de pies cúbicos diarios. Sus ciclos combinados de
        2018 queman {personas(gas.consumo2018)}, así que a los nuevos les alcanzan unos {personas(gas.disponiblesMW)} MW. Con el Cuxtal II llegan
        {personas(config.capacidadConObra)}: alcanzan para {personas(con.disponiblesMW)} MW nuevos. Los ciclos combinados de la CFE en la península
        ({posibles.map((p) => p.nombre.replace(/^Ciclo combinado /, '')).join(' y ')}) suman {personas(posibles.reduce((s, p) => s + p.mw, 0))}.
      </p>
      {#if gas.nuevasMW > 0}
        <p class="nota">Hoy hay {personas(gas.nuevasMW)} MW de ciclos combinados nuevos en la península: cuentan {Math.round(gas.factor * 100)} %.</p>
      {/if}
      <p class="real"><span class="label">En la realidad</span> {o.real}</p>

      {#if sim.modo === 'realidad'}
        {@render fichaRealidad(o.id)}
      {:else if estado.fase === 'por-construir' && planGas}
        <div class="cuadrillas" role="radiogroup" aria-label="Cuadrillas">
          <span class="label">Cuadrillas</span>
          {#each Array.from({ length: MAX_CUADRILLAS }, (_, i) => i + 1) as n (n)}
            <button class="ctl" class:is-active={cuadrillas === n} role="radio" aria-checked={cuadrillas === n} onclick={() => (cuadrillas = n)}>
              {n}
            </button>
          {/each}
        </div>
        <dl>
          <div><dt>Costo (caja de la CFE)</dt><dd class="mono">{mdp(planGas.costoMdp)}</dd></div>
          <div><dt>Duración</dt><dd class="mono">{meses(planGas.meses)}</dd></div>
          <div><dt>Empleos en construcción</dt><dd class="mono">{personas(planGas.personasEnObra)}</dd></div>
        </dl>
        <p class="nota">
          {cuadrillas === MAX_CUADRILLAS
            ? 'Cuatro cuadrillas: el ritmo y el costo del gobierno.'
            : 'Menos cuadrillas que el gobierno: más barato y más lento.'}
        </p>
        {#if alRitmoCfe(planGas) > planGas.meses * 1.02}
          <p class="aviso">
            Ese ritmo cuesta {mdp(planGas.costoMdp / planGas.meses)} al mes y a la CFE le llegan {mdp(CAJA_CFE_MES)}: con lo que tiene
            ({mdp(sim.dineroCfe)}), tardaría unos {meses(alRitmoCfe(planGas))}, si no hay otras obras de la CFE.
          </p>
        {/if}
        <details class="fuentes">
          <summary>De dónde salen las cifras</summary>
          <p><b>Costo:</b> {o.costo.dato} <a href={o.costo.url} target="_blank" rel="noopener noreferrer">{o.costo.fuente}</a></p>
          <p><b>Tiempo:</b> {o.tiempo.dato} <a href={o.tiempo.url} target="_blank" rel="noopener noreferrer">{o.tiempo.fuente}</a></p>
          <p>
            <b>Gas:</b> {config.dato}
            {#each config.fuentes as k (k)}<a href={fuenteDucto(k).url} target="_blank" rel="noopener noreferrer">{fuenteDucto(k).fuente}</a>. {/each}
          </p>
          <p>
            <b>Cuánto quema un ciclo combinado:</b> {FACTOR_GAS.dato} ({MMPCD_POR_MW} por MW)
            {#each FACTOR_GAS.fuentes as k (k)}<a href={fuenteDucto(k).url} target="_blank" rel="noopener noreferrer">{fuenteDucto(k).fuente}</a>. {/each}
          </p>
        </details>
        <div class="acciones">
          <button class="ctl construir" onclick={() => (confirmando = true)} disabled={sim.estado !== 'lista'}>
            Construir · {mdp(planGas.costoMdp)}
          </button>
        </div>
      {:else if estado.fase === 'en-obra' && estado.plan}
        {@const faltanMeses = ((1 - estado.avance) * estado.plan.horas) / HORAS_POR_MES}
        <p class="status" class:detenida={estado.detenida} class:en-obra={!estado.detenida}>
          {estado.detenida
            ? 'Construcción detenida: se acabó el dinero de la CFE'
            : `En construcción · ${estado.plan.cuadrillas} cuadrilla${estado.plan.cuadrillas > 1 ? 's' : ''}`}
        </p>
        <div class="barra"><span style:width="{estado.avance * 100}%"></span></div>
        <dl>
          <div><dt>Avance</dt><dd class="mono">{(estado.avance * 100).toFixed(1)} %</dd></div>
          <div><dt>Termina en</dt><dd class="mono">{meses(faltanMeses)}</dd></div>
          <div><dt>Pagado</dt><dd class="mono">{mdp(estado.pagadoMdp)} de {mdp(estado.plan.costoMdp)}</dd></div>
          <div><dt>Trabajando en la obra</dt><dd class="mono">{personas(estado.detenida ? 0 : estado.plan.personasEnObra)}</dd></div>
        </dl>
      {:else if estado.fase === 'en-servicio'}
        <p class="status en-servicio">En servicio desde el {horaDeJuego(estado.enServicioDesde ?? 0)}</p>
        <dl>
          <div><dt>Costó</dt><dd class="mono">{mdp(estado.pagadoMdp)}</dd></div>
        </dl>
      {/if}
    {:else if fichaPlanta}
      {@const { o, estado, region, despues, gas, gasMW, agrega } = fichaPlanta}
      <header>
        <button class="volver" onclick={() => (tablero.obraSel = null)}>← Construir</button>
        <button class="close" onclick={() => tablero.cerrarCatalogo()} aria-label="Cerrar">×</button>
      </header>
      <h2>{o.nombre}</h2>
      <p class="label">Central de la CFE · {o.tecnologia} · {personas(o.mw)} MW</p>
      {#if sim.modo === 'realidad'}
        <p class="efecto">
          {region.region.parteDe ? 'Sistema aislado de' : 'Región'} <b>{region.region.nombre}</b>: margen estimado de {pct(region.margen.tarde)} en
          la tarde y {pct(region.margen.noche)} en la noche al {fechaLarga(sim.horas)}. En operación, la central suma {personas(agrega.tarde)} MW
          a la tarde y {personas(agrega.noche)} a la noche{gas ? ', lo que le alcanza de gas' : ''}.
        </p>
      {:else}
      <p class="efecto">
        {region.region.parteDe ? 'Sistema aislado de' : 'Región'} <b>{region.region.nombre}</b>: hoy tiene {pct(region.margen.tarde)} de margen
        en la tarde y {pct(region.margen.noche)} en la noche. La central suma {personas(agrega.tarde)} MW a la tarde y
        {personas(agrega.noche)} a la noche{o.clase === 'solar' && !o.aporte ? ' (de noche la solar no da)' : ''}{gas
          ? ', lo que le alcanza de gas'
          : ''}: quedaría en
        {pct(despues.tarde)} y {pct(despues.noche)}.
      </p>
      {/if}
      {#if o.aporteDato}
        <p class="nota">{o.aporteDato}</p>
      {/if}
      {#if gas}
        <p class="aviso">
          Quema gas, y a la península el gas solo le llega por el Mayakan: {personas(gas.capacidad)} millones de pies cúbicos diarios.
          {estado.fase === 'en-servicio' ? 'Con el que llega cuenta' : 'Con el que llega hoy contaría'}
          {personas(gasMW)} de sus {personas(o.mw)} MW; el resto espera el Cuxtal II.
        </p>
        <div class="acciones">
          <button class="ctl" onclick={() => (tablero.obraSel = OBRAS_GAS[0].id)}>Ver el Cuxtal II →</button>
        </div>
      {/if}
      {#if o.sitioPorDefinir}
        <p class="nota">Sitio por definir: la CFE aún lo busca; el juego la pone en {o.municipio}.</p>
      {/if}
      <p class="real"><span class="label">En la realidad</span> {o.real}</p>

      {#if sim.modo === 'realidad'}
        {@render fichaRealidad(o.id)}
      {:else if estado.fase === 'por-construir' && planPlanta}
        <div class="cuadrillas" role="radiogroup" aria-label="Cuadrillas">
          <span class="label">Cuadrillas</span>
          {#each Array.from({ length: MAX_CUADRILLAS }, (_, i) => i + 1) as n (n)}
            <button class="ctl" class:is-active={cuadrillas === n} role="radio" aria-checked={cuadrillas === n} onclick={() => (cuadrillas = n)}>
              {n}
            </button>
          {/each}
        </div>
        <dl>
          <div><dt>Costo (caja de la CFE)</dt><dd class="mono">{mdp(planPlanta.costoMdp)}</dd></div>
          <div><dt>Duración</dt><dd class="mono">{meses(planPlanta.meses)}</dd></div>
          <div><dt>Empleos en construcción</dt><dd class="mono">{personas(planPlanta.personasEnObra)}</dd></div>
        </dl>
        <p class="nota">
          {cuadrillas === MAX_CUADRILLAS
            ? 'Cuatro cuadrillas: el ritmo y el costo del gobierno.'
            : 'Menos cuadrillas que el gobierno: más barata y más lenta.'}
        </p>
        {#if alRitmoCfe(planPlanta) > planPlanta.meses * 1.02}
          <p class="aviso">
            Ese ritmo cuesta {mdp(planPlanta.costoMdp / planPlanta.meses)} al mes y a la CFE le llegan {mdp(CAJA_CFE_MES)}: con lo que tiene
            ({mdp(sim.dineroCfe)}), tardaría unos {meses(alRitmoCfe(planPlanta))}, si no hay otras centrales.
          </p>
        {/if}
        <details class="fuentes">
          <summary>De dónde salen las cifras</summary>
          {#if o.anuncio}
            <p><b>El proyecto:</b> <a href={o.anuncio.url} target="_blank" rel="noopener noreferrer">{o.anuncio.fuente}</a></p>
          {/if}
          <p><b>Costo:</b> {o.costo.dato} <a href={o.costo.url} target="_blank" rel="noopener noreferrer">{o.costo.fuente}</a></p>
          <p>
            <b>Tiempo:</b>
            {o.tiempo.dato}
            {#if o.tiempo.url}<a href={o.tiempo.url} target="_blank" rel="noopener noreferrer">{o.tiempo.fuente}</a>{/if}
          </p>
        </details>
        <div class="acciones">
          <button class="ctl construir" onclick={() => (confirmando = true)} disabled={sim.estado !== 'lista'}>
            Construir · {mdp(planPlanta.costoMdp)}
          </button>
        </div>
      {:else if estado.fase === 'en-obra' && estado.plan}
        {@const faltanMeses = ((1 - estado.avance) * estado.plan.horas) / HORAS_POR_MES}
        <p class="status" class:detenida={estado.detenida} class:en-obra={!estado.detenida}>
          {estado.detenida
            ? 'Construcción detenida: se acabó el dinero de la CFE'
            : `En construcción · ${estado.plan.cuadrillas} cuadrilla${estado.plan.cuadrillas > 1 ? 's' : ''}`}
        </p>
        <div class="barra"><span style:width="{estado.avance * 100}%"></span></div>
        <dl>
          <div><dt>Avance</dt><dd class="mono">{(estado.avance * 100).toFixed(1)} %</dd></div>
          <div><dt>Termina en</dt><dd class="mono">{meses(faltanMeses)}</dd></div>
          <div><dt>Pagado</dt><dd class="mono">{mdp(estado.pagadoMdp)} de {mdp(estado.plan.costoMdp)}</dd></div>
          <div><dt>Trabajando en la obra</dt><dd class="mono">{personas(estado.detenida ? 0 : estado.plan.personasEnObra)}</dd></div>
        </dl>
      {:else if estado.fase === 'en-servicio'}
        <p class="status en-servicio">En servicio desde el {horaDeJuego(estado.enServicioDesde ?? 0)}</p>
        <dl>
          <div><dt>Costó</dt><dd class="mono">{mdp(estado.pagadoMdp)}</dd></div>
        </dl>
      {/if}
    {:else if ficha}
      {@const { o, estado } = ficha}
      <header>
        <button class="volver" onclick={() => (tablero.obraSel = null)}>← Construir</button>
        <button class="close" onclick={() => tablero.cerrarCatalogo()} aria-label="Cerrar">×</button>
      </header>
      <h2>{o.nombre}</h2>
      <p class="label">{TIPOS_OBRA[o.tipo]} · {km(sim.medidas.get(o.id)?.km ?? 0)}</p>
      {#if sim.modo === 'juego'}<p class="efecto">{efecto(o)}</p>{/if}
      <p class="real"><span class="label">En la realidad</span> {o.real}</p>

      {#if sim.modo === 'realidad'}
        {@render fichaRealidad(o.id)}
      {:else if estado.fase === 'por-construir' && plan}
        <div class="cuadrillas" role="radiogroup" aria-label="Cuadrillas">
          <span class="label">Cuadrillas</span>
          {#each Array.from({ length: MAX_CUADRILLAS }, (_, i) => i + 1) as n (n)}
            <button class="ctl" class:is-active={cuadrillas === n} role="radio" aria-checked={cuadrillas === n} onclick={() => (cuadrillas = n)}>
              {n}
            </button>
          {/each}
        </div>
        <dl>
          <div><dt>Costo</dt><dd class="mono">{mdp(plan.costoMdp)}</dd></div>
          <div><dt>Duración</dt><dd class="mono">{meses(plan.meses)}</dd></div>
          <div><dt>Empleos en construcción</dt><dd class="mono">{personas(plan.personasEnObra)}</dd></div>
        </dl>
        <p class="nota">
          {cuadrillas === MAX_CUADRILLAS
            ? 'Cuatro cuadrillas: el ritmo y el costo del gobierno.'
            : 'Menos cuadrillas que el gobierno: más barata y más lenta.'}
        </p>
        {#if alRitmo(plan) > plan.meses * 1.02}
          <p class="aviso">
            {Number.isFinite(alRitmo(plan))
              ? `Ese ritmo cuesta ${mdp(plan.costoMdp / plan.meses)} al mes y hoy llegan ${mdp(sim.ultimaMensualidad?.total ?? 0)}: con lo que hay y el presupuesto de cada año, tardaría unos ${meses(alRitmo(plan))}, si no hay otras obras.`
              : `La caja de Infraestructura (${mdp(sim.dinero)}) no alcanza: la obra se detendrá al ${personas((sim.dinero / plan.costoMdp) * 100)} %.`}
          </p>
        {/if}
        <details class="fuentes">
          <summary>De dónde salen las cifras</summary>
          <p><b>Costo:</b> {o.costo.dato} <a href={o.costo.url} target="_blank" rel="noopener noreferrer">{o.costo.fuente}</a></p>
          <p><b>Tiempo:</b> {o.tiempo.dato} <a href={o.tiempo.url} target="_blank" rel="noopener noreferrer">{o.tiempo.fuente}</a></p>
        </details>
        <div class="acciones">
          <button class="ctl construir" onclick={() => (confirmando = true)} disabled={sim.estado !== 'lista'}>
            Construir · {mdp(plan.costoMdp)}
          </button>
        </div>
      {:else if estado.fase === 'en-obra' && estado.plan}
        {@const faltanMeses = ((1 - estado.avance) * estado.plan.horas) / HORAS_POR_MES}
        <p class="status" class:detenida={estado.detenida} class:en-obra={!estado.detenida}>
          {estado.detenida
            ? 'Construcción detenida: se acabó el dinero de Infraestructura'
            : `En construcción · ${estado.plan.cuadrillas} cuadrilla${estado.plan.cuadrillas > 1 ? 's' : ''}`}
        </p>
        <div class="barra"><span style:width="{estado.avance * 100}%"></span></div>
        <dl>
          <div><dt>Avance</dt><dd class="mono">{(estado.avance * 100).toFixed(1)} %</dd></div>
          <div><dt>Termina en</dt><dd class="mono">{meses(faltanMeses)}</dd></div>
          <div><dt>Pagado</dt><dd class="mono">{mdp(estado.pagadoMdp)} de {mdp(estado.plan.costoMdp)}</dd></div>
          <div><dt>Trabajando en la obra</dt><dd class="mono">{personas(estado.detenida ? 0 : estado.plan.personasEnObra)}</dd></div>
        </dl>
      {:else if estado.fase === 'en-servicio'}
        <p class="status en-servicio">En servicio desde el {horaDeJuego(estado.enServicioDesde ?? 0)}</p>
        <dl>
          <div><dt>Costó</dt><dd class="mono">{mdp(estado.pagadoMdp)}</dd></div>
        </dl>
      {/if}
    {:else}
      <header>
        <span class="titulo"><span class="casco" aria-hidden="true">👷</span> Construir</span>
        <button class="close" onclick={() => tablero.cerrarCatalogo()} aria-label="Cerrar">×</button>
      </header>
      <p class="sub">
        {#if sim.modo === 'realidad'}
          {resumen.enObra} en construcción · {resumen.enServicio} en operación · lo que pasó de verdad, al {fechaLarga(sim.horas)}
        {:else}
          {resumen.enObra} en construcción · {resumen.enServicio} en servicio · costos con 4 cuadrillas, el ritmo del gobierno
        {/if}
      </p>
      <div class="lista">
        {@render rubro('r-infra', 'Infraestructura', [...filas.flatMap((g) => g.obras), ...filasPolos], sim.dinero, 'infra')}
        {#if abiertos.includes('r-infra')}
        <div class="rubro-cuerpo">
        {#each filas as g (g.id)}
          {@render cabeza(g.id, g.nombre, g.obras)}
          {#if abiertos.includes(g.id)}
          <p class="texto">{g.texto}</p>
          <ul>
            {#each g.obras as { o, estado, plan } (o.id)}
              <li>
                <button class="obra" onclick={() => (tablero.obraSel = o.id)} {...previa(o.id)}>
                  <span class="nombre">{corto(o.nombre)}</span>
                  <span class="datos mono">
                    {#if sim.modo === 'realidad'}
                      {@render etapaReal(o.id)}
                    {:else if estado?.fase === 'en-obra'}
                      <span class="fase en-obra" class:detenida={estado.detenida}>
                        {estado.detenida ? 'detenida' : 'en construcción'} {(estado.avance * 100).toFixed(0)} %
                      </span>
                    {:else if estado?.fase === 'en-servicio'}
                      <span class="fase en-servicio">en servicio</span>
                    {:else if plan}
                      {km(plan.km)} · {mdp(plan.costoMdp)}
                    {/if}
                  </span>
                </button>
              </li>
            {/each}
          </ul>
          {/if}
        {/each}
        {@render cabeza('polos', 'Polos del Bienestar', filasPolos, 'polos')}
        {#if abiertos.includes('polos')}
          <p class="texto">
            {#if sim.modo === 'realidad'}
              Los 32 polos declarados en el DOF, en su etapa real.
            {:else}
              Los 32 polos declarados en el DOF. Se urbanizan con la caja de Infraestructura; su subestación la amplía la CFE. Cada uno se
              construye desde su ficha, que se abre al elegirlo.
            {/if}
          </p>
          <ul>
            {#each filasPolos as { p, estado, plan } (p.id)}
              <li>
                <button class="obra" onclick={() => abrirPolo(p.id)} {...previa(clavePolo(p.id))}>
                  <span class="nombre">{p.nombre}</span>
                  <span class="datos mono">
                    {#if sim.modo === 'realidad'}
                      {@render etapaReal(clavePolo(p.id))}
                    {:else if estado?.fase === 'en-obra'}
                      <span class="fase en-obra" class:detenida={estado.detenida}>
                        {estado.detenida ? 'detenida' : 'en construcción'} {(estado.avance * 100).toFixed(0)} %
                      </span>
                    {:else if estado?.fase === 'operando'}
                      <span class="fase en-servicio">operando</span>
                    {:else}
                      {personas(p.hectareas)} ha · {mdp(plan.costoMdp)}
                    {/if}
                  </span>
                </button>
              </li>
            {/each}
          </ul>
        {/if}
        </div>
        {/if}
        {@render rubro('r-cfe', 'CFE', [...filasEnergia, ...filasGas], sim.dineroCfe, 'energia')}
        {#if abiertos.includes('r-cfe')}
        <p class="texto">
          {#if sim.modo === 'realidad'}
            Centrales de la CFE desde 2019, en su etapa real. Las que operan cuentan en el margen estimado de su región; en la península, solo
            hasta donde les alcanza el gas.
          {:else}
            Centrales de la CFE desde 2019, y el gasoducto que lleva más gas a la península. Se pagan con la caja de la CFE, no con la de
            Infraestructura. Suben el margen de su región; sin margen, los polos de la región no se llenan.
          {/if}
        </p>
        <ul>
          <li>
            <button class="obra" onclick={() => (tablero.obraSel = COMPRA_IBERDROLA)}>
              <span class="nombre">Comprar las centrales de Iberdrola</span>
              <span class="datos mono">
                {#if sim.modo === 'realidad'}
                  {@render etapaReal(COMPRA_IBERDROLA)}
                {:else if sim.iberdrolaEstatal}
                  <span class="fase en-servicio">compradas</span>
                {:else}
                  {personas(IBERDROLA.mw)} MW · {mdp(COSTO_IBERDROLA_MDP)}
                {/if}
              </span>
            </button>
          </li>
          {#each filasEnergia as { o, estado, plan } (o.id)}
            <li>
              <button class="obra" onclick={() => (tablero.obraSel = o.id)} {...previa(o.id)}>
                <span class="nombre">{o.nombre}</span>
                <span class="datos mono">
                  {#if sim.modo === 'realidad'}
                    {@render etapaReal(o.id)}
                  {:else if estado?.fase === 'en-obra'}
                    <span class="fase en-obra" class:detenida={estado.detenida}>
                      {estado.detenida ? 'detenida' : 'en construcción'} {(estado.avance * 100).toFixed(0)} %
                    </span>
                  {:else if estado?.fase === 'en-servicio'}
                    <span class="fase en-servicio">en servicio</span>
                  {:else if plan}
                    {personas(o.mw)} MW {nombreTec(o)} · {mdp(plan.costoMdp)}
                  {/if}
                </span>
              </button>
            </li>
          {/each}
          {#each filasGas as { o, estado, plan } (o.id)}
            <li>
              <button class="obra" onclick={() => (tablero.obraSel = o.id)} {...previa(o.id)}>
                <span class="nombre">{o.nombre}</span>
                <span class="datos mono">
                  {#if sim.modo === 'realidad'}
                    {@render etapaReal(o.id)}
                  {:else if estado?.fase === 'en-obra'}
                    <span class="fase en-obra" class:detenida={estado.detenida}>
                      {estado.detenida ? 'detenida' : 'en construcción'} {(estado.avance * 100).toFixed(0)} %
                    </span>
                  {:else if estado?.fase === 'en-servicio'}
                    <span class="fase en-servicio">en servicio</span>
                  {:else if plan}
                    gasoducto · {personas(o.km)} km · {mdp(plan.costoMdp)}
                  {/if}
                </span>
              </button>
            </li>
          {/each}
        </ul>
        {/if}
        {@render rubro('r-pemex', 'Pemex', [...filasPemex, ...filasFert], sim.dineroPemex, 'pemex')}
        {#if abiertos.includes('r-pemex')}
        <div class="rubro-cuerpo">
        {@render cabeza('pemex-refinacion', 'Refinación', filasPemex, 'pemex')}
        {#if abiertos.includes('pemex-refinacion')}
        <p class="texto">
          {#if sim.modo === 'realidad'}
            Las obras de Pemex desde 2018, en su etapa real: la rehabilitación de las seis refinerías, la Olmeca, las coquizadoras y la compra de Deer
            Park.
          {:else}
            Las seis refinerías estaban casi paradas en 2018. Rehabilitarlas, la Olmeca, las coquizadoras y Deer Park se pagan con la caja de Pemex.
            Suben los combustibles que el país hace él mismo.
          {/if}
        </p>
        <ul>
          {#each filasPemex as { o, estado, plan } (o.id)}
            {#if o.id === 'deer-park-mejora'}
              <li>
                <button class="obra" onclick={() => (tablero.obraSel = COMPRA)} {...previa(COMPRA)}>
                  <span class="nombre">Comprar la parte de Shell en Deer Park</span>
                  <span class="datos mono">
                    {#if sim.modo === 'realidad'}
                      {@render etapaReal(COMPRA)}
                    {:else if sim.deerParkPropia}
                      <span class="fase en-servicio">comprada</span>
                    {:else}
                      {mdp(COMPRA_DEER_PARK.costoMdp)}
                    {/if}
                  </span>
                </button>
              </li>
            {/if}
            <li>
              <button class="obra" onclick={() => (tablero.obraSel = o.id)} {...previa(o.id)}>
                <span class="nombre">{o.nombre}</span>
                <span class="datos mono">
                  {#if sim.modo === 'realidad'}
                    {@render etapaReal(o.id)}
                  {:else if estado?.fase === 'en-obra'}
                    <span class="fase en-obra" class:detenida={estado.detenida}>
                      {estado.detenida ? 'detenida' : 'en construcción'} {(estado.avance * 100).toFixed(0)} %
                    </span>
                  {:else if estado?.fase === 'en-servicio'}
                    <span class="fase en-servicio">terminada</span>
                  {:else if plan}
                    {mdp(plan.costoMdp)}
                  {/if}
                </span>
              </button>
            </li>
          {/each}
        </ul>
        {/if}
        {@render cabeza('pemex-fert', 'Fertilizantes', filasFert, 'pemex')}
        {#if abiertos.includes('pemex-fert')}
        <p class="texto">
          {#if sim.modo === 'realidad'}
            Las plantas de amoniaco de Cosoleacaque y de urea de Pro-Agroindustria, en su etapa real.
          {:else}
            En 2018 todas las plantas de amoniaco y de urea estaban paradas; solo Fertinal hacía fosfatados. Rehabilitarlas se paga con la caja de
            Pemex: el amoniaco sale del gas, y la urea, del amoniaco.
          {/if}
        </p>
        <ul>
          {#each filasFert as { o, estado, plan } (o.id)}
            <li>
              <button class="obra" onclick={() => (tablero.obraSel = o.id)} {...previa(o.id)}>
                <span class="nombre">{o.nombre}</span>
                <span class="datos mono">
                  {#if sim.modo === 'realidad'}
                    {@render etapaReal(o.id)}
                  {:else if estado?.fase === 'en-obra'}
                    <span class="fase en-obra" class:detenida={estado.detenida}>
                      {estado.detenida ? 'detenida' : 'en construcción'} {(estado.avance * 100).toFixed(0)} %
                    </span>
                  {:else if estado?.fase === 'en-servicio'}
                    <span class="fase en-servicio">opera</span>
                  {:else if plan}
                    {mdp(plan.costoMdp)}
                  {/if}
                </span>
              </button>
            </li>
          {/each}
        </ul>
        {/if}
        </div>
        {/if}
        {@render rubro('r-puertos', 'Puertos', filasPuertos, sim.dineroPuertos, 'puertos')}
        {#if abiertos.includes('r-puertos')}
          <p class="texto">
            {#if sim.modo === 'realidad'}
              Los puertos con obras de ampliación desde 2018: dragados, rompeolas, terminales y aduanas, en su etapa real.
            {:else}
              Ampliaciones de los puertos: dragados, rompeolas, terminales y aduanas. La parte del Estado se paga con la caja de Puertos; las
              terminales las construye quien gana su contrato. Cada puerto se amplía desde su panel, que se abre al elegirlo.
            {/if}
          </p>
          <ul>
            {#each filasPuertos as x (x.id)}
              <li>
                <button class="obra" onclick={() => abrirPuerto(x.id)} {...previa(`puerto:${x.id}`)}>
                  <span class="nombre">{x.nombre}</span>
                  <span class="datos mono">
                    {#if x.estado.fase === 'en-obra'}
                      <span class="fase en-obra" class:detenida={x.estado.detenida}>
                        {x.estado.detenida ? 'detenida' : `${x.enObra} en construcción`} · {x.terminadas} de {x.obras} hechas
                      </span>
                    {:else if x.estado.fase === 'en-servicio'}
                      <span class="fase en-servicio">{x.obras} obras hechas</span>
                    {:else}
                      {x.obras} obra{x.obras > 1 ? 's' : ''}{x.terminadas ? ` · ${x.terminadas} hecha${x.terminadas > 1 ? 's' : ''}` : ''}{x.publico > 0 ? ` · ${mdp(x.publico)}` : ''}
                    {/if}
                  </span>
                </button>
              </li>
            {/each}
          </ul>
        {/if}
      </div>
    {/if}
  </section>

  {#if confirmandoIberdrola}
    <div class="fondo-modal" role="presentation" onclick={() => (confirmandoIberdrola = false)}>
      <div
        class="modal panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-iberdrola"
        tabindex="-1"
        onclick={(e) => e.stopPropagation()}
        onkeydown={(e) => e.stopPropagation()}
      >
        <p class="label">Comprar · CFE</p>
        <h2 id="titulo-iberdrola">Las centrales de Iberdrola</h2>
        <p>
          <b>{mdp(COSTO_IBERDROLA_MDP)}</b> de la caja de la CFE, de una vez. Desde ese día sus {IBERDROLA.plantas.length} centrales
          ({personas(IBERDROLA.mw)} MW) son del Estado.
        </p>
        <div class="acciones">
          <button class="ctl" onclick={() => (confirmandoIberdrola = false)}>Cancelar</button>
          <button class="ctl construir" onclick={comprarIberdrola}>Comprar</button>
        </div>
      </div>
    </div>
  {/if}

  {#if confirmandoCompra}
    <div class="fondo-modal" role="presentation" onclick={() => (confirmandoCompra = false)}>
      <div
        class="modal panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-compra"
        tabindex="-1"
        onclick={(e) => e.stopPropagation()}
        onkeydown={(e) => e.stopPropagation()}
      >
        <p class="label">Comprar · Pemex</p>
        <h2 id="titulo-compra">La parte de Shell en Deer Park</h2>
        <p>
          <b>{mdp(COMPRA_DEER_PARK.costoMdp)}</b> de la caja de Pemex, de una vez. Desde ese día la refinería es toda de Pemex y lo que produce cuenta
          para el país.
        </p>
        <div class="acciones">
          <button class="ctl" onclick={() => (confirmandoCompra = false)}>Cancelar</button>
          <button class="ctl construir" onclick={comprarDeerPark}>Comprar</button>
        </div>
      </div>
    </div>
  {/if}

  {#if confirmando && planGas && gasObra}
    <div class="fondo-modal" role="presentation" onclick={() => (confirmando = false)}>
      <div
        class="modal panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-gas"
        tabindex="-1"
        onclick={(e) => e.stopPropagation()}
        onkeydown={(e) => e.stopPropagation()}
      >
        <p class="label">Construir · Gasoducto de la CFE</p>
        <h2 id="titulo-gas">{gasObra.nombre}</h2>
        <p>
          Con {planGas.cuadrillas} cuadrilla{planGas.cuadrillas > 1 ? 's' : ''}: <b>{mdp(planGas.costoMdp)}</b> de la caja de la CFE en
          <b>{meses(planGas.meses)}</b>, con {personas(planGas.personasEnObra)} personas trabajando. Se paga conforme avanza.
        </p>
        {#if alRitmoCfe(planGas) > planGas.meses * 1.02}
          <p class="aviso">
            Con el dinero de la CFE no alcanza a ese ritmo: la obra irá al paso de lo que le llega cada mes (unos
            {Number.isFinite(alRitmoCfe(planGas)) ? meses(alRitmoCfe(planGas)) : 'sin fin'}).
          </p>
        {/if}
        <div class="acciones">
          <button class="ctl" onclick={() => (confirmando = false)}>Cancelar</button>
          <button class="ctl construir" onclick={construirGasoducto}>Construir</button>
        </div>
      </div>
    </div>
  {:else if confirmando && planPemex && obraP}
    <div class="fondo-modal" role="presentation" onclick={() => (confirmando = false)}>
      <div
        class="modal panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-pemex"
        tabindex="-1"
        onclick={(e) => e.stopPropagation()}
        onkeydown={(e) => e.stopPropagation()}
      >
        <p class="label">{obraP.tipo === 'rehabilitar' || obraP.tipo === 'mejora' ? 'Rehabilitar' : 'Construir'} · Pemex</p>
        <h2 id="titulo-pemex">{obraP.nombre}</h2>
        <p>
          Con {planPemex.cuadrillas} cuadrilla{planPemex.cuadrillas > 1 ? 's' : ''}: <b>{mdp(planPemex.costoMdp)}</b> de la caja de Pemex en
          <b>{meses(planPemex.meses)}</b>, con {personas(planPemex.personasEnObra)} personas trabajando. Se paga conforme avanza.
        </p>
        {#if alRitmoPemex(planPemex) > planPemex.meses * 1.02}
          <p class="aviso">
            Con el dinero de Pemex no alcanza a ese ritmo: la obra irá al paso de lo que le llega cada mes (unos
            {Number.isFinite(alRitmoPemex(planPemex)) ? meses(alRitmoPemex(planPemex)) : 'sin fin'}).
          </p>
        {/if}
        <div class="acciones">
          <button class="ctl" onclick={() => (confirmando = false)}>Cancelar</button>
          <button class="ctl construir" onclick={construirPemex}>
            {obraP.tipo === 'rehabilitar' || obraP.tipo === 'mejora' ? 'Rehabilitar' : 'Construir'}
          </button>
        </div>
      </div>
    </div>
  {:else if confirmando && planFert && obraF}
    <div class="fondo-modal" role="presentation" onclick={() => (confirmando = false)}>
      <div
        class="modal panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-fert"
        tabindex="-1"
        onclick={(e) => e.stopPropagation()}
        onkeydown={(e) => e.stopPropagation()}
      >
        <p class="label">Rehabilitar · Pemex Fertilizantes</p>
        <h2 id="titulo-fert">{obraF.nombre}</h2>
        <p>
          Con {planFert.cuadrillas} cuadrilla{planFert.cuadrillas > 1 ? 's' : ''}: <b>{mdp(planFert.costoMdp)}</b> de la caja de Pemex en
          <b>{meses(planFert.meses)}</b>, con {personas(planFert.personasEnObra)} personas trabajando. Se paga conforme avanza.
        </p>
        {#if alRitmoPemex(planFert) > planFert.meses * 1.02}
          <p class="aviso">
            Con el dinero de Pemex no alcanza a ese ritmo: la obra irá al paso de lo que le llega cada mes (unos
            {Number.isFinite(alRitmoPemex(planFert)) ? meses(alRitmoPemex(planFert)) : 'sin fin'}).
          </p>
        {/if}
        <div class="acciones">
          <button class="ctl" onclick={() => (confirmando = false)}>Cancelar</button>
          <button class="ctl construir" onclick={construirFert}>Rehabilitar</button>
        </div>
      </div>
    </div>
  {:else if confirmando && planPlanta && planta}
    <div class="fondo-modal" role="presentation" onclick={() => (confirmando = false)}>
      <div
        class="modal panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-planta"
        tabindex="-1"
        onclick={(e) => e.stopPropagation()}
        onkeydown={(e) => e.stopPropagation()}
      >
        <p class="label">Construir · Central de la CFE</p>
        <h2 id="titulo-planta">{planta.nombre}</h2>
        <p>
          Con {planPlanta.cuadrillas} cuadrilla{planPlanta.cuadrillas > 1 ? 's' : ''}: <b>{mdp(planPlanta.costoMdp)}</b> de la caja de la CFE
          en <b>{meses(planPlanta.meses)}</b>, con {personas(planPlanta.personasEnObra)} personas trabajando. Se paga conforme avanza.
        </p>
        {#if alRitmoCfe(planPlanta) > planPlanta.meses * 1.02}
          <p class="aviso">
            Con el dinero de la CFE no alcanza a ese ritmo: la obra irá al paso de lo que le llega cada mes (unos
            {Number.isFinite(alRitmoCfe(planPlanta)) ? meses(alRitmoCfe(planPlanta)) : 'sin fin'}).
          </p>
        {/if}
        <div class="acciones">
          <button class="ctl" onclick={() => (confirmando = false)}>Cancelar</button>
          <button class="ctl construir" onclick={construirPlanta}>Construir</button>
        </div>
      </div>
    </div>
  {:else if confirmando && plan && obra}
    <div class="fondo-modal" role="presentation" onclick={() => (confirmando = false)}>
      <div
        class="modal panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-obra"
        tabindex="-1"
        onclick={(e) => e.stopPropagation()}
        onkeydown={(e) => e.stopPropagation()}
      >
        <p class="label">Construir · {TIPOS_OBRA[obra.tipo]}</p>
        <h2 id="titulo-obra">{obra.nombre}</h2>
        <p>
          Con {plan.cuadrillas} cuadrilla{plan.cuadrillas > 1 ? 's' : ''}: <b>{mdp(plan.costoMdp)}</b> en <b>{meses(plan.meses)}</b>, con
          {personas(plan.personasEnObra)} personas trabajando. Se paga conforme avanza.
        </p>
        {#if alRitmo(plan) > plan.meses * 1.02}
          <p class="aviso">
            Con el dinero de hoy no alcanza a ese ritmo: la obra irá al paso de lo que llega cada mes (unos
            {Number.isFinite(alRitmo(plan)) ? meses(alRitmo(plan)) : 'sin fin'}, si no hay otras obras).
          </p>
        {/if}
        <div class="acciones">
          <button class="ctl" onclick={() => (confirmando = false)}>Cancelar</button>
          <button class="ctl construir" onclick={construir}>Construir</button>
        </div>
      </div>
    </div>
  {/if}
{/if}

<style>
  /* The State's works wear ink-white: the colour of the State's track on the map. */
  .catalogo {
    --obra: var(--ks-f4f1de);
    --obra-suave: var(--ks-f4f1de-a120);
    /* On the left, in the column's place under the clock: the tools' side; what's picked on the map opens on the right. */
    position: fixed;
    top: 6.55rem;
    left: 1rem;
    z-index: 31;
    width: 320px;
    max-height: calc(100vh - 6.55rem - 1rem - var(--vistas-alto) - 0.6rem);
    overflow-y: auto;
    padding: 0.8rem 0.9rem 0.9rem;
    border-top: 2px solid var(--obra);
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .titulo {
    font-size: 0.98rem;
  }

  .close {
    border: none;
    background: none;
    font-size: 1.1rem;
    line-height: 1;
    color: var(--muted);
    cursor: pointer;
  }

  .close:hover {
    color: var(--ink);
  }

  .volver {
    border: none;
    background: none;
    padding: 0;
    font-size: 0.72rem;
    color: var(--muted);
    cursor: pointer;
  }

  .volver:hover {
    color: var(--ink);
  }

  .sub {
    margin: 0.2rem 0 0.4rem;
    font-size: 0.68rem;
    color: var(--muted);
  }

  h2 {
    margin: 0.5rem 0 0.15rem;
    font-size: 0.98rem;
    font-weight: 600;
  }

  h3.energia {
    color: var(--kt-fde68a);
  }

  h3.polos {
    color: var(--polo);
  }

  h3.puertos {
    color: var(--kt-7fd8ff);
  }

  h3.pemex,
  .label.pemex {
    color: var(--kt-e0a458);
  }

  .label.gas {
    color: var(--kt-6ee7b7);
  }

  dl.refineria {
    margin-top: 0.55rem;
  }

  .nota b {
    color: var(--dim);
    font-weight: 600;
  }

  h3 {
    margin: 0.55rem 0 0.1rem;
    font-size: 0.74rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: color-mix(in srgb, var(--obra), var(--ink) var(--tinta-mezcla));
  }

  /* The four budget tills, each folding its groups (all start folded): its works, its money, what's under way. */
  h2.rubro {
    margin: 0.5rem 0 0.15rem;
    font-size: 0.82rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    color: var(--ink);
  }

  h2.rubro.energia {
    color: var(--kt-fde68a);
  }

  h2.rubro.pemex {
    color: var(--kt-e0a458);
  }

  h2.rubro.puertos {
    color: var(--kt-7fd8ff);
  }

  /* A till's header: its name, and its count on a line of its own under it. */
  h2.rubro .grupo {
    flex-wrap: wrap;
    row-gap: 0.1rem;
    padding: 0.4rem 0.3rem;
    border-bottom: 1px solid var(--line);
    border-radius: 7px 7px 0 0;
    font-size: 0.9rem;
  }

  h2.rubro .cuenta {
    flex-basis: 100%;
    padding-left: 1.05rem;
    font-weight: 400;
  }

  /* The plants of Iberdrola's sale, name and figures. */
  .plantas-ib {
    margin: 0.3rem 0 0;
    padding: 0;
    list-style: none;
    font-size: 0.7rem;
  }

  .plantas-ib li {
    display: flex;
    justify-content: space-between;
    gap: 0.6rem;
    padding: 0.15rem 0;
    border-bottom: 1px solid var(--line);
  }

  .plantas-ib .mono {
    color: var(--muted);
    white-space: nowrap;
  }

  /* A till's groups are smaller than the till. */
  .rubro-cuerpo h3 {
    font-size: 0.66rem;
  }

  .cuenta .saldo {
    color: var(--kt-b7f5cf);
  }

  /* A till's groups, under it. */
  .rubro-cuerpo {
    padding-left: 0.55rem;
  }

  /* Each group folds to its header (all start folded); its count says what's going on inside. */
  .grupo {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    width: 100%;
    padding: 0.3rem 0.25rem;
    border: 0;
    border-radius: 7px;
    background: none;
    color: inherit;
    font: inherit;
    letter-spacing: inherit;
    text-transform: inherit;
    text-align: left;
    cursor: pointer;
  }

  .grupo:hover {
    background: var(--ks-ffffff-a40);
  }

  .grupo .flecha {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
    transition: transform 0.15s;
  }

  .grupo[aria-expanded='true'] .flecha {
    transform: rotate(90deg);
  }

  .nombre-grupo {
    flex: 1;
  }

  .cuenta {
    flex: none;
    font-size: 0.62rem;
    letter-spacing: 0.02em;
    text-transform: none;
    color: var(--muted);
  }

  .cuenta .en-obra {
    color: var(--kt-facc15);
  }

  .cuenta .detenida {
    color: var(--kt-ff6b6b);
  }

  .texto {
    margin: 0 0 0.35rem;
    font-size: 0.66rem;
    line-height: 1.35;
    color: var(--dim);
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .obra {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    padding: 0.35rem 0.45rem;
    border: 1px solid transparent;
    border-radius: 8px;
    background: none;
    text-align: left;
    cursor: pointer;
  }

  .obra:hover {
    border-color: var(--line);
    background: var(--ks-ffffff-a30);
  }

  .obra .nombre {
    font-size: 0.76rem;
  }

  .obra .datos {
    font-size: 0.66rem;
    color: var(--muted);
  }

  .fase {
    padding: 0 0.3rem;
    border-radius: 4px;
  }

  .fase.en-obra {
    background: var(--obra-suave);
    color: color-mix(in srgb, var(--obra), var(--ink) var(--tinta-mezcla));
  }

  .fase.en-servicio {
    background: var(--ks-4ade80-a140);
    color: var(--kt-b7f5cf);
  }

  .fase.detenida {
    background: var(--ks-f87171-a140);
    color: var(--kt-ffc2c2);
  }

  .efecto,
  .real {
    margin: 0.45rem 0 0;
    font-size: 0.72rem;
    line-height: 1.45;
    color: var(--kt-d6e4f3);
  }

  .real .label {
    margin-right: 0.25rem;
  }

  .status {
    margin: 0.7rem 0 0.6rem;
    padding: 0.3rem 0.55rem;
    border-radius: 8px;
    font-size: 0.72rem;
  }

  .status.en-obra {
    background: var(--obra-suave);
    color: color-mix(in srgb, var(--obra), var(--ink) var(--tinta-mezcla));
  }

  .status.en-servicio {
    background: var(--ks-4ade80-a120);
    color: var(--kt-b7f5cf);
  }

  .status.detenida {
    background: var(--ks-f87171-a120);
    color: var(--kt-ffc2c2);
  }

  .cuadrillas {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    margin: 0.75rem 0 0.6rem;
  }

  .cuadrillas .label {
    margin-right: auto;
  }

  .cuadrillas .ctl {
    padding: 0.22rem 0.55rem;
    font-size: 0.72rem;
  }

  .cuadrillas .ctl.is-active {
    background: var(--obra-suave);
    border-color: var(--ks-f4f1de-a550);
    color: var(--kt-ffffff);
  }

  .barra {
    height: 4px;
    margin-bottom: 0.6rem;
    border-radius: 4px;
    background: var(--ks-ffffff-a80);
    overflow: hidden;
  }

  .barra span {
    display: block;
    height: 100%;
    background: var(--obra);
  }

  dl {
    margin: 0;
    display: grid;
    gap: 0.32rem;
  }

  dl > div {
    display: flex;
    justify-content: space-between;
    gap: 0.6rem;
    font-size: 0.76rem;
  }

  dt {
    color: var(--muted);
  }

  dd {
    margin: 0;
    text-align: right;
  }

  .nota,
  .aviso {
    margin: 0.6rem 0 0;
    font-size: 0.68rem;
    line-height: 1.4;
  }

  .nota {
    color: var(--muted);
  }

  .aviso {
    color: var(--kt-ffc2c2);
  }

  .fuentes {
    margin-top: 0.6rem;
    font-size: 0.66rem;
    line-height: 1.45;
    color: var(--muted);
  }

  .fuentes summary {
    cursor: pointer;
    color: var(--dim);
  }

  .fuentes p {
    margin: 0.35rem 0 0;
  }

  .fuentes a {
    color: var(--accent);
  }

  .acciones {
    display: flex;
    gap: 0.4rem;
    margin-top: 0.85rem;
    padding-top: 0.7rem;
    border-top: 1px solid var(--line);
  }

  .acciones .ctl {
    flex: 1;
    justify-content: center;
    padding: 0.38rem 0.5rem;
    font-size: 0.74rem;
  }

  .construir {
    border-color: var(--ks-f4f1de-a450);
    background: var(--obra-suave);
    color: var(--kt-ffffff);
  }

  .construir:hover:not(:disabled) {
    background: var(--ks-f4f1de-a200);
    border-color: var(--ks-f4f1de-a700);
  }

  .construir:disabled {
    opacity: 0.45;
    cursor: default;
  }

  /* The confirmation: the site's own glass card over a dimmed board. */
  .fondo-modal {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: grid;
    place-items: center;
    background: var(--ks-03060d-a550);
  }

  .modal {
    width: min(400px, calc(100vw - 2rem));
    padding: 1rem 1.1rem 1.1rem;
    background: var(--glass-strong);
    border-top: 2px solid var(--ks-f4f1de);
  }

  .modal h2 {
    margin: 0.2rem 0 0.6rem;
    font-size: 1.05rem;
  }

  .modal p:not(.label) {
    margin: 0 0 0.5rem;
    font-size: 0.8rem;
    line-height: 1.5;
    color: var(--kt-d6e4f3);
  }

  .modal b {
    color: var(--ink);
  }

  .modal .construir {
    border-color: var(--ks-f4f1de-a450);
    background: var(--ks-f4f1de-a120);
    color: var(--kt-ffffff);
  }

  @media (max-width: 900px) {
    .catalogo {
      display: none;
    }
  }
</style>
