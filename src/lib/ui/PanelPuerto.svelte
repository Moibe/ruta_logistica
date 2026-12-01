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
  import {
    capacidadCesion,
    cesionesDe,
    faseCesion,
    fuenteCesion,
    hastaConcurso,
    hastaProrroga,
    pagoCesion,
    parada,
    PREMIO_CONCURSO,
    REGLAS_CESIONES,
    type Cesion,
    type FaseCesion,
  } from '$lib/domain/cesiones';
  import { PUERTOS } from '$lib/domain/sitios';
  import { sim } from '$lib/state/simulacion.svelte';
  import { mdp, meses, personas } from './formato';

  /**
   * Inside a port, on the right, in three tabs. **Obras**: its real
   * enlargements, each built with crews and paid from the ports' till.
   * **Contratos**: the terminals already working, whose contracts run out and
   * are prorrogated, tendered or let go (`cesiones.ts`); the terminals waiting
   * for an operator, by tender or awarded directly; and the port
   * administration's concession. **Aduana**: its customs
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

  // ---- the terminals already working: their contracts ----
  const ces = $derived(cesionesDe(id));
  const ORDEN: Record<FaseCesion, number> = { vencido: 0, 'por-vencer': 1, 'en-concurso': 2, transicion: 3, vigente: 4, 'sin-fecha': 5 };
  const vistaCes = $derived.by(() => {
    sim.horas;
    const e = sim.cesiones.get(id);
    if (!ces || !e) return null;
    const ahora = sim.horas;
    const lista = ces.contratos.map((c) => {
      const s = e.contratos[c.id];
      return { c, s, fase: faseCesion(s, ahora), parada: parada(s, ahora), pago: pagoCesion(id, c.id, s, ahora), capacidad: capacidadCesion(id, c.id), hasta: hastaProrroga(c, s, e) };
    });
    lista.sort((a, b) => ORDEN[a.fase] - ORDEN[b.fase] || (a.s.vence ?? Infinity) - (b.s.vence ?? Infinity));
    return { e, lista, pendientes: lista.filter((x) => x.fase === 'por-vencer' || x.fase === 'vencido').length };
  });
  /** A contract's decision, or the concession's, waiting for a yes. */
  let confirmarCes = $state<{ c: Cesion; accion: 'prorrogar' | 'licitar' } | { concesion: true } | null>(null);
  const DEL_TIPO: Record<string, string> = { contenedores: 'de los contenedores', granel: 'del granel', general: 'de la carga general' };
  const SU_TIPO: Record<string, string> = { contenedores: 'sus contenedores', granel: 'su granel', general: 'su carga general' };

  /** What a contract's card says it does for the port: its share of a kind, or its fuel. */
  function hace(c: Cesion, capacidad: number): string {
    if (c.del === 'pemex' && c.tipo === 'petroleo') return 'Por aquí entra el combustible que el puerto importa y aquí cargan y descargan los buques tanque.';
    if (capacidad > 0) return `Mueve ${pct(capacidad)} ${DEL_TIPO[c.tipo]} del puerto (estimación del juego).`;
    return '';
  }

  /** What stopping it costs, in a sentence. */
  function pierde(c: Cesion, capacidad: number): string {
    if (c.del === 'pemex' && c.tipo === 'petroleo') return 'el puerto deja de importar combustible y los buques tanque ya no cargan ni descargan aquí';
    if (capacidad > 0) return `el puerto pierde ${pct(capacidad)} de ${SU_TIPO[c.tipo]}`;
    return 'la terminal deja de pagar';
  }

  function textoFase(x: NonNullable<typeof vistaCes>['lista'][number]): string {
    const s = x.s;
    const f = (h: number) => fechaLarga(h);
    switch (x.fase) {
      case 'sin-fecha':
        return 'Su vencimiento no se ha publicado';
      case 'vigente':
        return `Vence el ${f(s.vence!)}${x.c.aprox && !s.ultimo ? ' (fecha aproximada)' : ''}`;
      case 'por-vencer':
        return `Vence el ${f(s.vence!)}: decide antes`;
      case 'vencido':
        return `Venció el ${f(s.vence!)}: la terminal está parada`;
      case 'en-concurso':
        return `En concurso: se firma el ${f(s.concurso!.firma)}${x.parada ? '; mientras, la terminal está parada' : ''}`;
      case 'transicion':
        return `Cambia de operador: trabaja a la mitad hasta el ${f(s.transicion!.hasta)}`;
    }
  }

  function textoUltimo(x: NonNullable<typeof vistaCes>['lista'][number]): string {
    const u = x.s.ultimo;
    if (!u) return '';
    if (u.que === 'prorroga') return `Prorrogado el ${fechaLarga(u.en)}.`;
    if (u.que === 'concurso') return `Licitado: el ${fechaLarga(u.en)} se firmó con ${u.dato === 'otro' ? 'otro operador' : 'el mismo operador'}, que paga más.`;
    if (u.que === 'real') return u.dato ?? '';
    return 'En la realidad siguió operando; su prórroga no se publicó.';
  }

  function aceptarCes() {
    const c = confirmarCes;
    if (!c) return;
    if ('concesion' in c) sim.prorrogarConcesion(id);
    else if (c.accion === 'prorrogar') sim.prorrogarCesion(id, c.c.id);
    else sim.licitarCesion(id, c.c.id);
    confirmarCes = null;
  }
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
    if ((confirmar || confirmarCes) && e.key === 'Escape') {
      e.stopPropagation();
      confirmar = null;
      confirmarCes = null;
    }
  }

  const mt = (t: number) => (t >= 1e6 ? `${(t / 1e6).toLocaleString('es-MX', { maximumFractionDigits: 1 })} millones de t` : `${personas(t / 1000)} mil t`);
  const pct = (x: number) => `${Math.round(x * 100)} %`;
  const fuentesDe = (ks: string[]) => ks.map((k) => fuentePuerto(k)).filter((f) => f && f.url);
  const fuentes = $derived(
    [
      ...fuentesDe([...new Set([...datos.obras.flatMap((o) => o.fuentes), ...(datos.contratosFuentes ?? []), ...REGLAS_PUERTOS.fuentes, 'anam'])]),
      ...[...new Set([...(ces?.contratos.flatMap((c) => c.fuentes) ?? []), ...(ces?.concesion?.fuentes ?? []), ...(ces?.parte?.fuentes ?? [])])]
        .map((k) => fuenteCesion(k))
        .filter((f) => f && f.url),
    ].filter((f, i, a) => a.findIndex((g) => g!.url === f!.url) === i)
  );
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
    <button role="tab" class:activa={pestaña === 'contratos'} aria-selected={pestaña === 'contratos'} onclick={() => (pestaña = 'contratos')}>
      Contratos{#if !realidad && vistaCes?.pendientes}<span class="pendientes mono" title="Contratos que esperan tu decisión">{vistaCes.pendientes}</span>{/if}
    </button>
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
    {#if vistaCes && ces}
      <p class="label seccion">Terminales en operación</p>
      {#if ces.nota}<p class="nota">{ces.nota}</p>{/if}
      <ol class="lista">
        {#each vistaCes.lista as x (x.c.id)}
          <li class="cesion" class:hecha={x.fase === 'vigente' || x.fase === 'sin-fecha'} class:alerta={x.fase === 'por-vencer'} class:caida={x.parada || x.fase === 'vencido'}>
            <div class="cabeza">
              <span class="nombre">{x.c.cesionario}</span>
              <span class="costo mono" title={x.c.pago ? 'Lo que paga al año' : 'Lo que paga al año (estimación del juego)'}>{x.pago > 0 ? `${x.c.pago ? '' : '≈ '}${mdp(x.pago)}` : '—'}</span>
            </div>
            <p class="estado" class:parada={x.parada}>{textoFase(x)}</p>
            {#if x.fase === 'vigente' || x.fase === 'sin-fecha'}
              <p class="detalle">{x.c.objeto}{x.c.del ? ` · del Estado (${x.c.del === 'pemex' ? 'Pemex' : 'CFE'})` : ''}.</p>
            {:else}
              <p class="detalle">
                {x.c.objeto}{x.c.registro ? ` · ${x.c.registro}` : ''}{x.c.del ? ` · del Estado (${x.c.del === 'pemex' ? 'Pemex' : 'CFE'})` : ''}. {hace(x.c, x.capacidad)}
                {x.c.pago ? `Pagó ${mdp(x.c.pago.mdp)} en ${x.c.pago.año}.` : 'Lo que paga es estimación del juego: su parte de lo que el puerto cobra por cesiones.'}
                {x.c.dato ?? ''}
              </p>
            {/if}
            {#if x.s.ultimo}<p class="detalle tenue">{textoUltimo(x)}</p>{/if}
            {#if !realidad && (x.fase === 'por-vencer' || x.fase === 'vencido')}
              {#if x.fase === 'por-vencer'}
                <div class="oferta">
                  <p class="titulo">Prorrogar</p>
                  <p class="detalle">
                    {#if x.hasta !== null}
                      Al mismo operador y la misma tarifa, hasta el {fechaLarga(x.hasta)}. Se firma hoy y la terminal sigue sin pausa.
                    {:else}
                      No se puede: la concesión del puerto vence antes. Prorroga primero la concesión (abajo).
                    {/if}
                  </p>
                  <button class="ctl accion" disabled={x.hasta === null || sim.estado !== 'lista'} onclick={() => (confirmarCes = { c: x.c, accion: 'prorrogar' })}>Prorrogar</button>
                </div>
              {/if}
              <div class="oferta">
                <p class="titulo">Volver a licitar</p>
                <p class="detalle">
                  Concurso de {REGLAS_PUERTOS.contrato.mesesConcurso} meses: se firma el {fechaLarga(sim.horas + REGLAS_PUERTOS.contrato.mesesConcurso * HORAS_POR_MES)}.
                  El ganador paga {PREMIO_CONCURSO.toLocaleString('es-MX', { maximumFractionDigits: 1 })} veces lo de hoy, hasta el
                  {fechaLarga(hastaConcurso(vistaCes.e, Math.max(x.s.vence ?? sim.horas, sim.horas + REGLAS_PUERTOS.contrato.mesesConcurso * HORAS_POR_MES)))}.
                  La mitad de las veces gana otro operador y la terminal trabaja a la mitad {REGLAS_CESIONES.transicionMeses} meses.
                  {x.s.vence !== null && sim.horas + REGLAS_PUERTOS.contrato.mesesConcurso * HORAS_POR_MES > x.s.vence
                    ? `Se firma después de que vence: mientras, ${pierde(x.c, x.capacidad)}.`
                    : ''}
                </p>
                <button class="ctl accion" disabled={sim.estado !== 'lista'} onclick={() => (confirmarCes = { c: x.c, accion: 'licitar' })}>Convocar el concurso</button>
              </div>
              {#if x.fase === 'por-vencer'}
                <p class="detalle tenue">Si no decides, al vencer la terminal se para: {pierde(x.c, x.capacidad)}.</p>
              {/if}
            {/if}
          </li>
        {/each}
      </ol>
      {#if vistaCes.e.concesion !== null}
        <div class="concesion">
          <p class="detalle">
            <b>La concesión de la {datos.administra}</b> vence el {fechaLarga(vistaCes.e.concesion)}{ces.concesion?.aprox && !vistaCes.e.concesionProrrogada ? ' (fecha aproximada)' : ''}:
            ningún contrato puede pasar de ahí.
            {#if realidad && ces.concesion?.real && vistaCes.e.concesionProrrogada}{ces.concesion.real.dato}{/if}
          </p>
          {#if !realidad && !vistaCes.e.concesionProrrogada}
            <button class="ctl accion" disabled={sim.estado !== 'lista'} onclick={() => (confirmarCes = { concesion: true })}>Prorrogar la concesión {REGLAS_CESIONES.concesionProrroga} años</button>
          {/if}
        </div>
      {:else if ces.concesionDato}
        <p class="nota">{ces.concesionDato}</p>
      {/if}
      <p class="nota">
        {REGLAS_CESIONES.avisoDato} {REGLAS_CESIONES.plazoDato} {REGLAS_CESIONES.transicionDato}
        {ces.parte ? ces.parte.dato : REGLAS_CESIONES.parteDefectoDato}
        A la caja de los puertos le llega la parte de su ingreso que va a obras.
      </p>
      <p class="label seccion">Terminales nuevas</p>
    {/if}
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

{#if confirmarCes}
  {@const cc = confirmarCes}
  <div class="fondo-modal" role="presentation" onclick={() => (confirmarCes = null)}>
    <div class="modal panel" role="dialog" aria-modal="true" aria-labelledby="titulo-cesion" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()}>
      {#if 'concesion' in cc}
        <p class="label">Concesión · {puerto.nombre}</p>
        <h2 id="titulo-cesion">Prorrogar la concesión de la {datos.administra}</h2>
        <p>
          La concesión pasa a vencer el <b>{fechaLarga((vistaCes?.e.concesion ?? 0) + REGLAS_CESIONES.concesionProrroga * 365.25 * 24)}</b>. Así sus contratos pueden
          prorrogarse o licitarse por su plazo completo. {REGLAS_CESIONES.concesionDato}
        </p>
      {:else}
        {@const x = vistaCes?.lista.find((y) => y.c.id === cc.c.id)}
        <p class="label">Contrato de cesión · {puerto.nombre}</p>
        <h2 id="titulo-cesion">{cc.c.cesionario}</h2>
        {#if cc.accion === 'prorrogar' && x?.hasta}
          <p>Se prorroga al mismo operador, con la misma tarifa (<b>{mdp(x.pago)}</b> al año), hasta el <b>{fechaLarga(x.hasta)}</b>.</p>
        {:else if x}
          <p>
            Se convoca un concurso de {REGLAS_PUERTOS.contrato.mesesConcurso} meses. Quien gane pagará unos <b>{mdp(x.pago * PREMIO_CONCURSO || 0)}</b> al año
            {x.pago > 0 ? '' : '(su parte de lo que cobra el puerto)'}; la mitad de las veces es otro operador y la terminal trabaja a la mitad
            {REGLAS_CESIONES.transicionMeses} meses.
          </p>
          {#if x.s.vence !== null && sim.horas + REGLAS_PUERTOS.contrato.mesesConcurso * HORAS_POR_MES > x.s.vence}
            <p class="aviso">Se firma después de que vence: mientras, {pierde(cc.c, x.capacidad)}.</p>
          {/if}
        {/if}
      {/if}
      <p class="aviso suave">No se puede deshacer.</p>
      <div class="acciones">
        <button class="ctl" onclick={() => (confirmarCes = null)}>Cancelar</button>
        <button class="ctl accion" onclick={aceptarCes}>{'concesion' in cc ? 'Prorrogar la concesión' : cc.accion === 'prorrogar' ? 'Prorrogar' : 'Convocar el concurso'}</button>
      </div>
    </div>
  </div>
{/if}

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

  /* A working terminal's contract: blue while in force, amber when it's about to run out, red once it has. */
  .lista > li.cesion {
    --c: var(--ks-4cc9ff);
  }

  .lista > li.cesion.alerta {
    --c: var(--ks-ffb020);
  }

  .lista > li.cesion.caida {
    --c: var(--ks-ff7a7a);
  }

  .lista > li.cesion .estado,
  .lista > li.cesion .detalle {
    margin-left: 0;
  }

  .lista > li.cesion .cabeza {
    cursor: default;
  }

  .seccion {
    margin: 0.2rem 0 0.4rem;
  }

  .concesion {
    margin: 0 0 0.6rem;
    padding: 0.45rem 0.6rem;
    border: 1px solid var(--line);
    border-radius: 10px;
  }

  .concesion .accion {
    margin-top: 0.35rem;
  }

  .pendientes {
    display: inline-grid;
    place-items: center;
    min-width: 1.05rem;
    height: 1.05rem;
    margin-left: 0.3rem;
    padding: 0 0.2rem;
    border-radius: 999px;
    background: var(--ks-ffb020);
    color: var(--kt-06101f);
    font-size: 0.62rem;
    font-weight: 700;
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
