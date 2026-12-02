<script lang="ts">
  import type { Pt } from '$lib/domain/interiorGeo';
  import type { GeoPuerto } from '$lib/domain/puertoGeo';
  import { horasCerrado, zonasDe, type ZonaPuerto } from '$lib/domain/puertosInterior';
  import { sim } from '$lib/state/simulacion.svelte';
  import { BUQUES, prepararPuerto, TraficoPuerto, type TipoBuque } from './traficoPuerto';

  /**
   * A port's close-up: its harbour as OpenStreetMap draws it (coast, basins,
   * piers and quays, breakwaters, yards, tracks, tanks and cranes) and, on top,
   * what the game plays here — its terminals, its customs house and the real
   * enlargements the State can build, each where it really is (`zonasDe`).
   *
   * SVG in metres (x east, y north; y is flipped where points are written).
   * Drag to pan, wheel to zoom. It reads `sim.horas` to follow the clock.
   */
  let { geo, zonaSel = $bindable(null) }: { geo: GeoPuerto; zonaSel?: string | null } = $props();

  // ---- camera ------------------------------------------------------------------------------

  let ancho = $state(1200);
  let alto = $state(800);
  /** Centre of the view (metres) and metres per pixel. */
  let vista = $state({ cx: 0, cy: 0, mpp: 8 });
  let encuadrado = false;

  /** Room the panels leave: the left column, the port's panel on the right, the bar on top. */
  const LIBRE = { izq: 290, der: 360, arriba: 96, abajo: 40 };

  const kx = $derived(111320 * Math.cos((geo.centro.lat * Math.PI) / 180));
  const KY = 110574;
  /** Longitude and latitude to the view's metres. */
  const aLocal = ([lon, lat]: [number, number]): Pt => [(lon - geo.centro.lon) * kx, (lat - geo.centro.lat) * KY];

  const zonas = $derived(
    zonasDe(geo.id).map((z) => ({ ...z, local: z.poligono?.map(aLocal) ?? null, centro: aLocal(z.punto) }))
  );
  type ZonaLocal = (typeof zonas)[number];

  /** Frame points `pts` in the room the panels leave. */
  function encuadrarPuntos(pts: Pt[], holgura = 1.25, mppMin = 1.2) {
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const w = Math.max(200, ancho - LIBRE.izq - LIBRE.der);
    const h = Math.max(200, alto - LIBRE.arriba - LIBRE.abajo);
    const mpp = Math.min(mppMax, Math.max(mppMin, Math.max((x1 - x0) / w, (y1 - y0) / h) * holgura));
    const sx = (LIBRE.izq + ancho - LIBRE.der) / 2 - ancho / 2;
    const sy = (LIBRE.arriba + alto - LIBRE.abajo) / 2 - alto / 2;
    vista = acotar({ cx: (x0 + x1) / 2 - sx * mpp, cy: (y0 + y1) / 2 + sy * mpp, mpp });
  }

  /** The whole harbour: what the game plays here, or the port's piers when it has nothing yet. */
  export function encuadrar() {
    const pts = zonas.flatMap((z) => z.local ?? [z.centro]);
    const muelles = geo.obras.flatMap((o) => o.puntos);
    encuadrarPuntos(pts.length ? pts : muelles.length ? muelles : [[-2000, -2000], [2000, 2000]], 1.35);
  }

  /** Close onto one zone. */
  export function irAZona(id: string) {
    const z = zonas.find((x) => x.id === id);
    if (!z) return;
    encuadrarPuntos(z.local ?? [[z.centro[0] - 1100, z.centro[1] - 1100], [z.centro[0] + 1100, z.centro[1] + 1100]], 1);
  }

  $effect(() => {
    if (!encuadrado && ancho > 0 && alto > 0) {
      encuadrado = true;
      encuadrar();
    }
  });

  const MPP_MIN = 0.4;
  /** As far out as the drawing fills the window: there's nothing drawn past its box. */
  const mppMax = $derived(Math.min((geo.caja.x1 - geo.caja.x0) / ancho, (geo.caja.y1 - geo.caja.y0) / alto));
  /** Keep the window inside the drawing's box. */
  function acotar(v: { cx: number; cy: number; mpp: number }) {
    const mx = (ancho * v.mpp) / 2;
    const my = (alto * v.mpp) / 2;
    return {
      mpp: v.mpp,
      cx: Math.max(geo.caja.x0 + mx, Math.min(geo.caja.x1 - mx, v.cx)),
      cy: Math.max(geo.caja.y0 + my, Math.min(geo.caja.y1 - my, v.cy)),
    };
  }
  const viewBox = $derived(`${vista.cx - (ancho * vista.mpp) / 2} ${-vista.cy - (alto * vista.mpp) / 2} ${ancho * vista.mpp} ${alto * vista.mpp}`);

  const aMetros = (sx: number, sy: number): Pt => [vista.cx + (sx - ancho / 2) * vista.mpp, vista.cy - (sy - alto / 2) * vista.mpp];

  function onWheel(e: WheelEvent) {
    e.preventDefault();
    const [mx, my] = aMetros(e.offsetX, e.offsetY);
    const mpp = Math.max(MPP_MIN, Math.min(mppMax, vista.mpp * Math.exp(e.deltaY * 0.0015)));
    vista = acotar({ cx: mx - (e.offsetX - ancho / 2) * mpp, cy: my + (e.offsetY - alto / 2) * mpp, mpp });
  }

  let arrastre = $state<{ x: number; y: number; cx: number; cy: number } | null>(null);
  let arrastrado = false;
  function onDown(e: PointerEvent) {
    arrastre = { x: e.clientX, y: e.clientY, cx: vista.cx, cy: vista.cy };
    arrastrado = false;
  }
  function onMove(e: PointerEvent) {
    puntero = { x: e.clientX, y: e.clientY };
    if (!arrastre) return;
    if (!arrastrado && Math.hypot(e.clientX - arrastre.x, e.clientY - arrastre.y) > 4) {
      arrastrado = true;
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    }
    if (!arrastrado) return;
    vista = acotar({ ...vista, cx: arrastre.cx - (e.clientX - arrastre.x) * vista.mpp, cy: arrastre.cy + (e.clientY - arrastre.y) * vista.mpp });
  }
  function onUp() {
    arrastre = null;
  }
  function elegir(id: string) {
    if (arrastrado) return;
    zonaSel = zonaSel === id ? null : id;
  }

  // ---- what to draw --------------------------------------------------------------------------

  /** Names of small things only once close. */
  const cerca = $derived(vista.mpp < 6);

  const P = (p: Pt) => `${p[0]},${-p[1]}`;
  const linea = (pts: Pt[]) => 'M' + pts.map(P).join('L');
  const anillo = (pts: Pt[]) => linea(pts) + 'Z';
  const todos = (ls: Pt[][], f: (p: Pt[]) => string) => ls.map(f).join('');

  const pathTierra = $derived(todos(geo.tierra, anillo));
  const pathAgua = $derived(todos(geo.agua, anillo));
  const pathHumedal = $derived(todos(geo.humedal, anillo));
  const pathPlaya = $derived(todos(geo.playa, anillo));
  const pathCalles = $derived(todos(geo.calles, linea));
  const pathEdificios = $derived(todos(geo.edificios, anillo));
  const pathLineas = $derived(todos(geo.lineas, linea));
  const pathPistas = $derived(todos(geo.pistas, linea));
  const viasVivas = $derived(geo.vias.filter((v) => v.estado === 'rail'));
  const viasMuertas = $derived(geo.vias.filter((v) => v.estado !== 'rail'));
  const pathViasMuertas = $derived(todos(viasMuertas.map((v) => v.puntos), linea));
  const rompeolas = $derived(geo.obras.filter((o) => o.tipo === 'breakwater' || o.tipo === 'groyne'));
  const muelles = $derived(geo.obras.filter((o) => o.tipo === 'pier' || o.tipo === 'quay'));
  /** Cities and towns always; villages and neighbourhoods only once close, or they pile up. */
  const pueblos = $derived(geo.lugares.filter((l) => ['city', 'town'].includes(l.tipo) || (cerca && ['village', 'suburb'].includes(l.tipo))));

  /** How each zone stands now: the game's state of its work, read with the clock. */
  const estados = $derived.by(() => {
    sim.horas;
    sim.puertos;
    return new Map(zonas.map((z) => [z.id, sim.zonaPuerto(geo.id, z.id)]));
  });

  // ---- hover --------------------------------------------------------------------------------

  let puntero = $state({ x: 0, y: 0 });
  let tip = $state<{ titulo: string; lineas: string[] } | null>(null);
  const ver = (titulo: string, ...lineas: (string | undefined | false)[]) => () => (tip = { titulo, lineas: lineas.filter((l): l is string => !!l) });
  const salir = () => (tip = null);

  const NOMBRE_OBRA = { pier: 'Muelle', quay: 'Muelle', breakwater: 'Rompeolas', groyne: 'Espigón' } as const;
  const NOMBRE_SUELO: Record<string, string> = {
    industrial: 'Zona industrial',
    port: 'Recinto portuario',
    harbour: 'Recinto portuario',
    residential: 'Zona habitacional',
    commercial: 'Zona comercial',
    retail: 'Zona comercial',
    military: 'Zona militar',
    railway: 'Patio ferroviario',
    depot: 'Patio',
    aeropuerto: 'Aeropuerto',
  };

  function tipZona(z: ZonaLocal) {
    const e = estados.get(z.id);
    return ver(z.nombre, z.rotulo, e?.texto, z.aproximada ? 'Ubicación aproximada' : '');
  }

  const escala = $derived.by(() => {
    const objetivo = 120 * vista.mpp;
    const paso = [50, 100, 200, 250, 500, 1000, 2000, 5000].find((m) => m >= objetivo * 0.6) ?? 5000;
    return { m: paso, px: paso / vista.mpp };
  });

  const fs = $derived(vista.mpp);
  const clase = (z: ZonaPuerto) => `zona ${z.tipo}`;

  // ---- ships coming and going ---------------------------------------------------------------------

  /** The harbour's berths and ways in, worked out once from the drawing; its traffic, kept as the clock runs. */
  const trafico = $derived.by(() => {
    const r = prepararPuerto(geo);
    return r ? new TraficoPuerto(geo.id, r) : null;
  });

  /** A hull, bow along +x, `largo` by `manga` metres; zoomed out, never under 16 by 5 pixels (`mpp` metres each). */
  const casco = (largo: number, manga: number, mpp: number) => {
    const L = Math.max(largo, 16 * mpp);
    const B = Math.max(manga, 5 * mpp);
    const [l, m] = [L / 2, B / 2];
    return `M${l},0L${l - B},${-m}L${-l},${-m}L${-l},${m}L${l - B},${m}Z`;
  };
  const grados = (r: number) => (-r * 180) / Math.PI;
  /** Where a ship's name goes: just above its hull as it lies (metres up from its centre). */
  const sobreCasco = (tipo: TipoBuque, rumbo: number, mpp: number, escala = 1) => {
    const L = Math.max(BUQUES[tipo].largo * escala, 16 * mpp);
    const B = Math.max(BUQUES[tipo].manga * escala, 5 * mpp);
    return (Math.abs(Math.sin(rumbo)) * L + Math.abs(Math.cos(rumbo)) * B) / 2 + 5 * mpp;
  };

  /** The port's ships now: the real traffic, and the player's own at their berth (or at anchor). */
  const buques = $derived.by(() => {
    const h = sim.horas;
    const e = sim.puertos.get(geo.id);
    const vistos = trafico ? trafico.ver(h, e, sim.factoresCesion(geo.id)) : [];
    const propios: { id: string; nombre: string; color: string; tipo: TipoBuque; punto: Pt; rumbo: number; fondeado: boolean }[] = [];
    if (trafico && sim.modo === 'juego') {
      const ocupados = new Set(vistos.filter((v) => v.fase === 'atracado').map((v) => `${v.punto[0]},${v.punto[1]}`));
      const libres = trafico.rada.atraques.filter((a) => !ocupados.has(`${a.punto[0]},${a.punto[1]}`));
      const TIPO: Record<string, TipoBuque> = { contenedores: 'contenedores', granel: 'granel', roro: 'general', tanque: 'tanque', abastecedor: 'abastecedor' };
      let k = 0;
      for (const b of sim.barcos) {
        if (b.estado !== 'parada' || b.destinos[b.pierna] !== `puerto:${geo.id}`) continue;
        const fondeado = (b.fondeadoHasta ?? 0) > h;
        const a = libres[k % Math.max(1, libres.length)] ?? trafico.rada.atraques[0];
        const f = trafico.rada.fondeo[k % trafico.rada.fondeo.length];
        k++;
        propios.push({ id: b.id, nombre: b.nombre, color: b.color, tipo: TIPO[b.clase] ?? 'general', punto: fondeado ? f : a.punto, rumbo: fondeado ? 0.6 : a.rumbo, fondeado });
      }
    }
    return { vistos, propios, cerrado: horasCerrado(geo.id, e, h) > 0 };
  });

  function tipBuque(b: { nombre: string; tipo: TipoBuque; fase: string; zarpa: number; atraca: number }) {
    const h = sim.horas;
    const horas = (n: number) => `${Math.max(1, Math.round(n))} h`;
    const linea =
      b.fase === 'fondeado'
        ? buques.cerrado
          ? 'Fondeado: el puerto está cerrado por mal tiempo'
          : 'Fondeado, esperando muelle'
        : b.fase === 'entrando'
          ? 'Entrando al puerto'
          : b.fase === 'monoboya'
            ? `Cargando crudo en la monoboya, mar adentro · zarpa en ${horas(b.zarpa - h)}`
            : b.fase === 'atracado'
            ? `En el muelle · zarpa en ${horas(b.zarpa - h)}`
            : 'Saliendo del puerto';
    const nota =
      b.tipo === 'crucero' || b.tipo === 'expedicion'
        ? 'Los cruceros que recibe el puerto al año (SCT, 2018; Ensenada, DATATUR, 2019)'
        : 'El tráfico del puerto: su comercio real (SEMAR) entre lo que lleva cada barco';
    return ver(b.nombre, `${BUQUES[b.tipo].nombre} · ${linea}`, nota);
  }
</script>

<div class="host" bind:clientWidth={ancho} bind:clientHeight={alto}>
  <svg
    class:arrastrando={arrastre !== null}
    {viewBox}
    role="application"
    aria-label="Vista del puerto por dentro"
    onwheel={onWheel}
    onpointerdown={onDown}
    onpointermove={onMove}
    onpointerup={onUp}
    onpointercancel={onUp}
    onpointerleave={() => (tip = null)}
  >
    <!-- The sea is the background; the land, then its lagoons and basins back in the sea's colour. -->
    <path d={pathTierra} class="tierra" />
    <path d={pathHumedal} class="humedal" />
    <path d={pathPlaya} class="playa" />
    <path d={pathAgua} class="agua" />
    {#each geo.lagunas ?? [] as l, i (i)}
      <path d={todos(l.anillos, anillo)} class="agua" fill-rule="evenodd" role="presentation" onpointerenter={ver(l.nombre ?? 'Laguna', 'OpenStreetMap')} onpointerleave={salir} />
    {/each}
    {#each geo.rios as r, i (i)}
      <path d={linea(r.puntos)} class="rio" role="presentation" onpointerenter={ver(r.nombre ?? (r.tipo === 'canal' ? 'Canal' : 'Río'), 'OpenStreetMap')} onpointerleave={salir} />
    {/each}

    {#each geo.suelo as s, i (i)}
      <path
        d={anillo(s.puntos)}
        class="suelo {s.uso}"
        role="presentation"
        onpointerenter={ver(s.nombre ?? NOMBRE_SUELO[s.uso] ?? 'Zona', s.nombre ? NOMBRE_SUELO[s.uso] : '', s.operador, 'OpenStreetMap')}
        onpointerleave={salir}
      />
    {/each}
    <path d={pathPistas} class="pista" />

    <path d={pathCalles} class="calle" />
    {#each geo.caminos as c, i (i)}
      <path
        d={linea(c.puntos)}
        class="camino {c.tipo}"
        role="presentation"
        onpointerenter={ver(c.ref ? `Carretera ${c.ref}` : (c.nombre ?? 'Avenida'), c.nombre && c.ref ? c.nombre : '', 'OpenStreetMap')}
        onpointerleave={salir}
      />
    {/each}
    <path d={pathLineas} class="linea-electrica" />

    <path d={pathEdificios} class="edificio" />
    {#each geo.tanques as [x, y, r], i (i)}
      <circle cx={x} cy={-y} {r} class="tanque" />
    {/each}

    <!-- Breakwaters, then piers and quays. -->
    {#each rompeolas as o, i (i)}
      <path
        d={o.area ? anillo(o.puntos) : linea(o.puntos)}
        class="rompeolas"
        class:area={o.area}
        role="presentation"
        onpointerenter={ver(o.nombre ?? NOMBRE_OBRA[o.tipo], 'OpenStreetMap')}
        onpointerleave={salir}
      />
    {/each}
    {#each muelles as o, i (i)}
      <path
        d={o.area ? anillo(o.puntos) : linea(o.puntos)}
        class="muelle"
        class:area={o.area}
        role="presentation"
        onpointerenter={ver(o.nombre ?? 'Muelle', 'OpenStreetMap')}
        onpointerleave={salir}
      />
    {/each}
    {#each geo.marinas as m, i (i)}
      <path d={anillo(m.puntos)} class="marina" role="presentation" onpointerenter={ver(m.nombre ?? 'Marina', 'OpenStreetMap')} onpointerleave={salir} />
    {/each}

    <!-- Tracks: sleepers under a rail, as on the board. -->
    <path d={pathViasMuertas} class="via muerta" />
    {#each viasVivas as v, i (i)}
      <path
        d={linea(v.puntos)}
        class="via"
        class:patio={!!v.servicio}
        role="presentation"
        onpointerenter={ver(v.nombre ?? (v.servicio ? 'Vía de patio' : 'Vía férrea'), v.operador, 'OpenStreetMap')}
        onpointerleave={salir}
      />
    {/each}

    {#each geo.gruas as g, i (i)}
      <rect x={g[0] - 7} y={-g[1] - 7} width="14" height="14" class="grua" />
    {/each}

    <!-- What the game plays here. -->
    {#each zonas as z (z.id)}
      {@const e = estados.get(z.id)}
      {@const sel = zonaSel === z.id}
      {#if z.local}
        <path
          d={anillo(z.local)}
          class={clase(z)}
          class:sel
          class:por-construir={e?.fase === 'por-construir'}
          class:en-obra={e?.fase === 'en-obra'}
          class:hecha={e?.fase === 'en-servicio'}
          role="button"
          tabindex="-1"
          aria-label={z.nombre}
          onclick={() => elegir(z.id)}
          onkeydown={(ev) => ev.key === 'Enter' && elegir(z.id)}
          onpointerenter={tipZona(z)}
          onpointerleave={salir}
        />
        {#if e?.fase === 'en-obra'}
          <!-- The work done so far, filling the zone from its south-west corner. -->
          <clipPath id="clip-{z.id}"><path d={anillo(z.local)} /></clipPath>
          {@const xs = z.local.map((p) => p[0])}
          {@const ys = z.local.map((p) => p[1])}
          <rect
            x={Math.min(...xs)}
            y={-Math.max(...ys)}
            width={(Math.max(...xs) - Math.min(...xs)) * e.avance}
            height={Math.max(...ys) - Math.min(...ys)}
            clip-path="url(#clip-{z.id})"
            class="avance {z.tipo}"
          />
        {/if}
      {/if}
      <g
        class="marca {z.tipo}"
        class:sel
        class:apagada={e?.fase === 'por-construir'}
        transform="translate({z.centro[0]} {-z.centro[1]}) scale({fs})"
        role="button"
        tabindex="-1"
        aria-label={z.nombre}
        onclick={() => elegir(z.id)}
        onkeydown={(ev) => ev.key === 'Enter' && elegir(z.id)}
        onpointerenter={tipZona(z)}
        onpointerleave={salir}
      >
        <circle r="7.5" />
        <text y="3.4" text-anchor="middle" font-size="9">{z.letra}</text>
      </g>
      {#if e?.fase === 'en-obra'}
        <circle cx={z.centro[0]} cy={-z.centro[1]} r={13 * fs} class="cuadrilla" stroke-width={2 * fs} />
      {/if}
    {/each}

    <!-- Ships: the port's traffic, then the player's own, in their colour. -->
    {#each buques.vistos as b (b.id)}
      <path
        d={casco(BUQUES[b.tipo].largo * b.escala, BUQUES[b.tipo].manga * b.escala, fs)}
        transform="translate({b.punto[0]} {-b.punto[1]}) rotate({grados(b.rumbo)})"
        class="buque {b.tipo}"
        role="presentation"
        onpointerenter={tipBuque(b)}
        onpointerleave={salir}
      />
      {#if cerca}
        <text x={b.punto[0]} y={-b.punto[1] - sobreCasco(b.tipo, b.rumbo, fs, b.escala)} font-size={9 * fs} text-anchor="middle" class="rotulo barco">{b.nombre}</text>
      {/if}
    {/each}
    {#each buques.propios as b (b.id)}
      <path
        d={casco(BUQUES[b.tipo].largo, BUQUES[b.tipo].manga, fs)}
        transform="translate({b.punto[0]} {-b.punto[1]}) rotate({grados(b.rumbo)})"
        class="buque propio"
        style:fill={b.color}
        role="presentation"
        onpointerenter={ver(`${b.nombre} · ${b.id}`, b.fondeado ? 'Tu barco, fondeado: el puerto está cerrado por mal tiempo' : 'Tu barco, en el muelle')}
        onpointerleave={salir}
      />
      {#if cerca}
        <text x={b.punto[0]} y={-b.punto[1] - sobreCasco(b.tipo, b.rumbo, fs)} font-size={10 * fs} text-anchor="middle" class="rotulo">{b.nombre}</text>
      {/if}
    {/each}

    <!-- Names. -->
    {#each pueblos as l, i (i)}
      <text x={l.punto[0]} y={-l.punto[1]} font-size={(l.tipo === 'city' ? 15 : l.tipo === 'town' ? 13 : 10.5) * fs} text-anchor="middle" class="rotulo pueblo" class:menor={l.tipo === 'suburb' || l.tipo === 'village'}>
        {l.nombre}
      </text>
    {/each}
    {#if cerca}
      {#each muelles.filter((o) => o.nombre) as o, i (i)}
        <text x={o.puntos[0][0]} y={-o.puntos[0][1]} font-size={9.5 * fs} class="rotulo">{o.nombre}</text>
      {/each}
    {/if}
    {#each zonas as z (z.id)}
      {#if cerca || zonaSel === z.id || z.principal}
        <text x={z.centro[0] + 11 * fs} y={-z.centro[1] + 3.5 * fs} font-size={10.5 * fs} class="rotulo zona-rotulo {z.tipo}" class:sel={zonaSel === z.id}>{z.corto ?? z.nombre}</text>
      {/if}
    {/each}
  </svg>

  <div class="escala">
    <span class="barra-escala" style:width="{escala.px}px"></span>
    {escala.m >= 1000 ? `${escala.m / 1000} km` : `${escala.m} m`}
  </div>
  <p class="atribucion">Mapa: © colaboradores de OpenStreetMap</p>

  {#if tip}
    <div class="tip panel" class:flip={puntero.x > ancho - 380} style:left="{puntero.x}px" style:top="{puntero.y}px">
      <strong>{tip.titulo}</strong>
      {#each tip.lineas as l (l)}<span>{l}</span>{/each}
    </div>
  {/if}
</div>

<style>
  .host {
    position: fixed;
    inset: 0;
    /* The sea. */
    background: radial-gradient(1400px 900px at 50% 45%, var(--ks-0d3252) 0%, var(--ks-0a2942) 60%, var(--ks-082136) 100%);
  }

  svg {
    width: 100%;
    height: 100%;
    display: block;
    cursor: grab;
    touch-action: none;
  }

  svg.arrastrando {
    cursor: grabbing;
  }

  path,
  circle,
  rect {
    vector-effect: non-scaling-stroke;
  }

  .tierra {
    fill: var(--ks-0c1522);
    stroke: var(--ks-7ebeff-a550);
    stroke-width: 1;
  }

  .humedal {
    fill: var(--ks-2d5a58-a300);
  }

  .playa {
    fill: var(--ks-dec996-a160);
  }

  .agua {
    fill: var(--ks-0b2c49);
    stroke: var(--ks-7ebeff-a280);
    stroke-width: 0.8;
  }

  .rio {
    fill: none;
    stroke: var(--ks-0b2c49);
    stroke-width: 3;
    stroke-linecap: round;
  }

  .suelo {
    fill: var(--ks-8aa4c2-a60);
  }

  .suelo.industrial,
  .suelo.railway,
  .suelo.depot {
    fill: var(--ks-8aa4c2-a130);
  }

  .suelo.port,
  .suelo.harbour {
    fill: var(--ks-4cc9ff-a110);
    stroke: var(--ks-4cc9ff-a300);
    stroke-width: 0.8;
  }

  .suelo.military {
    fill: var(--ks-f87171-a60);
  }

  .suelo.aeropuerto {
    fill: var(--ks-a5b4fc-a70);
  }

  .pista {
    fill: none;
    stroke: var(--ks-a5b4fc-a350);
    stroke-width: 3;
  }

  .calle {
    fill: none;
    stroke: var(--ks-8aa4c2-a160);
    stroke-width: 0.7;
  }

  .camino {
    fill: none;
    stroke: var(--ks-8aa4c2-a400);
    stroke-width: 1.2;
    stroke-linecap: round;
  }

  .camino.mayor {
    stroke: var(--ks-d6e4f3-a550);
    stroke-width: 1.9;
  }

  .linea-electrica {
    fill: none;
    stroke: var(--ks-fde68a-a300);
    stroke-width: 0.8;
    stroke-dasharray: 5 4;
  }

  .edificio {
    fill: var(--ks-d6e4f3-a200);
  }

  .tanque {
    fill: var(--ks-e0a458-a300);
    stroke: var(--ks-e0a458-a700);
    stroke-width: 0.8;
  }

  .rompeolas {
    fill: none;
    stroke: var(--ks-8aa4c2);
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .rompeolas.area {
    fill: var(--ks-62788f);
    stroke-width: 0.8;
  }

  .muelle {
    fill: none;
    stroke: var(--ks-d6e4f3);
    stroke-width: 2.4;
    stroke-linecap: butt;
  }

  .muelle.area {
    fill: var(--ks-d6e4f3-a500);
    stroke-width: 0.8;
  }

  .marina {
    fill: var(--ks-4cc9ff-a80);
    stroke: var(--ks-4cc9ff-a350);
    stroke-width: 0.8;
    stroke-dasharray: 3 3;
  }

  .via {
    fill: none;
    stroke: var(--ks-ffd166);
    stroke-width: 1.6;
  }

  .via.patio {
    stroke-width: 0.9;
    stroke: var(--ks-ffd166-a750);
  }

  .via.muerta {
    stroke: var(--ks-ffd166-a300);
    stroke-width: 1;
    stroke-dasharray: 4 4;
  }

  .grua {
    fill: var(--ks-ffd166);
    opacity: 0.85;
  }

  /* Ships, by kind; the player's own in their colour, outlined. */
  .buque {
    stroke: var(--ks-04080f);
    stroke-width: 0.8;
  }

  .buque.contenedores {
    fill: var(--ks-4cc9ff);
  }

  .buque.granel {
    fill: var(--ks-c9a26b);
  }

  .buque.general {
    fill: var(--ks-a78bfa);
  }

  .buque.tanque,
  .buque.petrolero {
    fill: var(--ks-e3935a);
  }

  .buque.abastecedor {
    fill: var(--ks-f0a27a);
  }

  .buque.crucero,
  .buque.expedicion {
    fill: var(--ks-f4f1de);
  }

  .buque.propio {
    stroke: var(--ks-ffffff);
    stroke-width: 1.8;
  }

  /* ---- the game's zones ---- */

  .zona {
    --c: var(--accent);
    fill: color-mix(in srgb, var(--c) 16%, transparent);
    stroke: var(--c);
    stroke-width: 1.4;
    cursor: pointer;
  }

  .zona.por-construir {
    fill: color-mix(in srgb, var(--c) 5%, transparent);
    stroke-dasharray: 7 5;
  }

  .zona.en-obra {
    fill: color-mix(in srgb, var(--c) 7%, transparent);
    stroke-dasharray: 7 5;
  }

  .zona:hover,
  .zona.sel {
    fill: color-mix(in srgb, var(--c) 30%, transparent);
    stroke-width: 2.4;
  }

  .avance {
    --c: var(--accent);
    fill: color-mix(in srgb, var(--c) 34%, transparent);
    pointer-events: none;
  }

  .marca {
    --c: var(--accent);
    cursor: pointer;
  }

  .ampliacion,
  .marca.ampliacion {
    --c: var(--ks-ffd166);
  }

  .aduana,
  .marca.aduana {
    --c: var(--ks-a7f3d0);
  }

  .marca circle {
    fill: var(--ks-06101f);
    stroke: var(--c);
    stroke-width: 1.6;
  }

  .marca text {
    fill: var(--c);
    font-weight: 700;
    font-family: 'Inter', 'Segoe UI', system-ui, sans-serif;
    pointer-events: none;
  }

  .marca.apagada circle {
    stroke-dasharray: 3 2.5;
  }

  .marca:hover circle,
  .marca.sel circle {
    fill: var(--c);
  }

  .marca:hover text,
  .marca.sel text {
    fill: var(--ks-06101f);
  }

  .cuadrilla {
    fill: none;
    stroke: var(--ks-fff1f8);
    stroke-dasharray: 4 4;
    pointer-events: none;
    animation: trabajo 1s linear infinite alternate;
  }

  @keyframes trabajo {
    to {
      opacity: 0.35;
    }
  }

  .rotulo {
    fill: var(--muted);
    paint-order: stroke;
    stroke: var(--ks-04080f-a850);
    stroke-width: 3;
    stroke-linejoin: round;
    pointer-events: none;
    font-family: 'Inter', 'Segoe UI', system-ui, sans-serif;
  }

  .rotulo.pueblo {
    fill: var(--ink);
    letter-spacing: 0.04em;
  }

  .rotulo.pueblo.menor {
    fill: var(--dim);
    font-style: italic;
  }

  .zona-rotulo {
    fill: var(--accent);
    font-weight: 600;
  }

  .zona-rotulo.ampliacion {
    fill: var(--ks-ffd166);
  }

  .zona-rotulo.aduana {
    fill: var(--ks-a7f3d0);
  }

  .zona-rotulo.servicio {
    fill: var(--ks-f5b971);
  }

  .zona-rotulo.sel {
    fill: var(--ink);
  }

  .escala {
    position: fixed;
    right: calc(1rem + 360px);
    bottom: 1.2rem;
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.68rem;
    color: var(--muted);
    pointer-events: none;
  }

  .barra-escala {
    height: 5px;
    border: 1px solid var(--muted);
    border-top: none;
  }

  .atribucion {
    position: fixed;
    left: 1rem;
    bottom: 1.2rem;
    margin: 0;
    font-size: 0.62rem;
    color: var(--dim);
    pointer-events: none;
  }

  .tip {
    position: fixed;
    z-index: 35;
    pointer-events: none;
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    max-width: 18rem;
    padding: 0.5rem 0.7rem;
    background: var(--glass-strong);
    transform: translate(16px, 14px);
    font-size: 0.72rem;
    color: var(--muted);
  }

  .tip.flip {
    transform: translate(calc(-100% - 16px), 14px);
  }

  .tip strong {
    font-size: 0.86rem;
    font-weight: 600;
    color: var(--ink);
  }
</style>
