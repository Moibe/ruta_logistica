<script lang="ts">
  import { untrack } from 'svelte';
  import { fechaLarga } from '$lib/domain/calendario';
  import { comercioDe, NOMBRE_CARGA, TIPOS_CARGA } from '$lib/domain/comercioMar';
  import { MAX_CUADRILLAS, HORAS_POR_MES } from '$lib/domain/obras';
  import {
    aduanaDelPuerto,
    agregaObra,
    aportePuerto,
    beneficiosObra,
    caladoPuerto,
    diasCierre,
    diasDespacho,
    faseObraPuerto,
    factorComercio,
    fuentePuerto,
    ingresoPuerto,
    llenado,
    ofertas,
    pagoContrato,
    presupuestoObraPuerto,
    puertoInterior,
    REGLAS_PUERTOS,
    ZONA_ADUANA,
    type ModoContrato,
    type ObraPuerto,
  } from '$lib/domain/puertosInterior';
  import { PUERTOS } from '$lib/domain/sitios';
  import { sim } from '$lib/state/simulacion.svelte';
  import { mdp, meses, personas } from './formato';

  /**
   * Inside a port, on the right, in three tabs. **Obras**: its real
   * enlargements, each built with crews and paid from the ports' till.
   * **Contratos**: the terminals waiting for an operator, by tender or awarded
   * directly, and what the port's real contracts pay. **Aduana**: its customs
   * house's real revenue and what its works add. In Realidad it shows how each
   * work really stood, with nothing to play.
   */
  let { id, zonaSel = $bindable(null), onIr }: { id: string; zonaSel?: string | null; onIr?: (zona: string) => void } = $props();

  const puerto = $derived(PUERTOS.find((p) => p.id === id)!);
  const datos = $derived(puertoInterior(id)!);
  const realidad = $derived(sim.modo === 'realidad');

  let pestaña = $state<'obras' | 'contratos' | 'aduana'>('obras');
  /** Crews picked for each work not started yet. */
  let cuadrillas = $state<Record<string, number>>({});
  /** The decision waiting for a yes in the dialog. */
  let confirmar = $state<{ obra: ObraPuerto; modo?: ModoContrato } | null>(null);

  const vista = $derived.by(() => {
    sim.horas;
    const e = sim.puertos.get(id);
    const ahora = sim.horas;
    const obras = datos.obras.map((o, i) => {
      const s = e?.[o.id];
      const fase = e ? faseObraPuerto(id, o, e, ahora) : 'por-construir';
      const n = cuadrillas[o.id] ?? MAX_CUADRILLAS;
      const plan = s?.publica.plan ?? presupuestoObraPuerto(o, n);
      const mas = agregaObra(id, o);
      return {
        o,
        n: i + 1,
        s,
        fase,
        estado: sim.zonaPuerto(id, o.id),
        plan,
        cuadrillas: n,
        faltaMeses: s?.publica.plan && fase === 'en-obra' ? ((1 - s.publica.avance) * s.publica.plan.horas) / HORAS_POR_MES : null,
        mas,
        masTotal: TIPOS_CARGA.reduce((t, k) => t + mas[k], 0),
        lleno: llenado(o, s, ahora),
        pago: pagoContrato(o, s, ahora),
        ofertas: ofertas(o),
        requiere: o.requiere ? datos.obras.find((x) => x.id === o.requiere) : null,
        beneficios: beneficiosObra(id, o),
      };
    });
    const alMes = obras.reduce((t, x) => t + (x.fase === 'en-obra' && x.s?.publica.plan ? x.s.publica.plan.costoMdp / x.s.publica.plan.meses : 0), 0);
    const com = comercioDe(`puerto:${id}`);
    return {
      obras,
      alMes,
      aporte: aportePuerto(id, e, ahora),
      ingreso: ingresoPuerto(id, ahora),
      factor: factorComercio(id, e, ahora),
      aduana: aduanaDelPuerto(id, e, ahora),
      toneladas: com ? TIPOS_CARGA.reduce((t, k) => t + com.exp[k] + com.imp[k], 0) : 0,
      // The port as it stands now: its depth, its days closed for weather, its customs' days.
      calado: caladoPuerto(id, e, ahora),
      cierre: diasCierre(id, e, ahora),
      despacho: diasDespacho(id, e, ahora),
    };
  });

  const conTerminal = $derived(vista.obras.filter((x) => x.o.terminal));
  const deAduana = $derived(vista.obras.filter((x) => x.o.aduana || x.o.recaudacion));

  // Picking a zone on the map opens its tab. Only the pick: a tab clicked by hand stays (the work open or not).
  $effect(() => {
    const z = zonaSel;
    untrack(() => {
      if (z === ZONA_ADUANA) pestaña = 'aduana';
      else if (z && pestaña === 'aduana') pestaña = 'obras';
    });
  });

  function elegir(zona: string) {
    zonaSel = zona;
    onIr?.(zona);
  }

  function aceptar() {
    const c = confirmar;
    if (!c) return;
    if (c.modo) sim.cederTerminal(id, c.obra.id, c.modo);
    else sim.construirObraPuerto(id, c.obra.id, cuadrillas[c.obra.id] ?? MAX_CUADRILLAS);
    confirmar = null;
  }

  function onKey(e: KeyboardEvent) {
    if (confirmar && e.key === 'Escape') {
      e.stopPropagation();
      confirmar = null;
    }
  }

  const mt = (t: number) => (t >= 1e6 ? `${(t / 1e6).toLocaleString('es-MX', { maximumFractionDigits: 1 })} millones de t` : `${personas(t / 1000)} mil t`);
  const pct = (x: number) => `${Math.round(x * 100)} %`;
  const fuentesDe = (ks: string[]) => ks.map((k) => fuentePuerto(k)).filter((f) => f && f.url);
  const fuentes = $derived(fuentesDe([...new Set([...datos.obras.flatMap((o) => o.fuentes), ...(datos.contratosFuentes ?? []), ...REGLAS_PUERTOS.fuentes, 'anam'])]));
  const plan = $derived(confirmar && !confirmar.modo ? presupuestoObraPuerto(confirmar.obra, cuadrillas[confirmar.obra.id] ?? MAX_CUADRILLAS) : null);
  const oferta = $derived(confirmar?.modo ? ofertas(confirmar.obra).find((x) => x.modo === confirmar!.modo) : null);
</script>

<svelte:window onkeydowncapture={onKey} />

<section class="puerto panel">
  <header>
    <span class="label">Puerto · {puerto.litoral === 'pacifico' ? 'Pacífico' : 'Golfo'} · {datos.administra}</span>
    <h2>{puerto.nombre}</h2>
    <p class="donde">{datos.linea}</p>
  </header>

  {#if !realidad}
    <div class="caja">
      <div><span>Caja de los puertos</span><b class="mono" class:agotado={sim.dineroPuertos < 1}>{mdp(sim.dineroPuertos)}</b></div>
      <div><span>Le llegan al mes</span><b class="mono">{mdp(sim.cajaPuertosMes)}</b></div>
      {#if vista.ingreso > 0}
        <div><span>De este puerto, al año</span><b class="mono">{mdp(vista.aporte.ingresos + vista.aporte.contratos)}</b></div>
      {/if}
    </div>
  {:else}
    <p class="status">Como estaba el {fechaLarga(sim.horas)}</p>
  {/if}

  <div class="pestañas" role="tablist">
    <button role="tab" class:activa={pestaña === 'obras'} aria-selected={pestaña === 'obras'} onclick={() => (pestaña = 'obras')}>Obras</button>
    <button role="tab" class:activa={pestaña === 'contratos'} aria-selected={pestaña === 'contratos'} onclick={() => (pestaña = 'contratos')}>Contratos</button>
    <button role="tab" class:activa={pestaña === 'aduana'} aria-selected={pestaña === 'aduana'} onclick={() => (pestaña = 'aduana')}>Aduana</button>
  </div>

  {#if pestaña === 'obras'}
    {#if vista.calado !== null || vista.cierre > 0 || vista.despacho !== null}
      <dl class="hoy">
        {#if vista.calado !== null}<div><dt>Calado</dt><dd class="mono">{vista.calado.toLocaleString('es-MX', { maximumFractionDigits: 2 })} m</dd></div>{/if}
        {#if vista.cierre > 0}<div><dt>Cierra por mal tiempo</dt><dd class="mono">{Math.round(vista.cierre)} días al año</dd></div>{/if}
        {#if vista.despacho !== null}<div><dt>La aduana despacha en</dt><dd class="mono">{vista.despacho.toLocaleString('es-MX', { maximumFractionDigits: 1 })} días</dd></div>{/if}
      </dl>
    {/if}
    {#if vista.obras.length === 0}
      <p class="nota">Este puerto no tiene ampliaciones con cifras publicadas desde 2018: no hay obra que el juego pueda ofrecer con su costo real.</p>
    {/if}
    <ol class="lista">
      {#each vista.obras as x (x.o.id)}
        {@const abierta = zonaSel === x.o.id}
        <li class:abierta class:hecha={x.fase === 'en-servicio'} class:aduana={x.o.aduana}>
          <button class="cabeza" onclick={() => elegir(x.o.id)} aria-expanded={abierta}>
            <span class="num mono">{x.n}</span>
            <span class="nombre">{x.o.nombre}</span>
            <span class="costo mono">{x.o.publicoMdp > 0 ? mdp(x.o.publicoMdp) : 'Privada'}</span>
          </button>
          <p class="estado" class:parada={x.s?.publica.detenida}>{x.estado.texto}</p>
          {#if x.beneficios.length}
            <p class="fines">{x.beneficios.map((b) => b.corto).join(' · ')}</p>
          {/if}
          {#if x.fase === 'en-obra' || x.fase === 'terminal-en-obra'}
            <div class="barra"><span style:width="{x.estado.avance * 100}%" class:parada={x.s?.publica.detenida}></span></div>
          {/if}
          {#if abierta}
            <p class="detalle">{x.o.que}</p>
            {#if x.masTotal > 0}
              <p class="detalle mas">
                Suma {TIPOS_CARGA.filter((k) => x.mas[k] > 0).map((k) => `${mt(x.mas[k])} de ${NOMBRE_CARGA[k]}`).join(', ')} al año.
                {x.fase === 'en-servicio' ? `Lleva llena el ${pct(x.lleno)}.` : `Se llena en ${REGLAS_PUERTOS.añosLlenado} años.`}
                {x.o.creceDato}
              </p>
            {/if}
            {#if x.beneficios.some((b) => b.tipo !== 'carga')}
              <ul class="beneficios">
                {#each x.beneficios.filter((b) => b.tipo !== 'carga') as b (b.tipo)}
                  <li class={b.tipo}>{b.largo}</li>
                {/each}
              </ul>
            {/if}
            {#if x.o.efectos?.dato}<p class="detalle tenue">{x.o.efectos.dato}</p>{/if}
            {#if realidad}
              <p class="detalle real">{x.o.real}</p>
            {:else if x.fase === 'por-construir' && x.plan}
              <div class="cuadrillas">
                <span class="label">Cuadrillas</span>
                {#each [1, 2, 3, 4] as n (n)}
                  <button class="ctl" class:is-active={x.cuadrillas === n} onclick={() => (cuadrillas[x.o.id] = n)}>{n}</button>
                {/each}
              </div>
              <p class="detalle">
                <b>{mdp(x.plan.costoMdp)}</b> en <b>{meses(x.plan.meses)}</b>, con {personas(x.plan.personasEnObra)} personas. {x.o.mesesDato}
              </p>
              <button class="ctl accion" onclick={() => (confirmar = { obra: x.o })} disabled={sim.estado !== 'lista'}>Construir</button>
            {:else if x.fase === 'en-obra' && x.s?.publica.plan}
              <p class="detalle">
                Termina en {meses(x.faltaMeses ?? 0)} · {mdp(x.s.publica.plan.costoMdp / x.s.publica.plan.meses)} al mes · pagado {mdp(x.s.publica.pagadoMdp)}
              </p>
            {:else if x.fase === 'por-ceder'}
              <button class="ctl accion" onclick={() => (pestaña = 'contratos')}>Dar el contrato de la terminal ›</button>
            {:else if x.fase === 'en-servicio' && x.o.publicoMdp > 0}
              <p class="detalle tenue">Pagado {mdp(x.s?.publica.pagadoMdp ?? 0)}</p>
            {/if}
            {#if !realidad}
              <p class="detalle real">En la realidad: {x.o.real}</p>
            {/if}
          {/if}
        </li>
      {/each}
    </ol>
    {#if !realidad && vista.alMes > 0}
      <dl><div><dt>Gasto al mes en este puerto</dt><dd class="mono">{mdp(vista.alMes)}</dd></div></dl>
      {#if sim.dineroPuertos < vista.alMes}
        <p class="aviso">Quedan {mdp(sim.dineroPuertos)} en la caja de los puertos: las obras irán al paso de lo que llega cada mes.</p>
      {/if}
    {/if}
    <p class="nota">
      Las obras de los puertos se pagan de su propia caja, conforme avanzan. {REGLAS_PUERTOS.parteInversionDato} Cuatro cuadrillas son el costo y el plazo
      oficiales; con menos sale más barato y más lento. {REGLAS_PUERTOS.añosLlenadoDato}
    </p>
  {:else if pestaña === 'contratos'}
    {#if conTerminal.length === 0}
      <p class="nota">Ninguna obra de este puerto termina en una terminal por ceder.</p>
    {/if}
    <ol class="lista">
      {#each conTerminal as x (x.o.id)}
        <li class:hecha={x.fase === 'en-servicio'}>
          <button class="cabeza" onclick={() => elegir(x.o.id)}>
            <span class="num mono">{x.n}</span>
            <span class="nombre">{x.o.nombre}</span>
          </button>
          <p class="estado">{x.estado.texto}</p>
          <p class="detalle">
            Terminal de {personas(x.o.terminal!.ha)} ha para {(x.o.terminal!.teu / 1e6).toLocaleString('es-MX', { maximumFractionDigits: 2 })} millones de TEU al año;
            quien la gane invierte {mdp(x.o.privadoMdp ?? 0)}. {x.o.terminal!.haDato ?? ''}
          </p>
          {#if x.s?.contrato}
            <p class="detalle mas">
              {x.s.contrato.modo === 'concurso' ? 'Por concurso público' : 'Adjudicada directamente'}.
              {x.pago > 0 ? `Paga ${mdp(x.pago)} al año.` : 'Empieza a pagar al firmarse.'}
            </p>
          {:else if x.fase === 'por-ceder' && !realidad}
            {#each x.ofertas as of (of.modo)}
              <div class="oferta">
                <p class="titulo">{of.modo === 'concurso' ? 'Concurso público' : 'Adjudicación directa'}</p>
                <p class="detalle">
                  {of.mesesFirma > 0 ? `Se firma en ${meses(of.mesesFirma)}` : 'Se firma hoy'}; la terminal abre {meses(of.mesesFirma + of.mesesObra)} después de decidir.
                  Paga {mdp(of.pagoInicialMdp)} al firmar, {mdp(of.fijaMdp)} al año por el área y hasta {mdp(of.variableMdp)} más con la terminal llena.
                </p>
                <button class="ctl accion" onclick={() => (confirmar = { obra: x.o, modo: of.modo })} disabled={sim.estado !== 'lista'}>
                  {of.modo === 'concurso' ? 'Convocar el concurso' : 'Adjudicar'}
                </button>
              </div>
            {/each}
          {:else if x.fase === 'bloqueada' || x.fase === 'por-construir' || x.fase === 'en-obra'}
            <p class="detalle tenue">
              {x.fase === 'bloqueada' && x.requiere ? `Antes hace falta: ${x.requiere.nombre}.` : 'Antes hace falta la parte del Estado (pestaña Obras).'}
            </p>
          {/if}
        </li>
      {/each}
    </ol>
    {#if datos.contratos}
      <p class="nota real"><b>Sus contratos de hoy.</b> {datos.contratos}</p>
    {/if}
    <p class="nota">
      La administración del puerto tiene la concesión y cede sus terminales a operadores con contratos de cesión parcial de derechos (Ley de Puertos).
      {REGLAS_PUERTOS.contrato.dato}
    </p>
  {:else}
    {#if vista.aduana}
      {@const a = vista.aduana}
      <dl>
        <div><dt>Aduana de {a.nombre} · recaudó en 2025</dt><dd class="mono">{mdp(a.recaudacion)}</dd></div>
        <div><dt>Valor de sus operaciones</dt><dd class="mono">{mdp(a.valor)}</dd></div>
        {#if !realidad && a.extra > 0}
          <div><dt>Más, por la carga que suman las obras</dt><dd class="mono">{mdp(a.extra)} al año</dd></div>
          <div><dt>De eso, a la caja de Infraestructura</dt><dd class="mono">{mdp(a.aInfraestructura)} al año</dd></div>
        {/if}
        {#if vista.despacho !== null}<div><dt>Despacha la carga en</dt><dd class="mono">{vista.despacho.toLocaleString('es-MX', { maximumFractionDigits: 1 })} días</dd></div>{/if}
      </dl>
      <p class="nota">
        La recaudación es de la ANAM y va a la Tesorería, no a la caja de los puertos. Cuando las obras suman carga, la aduana recauda más a
        su ritmo por tonelada; a la caja de Infraestructura le llega la parte del presupuesto federal que va a los trenes.
        {REGLAS_PUERTOS.recaudacion.dato}
        {a.esperado > 0 ? `El gobierno espera que el plan de este puerto la suba ${pct(a.esperado)}.` : ''}
      </p>
    {:else}
      <p class="nota">Este puerto no tiene aduana propia en el informe de la ANAM.</p>
    {/if}
    {#if deAduana.length}
      <ol class="lista">
        {#each deAduana as x (x.o.id)}
          <li class:hecha={x.fase === 'en-servicio'} class:aduana={x.o.aduana}>
            <button class="cabeza" onclick={() => { pestaña = 'obras'; elegir(x.o.id); }}>
              <span class="num mono">{x.n}</span>
              <span class="nombre">{x.o.nombre}</span>
              <span class="costo mono">{x.o.recaudacion ? `+${pct(x.o.recaudacion)}` : mdp(x.o.publicoMdp)}</span>
            </button>
            <p class="estado">{x.estado.texto}</p>
          </li>
        {/each}
      </ol>
    {/if}
  {/if}

  {#if fuentes.length}
    <details class="fuentes">
      <summary>Fuentes ({fuentes.length})</summary>
      {#each fuentes as f (f.url)}
        <p><a href={f.url} target="_blank" rel="noreferrer">{f.fuente}</a></p>
      {/each}
      <p>Las obras se marcan en el mapa en un lugar aproximado.</p>
    </details>
  {/if}
</section>

{#if confirmar}
  <div class="fondo-modal" role="presentation" onclick={() => (confirmar = null)}>
    <div class="modal panel" role="dialog" aria-modal="true" aria-labelledby="titulo-puerto" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()}>
      <p class="label">{confirmar.modo ? 'Contrato de cesión' : 'Obra del puerto'} · {puerto.nombre}</p>
      <h2 id="titulo-puerto">{confirmar.obra.nombre}</h2>
      {#if plan}
        <p>
          Con {plan.cuadrillas} cuadrilla{plan.cuadrillas > 1 ? 's' : ''}: <b>{mdp(plan.costoMdp)}</b> en <b>{meses(plan.meses)}</b>, con
          {personas(plan.personasEnObra)} personas trabajando. Se paga de la caja de los puertos conforme avanza.
        </p>
        {#if plan.costoMdp / plan.meses > sim.cajaPuertosMes && sim.dineroPuertos < plan.costoMdp}
          <p class="aviso">
            Ese ritmo cuesta {mdp(plan.costoMdp / plan.meses)} al mes y a la caja le llegan {mdp(sim.cajaPuertosMes)}: cuando se acabe lo que tiene
            ({mdp(sim.dineroPuertos)}), la obra irá al paso de lo que llega.
          </p>
        {/if}
      {:else if oferta}
        <p>
          {oferta.modo === 'concurso' ? `Concurso público: se firma en ${meses(oferta.mesesFirma)}.` : 'Adjudicación directa: se firma hoy.'}
          El operador construye la terminal en {meses(oferta.mesesObra)} con su dinero. Paga <b>{mdp(oferta.pagoInicialMdp)}</b> al firmar,
          <b>{mdp(oferta.fijaMdp)}</b> al año por el área y hasta <b>{mdp(oferta.variableMdp)}</b> más con la terminal llena.
        </p>
        <p class="aviso suave">El contrato no se puede deshacer.</p>
      {/if}
      <div class="acciones">
        <button class="ctl" onclick={() => (confirmar = null)}>Cancelar</button>
        <button class="ctl accion" onclick={aceptar}>{confirmar.modo ? 'Dar el contrato' : 'Construir'}</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .puerto {
    position: fixed;
    top: 5.2rem;
    right: 1rem;
    bottom: 1rem;
    z-index: 30;
    width: 332px;
    padding: 0.85rem 0.95rem 0.95rem;
    border-top: 2px solid var(--accent);
    overflow-y: auto;
  }

  header h2 {
    margin: 0.15rem 0 0;
    font-size: 1.1rem;
    font-weight: 600;
  }

  .donde {
    margin: 0.2rem 0 0.7rem;
    font-size: 0.7rem;
    line-height: 1.45;
    color: var(--muted);
  }

  .caja {
    display: grid;
    gap: 0.25rem;
    margin: 0 0 0.7rem;
    padding: 0.5rem 0.6rem;
    border-radius: 10px;
    background: var(--accent-soft);
    font-size: 0.74rem;
  }

  .caja div {
    display: flex;
    justify-content: space-between;
    gap: 0.6rem;
  }

  .caja span {
    color: var(--kt-b9dcf3);
  }

  .caja b {
    font-weight: 600;
  }

  .caja b.agotado {
    color: var(--kt-ffc2c2);
  }

  .status {
    margin: 0 0 0.7rem;
    padding: 0.3rem 0.55rem;
    border-radius: 8px;
    font-size: 0.72rem;
    background: var(--accent-soft);
    color: var(--kt-d6f2ff);
  }

  .pestañas {
    display: flex;
    gap: 0.25rem;
    margin: 0 0 0.7rem;
    padding: 0.2rem;
    border-radius: 10px;
    background: var(--ks-ffffff-a30);
    border: 1px solid var(--line);
  }

  .pestañas button {
    flex: 1;
    padding: 0.28rem 0.4rem;
    border: none;
    border-radius: 8px;
    background: none;
    font-size: 0.72rem;
    color: var(--muted);
    cursor: pointer;
  }

  .pestañas button.activa {
    background: var(--accent-soft);
    color: var(--kt-d6f2ff);
  }

  .lista {
    list-style: none;
    margin: 0 0 0.7rem;
    padding: 0;
    display: grid;
    gap: 0.45rem;
  }

  .lista > li {
    --c: var(--ks-ffd166);
    padding: 0.5rem 0.6rem 0.55rem;
    border: 1px solid var(--line);
    border-left: 2px solid var(--c);
    border-radius: 10px;
    background: var(--ks-ffffff-a20);
  }

  .lista > li.aduana {
    --c: var(--ks-a7f3d0);
  }

  .lista > li.abierta {
    background: var(--ks-ffffff-a50);
    border-color: color-mix(in srgb, var(--c) 45%, transparent);
    border-left-color: var(--c);
  }

  .cabeza {
    display: flex;
    align-items: baseline;
    gap: 0.45rem;
    width: 100%;
    padding: 0;
    border: none;
    background: none;
    text-align: left;
    cursor: pointer;
  }

  .num {
    flex: none;
    width: 1.25rem;
    height: 1.25rem;
    display: inline-grid;
    place-items: center;
    border: 1.5px solid var(--c);
    border-radius: 50%;
    font-size: 0.66rem;
    font-weight: 700;
    color: color-mix(in srgb, var(--c), var(--ink) var(--tinta-mezcla));
  }

  .hecha .num {
    background: var(--c);
    color: var(--kt-06101f);
  }

  .nombre {
    flex: 1;
    font-size: 0.8rem;
    line-height: 1.3;
  }

  .costo {
    flex: none;
    font-size: 0.68rem;
    color: var(--muted);
  }

  .estado {
    margin: 0.25rem 0 0 1.7rem;
    font-size: 0.68rem;
    color: color-mix(in srgb, var(--c), var(--ink) var(--tinta-mezcla));
  }

  .estado.parada {
    color: var(--kt-ffc2c2);
  }

  .barra {
    height: 4px;
    margin: 0.35rem 0 0;
    border-radius: 4px;
    background: var(--ks-ffffff-a80);
    overflow: hidden;
  }

  .barra span {
    display: block;
    height: 100%;
    background: var(--c);
  }

  .barra span.parada {
    background: var(--ks-f87171);
  }

  .detalle {
    margin: 0.45rem 0 0;
    font-size: 0.7rem;
    line-height: 1.45;
    color: var(--kt-d6e4f3);
  }

  .detalle b {
    color: var(--ink);
  }

  .detalle.mas {
    color: var(--kt-a7f3d0);
  }

  .detalle.tenue {
    color: var(--dim);
  }

  /* What each work is for, short, under its state. */
  .fines {
    margin: 0.2rem 0 0 1.7rem;
    font-size: 0.64rem;
    color: var(--muted);
  }

  .beneficios {
    margin: 0.45rem 0 0;
    padding-left: 1rem;
    font-size: 0.7rem;
    line-height: 1.45;
    color: var(--ink);
  }

  .beneficios li {
    margin-bottom: 0.2rem;
  }

  .beneficios li.libera {
    color: var(--muted);
  }

  /* The port as it stands: depth, days closed, customs. */
  .hoy {
    margin: 0 0 0.6rem;
  }

  .detalle.real {
    color: var(--muted);
    font-style: italic;
  }

  .cuadrillas {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    margin-top: 0.55rem;
  }

  .cuadrillas .label {
    margin-right: auto;
  }

  .cuadrillas .ctl {
    padding: 0.2rem 0.55rem;
    font-size: 0.72rem;
  }

  .accion {
    margin-top: 0.5rem;
    width: 100%;
    justify-content: center;
    padding: 0.36rem 0.5rem;
    font-size: 0.74rem;
    border-color: var(--ks-4cc9ff-a500);
    background: var(--ks-4cc9ff-a120);
    color: var(--kt-d6f2ff);
  }

  .accion:hover:not(:disabled) {
    background: var(--ks-4cc9ff-a240);
  }

  .accion:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .oferta {
    margin-top: 0.55rem;
    padding-top: 0.5rem;
    border-top: 1px dashed var(--line);
  }

  .oferta .titulo {
    margin: 0;
    font-size: 0.74rem;
    font-weight: 600;
  }

  dl {
    margin: 0 0 0.6rem;
    display: grid;
    gap: 0.32rem;
  }

  dl > div {
    display: flex;
    justify-content: space-between;
    gap: 0.6rem;
    font-size: 0.74rem;
  }

  dt {
    color: var(--muted);
  }

  dd {
    margin: 0;
    text-align: right;
    white-space: nowrap;
  }

  .nota,
  .aviso {
    margin: 0 0 0.6rem;
    font-size: 0.68rem;
    line-height: 1.45;
    color: var(--muted);
  }

  .nota.real b {
    color: var(--ink);
    font-weight: 600;
  }

  .aviso {
    color: var(--kt-ffc2c2);
  }

  .aviso.suave {
    color: var(--kt-fde68a);
  }

  .fuentes {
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
    border-top: 2px solid var(--accent);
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

  .modal .aviso {
    color: var(--kt-ffc2c2);
  }

  .modal .aviso.suave {
    color: var(--kt-fde68a);
  }

  .modal b {
    color: var(--ink);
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
    margin-top: 0;
    padding: 0.38rem 0.5rem;
    font-size: 0.74rem;
  }
</style>
