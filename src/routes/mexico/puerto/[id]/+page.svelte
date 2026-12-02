<script lang="ts">
  import { goto } from '$app/navigation';
  import InteriorPuerto from '$lib/map/InteriorPuerto.svelte';
  import Erario from '$lib/ui/Erario.svelte';
  import PanelPuerto from '$lib/ui/PanelPuerto.svelte';
  import Reloj from '$lib/ui/Reloj.svelte';
  import { cargarPuerto, type GeoPuerto } from '$lib/domain/puertoGeo';
  import { PUERTOS } from '$lib/domain/sitios';
  import { sim } from '$lib/state/simulacion.svelte';
  import { tablero } from '$lib/state/tablero.svelte';

  /**
   * A port from inside: its close-up (`InteriorPuerto`) and what the State
   * decides there (`PanelPuerto`), with the clock and the State's money as on
   * the board — the game keeps running in here.
   */
  let { data } = $props();
  const id = $derived(data.id);
  const puerto = $derived(PUERTOS.find((p) => p.id === id)!);

  let geo = $state<GeoPuerto | null>(null);
  /** The zone picked, on the map or in the panel. */
  let zonaSel = $state<string | null>(null);
  let error = $state<string | null>(null);
  let mapa = $state<ReturnType<typeof InteriorPuerto> | null>(null);

  $effect(() => {
    const actual = id;
    geo = null;
    zonaSel = null;
    cargarPuerto(actual)
      .then((g) => {
        if (actual === id) geo = g;
      })
      .catch((e) => (error = String(e)));
  });

  // The game, loaded and running here too (a direct link lands here first).
  $effect(() => {
    sim.cargar();
  });
  $effect(() => sim.attach());

  function volver() {
    tablero.salirPuerto(id);
    goto('/mexico');
  }

  function onKey(e: KeyboardEvent) {
    // A dialog open takes the Escape for itself.
    if (e.key === 'Escape' && !document.querySelector('.fondo-modal')) volver();
  }
</script>

<svelte:head>
  <title>Ruta Logística · Puerto de {puerto.nombre} por dentro</title>
</svelte:head>

<svelte:window onkeydown={onKey} />

{#if geo}
  <InteriorPuerto bind:this={mapa} {geo} bind:zonaSel />
{:else}
  <p class="cargando">{error ?? 'Entrando al puerto…'}</p>
{/if}
<Reloj />
<Erario />
<div class="columna">
  <nav class="migas panel">
    <div class="botones">
      <button class="ctl" onclick={volver}>← México</button>
      <button class="ctl" onclick={() => mapa?.encuadrar()} disabled={!geo}>Reencuadrar</button>
    </div>
    <p class="label">Puerto</p>
    <p class="nombre">{puerto.nombre} <span>por dentro</span></p>
    <ul class="leyenda">
      <li><span class="m obra"></span>Obra de ampliación (numerada)</li>
      <li><span class="m aduana"></span>Aduana</li>
      <li><span class="m muelle"></span>Muelle</li>
      <li><span class="m rompeolas"></span>Rompeolas y escolleras</li>
      <li><span class="m recinto"></span>Recinto portuario</li>
      <li><span class="m via"></span>Vía férrea</li>
      <li><span class="m tanque"></span>Tanques</li>
      <li><span class="m barcos"><i class="contenedores"></i><i class="granel"></i><i class="general"></i><i class="tanque"></i><i class="crucero"></i></span>Barcos: contenedores, granel, carga general, petróleo, cruceros</li>
    </ul>
    <p class="ayuda">Arrastra para moverte, la rueda acerca. Elige una obra en el mapa o en la lista. Esc vuelve al tablero.</p>
  </nav>
</div>
<PanelPuerto {id} bind:zonaSel onIr={(z) => mapa?.irAZona(z)} />

<style>
  .cargando {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    margin: 0;
    color: var(--muted);
    font-size: 0.85rem;
  }

  .columna {
    position: fixed;
    top: 6.55rem;
    left: 1rem;
    z-index: 30;
    width: 260px;
  }

  .migas {
    padding: 0.75rem 0.85rem 0.8rem;
    border-top: 2px solid var(--accent);
  }

  .botones {
    display: flex;
    gap: 0.4rem;
    margin-bottom: 0.6rem;
  }

  .botones .ctl {
    padding: 0.3rem 0.65rem;
    font-size: 0.74rem;
  }

  .migas .label {
    margin: 0;
  }

  .nombre {
    margin: 0.1rem 0 0.55rem;
    font-size: 1rem;
    font-weight: 600;
  }

  .nombre span {
    font-weight: 400;
    color: var(--muted);
  }

  .leyenda {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.28rem;
    font-size: 0.7rem;
    color: var(--muted);
  }

  .leyenda li {
    display: flex;
    align-items: center;
    gap: 0.45rem;
  }

  .m {
    flex: none;
    width: 16px;
    height: 10px;
    border-radius: 2px;
  }

  .m.obra,
  .m.aduana {
    width: 10px;
    height: 10px;
    margin: 0 3px;
    border-radius: 50%;
    border: 1.6px solid var(--ks-ffd166);
  }

  .m.aduana {
    border-color: var(--ks-a7f3d0);
  }

  .m.muelle {
    height: 3px;
    background: var(--ks-d6e4f3);
  }

  .m.rompeolas {
    height: 4px;
    background: var(--ks-8aa4c2);
  }

  .m.recinto {
    background: var(--ks-4cc9ff-a160);
    border: 1px solid var(--ks-4cc9ff-a400);
  }

  /* Ships: four hulls, one per kind. */
  .m.barcos {
    display: flex;
    gap: 1px;
    height: 8px;
    background: none;
  }

  .m.barcos i {
    flex: 1;
    border-radius: 1px 4px 4px 1px;
  }

  .m.barcos .contenedores {
    background: var(--ks-4cc9ff);
  }

  .m.barcos .granel {
    background: var(--ks-c9a26b);
  }

  .m.barcos .general {
    background: var(--ks-a78bfa);
  }

  .m.barcos .tanque {
    background: var(--ks-e3935a);
  }

  .m.barcos .crucero {
    background: var(--ks-f4f1de);
  }

  .m.via {
    height: 3px;
    background: var(--ks-ffd166);
  }

  .m.tanque {
    width: 10px;
    height: 10px;
    margin: 0 3px;
    border-radius: 50%;
    background: var(--ks-e0a458-a300);
    border: 1px solid var(--ks-e0a458-a700);
  }

  .ayuda {
    margin: 0.6rem 0 0;
    font-size: 0.64rem;
    line-height: 1.4;
    color: var(--dim);
  }
</style>
