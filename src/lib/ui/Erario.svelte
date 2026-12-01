<script lang="ts">
  import { onMount } from 'svelte';
  import { sim } from '$lib/state/simulacion.svelte';
  import { tablero } from '$lib/state/tablero.svelte';
  import { añoCompleto, FEDERAL } from '$lib/domain/presupuesto';
  import { CAJA_CFE_MES, ENERGIA } from '$lib/domain/energia';
  import { km, mdp, personas } from './formato';
  import { añoDe } from '$lib/domain/calendario';
  import { DESABASTO, deerParkEstimado, delPais, MDP_POR_PIPA, nombrePuerta, REAL_COMBUSTIBLES, realDelAño, usdPorBarrilDeerPark } from '$lib/domain/combustibles';
  import { realCombustoleo } from '$lib/domain/combustoleo';
  import { OBRAS_VIA } from '$lib/domain/obrasVia';
  import { OBRAS_ENERGIA } from '$lib/domain/energia';
  import { AÑOS_AEROPUERTOS, nombreCorto, POLOS, SERIE_AEROPUERTOS } from '$lib/domain/sitios';
  import { EXPORTACIONES } from '$lib/domain/exportaciones';
  import { clavePolo } from '$lib/domain/realidad';
  import { DEMANDA_COMBUSTIBLES, PETROLEO, totalReal } from '$lib/domain/petroleo';

  /** The last year with a real figure: later years repeat it. */
  const ULTIMO_AÑO = FEDERAL.años[FEDERAL.años.length - 1].año;

  /**
   * The State's ledger, always in view as a bar along the top of the screen,
   * between the clock and the book: the money in the till and what comes
   * in each month, the jobs the player's works have made, and the way into the
   * catalog of works. Permanent jobs are the ones that last (companies in the
   * polos); jobs on site end with the work. Reads the clock so it moves as
   * works are paid and polos fill.
   */
  const cuenta = $derived.by(() => {
    sim.horas;
    const obras = [...sim.obras.values()];
    return {
      dinero: sim.dinero,
      permanentes: sim.empleosPermanentes,
      enObra: sim.empleosEnObra,
      enCurso: obras.filter((o) => o.fase === 'en-obra').length,
      detenidas: obras.filter((o) => o.fase === 'en-obra' && o.detenida).length,
      operando: obras.filter((o) => o.fase === 'operando').length,
      viasEnObra: [...sim.obrasVia.values()].filter((o) => o.fase === 'en-obra').length,
      viasDetenidas: [...sim.obrasVia.values()].filter((o) => o.fase === 'en-obra' && o.detenida).length,
      viasEnServicio: [...sim.obrasVia.values()].filter((o) => o.fase === 'en-servicio').length,
    };
  });

  /** In Realidad: the year's real rail budget and where the catalog's rail works really stand. */
  const real = $derived.by(() => {
    if (sim.modo !== 'realidad') return null;
    const a = añoCompleto(añoDe(sim.horas));
    const cuenta = { anunciadas: 0, enObra: 0, enOperacion: 0, kmObra: 0, kmOperacion: 0 };
    for (const o of OBRAS_VIA) {
      const e = sim.real.get(o.id)?.etapa;
      const largo = sim.medidas.get(o.id)?.km ?? 0;
      if (e === 'anunciada') cuenta.anunciadas++;
      else if (e === 'en-obra') (cuenta.enObra++, (cuenta.kmObra += largo));
      else if (e === 'en-operacion') (cuenta.enOperacion++, (cuenta.kmOperacion += largo));
    }
    const cfe = { enOperacion: 0, mwOperacion: 0, enObra: 0 };
    for (const o of OBRAS_ENERGIA) {
      const e = sim.real.get(o.id)?.etapa;
      if (e === 'en-operacion') (cfe.enOperacion++, (cfe.mwOperacion += o.mw));
      else if (e === 'en-obra') cfe.enObra++;
    }
    const polos = { declarados: 0, operando: 0 };
    for (const p of POLOS) {
      const e = sim.real.get(clavePolo(p.id))?.etapa;
      if (e === 'en-operacion') polos.operando++;
      else if (e === 'anunciada' || e === 'en-obra') polos.declarados++;
    }
    const serie = a.repetido ? 'sin dato aún: el último publicado' : a.serie === 'ejercido' ? 'ejercido' : a.serie === 'aprobado' ? 'aprobado' : 'proyecto';
    // Air cargo in the date's year (the series' last year is still running).
    const añoCarga = Math.min(Math.max(a.año, AÑOS_AEROPUERTOS[0]), AÑOS_AEROPUERTOS[AÑOS_AEROPUERTOS.length - 1]);
    const parcial = añoCarga === SERIE_AEROPUERTOS.parcial.año;
    const carga = { año: añoCarga, t: SERIE_AEROPUERTOS.totalPais[String(añoCarga)], parcial };
    // Rail exports that year (ATTRAPI), when the yearbook has it.
    const ferro = EXPORTACIONES.ferrocarril.exportacion[String(a.año)] ?? null;
    const ferroNacional = EXPORTACIONES.ferrocarril.nacional[String(a.año)] ?? null;
    // Crude the refineries really ran that year.
    const refino = totalReal(a.año);
    // Crude exported, and the fuels Pemex made and imported that year.
    const petroleo = realDelAño(a.año);
    return { ...cuenta, cfe, polos, carga, ferro, ferroNacional, refino, petroleo, año: a.año, federal: a.federal, serie };
  });

  /** What the State's trains charged and cost this game year (millions of pesos). */
  const trenesAño = $derived.by(() => {
    sim.horas;
    const año = añoDe(sim.horas);
    return { año, ...sim.cuentaTrenes(año) };
  });

  /** The crude your tankers took abroad this game year and the freight they charged (millions of pesos). */
  const crudoAño = $derived.by(() => {
    sim.horas;
    const año = añoDe(sim.horas);
    return { año, ...sim.cuentaCrudo(año) };
  });

  /** What the State's till has paid for emergency tanker trucks (millions of pesos). */
  const gastoPipas = $derived.by(() => {
    sim.horas;
    return Object.entries(sim.pipas).reduce((s, [e, p]) => s + p.mdp + sim.operacionPipas(e), 0);
  });

  /** This month's payment and the year it comes from, with the sources in words. */
  const llegada = $derived.by(() => {
    const m = sim.ultimaMensualidad;
    if (!m) return null;
    const a = añoCompleto(m.año);
    const serie = m.repetido
      ? `se repite el último dato, el de ${ULTIMO_AÑO}`
      : m.serie === 'ejercido'
        ? 'lo que se ejerció'
        : m.serie === 'aprobado'
          ? 'lo aprobado'
          : 'el proyecto de presupuesto';
    const detalle =
      `Presupuesto federal para ferrocarriles de ${m.año} (${serie}): ${mdp(a.federal)} al año.\n` +
      `Derecho de las concesionarias (${(a.tasa * 100).toLocaleString('es-MX')} % de sus ingresos): ${mdp(a.derecho)} al año.\n` +
      'Llega en doce partes, el día 1 de cada mes; lo que no se gasta se acumula.';
    return { total: m.total, año: m.año, detalle };
  });

  /** The infrastructure till (rail works and polos): what it holds, what reaches it and what came in and out of it this year. */
  const detalleInfra = $derived(
    `Infraestructura: ${mdp(cuenta.dinero)} de pesos (M: millones). Paga las vías y la urbanización de los polos.` +
        (llegada ? String.fromCharCode(10) + llegada.detalle : '') +
        (gastoPipas > 0 ? `${String.fromCharCode(10)}Pipas de emergencia por el desabasto: ${mdp(gastoPipas)} pagados de esta caja, entre comprarlas y operarlas.` : '') +
        (trenesAño.km > 0
          ? `${String.fromCharCode(10)}Tus trenes en ${trenesAño.año}: cobraron ${mdp(trenesAño.ingreso)} y costaron ${mdp(trenesAño.costo + trenesAño.paso)} ` +
            `(${mdp(trenesAño.costo)} de operación y ${mdp(trenesAño.paso)} de derecho de paso en vía privada): ` +
            `${trenesAño.ingreso >= trenesAño.costo + trenesAño.paso ? 'ganaron' : 'perdieron'} ${mdp(Math.abs(trenesAño.ingreso - trenesAño.costo - trenesAño.paso))}, ` +
            `con ${Math.round(trenesAño.tkm / trenesAño.km).toLocaleString('es-MX')} toneladas a bordo en promedio.`
          : '') +
        (crudoAño.barriles > 0
          ? `${String.fromCharCode(10)}Tus buques tanque en ${crudoAño.año}: llevaron ` +
            (crudoAño.barriles < 1e6
              ? `${Math.round(crudoAño.barriles / 1000).toLocaleString('es-MX')} mil barriles`
              : `${(crudoAño.barriles / 1e6).toLocaleString('es-MX', { maximumFractionDigits: 1 })} millones de barriles`) +
            ` de crudo de exportación y cobraron ${mdp(crudoAño.mdp)} de flete.`
          : '')
  );

  /**
   * The country's electricity: its reserve margin at the tighter of the two peaks (the regions
   * summed: capacity over demand), and how many regions are short (critical: under the operating
   * minimum, their polos don't fill) or tight (under the planning reserve). Region by region in the title.
   */
  const electricidad = $derived.by(() => {
    const rs = sim.energia;
    if (!rs.length) return null;
    const demanda = rs.reduce((x, r) => x + r.demanda, 0);
    const margen = Math.min(
      ...(['tarde', 'noche'] as const).map((e) => ((rs.reduce((x, r) => x + r.capacidad[e], 0) - demanda) / demanda) * 100)
    );
    const criticas = rs.filter((r) => r.nivel === 'critico');
    const justas = rs.filter((r) => r.nivel === 'justo');
    const NIVEL = { holgado: 'holgada', justo: 'justa', critico: 'crítica' } as const;
    const detalle =
      `Electricidad: margen de reserva del país, ${margen.toFixed(1)} % en el pico más apretado (la tarde o la noche), con ` +
      `${Math.round(demanda).toLocaleString('es-MX')} MW de demanda. Una región crítica está debajo del mínimo para operar: sus polos no ` +
      'se llenan. Clic para ver la capa de energía.\n\n' +
      [...rs]
        .sort((a, b) => a.margenMinimo - b.margenMinimo)
        .map((r) => `${r.region.nombre}: ${r.margen.tarde.toFixed(1)} % en la tarde y ${r.margen.noche.toFixed(1)} % en la noche (${NIVEL[r.nivel]})`)
        .join('\n');
    const regiones = [...rs]
      .sort((a, b) => a.margenMinimo - b.margenMinimo)
      .map((r) => ({ nombre: r.region.nombre, tarde: r.margen.tarde, noche: r.margen.noche, nivel: r.nivel, texto: NIVEL[r.nivel] }));
    return { margen, demanda, criticas: criticas.length, justas: justas.length, detalle, regiones };
  });

  /** The electricity panel: it drops under its cell while the cursor is on it (it replaces the plain tooltip). */
  type CualPanel = 'elec' | 'carga' | 'refino';
  let panel = $state<{ cual: CualPanel; left: number } | null>(null);
  /** A cell's panel drops under it while the cursor (or focus) is on it: it replaces the plain tooltip. */
  const mostrar = (cual: CualPanel) => (e: Event) => {
    const celda = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const linea = (e.currentTarget as HTMLElement).closest('.linea')?.getBoundingClientRect();
    // Under the cell, but never past the bar's right end (the panel is 21rem wide).
    const ancho = 21 * parseFloat(getComputedStyle(document.documentElement).fontSize);
    panel = { cual, left: linea ? Math.max(0, Math.min(celda.left - linea.left, linea.width - ancho)) : 0 };
  };
  const ocultar = () => (panel = null);
  /** The hover handlers of a cell with a panel. */
  const conPanel = (cual: CualPanel) => ({ onmouseenter: mostrar(cual), onmouseleave: ocultar, onfocus: mostrar(cual), onblur: ocultar });

  type FilaPanel = { k: string; v: string; clase?: string; sub?: boolean };
  type SeccionPanel = { titulo: string; filas: FilaPanel[] };

  /** The cargo panel: what your trains and ships carried this year and in all, and where the exports left. */
  const panelCarga = $derived.by((): SeccionPanel[] => {
    sim.horas;
    const año = String(exportado.año);
    const t = (n: number) => `${personas(n)} t`;
    const it = sim.importacionTren;
    const salidas = Object.entries(sim.exportacion.porSalida)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([k, n]) => ({ k: nombreCorto(k), v: t(n), sub: true }));
    const c = sim.comercio;
    return [
      {
        titulo: `Tus trenes · ${año}`,
        filas: [
          { k: 'Exportado', v: t(exportado.t), clase: 'export' },
          { k: 'Carga nacional', v: t(nacional.t) },
          { k: 'Toneladas-km nacionales', v: `${personas(nacional.tkm / 1e6)} millones`, sub: true },
          { k: 'Importado, tierra adentro', v: t(it.porAño[año] ?? 0) },
        ],
      },
      { titulo: 'Tus trenes · desde el inicio', filas: [{ k: 'Exportado', v: t(exportado.total), clase: 'export' }, { k: 'Carga nacional', v: t(nacional.total) }] },
      ...(salidas.length ? [{ titulo: 'Por dónde salió lo exportado', filas: salidas }] : []),
      {
        titulo: `Tus barcos · ${año}`,
        filas: [
          { k: 'Exportado', v: t(mar.exp), clase: 'mar' },
          { k: 'Importado', v: t(mar.imp), clase: 'mar' },
          { k: 'Desde el inicio', v: `${personas(c.exportado.total)} t y ${personas(c.importado.total)} t`, sub: true },
        ],
      },
    ];
  });

  /** The refining panel: the refineries, the fuels the states got this year, fuel oil and crude. */
  const panelRefino = $derived.by((): SeccionPanel[] => {
    sim.horas;
    const r = sim.refinacion;
    if (!r) return [];
    const año = añoDe(sim.horas);
    const c = sim.cuentaCombustibles(año);
    const dias = sim.diasContados(año);
    const b = (barriles: number) => `${mil(barriles / dias / 1000)} mil b/d`;
    const pipas = Object.values(sim.pipas).reduce((x, p) => ({ n: x.n + p.n, mdp: x.mdp + p.mdp }), { n: 0, mdp: 0 });
    const puertas = Object.entries(sim.importadoPorPuerta(año))
      .filter(([, x]) => x / dias / 1000 >= 0.5)
      .sort((x, y) => y[1] - x[1])
      .slice(0, 5)
      .map(([k, x]) => ({ k: nombrePuerta(k), v: b(x), sub: true }));
    const k = sim.cuentaCombustoleo(año);
    const dco = sim.diasContadosCo(año);
    const bco = (x: number) => `${mil(x / dco / 1000)} mil b/d`;
    const secciones: SeccionPanel[] = [
      {
        titulo: 'Refinerías · hoy',
        filas: [
          { k: 'Crudo que procesan en México', v: `${mil(r.proceso)} mil b/d` },
          ...(r.procesoDeerPark > 0 ? [{ k: 'Y en Deer Park', v: `${mil(r.procesoDeerPark)} mil b/d`, sub: true }] : []),
          { k: 'Gasolina, diésel y turbosina', v: `${mil(r.combustibles)} mil b/d` },
          { k: 'Del consumo del país', v: `${Math.round(r.autosuficiencia * 100)} %`, sub: true },
        ],
      },
      {
        titulo: `Combustibles en ${año} · por día`,
        filas: [
          { k: 'Lo que usa el país', v: b(c.consumo) },
          { k: 'Llega del país', v: `${Math.round(delPais(c) * 100)} %`, clase: 'combustible' },
          { k: 'por ducto', v: b(c.ducto), sub: true },
          { k: 'en tus trenes', v: b(c.tren), sub: true },
          { k: 'en tus buques tanque', v: b(c.barco), sub: true },
          { k: 'en los que renta Pemex', v: b(c.rentados), sub: true },
          { k: 'Importado', v: b(c.importado) },
          ...puertas,
          ...(c.faltante / dias / 1000 >= 0.5 ? [{ k: 'Faltó', v: b(c.faltante), clase: 'alerta' }] : []),
          ...(pipas.n > 0 ? [{ k: 'Pipas de emergencia', v: `${mil(pipas.n)} (${mil(pipas.mdp)} millones)` }] : []),
        ],
      },
    ];
    if (k.producido > 0)
      secciones.push({
        titulo: 'Combustóleo · por día',
        filas: [
          { k: 'Lo hacen las refinerías', v: bco(k.producido) },
          { k: 'Lo queman las centrales', v: bco(k.quemado) },
          { k: 'del país', v: `${k.quemado > 0 ? Math.round(((k.quemado - k.importado) / k.quemado) * 100) : 0} %`, sub: true },
          { k: 'Se exporta', v: bco(k.exportado) },
          ...(k.faltante / dco >= 500 ? [{ k: 'Les faltó a las centrales', v: bco(k.faltante), clase: 'alerta' }] : []),
        ],
      });
    secciones.push({
      titulo: 'Crudo · por día',
      filas: [
        { k: 'Lo que produce Pemex', v: `${mil(sim.crudo.produccion)} mil b/d` },
        { k: 'Se exporta (no lo refina el país)', v: `${mil(sim.crudoExportado)} mil b/d` },
      ],
    });
    // Pemex Fertilizantes: what its plants make with the ones brought back.
    const fe = sim.fertilizantes;
    if (fe) {
      const t = (n: number) => (n > 0 ? `${mil(n)} mil t` : 'parada');
      secciones.push({
        titulo: 'Fertilizantes · al año',
        filas: [
          { k: 'Amoniaco (Cosoleacaque)', v: t(fe.amoniaco) },
          ...(fe.gasMMpcd > 0 ? [{ k: 'con gas', v: `${fe.gasMMpcd.toLocaleString('es-MX', { maximumFractionDigits: 1 })} MMpcd`, sub: true }] : []),
          { k: 'Urea (Pro-Agroindustria)', v: t(fe.urea) },
          ...(fe.ureaPosible > fe.urea + 0.5 ? [{ k: 'Le falta amoniaco', v: `podría ${mil(fe.ureaPosible)} mil t`, clase: 'alerta' }] : []),
          { k: 'Fosfatados (Fertinal)', v: t(fe.fosfatados) },
        ],
      });
    }
    return secciones;
  });

  /** The train cargo cell: shows your trains and the track (and hides them again). */
  function verCarga() {
    const ambas = tablero.capas.trenes && tablero.capas.vias;
    for (const c of ['trenes', 'vias'] as const) if (tablero.capas[c] === ambas) tablero.alternar(c);
  }

  /** Refinación's cell: shows the refineries and the fuel layer; if both are on, hides them. */
  function verRefinacion() {
    const ambas = tablero.capas.refinerias && tablero.capas.combustibles;
    for (const c of ['refinerias', 'combustibles'] as const) if (tablero.capas[c] === ambas) tablero.alternar(c);
  }

  /** Presupuesto: the four tills of the State together, and what reaches them a month. */
  const sumaCajas = $derived(cuenta.dinero + sim.dineroCfe + sim.dineroPemex + sim.dineroPuertos);
  const sumaMes = $derived((llegada?.total ?? 0) + CAJA_CFE_MES + sim.cajaPemexMes + sim.cajaPuertosMes);

  /** "+988/mes", "+15.5 mil/mes": a monthly payment, short (millions of pesos, like the till; the tooltip says so). */
  const alMes = (n: number) =>
    `+${n >= 1000 ? (n / 1000).toLocaleString('es-MX', { maximumFractionDigits: 1 }) + ' mil' : Math.round(n).toLocaleString('es-MX')}/mes`;

  const detalleCfe =
    `La CFE paga sus centrales con recursos propios, no con el presupuesto federal: ${mdp(ENERGIA.cajaCfeMdpAño)} al año ` +
    '(Programa de Desarrollo CFE 2026–2030, proyectos propios de generación). Solo las centrales de la CFE se pagan de aquí.';

  const detallePuertos =
    'Caja de los puertos: de ella se pagan sus obras de ampliación. Le llega la parte de sus ingresos que las ASIPONA ponen en obra (26.4 %, Cuenta Pública) y lo que pagan los contratos de sus terminales. Se juega entrando a cada puerto.';
  const detallePemex =
    'Pemex paga sus refinerías con lo que el Gobierno Federal le transfiere para refinación: 6.1 mil millones al mes de 2019 a 2024 ' +
    '(391 mil millones de enero de 2019 a abril de 2024) y 2.2 mil millones desde 2025 (Plan de Trabajo 2025–2030). Solo las obras de Pemex se pagan de aquí.';

  /** What Deer Park, once Pemex's, left in its till this game year. */
  const deerParkCaja = $derived.by(() => {
    sim.horas;
    if (sim.modo !== 'juego' || !sim.deerParkPropia) return '';
    const año = añoDe(sim.horas);
    const m = sim.deerParkAño(año);
    const usd = usdPorBarrilDeerPark(año);
    return (
      `${String.fromCharCode(10)}Deer Park en ${año}: ${m >= 0 ? 'dejó' : 'costó'} ${mdp(Math.abs(m))} a esta caja, ${Math.abs(usd).toLocaleString('es-MX')} dólares ` +
      `${usd >= 0 ? 'de ganancia' : 'de pérdida'} por barril de combustible que hace${deerParkEstimado(año) ? ' (estimación del juego: la mediana de 2022 a 2025)' : ''}.`
    );
  });

  /** Millions of pesos, short for the two-till cell: "2.20 mil M", "850 M". */
  const corto = (n: number) =>
    Math.abs(n) >= 1000
      ? `${(n / 1000).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} mil M`
      : `${Math.round(n).toLocaleString('es-MX')} M`;

  const enObraCfe = $derived.by(() => {
    sim.horas;
    return [...sim.obrasEnergia.values(), ...sim.obrasPemex.values()].filter((o) => o.fase === 'en-obra').length;
  });
  const hechasCfe = $derived([...sim.obrasEnergia.values(), ...sim.obrasPemex.values()].filter((o) => o.fase === 'en-servicio').length);

  /** What Pemex's refineries run and make in the game, for the bar. */
  const refino = $derived.by(() => {
    const r = sim.refinacion;
    if (!r) return null;
    const pct = Math.round(r.autosuficiencia * 100);
    const deerPark = r.procesoDeerPark > 0 ? `, más ${Math.round(r.procesoDeerPark)} en Deer Park` : '';
    return {
      proceso: Math.round(r.proceso),
      pct,
      detalle:
        `Crudo que procesan las refinerías de Pemex en México: ${Math.round(r.proceso)} mil barriles diarios${deerPark}.\n` +
        `Hacen ${Math.round(r.combustibles)} mil barriles diarios de gasolina, diésel y turbosina: el ${pct} % de los ` +
        `${DEMANDA_COMBUSTIBLES.toLocaleString('es-MX')} mil que el país usaba en diciembre de 2018. ` +
        'Lo que llega a los estados depende de los ductos, los trenes y los buques tanque (celda Combustibles).',
    };
  });

  const mil = (n: number) => Math.round(n).toLocaleString('es-MX');

  /** In Realidad, the year's oil in words: crude run, fuels made and imported, crude exported. */
  const realPetroleo = $derived.by(() => {
    if (!real) return '';
    const p = real.petroleo;
    const refino = real.refino ? `${real.año}: las refinerías procesaron ${mil(real.refino.mbd)} mil barriles diarios de crudo.\n` : '';
    const comb =
      p?.hecho != null && p.importado != null
        ? `Pemex produjo ${mil(p.hecho)} mil barriles diarios de gasolina, diésel y turbosina e importó ${mil(p.importado)} mil: ` +
          `hizo aquí el ${Math.round((p.hecho / (p.hecho + p.importado)) * 100)} %.\n`
        : '';
    const crudo = p?.exportado != null ? `Exportó ${mil(p.exportado)} mil barriles diarios de crudo, de ${mil(p.crudo ?? 0)} que produjo.\n` : '';
    const parcial = p?.parcial ? `${real.año}: ${p.parcial}.\n` : '';
    const rc = realCombustoleo(real.año);
    const combustoleo = rc ? `Combustóleo: hizo ${mil(rc.produccion)} mil barriles diarios, importó ${mil(rc.importacion)} mil y exportó ${mil(rc.exportacion)} mil.\n` : '';
    return `${refino}${comb}${crudo}${combustoleo}${parcial}\n${PETROLEO.totales.dato}\n${REAL_COMBUSTIBLES.combustibles.dato}`;
  });

  /**
   * Fuel this game year (`combustibles.ts`): the share of what the country
   * used that came from its own refineries, how it came, and what was
   * imported (Mbd, the year's average so far); and the crude exported now.
   */
  const combustible = $derived.by(() => {
    sim.horas;
    const r = sim.refinacion;
    if (!r) return null;
    const año = añoDe(sim.horas);
    const c = sim.cuentaCombustibles(año);
    const dias = sim.diasContados(año);
    const mbd = (barriles: number) => barriles / dias / 1000;
    const pct = Math.round(delPais(c) * 100);
    const sinSalida = sim.sinSalida(año);
    const crudo = sim.crudoExportado;
    const pipas = Object.values(sim.pipas).reduce((s, p) => ({ n: s.n + p.n, mdp: s.mdp + p.mdp }), { n: 0, mdp: 0 });
    const puertas = Object.entries(sim.importadoPorPuerta(año))
      .filter(([, b]) => mbd(b) >= 0.5)
      .sort((x, y) => y[1] - x[1])
      .map(([k, b]) => `${nombrePuerta(k)} ${mil(mbd(b))}`)
      .join(', ');
    return {
      año,
      pct,
      importado: mbd(c.importado),
      crudo,
      detalle:
        `En ${año}, en promedio por día: el país usa ${mil(mbd(c.consumo))} mil barriles de gasolina, diésel y turbosina. ` +
        `Del país llega el ${pct} %: ${mil(mbd(c.ducto))} mil por ducto, ${mil(mbd(c.tren))} mil en tus trenes, ${mil(mbd(c.barco))} mil en tus buques tanque ` +
        `y ${mil(mbd(c.rentados))} mil en los que renta Pemex.\n` +
        `Se importan ${mil(mbd(c.importado))} mil${puertas ? `: ${puertas}` : ''}.` +
        (mbd(c.faltante) >= 0.5
          ? `\nFaltaron ${mil(mbd(c.faltante))} mil: no les llegó el cabotaje a los puertos que no alcanzan a importar. ` +
            `Donde falta, la carga baja en la misma proporción y los polos no reciben empresas; a los ${DESABASTO.diasParaPipas} días seguidos el Estado compra pipas.`
          : '') +
        (pipas.n > 0
          ? `\nEl Estado tiene ${mil(pipas.n)} pipas de emergencia (${mil(pipas.mdp)} millones de pesos, a ${MDP_POR_PIPA.toLocaleString('es-MX', { maximumFractionDigits: 1 })} cada una)` +
            `${c.pipas > 0 ? `: este año llevaron ${mil(mbd(c.pipas))} mil, importado, y operarlas costó ${mil(sim.operacionPipasDelAño(año))} millones` : ''}.`
          : '') +
        (sinSalida > 0 ? `\nLas refinerías se quedaron sin salida para ${mil(sinSalida / 1000)} mil barriles: su patio se llenó.` : ''),
      detalleCombustoleo: (() => {
        const k = sim.cuentaCombustoleo(año);
        const d = sim.diasContadosCo(año);
        const m = (b: number) => mil(b / d / 1000);
        if (k.producido <= 0) return '';
        const delPaisCo = k.quemado > 0 ? Math.round(((k.quemado - k.importado) / k.quemado) * 100) : 0;
        return (
          `Combustóleo: las refinerías hacen ${m(k.producido)} mil barriles diarios. Las centrales de la CFE queman ${m(k.quemado)} mil (del país, el ${delPaisCo} %): ` +
          `${m(k.ducto)} por ducto, ${m(k.rentados)} en los buques que renta Pemex, ${m(k.privados)} en los trenes de Ferromex y CPKC, ` +
          `y lo que les llevaron tus trenes (${m(k.tren)}) y buques tanque (${m(k.barco)})` +
          (k.importado / d >= 500 ? `; se importan ${m(k.importado)} mil` : '') +
          `. Se exportan ${m(k.exportado)} mil.` +
          (k.faltante / d >= 500 ? `\nA sus centrales les faltaron ${m(k.faltante)} mil: dan menos MW.` : '')
        );
      })(),
      detalleCrudo:
        `Crudo exportado: lo que Pemex produce (${mil(sim.crudo.produccion)} mil barriles diarios: sus campos en tierra al ritmo real y sus complejos del Golfo según cómo los abastecen tus barcos) ` +
        'y no procesan las refinerías del país. Se lo llevan los barcos de los compradores, por Dos Bocas, Cayo Arcas, Coatzacoalcos y Salina Cruz.',
    };
  });

  /** What the player's trains have exported this game year, and in all. */
  const exportado = $derived.by(() => {
    sim.horas;
    const año = añoDe(sim.horas);
    return { año, t: sim.exportacion.porAño[String(año)] ?? 0, total: sim.exportacion.total };
  });
  /** What the player's ships exported and imported this game year, and the imports the trains took inland. */
  const mar = $derived.by(() => {
    sim.horas;
    const año = String(añoDe(sim.horas));
    const c = sim.comercio;
    const it = sim.importacionTren;
    return {
      exp: c.exportado.porAño[año] ?? 0,
      imp: c.importado.porAño[año] ?? 0,
      detalle:
        `Tus portacontenedores, graneleros y ro-ro: exportado es lo que llevaron de los puertos a una salida al mundo; importado, lo que trajeron de ella a los puertos que lo piden. ` +
        `En total, ${personas(c.exportado.total)} t exportadas y ${personas(c.importado.total)} t importadas.\n` +
        `Tus trenes llevaron tierra adentro ${personas(it.porAño[año] ?? 0)} t importadas este año (${personas((it.tkmPorAño[año] ?? 0) / 1e6)} millones de toneladas-km).`,
    };
  });
  /** Tonnes, short enough for the bar as they grow: "9,790", "262 mil", "2.6 M". */
  const toneladas = (n: number) =>
    n < 1e5 ? personas(n) : n < 1e6 ? `${Math.round(n / 1e3).toLocaleString('es-MX')} mil` : `${(n / 1e6).toLocaleString('es-MX', { maximumFractionDigits: 1 })} M`;

  /** The domestic cargo the player's trains delivered this game year: tonnes and tonne-km. */
  const nacional = $derived.by(() => {
    sim.horas;
    const año = String(añoDe(sim.horas));
    return { t: sim.cargaNacional.porAño[año] ?? 0, tkm: sim.cargaNacional.tkmPorAño[año] ?? 0, total: sim.cargaNacional.total };
  });

  const obrasEnCurso = $derived(cuenta.enCurso + cuenta.viasEnObra + enObraCfe);
  const obrasDetenidas = $derived(cuenta.detenidas + cuenta.viasDetenidas);
  const obrasHechas = $derived(cuenta.operando + cuenta.viasEnServicio + hechasCfe);

  /**
   * How much the bar says, richest first: everything; without the ships' cell
   * (its figures stay in the exports' title); with the works' counts in their
   * title and without the air cargo; without the jobs; and, for a 1,280 px
   * window, with its labels abbreviated (`justo`). It says the most
   * that fits. Hidden copies of the bar, one per level, give each level's
   * width, so a figure that grows or another window size needs no breakpoint.
   */
  const NIVELES = ['todo', 'sin-mar', 'corto', 'minimo', 'minimo justo'] as const;

  /** The four tills (Infraestructura, CFE, Pemex, ports) drop down under Presupuesto from its arrow. */
  let cajasAbiertas = $state(false);
  let cajasEl = $state<HTMLElement>();
  $effect(() => {
    if (!cajasAbiertas) return;
    // A click on the map or Escape folds them back; using any other control (the clock's speeds,
    // the layers, the rosters…) leaves them open (the user's choice).
    const fuera = (e: PointerEvent) => {
      const t = e.target as Element;
      if (cajasEl?.contains(t) || t.closest?.('.panel, button, input, label, a')) return;
      cajasAbiertas = false;
    };
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && (cajasAbiertas = false);
    window.addEventListener('pointerdown', fuera, true);
    window.addEventListener('keydown', tecla);
    return () => {
      window.removeEventListener('pointerdown', fuera, true);
      window.removeEventListener('keydown', tecla);
    };
  });
  let nivel = $state<(typeof NIVELES)[number]>('todo');
  let barra: HTMLElement;
  const copias: HTMLElement[] = [];

  onMount(() => {
    const elegir = () => {
      const libre = barra.getBoundingClientRect().width;
      const i = copias.findIndex((c) => c.getBoundingClientRect().width <= libre);
      nivel = NIVELES[i === -1 ? NIVELES.length - 1 : i];
    };
    // The bar changes with the window; the copies with the figures and the mode (Juego or Realidad).
    const observador = new ResizeObserver(elegir);
    observador.observe(barra);
    for (const c of copias) observador.observe(c);
    return () => observador.disconnect();
  });
</script>

<!-- A panel's sections: a small title, then rows of label and figure (a sub-row indented). -->
{#snippet secciones(lista: { titulo: string; filas: { k: string; v: string; clase?: string; sub?: boolean }[] }[])}
  {#each lista as sec (sec.titulo)}
    <p class="sec-titulo">{sec.titulo}</p>
    <dl class="sec">
      {#each sec.filas as f, i (f.k + i)}
        <div class:sub={f.sub}><dt>{f.k}</dt><dd class="mono {f.clase ?? ''}">{f.v}</dd></div>
      {/each}
    </dl>
  {/each}
{/snippet}

{#snippet celdas()}
  {#if real}
    <div class="celda caja" title={`Presupuesto federal para ferrocarriles de ese año: ${mdp(real.federal)} de pesos (Cuenta Pública y Presupuesto de Egresos): subfunción de transporte por ferrocarril, Tren Maya y Ferrocarril del Istmo.`}>
      <span class="label">Trenes {real.año}<span class="l2"> · {real.serie}</span></span>
      <span class="valor"><b class="mono">{corto(real.federal)}</b></span>
    </div>
    <div class="celda doble" title={`Vías del catálogo en su etapa real. Además, ${real.anunciadas} vías anunciadas sin obra.`}>
      <span class="label">Vías<span class="l2"> operando</span></span>
      <span class="valor"><b class="mono">{real.enOperacion}</b> · <b class="mono">{km(real.kmOperacion)}</b></span>
      <span class="label">En construcción</span>
      <span class="valor"><b class="mono">{real.enObra}</b> · <b class="mono">{km(real.kmObra)}</b></span>
    </div>
    <div class="celda doble" title={`Centrales de la CFE del catálogo en su etapa real: ${real.cfe.enOperacion} en operación, ${real.cfe.enObra} en construcción. Polos del Bienestar con declaratoria en el DOF, y los que ya operan.`}>
      <span class="label cfe"><span class="l2">Centrales </span>CFE</span>
      <span class="valor"><b class="mono">{personas(real.cfe.mwOperacion)}</b> MW <span class="dim l1">· {real.cfe.enObra} en construcción</span></span>
      <span class="label">Polos</span>
      <span class="valor"><b class="mono">{real.polos.operando}</b> de {real.polos.operando + real.polos.declarados}<span class="l2"> operando</span></span>
    </div>
    <div class="celda opcional" class:doble={real.ferro !== null && real.ferroNacional !== null} title="Millones de toneladas que llevó el tren ese año: las que salieron del país por fronteras y puertos, y la carga nacional (ATTRAPI)">
      {#if real.ferro !== null && real.ferroNacional !== null}
        <span class="label export">Tren · exportado</span>
        <span class="valor"><b class="mono">{real.ferro.toLocaleString('es-MX')}</b> Mt</span>
        <span class="label">Tren · nacional</span>
        <span class="valor"><b class="mono">{real.ferroNacional.toLocaleString('es-MX')}</b> Mt</span>
      {:else}
        <span class="label export">Carga por tren {real.año}</span>
        <span class="valor dim">sin dato aún</span>
      {/if}
    </div>
    <!-- Crude run that year, and the share of the gasoline, diesel and jet fuel Pemex sold that it made (imports and crude exports: in the title). -->
    <div class="celda doble" title={realPetroleo}>
      <span class="label pemex"><span class="l2">Refinación</span><span class="c2">Refino</span> {real.año}{real.refino?.parcial ? '*' : ''}</span>
      <span class="valor">{#if real.refino}<b class="mono">{mil(real.refino.mbd)}</b> mil b/d{:else}<span class="dim">sin dato aún</span>{/if}</span>
      <span class="label combustible"><span class="l2">Combustibles</span><span class="c2">Combust.</span>{real.petroleo?.parcial ? '*' : ''}</span>
      <span class="valor">
        {#if real.petroleo?.hecho != null && real.petroleo.importado != null}
          <b class="mono">{Math.round((real.petroleo.hecho / (real.petroleo.hecho + real.petroleo.importado)) * 100)} %</b><span class="l1"> hechos aquí</span>
        {:else}
          <span class="dim">sin dato aún</span>
        {/if}
      </span>
    </div>
    <div class="celda opcional ancha" title={`Carga aérea de todo el país (AFAC)${real.carga.parcial ? ', de enero a septiembre' : ''}.`}>
      <span class="label aereo">Carga aérea {real.carga.año}{real.carga.parcial ? '*' : ''}</span>
      <span class="valor"><b class="mono">{toneladas(real.carga.t)}</b> t</span>
    </div>
    <button
      class="celda obras-via"
      class:abierto={tablero.catalogo}
      title="Catálogo de obras, en su etapa real"
      onclick={() => (tablero.catalogo ? tablero.cerrarCatalogo() : tablero.abrirCatalogo())}
    >
      <span class="label">Obras</span>
      <span class="valor ir"><span class="conteo">Ver todas</span> {tablero.catalogo ? '×' : '→'}</span>
    </button>
  {:else}
    <div
      class="celda caja"
      title={`Presupuesto: la suma de las cuatro cajas del Estado, ${mdp(sumaCajas)} de pesos (M: millones), y lo que les llega al mes. ` +
        'Cada caja paga sus propias obras: Infraestructura, las vías y los polos; la CFE, sus centrales y gasoductos; Pemex, sus refinerías; ' +
        'y los puertos, sus ampliaciones. La flecha las despliega.'}
    >
      <span class="cabeza">
        <span class="label">Presupuesto</span>
        <!-- The four tills drop down from here. -->
        <button
          class="desplegar"
          aria-expanded={cajasAbiertas}
          aria-label={cajasAbiertas ? 'Ocultar las cuatro cajas' : 'Ver las cuatro cajas: Infraestructura, CFE, Pemex y Puertos'}
          title={cajasAbiertas ? 'Ocultar las cuatro cajas' : 'Ver las cuatro cajas: Infraestructura, CFE, Pemex y Puertos'}
          onclick={() => (cajasAbiertas = !cajasAbiertas)}
        >
          <svg viewBox="0 0 12 12" width="9" height="9" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" /></svg>
        </button>
      </span>
      <span class="valor">
        <b class="mono" class:agotado={sumaCajas < 1}>{corto(sumaCajas)}</b>
        <span class="mes">{alMes(sumaMes)}</span>
      </span>
    </div>
    <div class="celda doble opcional" title="Permanentes: los que dan las empresas de los polos que operan. En construcción: los que trabajan en las obras del Estado mientras duran.">
      <span class="label">Empleos fijos</span>
      <span class="valor"><b class="mono">{personas(cuenta.permanentes)}</b></span>
      <span class="label">En construcción</span>
      <span class="valor"><b class="mono">{personas(cuenta.enObra)}</b></span>
    </div>
    <!-- What your trains carried; a click shows them and the track on the map (and hides them again). -->
    <button
      class="celda doble capa-boton"
      class:abierto={tablero.capas.trenes && tablero.capas.vias}
      aria-label="Exportado y carga nacional de tus trenes. Clic para ver tus trenes y las vías."
      onclick={verCarga}
      {...conPanel('carga')}
    >
      <span class="label export"><span class="l2">Exportado</span><span class="c2">Exp.</span> {exportado.año}</span>
      <span class="valor"><b class="mono export">{toneladas(exportado.t)}</b> t</span>
      <span class="label"><span class="l2">Carga nacional</span><span class="c2">Nacional</span></span>
      <span class="valor"><b class="mono">{toneladas(nacional.t)}</b> t</span>
    </button>
    <div class="celda doble opcional mar-celda" title={mar.detalle}>
      <span class="label mar">Barcos · exportado</span>
      <span class="valor"><b class="mono">{toneladas(mar.exp)}</b> t</span>
      <span class="label mar">Importado</span>
      <span class="valor"><b class="mono">{toneladas(mar.imp)}</b> t</span>
    </div>
    {#if refino && combustible}
      <!-- Crude run, and the share of the fuel the states got this year that came from the country (the rest, imported: in the title). -->
      <!-- A click shows what goes with it on the map: the refineries and the fuel layer (and hides them again). -->
      <button
        class="celda doble capa-boton"
        class:abierto={tablero.capas.refinerias && tablero.capas.combustibles}
        aria-label="Refinación y combustibles. Clic para ver las refinerías y la capa de combustibles."
        onclick={verRefinacion}
        {...conPanel('refino')}
      >
        <span class="label pemex"><span class="l2">Refinación</span><span class="c2">Refino</span></span>
        <span class="valor"><b class="mono">{refino.proceso}</b> mil b/d</span>
        <span class="label combustible"><span class="l2">Combustibles</span><span class="c2">Combust.</span></span>
        <span class="valor"><b class="mono">{combustible.pct} %</b><span class="l2"> del país</span></span>
      </button>
    {/if}
    {#if electricidad}
      <!-- The country's electricity: its margin, and the regions short of it. A click shows the energy layer. -->
      <button
        class="celda doble electricidad capa-boton"
        class:abierto={tablero.capas.energia}
        aria-label={electricidad.detalle}
        onclick={() => tablero.alternar('energia')}
        {...conPanel('elec')}
      >
        <span class="label energia"><span class="l2">Electricidad</span><span class="c2">Electr.</span></span>
        <span class="valor"><b class="mono" class:agotado={electricidad.margen < 6}>{electricidad.margen.toFixed(1)} %</b><span class="l2"> de margen</span></span>
        <span class="label"><span class="l2">Regiones</span><span class="c2">Reg.</span></span>
        <span class="valor">
          {#if electricidad.criticas || electricidad.justas}
            {#if electricidad.criticas}<b class="mono critica">{electricidad.criticas}</b> crít.{/if}{#if electricidad.criticas && electricidad.justas}{' · '}{/if}{#if electricidad.justas}<b class="mono justa">{electricidad.justas}</b> justa{electricidad.justas > 1 ? 's' : ''}{/if}
          {:else}
            <span class="holgada">todas holgadas</span>
          {/if}
        </span>
      </button>
    {/if}
    <!-- The State's works and the way into their catalog, in one cell. -->
    <button
      class="celda obras-via"
      class:abierto={tablero.catalogo}
      title={`Catálogo de obras del Estado: ${obrasEnCurso} en construcción${obrasDetenidas ? ` (${obrasDetenidas} detenida${obrasDetenidas > 1 ? 's' : ''})` : ''}, ${obrasHechas} hechas`}
      onclick={() => (tablero.catalogo ? tablero.cerrarCatalogo() : tablero.abrirCatalogo())}
    >
      <span class="label"><span class="largo">Obras del Estado</span><span class="solo-angosto">Obras</span></span>
      <span class="valor">
        <!-- With less room the counts go to the title and the label shortens; a stopped work still shows. -->
        <span class="conteo">
          {obrasEnCurso} en construcción{#if obrasDetenidas}<span class="alerta">&nbsp;({obrasDetenidas} detenida{obrasDetenidas > 1 ? 's' : ''})</span>{/if}
          · {obrasHechas} hechas
        </span>
        {#if obrasDetenidas}<span class="alerta solo-angosto">{obrasDetenidas} detenida{obrasDetenidas > 1 ? 's' : ''}</span>{/if}
        <span class="ir">{tablero.catalogo ? '×' : '→'}</span>
      </span>
    </button>
  {/if}
{/snippet}

<div class="linea">
  <div class="erario panel {nivel}" bind:this={barra}>
    {@render celdas()}
  </div>
  {#if panel?.cual === 'carga' && !real}
    <div class="elec panel" style:left="{panel.left}px" role="tooltip">
      <p class="elec-titulo export">Carga · tus trenes y barcos</p>
      {@render secciones(panelCarga)}
      <p class="elec-nota">
        <b class="export">Exportado</b>: lo que tus trenes llevaron a una salida del país (aduana fronteriza, puerto o aeropuerto).
        <b>Nacional</b>: lo que entregaron de una parada a la siguiente. Clic en la celda para ver tus trenes y las vías.
      </p>
    </div>
  {/if}
  {#if panel?.cual === 'refino' && !real}
    <div class="elec panel" style:left="{panel.left}px" role="tooltip">
      <p class="elec-titulo pemex">Refinación y combustibles</p>
      {@render secciones(panelRefino)}
      <p class="elec-nota">
        El crudo que no refina el país se lo llevan los barcos de los compradores. Clic en la celda para ver las refinerías y la capa de
        combustibles.
      </p>
    </div>
  {/if}
  {#if panel?.cual === 'elec' && electricidad && !real}
    <!-- Electricity, region by region: its margin at each peak and its level, tightest first. -->
    <div class="elec panel" style:left="{panel.left}px" role="tooltip">
      <p class="elec-titulo">Electricidad · margen de reserva</p>
      <p class="elec-pais">
        País: <b class="mono">{electricidad.margen.toFixed(1)} %</b> en el pico más apretado, con
        <b class="mono">{Math.round(electricidad.demanda).toLocaleString('es-MX')}</b> MW de demanda
      </p>
      <table>
        <thead>
          <tr><th>Región</th><th>Tarde</th><th>Noche</th><th></th></tr>
        </thead>
        <tbody>
          {#each electricidad.regiones as r (r.nombre)}
            <tr class={r.nivel}>
              <td>{r.nombre}</td>
              <td class="mono">{r.tarde.toFixed(1)} %</td>
              <td class="mono">{r.noche.toFixed(1)} %</td>
              <td><span class="punto"></span>{r.texto}</td>
            </tr>
          {/each}
        </tbody>
      </table>
      <p class="elec-nota">
        <b class="critica">Crítica</b>: debajo del mínimo para operar, sus polos no se llenan. <b class="justa">Justa</b>: debajo de la
        reserva de planeación. Clic en la celda para ver la capa de energía.
      </p>
    </div>
  {/if}
  {#if cajasAbiertas && !real}
    <!-- The four tills, under Presupuesto: infrastructure (rail and polos), the two state companies' and the ports'. -->
    <div class="cajas panel" bind:this={cajasEl}>
      <div class="fila" title={detalleInfra}>
        <span class="label infra">Infraestructura</span>
        <b class="mono" class:agotado={cuenta.dinero < 1}>{corto(cuenta.dinero)}</b>
        <span class="mes">{llegada ? alMes(llegada.total) : ''}</span>
      </div>
      <div class="fila" title={detalleCfe}>
        <span class="label cfe">CFE</span>
        <b class="mono" class:agotado={sim.dineroCfe < 1}>{corto(sim.dineroCfe)}</b>
        <span class="mes">{alMes(CAJA_CFE_MES)}</span>
      </div>
      <div class="fila" title={`${detallePemex}${deerParkCaja}`}>
        <span class="label pemex">Pemex</span>
        <b class="mono" class:agotado={sim.dineroPemex < 1 && sim.cajaPemexMes > 0}>{corto(sim.dineroPemex)}</b>
        <span class="mes">{alMes(sim.cajaPemexMes)}</span>
      </div>
      <div class="fila" title={detallePuertos}>
        <span class="label puertos">Puertos</span>
        <b class="mono" class:agotado={sim.dineroPuertos < 1}>{corto(sim.dineroPuertos)}</b>
        <span class="mes">{alMes(sim.cajaPuertosMes)}</span>
      </div>
    </div>
  {/if}
  <!-- One copy per level, never seen, only measured. -->
  <div class="copias" aria-hidden="true" inert>
    {#each NIVELES as n, i (n)}
      <div class="erario panel {n}" bind:this={copias[i]}>{@render celdas()}</div>
    {/each}
  </div>
</div>

<style>
  /* A bar along the top, from the clock to the zoom strip, the views pill and the book. */
  .linea {
    position: fixed;
    top: 1rem;
    left: calc(1rem + 260px + 0.5rem);
    right: calc(1rem + var(--libro) + 0.5rem + var(--vistas) + 0.5rem + var(--herramientas) + 0.5rem);
    z-index: 30;
  }

  .erario {
    display: flex;
    align-items: stretch;
    width: 100%;
    min-height: var(--libro);
    padding: 0.4rem 0.4rem;
    font-size: 0.76rem;
    overflow: hidden;
  }

  .copias {
    position: absolute;
    left: 0;
    top: 0;
    visibility: hidden;
    pointer-events: none;
  }

  .copias .erario {
    position: absolute;
    left: 0;
    top: 0;
    width: max-content;
  }

  .celda {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0.12rem;
    flex: none;
    padding: 0 0.55rem;
    border-left: 1px solid var(--line);
    white-space: nowrap;
  }

  .celda:first-child {
    border-left: 0;
  }

  .label {
    font-size: 0.6rem;
  }

  .valor {
    display: flex;
    align-items: baseline;
    gap: 0.4rem;
  }

  b {
    font-weight: 600;
  }

  .caja {
    cursor: help;
  }

  .caja b {
    font-size: 0.9rem;
  }

  .mes {
    font-size: 0.68rem;
    color: #b7f5cf;
  }

  .cfe {
    color: #fde68a;
  }

  /* Presupuesto's label with the arrow that drops the other tills down. */
  .cabeza {
    display: flex;
    align-items: center;
    gap: 0.3rem;
  }

  .desplegar {
    display: grid;
    place-items: center;
    width: 1.05rem;
    height: 1.05rem;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 5px;
    background: none;
    color: var(--muted);
    cursor: pointer;
  }

  .desplegar:hover,
  .desplegar[aria-expanded='true'] {
    color: var(--ink);
    border-color: rgba(126, 190, 255, 0.35);
  }

  .desplegar svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
    transition: transform 0.15s;
  }

  .desplegar[aria-expanded='true'] svg {
    transform: rotate(180deg);
  }

  .label.infra {
    color: var(--ink);
  }

  /* A cell that is a button (electricity, refining): it shows its layers on the map. */
  .capa-boton {
    background: none;
    border-top: 0;
    border-bottom: 0;
    border-right: 0;
    color: var(--muted);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .capa-boton:hover,
  .capa-boton.abierto {
    background: rgba(255, 255, 255, 0.04);
  }

  .label.energia {
    color: #fde68a;
  }

  /* The electricity panel, under its cell. */
  .elec {
    position: absolute;
    top: calc(100% + 0.4rem);
    z-index: 2;
    width: 21rem;
    padding: 0.65rem 0.8rem 0.6rem;
    font-size: 0.72rem;
    color: var(--muted);
    pointer-events: none;
  }

  .elec-titulo {
    margin: 0 0 0.25rem;
    font-size: 0.62rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: #fde68a;
  }

  .elec-pais {
    margin: 0 0 0.5rem;
  }

  .elec-pais b {
    color: var(--ink);
  }

  .elec table {
    width: 100%;
    border-collapse: collapse;
  }

  .elec th {
    padding: 0 0.3rem 0.25rem;
    font-size: 0.58rem;
    font-weight: 500;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    text-align: right;
    color: var(--dim);
    border-bottom: 1px solid var(--line);
  }

  .elec th:first-child,
  .elec td:first-child {
    text-align: left;
    padding-left: 0;
  }

  .elec td {
    padding: 0.2rem 0.3rem;
    text-align: right;
    color: var(--ink);
    white-space: nowrap;
  }

  .elec td:last-child {
    text-align: left;
    padding-right: 0;
    color: var(--muted);
  }

  .elec .punto {
    display: inline-block;
    width: 7px;
    height: 7px;
    margin-right: 0.35rem;
    border-radius: 50%;
    background: #4ade80;
  }

  .elec tr.justo .punto {
    background: #fbbf24;
  }

  .elec tr.critico .punto {
    background: #f87171;
  }

  .elec tr.critico td:first-child,
  .elec tr.critico td.mono {
    color: #fca5a5;
  }

  .sec-titulo {
    margin: 0.45rem 0 0.15rem;
    padding-top: 0.35rem;
    border-top: 1px solid var(--line);
    font-size: 0.56rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--dim);
  }

  .sec {
    margin: 0;
    display: grid;
    gap: 0.12rem;
  }

  .sec div {
    display: flex;
    justify-content: space-between;
    gap: 0.8rem;
  }

  .sec dt {
    color: var(--muted);
  }

  .sec dd {
    margin: 0;
    color: var(--ink);
    white-space: nowrap;
  }

  .sec .sub dt {
    padding-left: 0.7rem;
    color: var(--dim);
  }

  .sec .sub dd {
    color: var(--muted);
  }

  .sec dd.alerta {
    color: #ff9b9b;
  }

  .elec-titulo.export {
    color: #fcd34d;
  }

  .elec-titulo.pemex {
    color: #e0a458;
  }

  .elec-nota {
    margin: 0.5rem 0 0;
    font-size: 0.64rem;
    line-height: 1.35;
  }

  .elec-nota .critica {
    color: #f87171;
  }

  .elec-nota .justa {
    color: #fbbf24;
  }

  .electricidad .critica {
    color: #f87171;
  }

  .electricidad .justa {
    color: #fbbf24;
  }

  .electricidad .holgada {
    color: #4ade80;
  }

  /* The four tills, dropped down under Presupuesto (the bar's first cell). */
  .cajas {
    position: absolute;
    top: calc(100% + 0.4rem);
    left: 0;
    display: grid;
    grid-template-columns: auto auto auto;
    column-gap: 0.55rem;
    row-gap: 0.35rem;
    padding: 0.6rem 0.75rem;
    font-size: 0.76rem;
    white-space: nowrap;
    cursor: help;
  }

  .cajas .fila {
    display: contents;
  }

  .cajas b {
    font-size: 0.86rem;
    text-align: right;
  }

  .cajas .label {
    align-self: center;
  }

  .pemex {
    color: #e0a458;
  }

  /* Two figures in one cell, label and value on each line (three columns for the tills: label, money, monthly payment). */
  .doble {
    display: grid;
    grid-template-columns: auto auto;
    column-gap: 0.4rem;
    row-gap: 0.12rem;
    align-content: center;
    align-items: baseline;
  }

  .doble.tres {
    grid-template-columns: auto auto auto;
  }

  /* Three tills in the bar's height: tighter rows and figures. */
  .doble.filas3 {
    column-gap: 0.22rem;
    row-gap: 0;
    line-height: 1.12;
  }

  .doble.filas3.caja b {
    font-size: 0.7rem;
  }

  .doble.filas3 .mes {
    font-size: 0.58rem;
  }

  .doble.filas3 .label {
    font-size: 0.56rem;
    letter-spacing: 0.08em;
  }

  .label.puertos {
    color: #7fd8ff;
  }

  .doble .valor {
    gap: 0.3rem;
  }

  .doble.caja b {
    font-size: 0.78rem;
  }

  .aereo {
    color: #c7d2fe;
  }

  .combustible {
    color: #f5b971;
  }

  .export {
    color: #fcd34d;
  }

  .mar {
    color: #7dd3fc;
  }

  .agotado {
    color: #ff9b9b;
  }

  .dim {
    color: var(--muted);
  }

  .alerta {
    color: #ff9b9b;
  }

  /* The way into the catalog, at the far end of the bar. */
  .obras-via {
    margin-left: auto;
    background: none;
    border-top: 0;
    border-bottom: 0;
    border-right: 0;
    color: var(--muted);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .obras-via .ir {
    color: #f4f1de;
  }

  .obras-via:hover .ir,
  .obras-via.abierto .ir {
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .solo-angosto {
    display: none;
  }

  /* The levels, each giving up a little more: the ships' cell (its figures stay in the exports'
     title); then the works' counts go to their title and the air cargo goes; then the jobs. */
  .sin-mar .mar-celda,
  .corto .mar-celda,
  .minimo .mar-celda {
    display: none;
  }

  .corto .conteo,
  .corto .largo,
  .corto .celda.ancha,
  .minimo .conteo,
  .minimo .largo,
  .minimo .celda.ancha {
    display: none;
  }

  .corto .solo-angosto,
  .minimo .solo-angosto {
    display: inline;
  }

  /* The barest level is for the narrowest window: its cells sit closer, so the last one (the works) isn't cut at 1,366 px. */
  .minimo .celda {
    padding: 0 0.42rem;
  }

  /* Narrower still (1,280 px): the labels abbreviated; the whole words stay in each cell's title. */
  .c2,
  .minimo .l1,
  .justo .l2 {
    display: none;
  }

  .justo .c2 {
    display: inline;
  }

  .minimo .celda.opcional {
    display: none;
  }

  @media (max-width: 1000px) {
    .linea {
      display: none;
    }
  }
</style>
