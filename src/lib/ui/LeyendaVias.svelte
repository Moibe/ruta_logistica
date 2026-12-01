<script lang="ts">
  import { trazo } from '$lib/ui/tema.svelte';
  import { onMount } from 'svelte';
  import { DUEÑOS } from '$lib/domain/red';
  import { COLOR_DUEÑO, COLOR_USO } from '$lib/map/simbolos';
  import { Plegable } from '$lib/state/plegable.svelte';
  import { nivelUso } from '$lib/domain/saturacion';
  import { sim } from '$lib/state/simulacion.svelte';
  import { grupoDueño, tablero } from '$lib/state/tablero.svelte';

  /**
   * The track's legend, in the left column under the trains' roster: what the
   * track's colour says (class, owner or use) and what each line means. Folds
   * to its title like the other panels of the column.
   */
  const MODOS = [
    { id: 'clase', label: 'Clase' },
    { id: 'dueño', label: 'Dueño' },
    { id: 'uso', label: 'Uso' },
  ] as const;
  const panel = new Plegable('leyenda-vias');

  /**
   * Which of the moving swatches have something to show on the map right now: a work going ahead,
   * one stopped, a saturated line. Only those move (the user's choice); the rest stay still.
   */
  const vivas = $derived.by(() => {
    sim.horas;
    let enCurso = false;
    let detenida = false;
    for (const o of sim.obrasVia.values()) {
      if (o.fase !== 'en-obra') continue;
      if (sim.modo === 'juego' && o.detenida) detenida = true;
      else enCurso = true;
    }
    let saturada = false;
    if (tablero.modoVias === 'uso' && sim.red)
      for (let i = 0; i < sim.red.vias.length && !saturada; i++)
        if (sim.red.vias[i].operando && nivelUso(sim.uso(i)?.uso ?? 0) === 'saturada') saturada = true;
    return { enCurso, detenida, saturada };
  });
  onMount(() => panel.recordar());
</script>

<section class="vias panel" class:plegado={panel.plegado} aria-label="Vías férreas">
  <button
    class="plegar"
    aria-expanded={!panel.plegado}
    title={panel.plegado ? 'Mostrar la leyenda de las vías' : 'Plegar la leyenda de las vías'}
    onclick={() => panel.alternar()}
  >
    <span class="label">Vías férreas</span>
    <svg class="flecha" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2.5 7.5 6 4l3.5 3.5" /></svg>
  </button>
  {#if !panel.plegado}
    <!-- What's drawn over the track whatever its colour: whose work it is and whether it runs. Above the
         switch, since it holds in the three modes. -->
    <span class="label situacion">Situación</span>
    <ul class="leyenda">
      <li><span class="raya estado"></span>Obra del Estado{sim.modo === 'realidad' ? ' en operación' : ''}</li>
      <li><span class="raya en-obra" class:viva={vivas.enCurso}></span>En construcción</li>
      {#if sim.modo === 'realidad'}
        <li><span class="raya anunciada"></span>Anunciada</li>
      {:else}
        <!-- A work the till can't pay for stops: its line turns red. -->
        <li><span class="raya detenida" class:viva={vivas.detenida}></span>Construcción detenida</li>
      {/if}
      <li><span class="raya muerta"></span>Fuera de operación</li>
    </ul>
    <!-- The colour of the track: by class, owner or use. -->
    <span class="label situacion">Color</span>
    <div class="modos" role="group" aria-label="Color de las vías">
      {#each MODOS as m (m.id)}
        <button class="modo" aria-pressed={tablero.modoVias === m.id} onclick={() => (tablero.modoVias = m.id)}>{m.label}</button>
      {/each}
    </div>
    <ul class="leyenda">
      {#if tablero.modoVias === 'clase'}
        <!-- What the map draws in this mode: primary track thicker and brighter, secondary thinner and fainter. -->
        <li><span class="raya primaria"></span>Primaria</li>
        <li><span class="raya secundaria"></span>Secundaria</li>
      {:else if tablero.modoVias === 'dueño'}
        <!-- Each owner can be unchecked: its track leaves the map. -->
        {#each Object.entries(DUEÑOS) as [id, d] (id)}
          {#if id === 'FIT' || (id !== 'ADMICARGA' && id !== 'EST')}
            {@const grupo = grupoDueño(id)}
            <li>
              <label class="dueño">
                <input type="checkbox" checked={!tablero.dueñosOcultos.includes(grupo)} onchange={() => tablero.alternarDueño(grupo)} />
                {#if id === 'FIT'}
                  <!-- The State's own track in one row: the Isthmus railway it had in 2018 and the player's works. -->
                  <span class="raya estado"></span>Del Estado · Istmo y tus obras
                {:else}
                  <span class="raya" style:background={trazo(COLOR_DUEÑO[id])}></span>{d.nombre}
                {/if}
              </label>
            </li>
          {/if}
        {/each}
      {:else if tablero.modoVias === 'uso'}
        <!-- As on the map: the fuller, the thicker; saturated, it blinks. -->
        <li><span class="raya uso holgada" style:background={trazo(COLOR_USO.holgada)}></span>Holgada · hasta 60 %</li>
        <li><span class="raya uso cargada" style:background={trazo(COLOR_USO.cargada)}></span>Cargada · los trenes frenan</li>
        <li><span class="raya uso saturada" class:viva={vivas.saturada} style:background={trazo(COLOR_USO.saturada)}></span>Saturada · más de lo que cabe</li>
      {/if}
    </ul>
  {/if}
</section>

<style>
  .vias {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    padding: 0.5rem 0.55rem 0.55rem;
    font-size: 0.7rem;
  }

  .plegar {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.1rem 0.15rem;
    border: 0;
    background: none;
    color: var(--muted);
    cursor: pointer;
  }

  .plegar .label {
    flex: 1;
    text-align: left;
    font-size: 0.62rem;
  }

  .plegar:hover {
    color: var(--ink);
  }

  .flecha {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
    transition: transform 0.15s;
  }

  .plegado .flecha {
    transform: rotate(180deg);
  }

  .modos {
    display: flex;
    gap: 0.25rem;
    padding: 0.2rem;
    border-radius: 9px;
    background: var(--ks-ffffff-a30);
    border: 1px solid var(--line);
  }

  .modo {
    flex: 1;
    padding: 0.25rem 0;
    border: 0;
    border-radius: 7px;
    background: none;
    font-size: 0.68rem;
    color: var(--muted);
    cursor: pointer;
  }

  .modo:hover {
    color: var(--ink);
  }

  .modo[aria-pressed='true'] {
    background: var(--ks-ffd166-a140);
    color: var(--kt-fff1cc);
  }

  /* Each block's subtitle, under a line: the situation (every mode) and the colour (the switch). */
  .situacion {
    padding: 0.35rem 0.15rem 0;
    border-top: 1px solid var(--line);
    font-size: 0.56rem;
  }

  .leyenda {
    list-style: none;
    margin: 0;
    padding: 0 0.15rem;
    display: grid;
    gap: 0.28rem;
    color: var(--muted);
  }

  .leyenda li {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .raya {
    flex: none;
    width: 16px;
    height: 3px;
    border-radius: 2px;
  }

  .raya.estado {
    height: 4px;
    background: var(--ks-f4f1de);
    box-shadow: 0 0 0 1px var(--ks-f4f1de-a350);
  }

  /* A work going ahead: caution tape, yellow dashes on a dark casing that run, as on the map. */
  .raya.en-obra {
    height: 3px;
    border-radius: 0;
    background: repeating-linear-gradient(90deg, var(--ks-facc15) 0 5px, var(--ks-0a0e16-a850) 5px 9px);
    background-size: 9px 3px;
  }

  /* A swatch moves only while there's one of its kind on the map: still otherwise. */
  .raya.en-obra.viva {
    animation: cinta 0.65s linear infinite;
  }

  @keyframes cinta {
    from {
      background-position: 0 0;
    }
    to {
      background-position: 9px 0;
    }
  }

  /* The same strokes as the map's track in «Clase». */
  .raya.primaria {
    height: 3px;
    background: var(--ks-ffd166-a720);
  }

  .raya.secundaria {
    height: 2px;
    background: var(--ks-ffd166-a360);
  }

  /* By owner, each row a checkbox: unchecked, its track leaves the map. */
  .dueño {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    cursor: pointer;
  }

  .dueño input {
    flex: none;
    width: 0.8rem;
    height: 0.8rem;
    margin: 0;
    accent-color: var(--accent);
    cursor: pointer;
  }

  .dueño:has(input:not(:checked)) {
    opacity: 0.45;
  }

  /* By use, the width as on the map (1, 2.2 and 3.4 px); saturated, blinking. */
  .raya.uso.holgada {
    height: 1.5px;
  }

  .raya.uso.cargada {
    height: 2.5px;
  }

  .raya.uso.saturada {
    height: 4px;
    box-shadow: 0 0 6px var(--ks-f87171-a800);
  }

  /* A stopped work is a call to action: strong red, blinking, as on the map. */
  .raya.detenida {
    height: 3px;
    background: var(--ks-ff3b3b);
    box-shadow: 0 0 6px var(--ks-ff3232-a800);
  }

  .raya.uso.saturada.viva,
  .raya.detenida.viva {
    animation: parpadeo 0.9s ease-in-out infinite alternate;
  }

  @keyframes parpadeo {
    from {
      opacity: 1;
    }
    to {
      opacity: 0.35;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .raya.viva {
      animation: none;
    }
  }

  .raya.anunciada {
    height: 0;
    border-top: 2px dotted var(--ks-f4f1de-a500);
  }

  .raya.muerta {
    height: 0;
    border-top: 2px dashed var(--ks-8aa4c2-a550);
    border-radius: 0;
  }
</style>
