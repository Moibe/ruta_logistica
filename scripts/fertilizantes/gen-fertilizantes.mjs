// Builds the fertilizer data of the game: Pemex Fertilizantes' plants (ammonia at Cosoleacaque,
// urea at Pro-Agroindustria, phosphates at Fertinal and its phosphate rock mine), the works that
// bring the ammonia and urea plants back, the game's rules for what each one makes, and the real
// yearly series. Every figure keeps its source.
//
//   node scripts/fertilizantes/gen-fertilizantes.mjs
//
// The official figures were read once from their sources (ASF audits, Pemex's annual report to
// Congress and its filings at the BMV; see FUENTES and docs/enciclopedia.md, «Los fertilizantes»)
// and are written here as data.
//
// Writes src/lib/domain/datos/fertilizantes.json.

import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const FUENTES = {
  'asf-2018-0469': {
    fuente:
      'ASF, auditoría 2018-6-90T9N-07-0469-2019 «Desempeño de Pemex Fertilizantes» (Cuenta Pública 2018): producción de 2018 por planta de amoniaco de Cosoleacaque y por producto de Fertinal, capacidad de Fertinal',
    url: 'https://www.asf.gob.mx/Trans/Informes/IR2018c/Documentos/Auditorias/2018_0469_a.pdf',
  },
  'asf-2018-0470': {
    fuente:
      'ASF, auditoría 2018-6-90T9N-07-0470-2019 a Pemex Fertilizantes (Cuenta Pública 2018): capacidad de las plantas de amoniaco IV a VII (480 mil toneladas al año cada una), los paros desde septiembre de 2018 por falta de gas y la urea de Pro-Agroindustria',
    url: 'https://www.asf.gob.mx/Trans/Informes/IR2018c/Documentos/Auditorias/2018_0470_a.pdf',
  },
  'asf-2023-0243': {
    fuente:
      'ASF, auditoría 2023-0243 a Pemex Fertilizantes (Cuenta Pública 2023): producción de amoniaco 2021–2023, la Urea I a 1,500 toneladas diarias, y las capitalizaciones autorizadas: 357.0 millones de dólares para Cosoleacaque, 94.0 para Pro-Agroindustria y 302.3 para Fertinal',
    url: 'https://www.asf.gob.mx/Trans/Informes/IR2023c/Documentos/Auditorias/2023_0243_a.pdf',
  },
  'asf-2024-0248': {
    fuente:
      'ASF, auditoría 2024-0248 a Pemex Fertilizantes (Cuenta Pública 2024): la planta de amoniaco IV retomó actividades en septiembre de 2024, la VII reanudó tras seis años de inactividad y la V no reportó progresos',
    url: 'https://informe.asf.gob.mx/Documentos/Auditorias/2024_0248_a.pdf',
  },
  'pmx-ia2023': {
    fuente:
      'Pemex, Informe Anual 2023 al Congreso (Gaceta de la Cámara de Diputados, 14 de mayo de 2024): producción de fertilizantes 2018–2023 (amoniaco, urea y fosfatados), las plantas sin operar al cierre de 2018 y el índice de gas por tonelada de amoniaco (31.13 GJ/t en 2022, 35.85 en 2023)',
    url: 'https://gaceta.diputados.gob.mx/PDF/65/2024/may/Pemex-20240514.pdf',
  },
  'pmx-cpm-2024': {
    fuente: 'Pemex, presentación de resultados del 3 de mayo de 2024: «Después de 21 años sin operar, en octubre de 2020 se logró poner en marcha la primera planta de urea y 1 planta de amoniaco»',
    url: 'https://www.gob.mx/cms/uploads/attachment/file/913864/CPM_Pemex_resultados_03may24.pdf',
  },
  'pmx-bmv-10-2024': {
    fuente: 'Pemex, comunicado en la Bolsa Mexicana de Valores (2024): arranque de la planta de amoniaco VII anunciado para mayo de 2024',
    url: 'https://www.bmv.com.mx/docs-pub/eventemi/eventemi_1374008_1.pdf',
  },
  'pmx-bmv-13-2026': {
    fuente:
      'Pemex, comunicado en la Bolsa Mexicana de Valores (2026): la producción de fertilizantes pasó de 807 mil toneladas en 2024 a 975 mil en 2025, de las cuales 165 mil nitrogenados, 590 mil fosfatados y 220 mil urea',
    url: 'https://www.bmv.com.mx/docs-pub/eventemi/eventemi_1537350_1.pdf',
  },
  'bref-2007': {
    fuente:
      'Comisión Europea, documento BREF de las grandes industrias químicas inorgánicas (amoniaco, ácidos y fertilizantes), 2007, versión en español, tabla 8.3: 567 kg de amoniaco por tonelada de urea',
    url: 'https://ca.prtr-es.miteco.gob.es/Data/images//LVIC-AAF-FINAL.pdf',
  },
  'eia-gas': {
    fuente: 'EIA (gobierno de EUA): el gas natural tuvo en promedio 1,037 Btu por pie cúbico',
    url: 'https://www.eia.gov/tools/faqs/faq.php?id=45&t=8',
  },
  gem: {
    fuente: 'Global Energy Monitor, ficha de la planta del Complejo Petroquímico Cosoleacaque: sus coordenadas (leídas en el resumen del buscador)',
    url: 'https://www.gem.wiki/',
  },
  osm: {
    fuente: 'OpenStreetMap (Nominatim): Pajaritos, Coatzacoalcos, y San Juan de la Costa, La Paz',
    url: 'https://nominatim.openstreetmap.org/',
  },
};

// ---- the game's rules ------------------------------------------------------------------------

const r1 = (x) => Math.round(x * 10) / 10;
const r3 = (x) => Math.round(x * 1000) / 1000;

// Ammonia: 480 kt a year per plant; a plant back in service makes what the VI alone made in
// 2021–2023 (243.9, 277.8, 206.4 kt), over its capacity.
const AMONIACO_KT_PLANTA = 480;
const AMONIACO_REAL = [243.9, 277.8, 206.4];
const APROVECHAMIENTO_NH3 = r3(AMONIACO_REAL.reduce((s, x) => s + x, 0) / AMONIACO_REAL.length / AMONIACO_KT_PLANTA);

// Urea: 1,500 t a day per plant; one back in service makes what the Urea I alone made in 2022 and
// 2023 (200 and 210 kt; 2021 was its first full year, still climbing).
const UREA_TD_PLANTA = 1500;
const UREA_KT_PLANTA = r1((UREA_TD_PLANTA * 365) / 1000);
const UREA_REAL = [200, 210];
const APROVECHAMIENTO_UREA = r3(UREA_REAL.reduce((s, x) => s + x, 0) / UREA_REAL.length / UREA_KT_PLANTA);
const NH3_POR_UREA = 0.567;

// Fertinal's phosphates in 2018: DAP + MAP + triple superphosphate.
const FOSFATADOS_2018 = { dap: 387.2, map: 386.9, tsp: 99.8 };
const FOSFATADOS_KT = r1(FOSFATADOS_2018.dap + FOSFATADOS_2018.map + FOSFATADOS_2018.tsp);

// Gas: Pemex's own index for ammonia (2022), and a thousand cubic feet of gas in GJ.
const GJ_POR_T_NH3 = 31.13;
const GJ_POR_MPC = r3((1037 * 1000 * 1055.06) / 1e9);

const reglas = {
  amoniaco: {
    capacidadKtPlanta: AMONIACO_KT_PLANTA,
    aprovechamiento: APROVECHAMIENTO_NH3,
    ktPlanta: r1(AMONIACO_KT_PLANTA * APROVECHAMIENTO_NH3),
    dato:
      `Cada planta de amoniaco de Cosoleacaque tiene ${AMONIACO_KT_PLANTA} mil toneladas al año de capacidad (ASF). Una que vuelve a operar ` +
      `da lo que dio la VI sola de 2021 a 2023 (${AMONIACO_REAL.join(', ')} mil toneladas, ASF), en promedio el ${Math.round(APROVECHAMIENTO_NH3 * 100)} % ` +
      `de su capacidad: ${r1(AMONIACO_KT_PLANTA * APROVECHAMIENTO_NH3)} mil toneladas al año (estimación del juego).`,
    fuentes: ['asf-2018-0470', 'asf-2023-0243'],
  },
  urea: {
    capacidadTdPlanta: UREA_TD_PLANTA,
    capacidadKtPlanta: UREA_KT_PLANTA,
    aprovechamiento: APROVECHAMIENTO_UREA,
    ktPlanta: r1(UREA_KT_PLANTA * APROVECHAMIENTO_UREA),
    amoniacoPorUrea: NH3_POR_UREA,
    dato:
      `Cada planta de urea de Pro-Agroindustria hace hasta ${UREA_TD_PLANTA.toLocaleString('en')} toneladas al día (${UREA_KT_PLANTA} mil al año; ASF). ` +
      `Una que vuelve a operar da lo que dio la Urea I sola en 2022 y 2023 (${UREA_REAL.join(' y ')} mil toneladas, Pemex), el ` +
      `${Math.round(APROVECHAMIENTO_UREA * 100)} % de su capacidad: ${r1(UREA_KT_PLANTA * APROVECHAMIENTO_UREA)} mil toneladas al año (estimación del juego). ` +
      `Cada tonelada de urea usa ${NH3_POR_UREA} de amoniaco (BREF) y el CO2 que sale al hacerlo: sin el amoniaco de Cosoleacaque, la urea ` +
      'se para, como en 2018, cuando sus pruebas se suspendieron por falta de CO2 (ASF).',
    fuentes: ['asf-2018-0470', 'asf-2023-0243', 'pmx-ia2023', 'bref-2007'],
  },
  fosfatados: {
    kt: FOSFATADOS_KT,
    capacidadKt: 1261,
    dato:
      `Fertinal, en Lázaro Cárdenas, hizo en 2018 ${FOSFATADOS_2018.dap} mil toneladas de fosfato diamónico (DAP), ${FOSFATADOS_2018.map} de ` +
      `fosfato monoamónico (MAP) y ${FOSFATADOS_2018.tsp} de superfosfato triple: ${FOSFATADOS_KT} mil, de 1,261 mil de capacidad (ASF). ` +
      'En el juego sigue a ese ritmo; su roca sale de su mina de San Juan de la Costa (Baja California Sur).',
    fuentes: ['asf-2018-0469'],
  },
  gas: {
    gjPorTonAmoniaco: GJ_POR_T_NH3,
    gjPorMpc: GJ_POR_MPC,
    dato:
      `Hacer una tonelada de amoniaco le costó a Pemex ${GJ_POR_T_NH3} GJ de gas en 2022 (35.85 en 2023; Pemex). Mil pies cúbicos de gas ` +
      `traen ${GJ_POR_MPC} GJ (1,037 Btu por pie cúbico, EIA).`,
    fuentes: ['pmx-ia2023', 'eia-gas'],
  },
};

// ---- the plants --------------------------------------------------------------------------------

const plantas = [
  {
    id: 'cosoleacaque',
    nombre: 'Complejo Petroquímico Cosoleacaque',
    corto: 'Cosoleacaque',
    estado: 'VER',
    municipio: 'Cosoleacaque',
    lonLat: [-94.5632, 17.9992],
    ubicacion: 'Global Energy Monitor (leída en el resumen del buscador)',
    producto: 'amoniaco',
    que: 'Amoniaco, con gas natural: el único productor del país en 2018. Cuatro plantas de 480 mil toneladas al año (IV a VII).',
    real:
      'En 2018 operaron la V, la VI y la VII (151.1 mil toneladas en el año) hasta septiembre, cuando se pararon por falta de gas; la IV estaba ' +
      'fuera desde mayo de 2002. Al cierre de 2018 Pemex reconoce seis plantas de amoniaco deterioradas y sin operar.',
    fuentes: ['asf-2018-0469', 'asf-2018-0470', 'pmx-ia2023', 'gem'],
  },
  {
    id: 'pro-agroindustria',
    nombre: 'Pro-Agroindustria (Pajaritos)',
    corto: 'Pro-Agroindustria',
    estado: 'VER',
    municipio: 'Coatzacoalcos',
    lonLat: [-94.3786, 18.1294],
    ubicacion: 'OpenStreetMap (Pajaritos, al norte de la laguna, donde la ASF la ubica)',
    producto: 'urea',
    que: 'Urea, con el amoniaco y el CO2 de Cosoleacaque: dos plantas de 1,500 toneladas diarias. Antes, Agro Nitrogenados.',
    real:
      'Pemex la compró en 2013. Su rehabilitación terminó en 2018, pero sus pruebas se suspendieron en agosto por falta de CO2 de Cosoleacaque: ' +
      'no produjo urea en 2018 (salvo 1,300 toneladas fuera de especificación).',
    fuentes: ['asf-2018-0470', 'osm'],
  },
  {
    id: 'fertinal',
    nombre: 'Grupo Fertinal (Lázaro Cárdenas)',
    corto: 'Fertinal',
    estado: 'MICH',
    municipio: 'Lázaro Cárdenas',
    lonLat: [-102.17, 17.955],
    ubicacion: 'Aproximada: junto al puerto de Lázaro Cárdenas, donde entrega todo lo que produce (ASF)',
    producto: 'fosfatados',
    que: 'Fertilizantes fosfatados (DAP, MAP, superfosfato triple) con roca fosfórica, ácido sulfúrico y amoniaco.',
    real: 'En 2018 operó al 90 % de su capacidad de diseño y produjo 1,106 mil toneladas de productos finales (ASF).',
    fuentes: ['asf-2018-0469'],
  },
  {
    id: 'rofomex',
    nombre: 'Mina de roca fosfórica de San Juan de la Costa (Rofomex)',
    corto: 'San Juan de la Costa',
    estado: 'BCS',
    municipio: 'La Paz',
    lonLat: [-110.6893, 24.3725],
    ubicacion: 'OpenStreetMap (San Juan de la Costa)',
    producto: 'roca',
    que: 'Roca fosfórica para Fertinal: una mina y dos plantas de beneficio. En 2023 sacó 842.5 mil toneladas de una capacidad de 3,674.2 mil.',
    real: 'Es de Fertinal, de Pemex desde 2015.',
    fuentes: ['asf-2018-0469', 'asf-2023-0243', 'osm'],
  },
];

// ---- the works -----------------------------------------------------------------------------------

const MUSD_COSOLEACAQUE = 357.0;
const MUSD_PRO_AGRO = 94.0;
const MESES = 21;
const tiempo = {
  dato:
    `La VI, la primera en volver, arrancó en octubre de 2020, tras unos ${MESES} meses de trabajos desde el inicio de 2019 (sus pruebas fueron en ` +
    'noviembre de 2019): el juego usa ese tiempo para todas, con 4 cuadrillas (estimación del juego).',
  ...FUENTES['pmx-cpm-2024'],
};
const costoNH3 = {
  dato:
    `El caso de negocio de Pemex (2021, actualizado en 2022) dio ${MUSD_COSOLEACAQUE} millones de dólares a Cosoleacaque para rehabilitar la VI y ` +
    'arrancar la IV, la V y la VII: el juego los reparte por partes iguales entre las cuatro (estimación del juego).',
  ...FUENTES['asf-2023-0243'],
};
const costoUrea = {
  dato: `El mismo caso de negocio dio ${MUSD_PRO_AGRO} millones de dólares a Pro-Agroindustria para rehabilitar sus dos plantas de urea: la mitad a cada una (estimación del juego).`,
  ...FUENTES['asf-2023-0243'],
};

// What really happened with each work (Realidad mode): the same record as the other works' (`realidad.ts`).
const realidad = {
  'amoniaco-iv': {
    enObraAl: '2024-09',
    situacion: 'En rehabilitación: fuera de operación desde mayo de 2002; sus contratos se cerraron en junio de 2024 y retomó los trabajos pendientes en septiembre (ASF).',
    fuentes: ['asf-2018-0470', 'asf-2024-0248'],
  },
  'amoniaco-v': {
    situacion: 'Sin rehabilitar: operó parte de 2018 y a 2024 no reportó progresos (ASF).',
    fuentes: ['asf-2018-0469', 'asf-2024-0248'],
  },
  'amoniaco-vi': {
    enObraAl: '2019-11-25',
    operacion: '2020-10',
    nota: 'Hizo sus prearranques el 25 y 28 de noviembre de 2019 (ASF) y volvió a operar en octubre de 2020, la primera de las cuatro (Pemex). En 2024 tuvo paros por fallas en compresores (ASF).',
    fuentes: ['asf-2018-0470', 'pmx-cpm-2024', 'asf-2024-0248'],
  },
  'amoniaco-vii': {
    operacion: '2024-05',
    nota: 'Pemex anunció su arranque para mayo de 2024; la ASF confirma que reanudó operaciones tras seis años de inactividad.',
    fuentes: ['pmx-bmv-10-2024', 'asf-2024-0248'],
  },
  'urea-i': {
    operacion: '2020-10',
    nota: 'Volvió a operar en octubre de 2020, «después de 21 años sin operar» (Pemex).',
    fuentes: ['pmx-cpm-2024'],
  },
  'urea-ii': {
    enObraAl: '2023',
    situacion:
      'En 2023 se contrató la fase II para ponerla en operación (ASF); Pemex anunció su arranque para mayo de 2024, pero la urea de 2025 (220 mil toneladas) es lo de una sola planta: el juego no la da por operando.',
    fuentes: ['asf-2023-0243', 'pmx-bmv-10-2024', 'pmx-bmv-13-2026'],
  },
};

const obras = [
  ...[
    ['iv', 'IV', 'Fuera de operación desde mayo de 2002 (ASF).'],
    ['v', 'V', 'Operó parte de 2018 (15.9 mil toneladas) hasta los paros por falta de gas (ASF).'],
    ['vi', 'VI', 'Operó parte de 2018 (77.3 mil toneladas) hasta los paros por falta de gas (ASF).'],
    ['vii', 'VII', 'Operó parte de 2018 (57.9 mil toneladas) hasta los paros por falta de gas (ASF).'],
  ].map(([id, n, real]) => ({
    id: `amoniaco-${id}`,
    planta: 'cosoleacaque',
    producto: 'amoniaco',
    nombre: `Rehabilitar la planta de amoniaco ${n}`,
    corto: `Amoniaco ${n}`,
    costoMusd: r1(MUSD_COSOLEACAQUE / 4),
    costo: costoNH3,
    meses: MESES,
    tiempo,
    real,
    fuentes: ['asf-2018-0469', 'asf-2018-0470'],
  })),
  ...[
    ['i', 'I'],
    ['ii', 'II'],
  ].map(([id, n]) => ({
    id: `urea-${id}`,
    planta: 'pro-agroindustria',
    producto: 'urea',
    nombre: `Rehabilitar la planta de urea ${n}`,
    corto: `Urea ${n}`,
    costoMusd: r1(MUSD_PRO_AGRO / 2),
    costo: costoUrea,
    meses: MESES,
    tiempo,
    real: 'Rehabilitada en 2018, pero sin operar: sus pruebas se suspendieron en agosto por falta de CO2 de Cosoleacaque (ASF).',
    fuentes: ['asf-2018-0470'],
  })),
];

// ---- the real series -------------------------------------------------------------------------------

const real = {
  anual: {
    2018: { amoniaco: 151.1, urea: 0, fosfatados: FOSFATADOS_KT },
    2019: { amoniaco: 0, urea: 0, fosfatados: 784 },
    2020: { amoniaco: 136, urea: 28, fosfatados: 730 },
    2021: { amoniaco: 243.9, urea: 117, fosfatados: 480 },
    2022: { amoniaco: 277.8, urea: 200, fosfatados: 567 },
    2023: { amoniaco: 206.4, urea: 210, fosfatados: 625 },
    2025: { amoniaco: 165, urea: 220, fosfatados: 590 },
  },
  totales: { 2024: 807, 2025: 975 },
  dato:
    'Miles de toneladas al año. 2018: la ASF (el amoniaco de las tres plantas que operaron hasta septiembre; los fosfatados de Fertinal). 2019 a ' +
    '2023: Pemex (Informe Anual 2023; el amoniaco de 2021 a 2023, de la ASF). 2024: solo el total (807 mil). 2025: 165 mil de nitrogenados, ' +
    '590 de fosfatados y 220 de urea (Pemex). La gráfica del Informe Anual pone 0 de amoniaco y 781 de fosfatados en 2018: el juego usa la ASF.',
  fuentes: ['asf-2018-0469', 'pmx-ia2023', 'asf-2023-0243', 'pmx-bmv-13-2026'],
};

const datos = {
  corte: '2026-12-01',
  nota: 'Generado por scripts/fertilizantes/gen-fertilizantes.mjs.',
  fuentes: FUENTES,
  reglas,
  plantas,
  obras,
  real,
  realidad,
};

// Every source an entry cites must be listed; every work has its real record.
const citadas = new Set();
(function recorrer(o) {
  if (Array.isArray(o)) o.forEach(recorrer);
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) k === 'fuentes' && Array.isArray(v) ? v.forEach((f) => citadas.add(f)) : recorrer(v);
})({ reglas, plantas, obras, real, realidad });
for (const f of citadas) if (!FUENTES[f]) throw new Error(`Fuente sin registrar: ${f}`);
for (const o of obras) if (!realidad[o.id]) throw new Error(`Obra sin registro real: ${o.id}`);

await writeFile(join(ROOT, 'src', 'lib', 'domain', 'datos', 'fertilizantes.json'), JSON.stringify(datos, null, 1) + '\n');
console.log(
  `fertilizantes.json: ${plantas.length} sitios, ${obras.length} obras; amoniaco ${reglas.amoniaco.ktPlanta} kt/planta (${APROVECHAMIENTO_NH3}), ` +
    `urea ${reglas.urea.ktPlanta} kt/planta (${APROVECHAMIENTO_UREA}), fosfatados ${FOSFATADOS_KT} kt, ${GJ_POR_MPC} GJ/Mpc`
);
