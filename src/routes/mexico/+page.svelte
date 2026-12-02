<script lang="ts">
  import { onMount } from 'svelte';
  import MexicoMap from '$lib/map/MexicoMap.svelte';
  import Capas from '$lib/ui/Capas.svelte';
  import CatalogoObras from '$lib/ui/CatalogoObras.svelte';
  import Programas from '$lib/ui/Programas.svelte';
  import Erario from '$lib/ui/Erario.svelte';
  import FichaPolo from '$lib/ui/FichaPolo.svelte';
  import FichaPuerto from '$lib/ui/FichaPuerto.svelte';
  import LeyendaVias from '$lib/ui/LeyendaVias.svelte';
  import Flota from '$lib/ui/Flota.svelte';
  import Reloj from '$lib/ui/Reloj.svelte';
  import Trazado from '$lib/ui/Trazado.svelte';
  import { columna, type PanelColumna } from '$lib/state/columna.svelte';
  import { sim } from '$lib/state/simulacion.svelte';
  import { tablero } from '$lib/state/tablero.svelte';

  onMount(() => {
    columna.recordar();
    tablero.recordarCapas();
  });

  /** Which panels of the column are showing now. */
  const visible = (id: PanelColumna) =>
    // The catalog of works or the programs take the column's place while they're open.
    tablero.catalogo || tablero.programas
      ? false
      : id === 'trenes'
        ? sim.modo === 'juego' && tablero.listas.tren
        : id === 'vias'
          ? tablero.capas.vias
          : sim.modo === 'juego' && tablero.listas.barco;

  /** The actions' keys: B builds, T the trains, N the ships (naves), P the programs. Not while typing, nor with a dialog open. */
  function teclas(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const t = e.target as HTMLElement | null;
    if (t?.closest('input, textarea, select, [contenteditable], [role="dialog"]') || document.querySelector('[role="dialog"]')) return;
    const k = e.key.toLowerCase();
    if (k === 'b') tablero.catalogo ? tablero.cerrarCatalogo() : tablero.abrirCatalogo();
    else if (k === 't' && sim.modo === 'juego') tablero.alternarLista('tren');
    else if (k === 'n' && sim.modo === 'juego') tablero.alternarLista('barco');
    else if (k === 'p') tablero.programas ? tablero.cerrarProgramas() : tablero.abrirProgramas();
    else return;
    e.preventDefault();
  }

  // A panel is dragged by its header (the strip with its title and fold button), not by its list:
  // the press that starts the drag has to land there.
  let desdeCabecera = $state(false);
  const enCabecera = (e: PointerEvent) => {
    const t = e.target as HTMLElement;
    desdeCabecera = !!t.closest('header, .plegar') && !t.closest('button:not(.plegar)');
  };

  function empezar(e: DragEvent, id: PanelColumna) {
    if (!desdeCabecera) {
      e.preventDefault();
      return;
    }
    columna.arrastrando = id;
    e.dataTransfer?.setData('text/plain', id);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  }

  function pasar(e: DragEvent, id: PanelColumna) {
    if (!columna.arrastrando || columna.arrastrando === id) return;
    e.preventDefault();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const antes = e.clientY < r.top + r.height / 2;
    if (columna.sobre?.id !== id || columna.sobre.antes !== antes) columna.sobre = { id, antes };
  }
</script>

<svelte:head>
  <title>Ruta Logística · México</title>
</svelte:head>

<svelte:window onkeydown={teclas} />

<MexicoMap />
<Reloj />
<Erario />
<!-- The left column, under the clock: the trains' roster, the track's legend and the ships' roster, in the order the player drags them into. -->
<div class="columna" role="list" ondragend={() => columna.soltar()}>
  {#each columna.orden as id (id)}
    {#if visible(id)}
      <div
        class="arrastrable"
        class:arrastrando={columna.arrastrando === id}
        class:antes={columna.sobre?.id === id && columna.sobre.antes}
        class:despues={columna.sobre?.id === id && !columna.sobre.antes}
        draggable="true"
        role="listitem"
        onpointerdown={enCabecera}
        ondragstart={(e) => empezar(e, id)}
        ondragover={(e) => pasar(e, id)}
        ondragleave={() => columna.sobre?.id === id && (columna.sobre = null)}
        ondrop={(e) => {
          e.preventDefault();
          columna.soltar();
        }}
      >
        {#if id === 'trenes'}
          <Flota tipo="tren" />
        {:else if id === 'vias'}
          <LeyendaVias />
        {:else}
          <Flota tipo="barco" />
        {/if}
      </div>
    {/if}
  {/each}
</div>
<!-- The layers, in a bar along the bottom edge. -->
<Capas />
{#if sim.modo === 'juego'}
  <Trazado />
{/if}
<FichaPolo />
<FichaPuerto />
<CatalogoObras />
<Programas />

<style>
  /* No backdrop or transform here: the vehicle card inside Flota is fixed to the window. */
  .columna {
    position: fixed;
    top: 6.55rem;
    left: 1rem;
    bottom: calc(1rem + var(--vistas-alto) + 0.6rem);
    z-index: 30;
    width: 260px;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    pointer-events: none;
  }

  .columna > :global(*) {
    pointer-events: auto;
  }

  /* Each panel can be dragged by its header to another place in the column. */
  .arrastrable {
    position: relative;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }

  .arrastrable :global(> * > header),
  .arrastrable :global(> * > .plegar) {
    cursor: grab;
  }

  .arrastrable.arrastrando {
    opacity: 0.45;
  }

  .arrastrable.arrastrando :global(> * > header),
  .arrastrable.arrastrando :global(> * > .plegar) {
    cursor: grabbing;
  }

  /* Where it would land: a line above or below the panel under the cursor. */
  .arrastrable.antes::before,
  .arrastrable.despues::after {
    content: '';
    position: absolute;
    left: 0.4rem;
    right: 0.4rem;
    height: 2px;
    border-radius: 1px;
    background: var(--accent);
    box-shadow: 0 0 6px var(--accent);
    pointer-events: none;
  }

  .arrastrable.antes::before {
    top: -0.3rem;
  }

  .arrastrable.despues::after {
    bottom: -0.3rem;
  }
</style>
