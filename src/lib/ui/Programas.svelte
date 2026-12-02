<script lang="ts">
  import { añoDe, fechaLarga } from '$lib/domain/calendario';
  import {
    ANUAL_BIEN,
    CALENDARIO_DATO,
    ESTADOS_BIEN,
    fechaReal,
    FUENTES_BIEN,
    programaReal,
    REGLAS_BIEN,
    TOTAL_BIEN,
  } from '$lib/domain/fertBienestar';
  import { sim } from '$lib/state/simulacion.svelte';
  import { tablero } from '$lib/state/tablero.svelte';
  import { mdp, personas } from './formato';
  import { nombreCorto } from '$lib/domain/sitios';

  /**
   * The State's programs, on the left like the catalog of works (it's an action: «🌽 Programas», key
   * P). For now one: Fertilizantes para el Bienestar (`fertBienestar.ts`), turned on state by state,
   * in the whole country or as it really went, with what each state asks for and what got there. In
   * Realidad, what the program really did that year.
   */
  const juego = $derived(sim.modo === 'juego');

  const filas = $derived.by(() => {
    sim.horas;
    sim.programa;
    return ESTADOS_BIEN.map((e) => ({ e, ...sim.programaEn(e), enlace: sim.enlaceDe(e) }))
      .sort((a, b) => b.t - a.t);
  });

  const resumen = $derived.by(() => {
    const activos = filas.filter((x) => x.activo);
    const año = String(añoDe(sim.horas));
    const c = sim.programaCuenta[año];
    return {
      activos: activos.length,
      pide: activos.reduce((s, x) => s + x.t, 0),
      productores: activos.reduce((s, x) => s + x.productores, 0),
      atendidos: filas.reduce((s, x) => s + x.atendidos, 0),
      maiz: filas.reduce((s, x) => s + x.maiz, 0),
      año,
      cuenta: c,
    };
  });

  const real = $derived(programaReal(añoDe(sim.horas)));
  const pct = (x: number) => `${Math.round(x * 100)} %`;
  const t = (n: number) => `${personas(n)} t`;
  const desde = (e: string) => {
    const h = fechaReal(e);
    return h > sim.horas ? `desde el ${fechaLarga(h)}` : '';
  };
</script>

{#if tablero.programas}
  <section class="programas panel" aria-label="Programas">
    <header>
      <span class="titulo"><span aria-hidden="true">🌽</span> Programas</span>
      <button class="close" onclick={() => tablero.cerrarProgramas()} aria-label="Cerrar">×</button>
    </header>
    <h2>Fertilizantes para el Bienestar</h2>
    <p class="sub">
      El Estado regala urea y DAP a productores pequeños: hasta {REGLAS_BIEN.kgProductor} kg cada uno. {REGLAS_BIEN.tamanoDato}
    </p>

    {#if juego}
      <div class="modos" role="group" aria-label="Dónde opera">
        <button class="ctl" aria-pressed={sim.programa.modo === 'real'} onclick={() => sim.programaComo('real')} title={CALENDARIO_DATO}>Como en la realidad</button>
        <button class="ctl" aria-pressed={sim.programa.modo === 'elegido' && sim.programa.estados.length === ESTADOS_BIEN.length} onclick={() => sim.programaComo('todo')}>Todo el país</button>
        <button class="ctl" aria-pressed={sim.programa.modo === 'elegido' && sim.programa.estados.length === 0} onclick={() => sim.programaComo('nada')}>Ninguno</button>
      </div>
      <dl>
        <div><dt>Opera en</dt><dd class="mono">{resumen.activos === 0 ? 'ningún estado' : resumen.activos === 1 ? 'un estado' : `${resumen.activos} estados`}</dd></div>
        {#if resumen.activos}
          <div><dt>Pide al año</dt><dd class="mono">{t(resumen.pide)} · {mdp((resumen.pide * REGLAS_BIEN.precioPorT) / 1e6)}</dd></div>
        {/if}
        <div><dt>Productores atendidos</dt><dd class="mono">{personas(resumen.atendidos)} de {personas(resumen.productores)}</dd></div>
        <div><dt>Entregado en {resumen.año}</dt><dd class="mono">{t(resumen.cuenta?.t ?? 0)}</dd></div>
        <div><dt>Pagado en {resumen.año} (Infraestructura)</dt><dd class="mono">{mdp(resumen.cuenta?.pagadoMdp ?? 0)}</dd></div>
        <div><dt>De eso, a la caja de Pemex</dt><dd class="mono">{mdp(resumen.cuenta?.aPemexMdp ?? 0)}</dd></div>
        <div><dt>Maíz de más, al año</dt><dd class="mono">{t(resumen.maiz)}</dd></div>
      </dl>
      {#if resumen.activos && sim.dinero < 1}
        <p class="aviso">La caja de Infraestructura está vacía: el fertilizante del programa espera a bordo hasta que haya con qué pagarlo.</p>
      {/if}

      <ol class="estados">
        {#each filas as x (x.e)}
          <li class:activo={x.activo}>
            <label>
              <input type="checkbox" checked={x.activo} onchange={() => sim.alternarPrograma(x.e)} />
              <span class="nombre">{x.nombre}</span>
              <span class="datos mono">{t(x.t)}</span>
            </label>
            <p class="linea">
              {personas(x.productores)} productores
              {#if x.activo || x.recibido >= 1}
                · llegó {pct(x.cumple)} en el último año
              {/if}
              {#if sim.programa.modo === 'real' && !x.activo}
                · {desde(x.e)}
              {/if}
            </p>
            {#if x.enlace}
              <p class="linea tenue">Sin estación: se entrega en {nombreCorto(x.enlace)} y sigue en camión.</p>
            {/if}
          </li>
        {/each}
      </ol>
    {:else if real}
      <dl>
        <div><dt>En {real.año}</dt><dd class="mono">{real.año === 2019 ? 'Guerrero' : real.año <= 2021 ? '4 estados' : real.año === 2022 ? '9 estados' : '32 estados'}</dd></div>
        <div><dt>Entregó</dt><dd class="mono">{t(real.t)}</dd></div>
        <div><dt>Productores</dt><dd class="mono">{personas(real.productores)}</dd></div>
        <div><dt>Ejerció</dt><dd class="mono">{mdp(real.ejercidoMdp)} (aprobado {mdp(real.aprobadoMdp)})</dd></div>
      </dl>
      {#if real.comunicado}<p class="nota">Las toneladas y los productores de {real.año} son de un comunicado de Agricultura, redondeados.</p>{/if}
      <p class="nota">{CALENDARIO_DATO}</p>
    {:else}
      <p class="nota">El programa empezó en 2019, en Guerrero.</p>
    {/if}

    <p class="nota">{REGLAS_BIEN.soloTrenDato} {REGLAS_BIEN.sinViaDato} {REGLAS_BIEN.origenDato}</p>
    <p class="nota">{REGLAS_BIEN.precioDato}</p>
    <p class="nota"><b>Lo que logra.</b> {REGLAS_BIEN.efectoDato}</p>
    <p class="nota">{REGLAS_BIEN.cumplimientoDato}</p>
    <details class="fuentes">
      <summary>Fuentes ({FUENTES_BIEN.length})</summary>
      {#each FUENTES_BIEN as f (f.url)}
        <p><a href={f.url} target="_blank" rel="noreferrer">{f.fuente}</a></p>
      {/each}
      <p>De 2019 a 2025: {Object.entries(ANUAL_BIEN).map(([a, v]) => `${a}, ${personas(v.t)} t`).join('; ')}.</p>
    </details>
  </section>
{/if}

<style>
  /* On the left, in the column's place under the clock, like the catalog of works. */
  .programas {
    position: fixed;
    top: 6.55rem;
    left: 1rem;
    z-index: 31;
    width: 320px;
    max-height: calc(100vh - 6.55rem - 1rem - var(--vistas-alto) - 0.6rem);
    overflow-y: auto;
    padding: 0.8rem 0.9rem 0.9rem;
    border-top: 2px solid var(--ks-facc15);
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

  h2 {
    margin: 0.55rem 0 0.15rem;
    font-size: 0.86rem;
    font-weight: 600;
    color: color-mix(in srgb, var(--kt-facc15), var(--ink) var(--tinta-mezcla));
  }

  .sub {
    margin: 0.15rem 0 0.5rem;
    font-size: 0.7rem;
    line-height: 1.45;
    color: var(--muted);
  }

  .modos {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    margin: 0 0 0.55rem;
  }

  .modos .ctl {
    flex: 1 0 auto;
    justify-content: center;
    padding: 0.25rem 0.5rem;
    font-size: 0.7rem;
  }

  .modos .ctl[aria-pressed='true'] {
    border-color: var(--ks-facc15);
    background: var(--ks-facc15-a120);
  }

  dl {
    display: grid;
    gap: 0.2rem;
    margin: 0 0 0.6rem;
    font-size: 0.72rem;
  }

  dl > div {
    display: flex;
    justify-content: space-between;
    gap: 0.6rem;
  }

  dt {
    color: var(--muted);
  }

  dd {
    margin: 0;
    text-align: right;
  }

  .estados {
    list-style: none;
    margin: 0 0 0.6rem;
    padding: 0;
    display: grid;
    gap: 0.3rem;
  }

  .estados li {
    padding: 0.35rem 0.5rem;
    border: 1px solid var(--line);
    border-left: 2px solid var(--line);
    border-radius: 8px;
  }

  .estados li.activo {
    border-left-color: var(--ks-facc15);
  }

  label {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    cursor: pointer;
  }

  input {
    accent-color: var(--ks-facc15);
  }

  .nombre {
    flex: 1;
    font-size: 0.76rem;
  }

  .datos {
    font-size: 0.66rem;
    color: var(--muted);
  }

  .linea {
    margin: 0.15rem 0 0 1.5rem;
    font-size: 0.66rem;
    color: var(--muted);
  }

  .linea.tenue {
    color: var(--dim);
  }

  .nota,
  .aviso {
    margin: 0 0 0.5rem;
    font-size: 0.68rem;
    line-height: 1.45;
    color: var(--muted);
  }

  .nota b {
    color: var(--dim);
    font-weight: 600;
  }

  .aviso {
    color: var(--kt-ffc2c2);
  }

  .fuentes {
    font-size: 0.66rem;
    color: var(--muted);
  }

  .fuentes summary {
    cursor: pointer;
  }

  .fuentes p {
    margin: 0.3rem 0;
  }

  .fuentes a {
    color: var(--muted);
  }
</style>
