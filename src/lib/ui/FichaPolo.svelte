<script lang="ts">
  import { goto } from '$app/navigation';
  import { ESTACION_MAX_KM } from '$lib/domain/red';
  import { conEspuela, tieneInterior } from '$lib/domain/interior';
  import { EMPLEOS_POR_HA, empleosOficiales, MAX_CUADRILLAS, presupuestar } from '$lib/domain/obras';
  import { alcanceDelPolo, PROGRAMAS_POLO, POLOS } from '$lib/domain/sitios';
  import { mesesAlRitmoDelDinero } from '$lib/domain/presupuesto';
  import { mwDelPolo, UMBRALES } from '$lib/domain/energia';
  import { clavePolo, fechaEnPalabras, fichaReal } from '$lib/domain/realidad';
  import { fechaLarga, horasDeFecha } from '$lib/domain/calendario';
  import { sim } from '$lib/state/simulacion.svelte';
  import { tablero } from '$lib/state/tablero.svelte';
  import { mdp, meses, personas } from './formato';

  /**
   * The card of the selected Polo del Bienestar, at the right like a train's.
   * Its content follows the polo's life:
   *
   * - **por construir**: pick how many crews to send and see what it costs,
   *   how long it takes and the jobs it makes; *Construir* asks to confirm in
   *   a dialog of the site's own (never the browser's confirm()).
   * - **en obra**: progress, money paid, people on site; stopped when the
   *   money runs out.
   * - **operando**: occupancy and permanent jobs — which only grow while a
   *   train can get there.
   */

  const HORAS_POR_MES = (365 * 24) / 12;

  let cuadrillas = $state(1);
  let confirmando = $state(false);

  const polo = $derived(tablero.poloSel ? (POLOS.find((p) => p.id === tablero.poloSel) ?? null) : null);

  // Another polo, or none: start over at one crew, no dialog open.
  $effect(() => {
    tablero.poloSel;
    cuadrillas = 1;
    confirmando = false;
  });

  // A train or ship picked elsewhere takes the card's place.
  $effect(() => {
    if (sim.seleccion) tablero.poloSel = null;
  });

  const ficha = $derived.by(() => {
    sim.horas;
    sim.versionRed;
    const p = polo;
    if (!p) return null;
    const obra = sim.obras.get(p.id);
    if (!obra) return null;
    const km = sim.red?.aLaVia.get(`polo:${p.id}`);
    // A long spur reaches farther than a station: Seybaplaya's goes to the Tren Maya.
    const alcanzable = km !== undefined && km <= Math.max(ESTACION_MAX_KM, alcanceDelPolo(p.id) ?? 0);
    const energia = sim.energiaDelPolo(p.id);
    return { p, obra, km, alcanzable, conectado: sim.conectado(p.id), energia, mw: mwDelPolo(p.id) };
  });

  const plan = $derived(polo ? presupuestar(polo, cuadrillas) : null);

/** How long it really takes when the money sets the pace (`presupuesto.ts`). */
  const alRitmo = (p: { costoMdp: number; meses: number }) =>
    mesesAlRitmoDelDinero(p.costoMdp, p.meses, sim.dinero, sim.ultimaMensualidad?.mes ?? 0);

  /** Into the polo: the board dives onto it, then its close-up opens. */
  let entrando = $state(false);
  function entrar() {
    if (!polo || entrando) return;
    const id = polo.id;
    entrando = true;
    tablero.entrarPolo(id);
    setTimeout(() => {
      entrando = false;
      goto(`/mexico/polo/${id}`);
    }, 950);
  }

  function construir() {
    if (!polo) return;
    sim.construirPolo(polo.id, cuadrillas);
    confirmando = false;
  }

  function onKey(event: KeyboardEvent) {
    if (confirmando && event.key === 'Escape') confirmando = false;
  }
</script>

<svelte:window onkeydown={onKey} />

{#if ficha}
  {@const { p, obra } = ficha}
  <section class="ficha panel">
    <header>
      <span class="nombre">{p.nombre}</span>
      <button class="close" onclick={() => (tablero.poloSel = null)} aria-label="Cerrar">×</button>
    </header>
    <p class="label">Polo del Bienestar · {PROGRAMAS_POLO[p.programa]} · {personas(p.hectareas)} ha</p>
    <p class="donde">{p.municipio}</p>
    {#if ficha.energia}
      {@const e = ficha.energia}
      <p class="energia" class:sin-energia={!e.alcanza}>
        Energía · región {e.region.nombre}: margen {e.margen.tarde.toLocaleString('es-MX', { maximumFractionDigits: 1 })} % en la tarde y
        {e.margen.noche.toLocaleString('es-MX', { maximumFractionDigits: 1 })} % en la noche.
        {e.alcanza
          ? `Alcanza para sus ${ficha.mw.toLocaleString('es-MX', { maximumFractionDigits: 1 })} MW.`
          : `Debajo del ${UMBRALES[e.region.sistema].operativo} % mínimo: no llegan empresas hasta que haya más generación en la región.`}
      </p>
    {/if}
    {#if sim.modo === 'juego' && !sim.hayCombustible(p.estado)}
      {@const _reloj = sim.horas}
      <p class="energia sin-energia">
        Combustible · desabasto en el estado: ayer le faltó el {Math.round(sim.faltaAyer(p.estado) * 100)} % de su gasolina y diésel. No llegan empresas
        hasta que le llegue todo.
      </p>
    {/if}

    {#if sim.modo === 'realidad'}
      {@const r = sim.real.get(clavePolo(p.id))}
      {@const fr = fichaReal(clavePolo(p.id))}
      <p class="status" class:operando={r?.etapa === 'en-operacion'} class:por-construir={r?.etapa !== 'en-operacion'}>
        {r?.etapa === 'en-operacion' ? 'En operación' : r?.etapa === 'en-obra' ? 'En construcción' : 'Declarado, sin obra reportada'} · al {fechaLarga(sim.horas)}
      </p>
      {#if fr}
        <dl>
          {#if fr.anuncio}<div><dt>Declaratoria (DOF)</dt><dd>{fechaEnPalabras(fr.anuncio)}</dd></div>{/if}
          {#each fr.hitos ?? [] as h (h.fecha + h.texto)}
            <div><dt>{h.texto}</dt><dd>{fechaEnPalabras(h.fecha)}</dd></div>
          {/each}
          {#if fr.operacion}
            <div>
              <dt>{sim.horas >= horasDeFecha(fr.operacion) ? 'En operación desde' : 'Abrió, más adelante, el'}</dt>
              <dd>{fechaEnPalabras(fr.operacion)}</dd>
            </div>
          {/if}
        </dl>
        {#if fr.nota}<p class="nota">{fr.nota}</p>{/if}
        <p class="nota">
          Cuántas empresas tiene no se publica polo por polo: el visor no muestra ocupación ni empleos.
        </p>
        <details class="fuentes">
          <summary>Fuentes</summary>
          {#each fr.fuentesCitadas as c (c.url + c.fuente)}
            <p><a href={c.url} target="_blank" rel="noopener noreferrer">{c.fuente}</a></p>
          {/each}
        </details>
      {/if}
    {:else if obra.frentes && obra.fase !== 'operando'}
      <!-- Built front by front, from inside it. -->
      <p class="status" class:por-construir={obra.fase === 'por-construir'} class:en-obra={obra.fase === 'en-obra' && !obra.detenida} class:detenida={obra.detenida}>
        {obra.fase === 'por-construir'
          ? 'Por construir'
          : obra.detenida
            ? 'Construcción detenida: se acabó el dinero de Infraestructura'
            : `En construcción · ${obra.plan?.cuadrillas ?? 0} cuadrilla${obra.plan?.cuadrillas === 1 ? '' : 's'}`}
      </p>
      {#if obra.fase === 'en-obra'}
        <div class="barra"><span style:width="{obra.avance * 100}%"></span></div>
        <dl>
          <div><dt>Avance</dt><dd class="mono">{(obra.avance * 100).toFixed(1)} %</dd></div>
          <div><dt>Pagado</dt><dd class="mono">{mdp(obra.pagadoMdp)}</dd></div>
          <div><dt>Trabajando en la obra</dt><dd class="mono">{personas(obra.plan?.personasEnObra ?? 0)}</dd></div>
        </dl>
      {/if}
      <p class="nota">
        Este polo se construye por frentes (calles, agua, energía, servicios y la espuela de tren), cada uno con sus cuadrillas: entra a verlo.
      </p>
    {:else if obra.fase === 'por-construir' && plan}
      <p class="status por-construir">Por construir</p>
      <div class="cuadrillas" role="radiogroup" aria-label="Cuadrillas">
        <span class="label">Cuadrillas</span>
        {#each Array.from({ length: MAX_CUADRILLAS }, (_, i) => i + 1) as n (n)}
          <button
            class="ctl"
            class:is-active={cuadrillas === n}
            role="radio"
            aria-checked={cuadrillas === n}
            onclick={() => (cuadrillas = n)}
          >
            {n}
          </button>
        {/each}
      </div>
      <dl>
        <div><dt>Costo</dt><dd class="mono">{mdp(plan.costoMdp)}</dd></div>
        <div><dt>Duración</dt><dd class="mono">{meses(plan.meses)}</dd></div>
        <div><dt>Empleos en construcción</dt><dd class="mono">{personas(plan.personasEnObra)}</dd></div>
        <div>
          <dt
            title={empleosOficiales(p.id)
              ? 'Cifra oficial del polo'
              : `${EMPLEOS_POR_HA.toLocaleString('es-MX', { maximumFractionDigits: 1 })} por hectárea: los 300 mil empleos de los primeros 15 polos del Plan México entre su superficie (estimación del juego)`}
          >
            Empleos con el polo lleno
          </dt>
          <dd class="mono">{personas(plan.empleosLleno)}</dd>
        </div>
      </dl>
      {#if !ficha.alcanzable}
        <p class="aviso">
          La vía más cercana está a {personas(ficha.km ?? 0)} km. Construido, no llegarán empresas hasta que llegue el tren.
        </p>
      {:else}
        <p class="nota">Vía férrea a {personas(ficha.km ?? 0)} km: al terminarse tendrá su estación.</p>
      {/if}
      {#if alRitmo(plan) > plan.meses * 1.02}
        <p class="aviso">
          {Number.isFinite(alRitmo(plan))
            ? `Ese ritmo cuesta ${mdp(plan.costoMdp / plan.meses)} al mes y hoy llegan ${mdp(sim.ultimaMensualidad?.total ?? 0)}: con lo que hay y el presupuesto de cada año, tardaría unos ${meses(alRitmo(plan))}, si no hay otras obras.`
            : `La caja de Infraestructura (${mdp(sim.dinero)}) no alcanza: la obra se detendrá al ${personas((sim.dinero / plan.costoMdp) * 100)} %.`}
        </p>
      {/if}
      <div class="acciones">
        <button class="ctl construir" onclick={() => (confirmando = true)} disabled={sim.estado !== 'lista'}>
          Construir · {mdp(plan.costoMdp)}
        </button>
      </div>
    {:else if obra.fase === 'en-obra' && obra.plan}
      {@const faltanMeses = ((1 - obra.avance) * obra.plan.horas) / HORAS_POR_MES}
      <p class="status" class:detenida={obra.detenida} class:en-obra={!obra.detenida}>
        {obra.detenida ? 'Construcción detenida: se acabó el dinero de Infraestructura' : `En construcción · ${obra.plan.cuadrillas} cuadrilla${obra.plan.cuadrillas > 1 ? 's' : ''}`}
      </p>
      <div class="barra"><span style:width="{obra.avance * 100}%"></span></div>
      <dl>
        <div><dt>Avance</dt><dd class="mono">{(obra.avance * 100).toFixed(1)} %</dd></div>
        <div><dt>Termina en</dt><dd class="mono">{meses(faltanMeses)}</dd></div>
        <div><dt>Pagado</dt><dd class="mono">{mdp(obra.pagadoMdp)} de {mdp(obra.plan.costoMdp)}</dd></div>
        <div><dt>Trabajando en la obra</dt><dd class="mono">{personas(obra.detenida ? 0 : obra.plan.personasEnObra)}</dd></div>
      </dl>
    {:else if obra.fase === 'operando'}
      {@const conEnergia = ficha.energia?.alcanza ?? true}
      {@const conCombustible = sim.poloConCombustible(p.id)}
      <p class="status" class:operando={ficha.conectado && conEnergia && conCombustible} class:aislado={!ficha.conectado || !conEnergia || !conCombustible}>
        {!ficha.conectado
          ? 'Construido, sin tren: no llegan empresas'
          : obra.lotes && !obra.lotes.some((l) => l.sector)
            ? 'Operando: promueve sus lotes desde adentro'
            : !conEnergia
              ? 'Operando, sin energía en la región: no llegan empresas'
              : !conCombustible
                ? 'Operando, con desabasto de combustible en el estado: no llegan empresas'
                : 'Operando · llegan empresas'}
      </p>
      <div class="barra"><span style:width="{obra.ocupacion * 100}%"></span></div>
      <dl>
        <div><dt>Ocupación</dt><dd class="mono">{(obra.ocupacion * 100).toFixed(0)} %</dd></div>
        <div>
          <dt>Empleos permanentes</dt>
          <dd class="mono">{personas(obra.ocupacion * (obra.plan?.empleosLleno ?? 0))} de {personas(obra.plan?.empleosLleno ?? 0)}</dd>
        </div>
        <div>
          <dt>Tren</dt>
          <dd>{ficha.conectado ? `Estación a ${personas(ficha.km ?? 0)} km` : `Vía a ${personas(ficha.km ?? 0)} km`}</dd>
        </div>
      </dl>
      {#if obra.frentes && !conEspuela(obra)}
        <p class="aviso">Sin espuela no tiene estación: constrúyela desde adentro del polo.</p>
      {/if}
    {/if}
    {#if tieneInterior(p.id)}
      <div class="acciones">
        <button class="ctl construir" onclick={entrar} disabled={sim.estado !== 'lista' || entrando}>
          {entrando ? 'Entrando…' : 'Entrar al polo ›'}
        </button>
      </div>
    {/if}
  </section>

  {#if confirmando && plan}
    <div class="fondo-modal" role="presentation" onclick={() => (confirmando = false)}>
      <div
        class="modal panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-construir"
        tabindex="-1"
        onclick={(e) => e.stopPropagation()}
        onkeydown={(e) => e.stopPropagation()}
      >
        <p class="label">Construir polo</p>
        <h2 id="titulo-construir">{p.nombre}</h2>
        <p>
          Con {plan.cuadrillas} cuadrilla{plan.cuadrillas > 1 ? 's' : ''}: <b>{mdp(plan.costoMdp)}</b> en
          <b>{meses(plan.meses)}</b>, con {personas(plan.personasEnObra)} personas trabajando. Se paga conforme avanza.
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
  .ficha {
    position: fixed;
    top: 5.2rem;
    right: 1rem;
    z-index: 30;
    width: 272px;
    padding: 0.8rem 0.9rem 0.9rem;
    border-top: 2px solid var(--polo);
  }

  header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .nombre {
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

  .ficha > p.label {
    margin: 0.15rem 0 0;
  }

  .energia {
    margin: -0.35rem 0 0.6rem;
    font-size: 0.68rem;
    line-height: 1.4;
    color: var(--kt-fde68a);
  }

  .energia.sin-energia {
    color: var(--kt-ffc2c2);
  }

  .donde {
    margin: 0.1rem 0 0.6rem;
    font-size: 0.72rem;
    color: var(--muted);
  }

  .status {
    margin: 0 0 0.6rem;
    padding: 0.3rem 0.55rem;
    border-radius: 8px;
    font-size: 0.72rem;
  }

  .status.por-construir {
    border: 1px dashed var(--ks-f472b6-a500);
    color: var(--kt-f9c6dd);
  }

  .status.en-obra,
  .status.operando {
    background: var(--ks-f472b6-a140);
    color: var(--kt-ffd6ea);
  }

  .status.detenida,
  .status.aislado {
    background: var(--ks-f87171-a120);
    color: var(--kt-ffc2c2);
  }

  .cuadrillas {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    margin-bottom: 0.6rem;
  }

  .cuadrillas .label {
    margin-right: auto;
  }

  .cuadrillas .ctl {
    padding: 0.22rem 0.55rem;
    font-size: 0.72rem;
  }

  .cuadrillas .ctl.is-active {
    background: var(--ks-f472b6-a180);
    border-color: var(--ks-f472b6-a600);
    color: var(--kt-ffe4f1);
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
    background: var(--polo);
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


  .nota {
    color: var(--muted);
  }

  .aviso {
    color: var(--kt-ffc2c2);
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
    border-color: var(--ks-f472b6-a500);
    background: var(--ks-f472b6-a120);
    color: var(--kt-ffe4f1);
  }

  .construir:hover:not(:disabled) {
    background: var(--ks-f472b6-a220);
    border-color: var(--ks-f472b6-a700);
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
    width: min(380px, calc(100vw - 2rem));
    padding: 1rem 1.1rem 1.1rem;
    background: var(--glass-strong);
    border-top: 2px solid var(--polo);
  }

  .modal h2 {
    margin: 0.2rem 0 0.6rem;
    font-size: 1.05rem;
    font-weight: 600;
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

  @media (max-width: 900px) {
    .ficha {
      display: none;
    }
  }
</style>
