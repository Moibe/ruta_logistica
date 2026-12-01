<script lang="ts">
  import { goto } from '$app/navigation';
  import { comercioDe, TIPOS_CARGA } from '$lib/domain/comercioMar';
  import { factorComercio, faseObraPuerto, puertoInterior, tieneInteriorPuerto } from '$lib/domain/puertosInterior';
  import { PUERTOS } from '$lib/domain/sitios';
  import { sim } from '$lib/state/simulacion.svelte';
  import { tablero } from '$lib/state/tablero.svelte';

  /**
   * A port's card on the board: who runs it, its trade and how its works
   * stand, and the way into its close-up. The trade's detail stays on the
   * map's hover card.
   */
  const puerto = $derived(tablero.puertoSel ? (PUERTOS.find((p) => p.id === tablero.puertoSel) ?? null) : null);

  // A train or ship picked elsewhere takes the card's place.
  $effect(() => {
    if (sim.seleccion) tablero.puertoSel = null;
  });

  const ficha = $derived.by(() => {
    sim.horas;
    const p = puerto;
    const d = p ? puertoInterior(p.id) : null;
    if (!p || !d) return null;
    const e = sim.puertos.get(p.id);
    const fases = d.obras.map((o) => (e ? faseObraPuerto(p.id, o, e, sim.horas) : 'por-construir'));
    const com = comercioDe(`puerto:${p.id}`);
    return {
      p,
      d,
      obras: d.obras.length,
      enObra: fases.filter((f) => f === 'en-obra' || f === 'terminal-en-obra' || f === 'en-concurso').length,
      hechas: fases.filter((f) => f === 'en-servicio').length,
      porCeder: fases.filter((f) => f === 'por-ceder').length,
      toneladas: (com ? TIPOS_CARGA.reduce((t, k) => t + com.exp[k] + com.imp[k], 0) : 0) * factorComercio(p.id, e, sim.horas),
    };
  });

  let entrando = $state(false);
  function entrar() {
    if (!puerto || entrando) return;
    const id = puerto.id;
    entrando = true;
    tablero.entrarPuerto(id);
    setTimeout(() => {
      entrando = false;
      goto(`/mexico/puerto/${id}`);
    }, 950);
  }
</script>

{#if ficha}
  {@const { p, d } = ficha}
  <section class="ficha panel">
    <header>
      <span class="nombre">{p.nombre}</span>
      <button class="close" onclick={() => (tablero.puertoSel = null)} aria-label="Cerrar">×</button>
    </header>
    <p class="label">Puerto · {p.litoral === 'pacifico' ? 'Pacífico' : 'Golfo'}</p>
    <p class="donde">{d.administra}</p>
    <dl>
      {#if ficha.toneladas > 0}
        <div>
          <dt>Comercio por mar al año</dt>
          <dd class="mono">{(ficha.toneladas / 1e6).toLocaleString('es-MX', { maximumFractionDigits: 1 })} Mt</dd>
        </div>
      {/if}
      <div>
        <dt>Obras de ampliación</dt>
        <dd class="mono">{ficha.obras ? `${ficha.hechas} de ${ficha.obras} hechas` : 'sin cifras'}</dd>
      </div>
      {#if ficha.enObra}
        <div><dt>En construcción o en concurso</dt><dd class="mono">{ficha.enObra}</dd></div>
      {/if}
    </dl>
    {#if ficha.porCeder && sim.modo === 'juego'}
      <p class="aviso">Tiene {ficha.porCeder === 1 ? 'una terminal' : `${ficha.porCeder} terminales`} esperando contrato.</p>
    {/if}
    {#if tieneInteriorPuerto(p.id)}
      <div class="acciones">
        <button class="ctl entrar" onclick={entrar} disabled={sim.estado !== 'lista' || entrando}>
          {entrando ? 'Entrando…' : 'Entrar al puerto ›'}
        </button>
      </div>
    {/if}
  </section>
{/if}

<style>
  .ficha {
    position: fixed;
    top: 5.2rem;
    right: 1rem;
    z-index: 30;
    width: 272px;
    padding: 0.8rem 0.9rem 0.9rem;
    border-top: 2px solid var(--accent);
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

  .donde {
    margin: 0.1rem 0 0.6rem;
    font-size: 0.72rem;
    color: var(--muted);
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

  .aviso {
    margin: 0.6rem 0 0;
    font-size: 0.68rem;
    line-height: 1.4;
    color: var(--kt-fde68a);
  }

  .acciones {
    display: flex;
    margin-top: 0.85rem;
    padding-top: 0.7rem;
    border-top: 1px solid var(--line);
  }

  .entrar {
    flex: 1;
    justify-content: center;
    padding: 0.38rem 0.5rem;
    font-size: 0.74rem;
    border-color: var(--ks-4cc9ff-a500);
    background: var(--ks-4cc9ff-a120);
    color: var(--kt-d6f2ff);
  }

  .entrar:hover:not(:disabled) {
    background: var(--ks-4cc9ff-a240);
  }

  .entrar:disabled {
    opacity: 0.45;
    cursor: default;
  }

  @media (max-width: 900px) {
    .ficha {
      display: none;
    }
  }
</style>
