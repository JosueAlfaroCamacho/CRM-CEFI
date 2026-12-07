// Motor de cálculo unificado para Reportería y Panel Administrativo (M10: HU-10-01 a HU-10-06)
// Responsable: Román Elizondo · Rama: feat/reporteria-panel
// Garantiza coherencia exacta entre los KPIs del panel y las tablas de cada reporte (HU-10-05 esc. 4).

import { PROGRAMAS_CEFI } from '../../core/constants.js';
import { PERIODOS_REPORTE } from './reportes-data.js';

const DIA_MS = 24 * 60 * 60 * 1000;

export function obtenerNombrePrograma(id) {
  return PROGRAMAS_CEFI.find((p) => p.id === id)?.nombre || id || 'Sin programa';
}

export function obtenerLabelPeriodo(periodoId) {
  return PERIODOS_REPORTE.find((p) => p.id === periodoId)?.label || periodoId;
}

function estaEnPeriodo(fechaIso, periodoId, ahoraMs = Date.now()) {
  if (periodoId === 'vacio') {
    return false;
  }
  const periodo = PERIODOS_REPORTE.find((p) => p.id === periodoId);
  if (!periodo || periodo.dias === null) {
    return true;
  }
  if (!fechaIso) {
    return false;
  }
  const ms = new Date(`${String(fechaIso).slice(0, 10)}T12:00:00Z`).getTime();
  if (!Number.isFinite(ms)) {
    return false;
  }
  const limite = ahoraMs - periodo.dias * DIA_MS;
  return ms >= limite;
}

/**
 * Calcula porcentaje seguro sin dividir entre cero (HU-02-03 esc. 3 / HU-10-03 esc. 3).
 */
export function calcularPorcentaje(numerador, denominador) {
  if (!denominador || denominador <= 0) {
    return { valor: null, texto: 'No aplicable' };
  }
  const pct = Number(((numerador / denominador) * 100).toFixed(1));
  return { valor: pct, texto: `${pct}%` };
}

/**
 * Calcula todos los reportes bajo un mismo filtro (programa + período) para coherencia total.
 */
export function calcularReportesConsolidados(
  fuentes,
  { periodo = '90d', programa = '', ahoraMs = Date.now() } = {}
) {
  const programasAlcance = programa
    ? PROGRAMAS_CEFI.filter((p) => p.id === programa)
    : PROGRAMAS_CEFI;

  // 1. HU-10-01: Captación (prospectos por fechaPrimerContacto) y Matrículas (por fechaMatricula)
  const prospectosFiltrados = (fuentes.prospectos || []).filter(
    (p) =>
      (!programa || p.programaInteres === programa) &&
      estaEnPeriodo(p.fechaPrimerContacto || p.creadoEn, periodo, ahoraMs)
  );

  const matriculasFiltradas = (fuentes.matriculas || []).filter(
    (m) =>
      (!programa || m.programa === programa) && estaEnPeriodo(m.fechaMatricula, periodo, ahoraMs)
  );

  const captacionPorPrograma = programasAlcance.map((prog) => {
    const prosp = prospectosFiltrados.filter((p) => p.programaInteres === prog.id).length;
    const matDeProspecto = matriculasFiltradas.filter(
      (m) => m.programa === prog.id && m.origen === 'prospecto'
    ).length;
    const matDirectas = matriculasFiltradas.filter(
      (m) => m.programa === prog.id && m.origen === 'directa'
    ).length;
    const totalMat = matDeProspecto + matDirectas;
    // Conversión oficial: matrículas provenientes de prospecto / prospectos * 100 (HU-10-01 esc. 5)
    const conversion = calcularPorcentaje(matDeProspecto, prosp);

    return {
      programaId: prog.id,
      programaNombre: prog.nombre,
      prospectos: prosp,
      matriculasDeProspecto: matDeProspecto,
      matriculasDirectas: matDirectas,
      totalMatriculas: totalMat,
      conversion
    };
  });

  const totalProspectos = prospectosFiltrados.length;
  const totalMatDeProspecto = matriculasFiltradas.filter((m) => m.origen === 'prospecto').length;
  const totalMatDirectas = matriculasFiltradas.filter((m) => m.origen === 'directa').length;
  const totalMatriculas = matriculasFiltradas.length;
  const conversionGlobal = calcularPorcentaje(totalMatDeProspecto, totalProspectos);

  // 2. HU-10-02: Proformas IMAS (por fechaEntrega, contando cada proforma una sola vez)
  const proformasFiltradas = (fuentes.proformas || []).filter(
    (pf) =>
      (!programa || pf.programa === programa) && estaEnPeriodo(pf.fechaEntrega, periodo, ahoraMs)
  );

  const esAprobadaOConvertida = (pf) => pf.estado === 'aprobada' || pf.estado === 'matriculada';
  const esConvertida = (pf) => Boolean(pf.matriculaVinculadaId) || pf.estado === 'matriculada';

  const imasPorPrograma = programasAlcance.map((prog) => {
    const lista = proformasFiltradas.filter((pf) => pf.programa === prog.id);
    const entregadas = lista.length;
    const aprobadas = lista.filter(esAprobadaOConvertida).length;
    const convertidas = lista.filter(esConvertida).length;
    const tasa = calcularPorcentaje(convertidas, entregadas);
    return {
      programaId: prog.id,
      programaNombre: prog.nombre,
      entregadas,
      aprobadas,
      convertidas,
      tasaConversion: tasa
    };
  });

  const imasResumen = {
    entregadas: proformasFiltradas.length,
    enRevision: proformasFiltradas.filter((pf) => pf.estado === 'en_revision').length,
    aprobadas: proformasFiltradas.filter(esAprobadaOConvertida).length,
    rechazadas: proformasFiltradas.filter((pf) => pf.estado === 'rechazada').length,
    convertidas: proformasFiltradas.filter(esConvertida).length,
    tasaConversion: calcularPorcentaje(
      proformasFiltradas.filter(esConvertida).length,
      proformasFiltradas.length
    )
  };

  // 3. HU-10-03: Permanencia, Deserciones y Reincorporaciones
  // Regla esc. 5: riesgo preventivo (HU-15) NO se cuenta como deserción ni congelamiento.
  const estudiantesFiltrados = (fuentes.estudiantes || []).filter(
    (e) =>
      (!programa || e.programa === programa) && estaEnPeriodo(e.fechaRegistro, periodo, ahoraMs)
  );

  const permanenciaPorPrograma = programasAlcance.map((prog) => {
    const lista = estudiantesFiltrados.filter((e) => e.programa === prog.id);
    const activos = lista.filter(
      (e) => e.estado === 'activo' || e.estado === 'reincorporado'
    ).length;
    const congelados = lista.filter((e) => e.estado === 'congelado').length;
    const desertados = lista.filter((e) => e.estado === 'desertado').length;
    const reincorporados = lista.filter((e) => e.estado === 'reincorporado').length;
    const enRiesgoPreventivo = lista.filter((e) => e.enRiesgoPreventivo).length;

    const tasaDesercion = calcularPorcentaje(desertados, lista.length);
    const tasaReincorporacion = calcularPorcentaje(
      reincorporados,
      congelados + desertados + reincorporados
    );

    return {
      programaId: prog.id,
      programaNombre: prog.nombre,
      totalPoblacion: lista.length,
      activos,
      congelados,
      desertados,
      reincorporados,
      enRiesgoPreventivo,
      tasaDesercion,
      tasaReincorporacion
    };
  });

  const totalEstudiantes = estudiantesFiltrados.length;
  const totalActivos = estudiantesFiltrados.filter(
    (e) => e.estado === 'activo' || e.estado === 'reincorporado'
  ).length;
  const totalCongelados = estudiantesFiltrados.filter((e) => e.estado === 'congelado').length;
  const totalDesertados = estudiantesFiltrados.filter((e) => e.estado === 'desertado').length;
  const totalReincorporados = estudiantesFiltrados.filter(
    (e) => e.estado === 'reincorporado'
  ).length;
  const totalEnRiesgo = estudiantesFiltrados.filter((e) => e.enRiesgoPreventivo).length;

  const permanenciaResumen = {
    totalPoblacion: totalEstudiantes,
    activos: totalActivos,
    congelados: totalCongelados,
    desertados: totalDesertados,
    reincorporados: totalReincorporados,
    enRiesgoPreventivo: totalEnRiesgo,
    tasaDesercion: calcularPorcentaje(totalDesertados, totalEstudiantes),
    tasaReincorporacion: calcularPorcentaje(
      totalReincorporados,
      totalCongelados + totalDesertados + totalReincorporados
    )
  };

  // 4. HU-10-04: Asistencia a Talleres
  // Excluye talleres cancelados; talleres sin asistencia registrada se muestran sin interpretarse como ausentes.
  const talleresNoCancelados = (fuentes.talleres || []).filter(
    (t) =>
      t.estado !== 'cancelado' &&
      (!programa || t.programa === programa) &&
      estaEnPeriodo(t.fecha, periodo, ahoraMs)
  );

  const talleresConRegistro = talleresNoCancelados.filter((t) => t.asistenciasRegistradas > 0);
  const sumaPresentes = talleresConRegistro.reduce((acc, t) => acc + t.asistenciasPresentes, 0);
  const sumaRegistradas = talleresConRegistro.reduce((acc, t) => acc + t.asistenciasRegistradas, 0);

  const talleresDetalle = talleresNoCancelados.map((t) => {
    const sinRegistro = t.asistenciasRegistradas <= 0;
    return {
      ...t,
      programaNombre: obtenerNombrePrograma(t.programa),
      sinAsistenciaRegistrada: sinRegistro,
      porcentaje: sinRegistro
        ? { valor: null, texto: 'No hay asistencia registrada' }
        : calcularPorcentaje(t.asistenciasPresentes, t.asistenciasRegistradas)
    };
  });

  const asistenciaPorPrograma = programasAlcance.map((prog) => {
    const lista = talleresConRegistro.filter((t) => t.programa === prog.id);
    const pres = lista.reduce((a, t) => a + t.asistenciasPresentes, 0);
    const reg = lista.reduce((a, t) => a + t.asistenciasRegistradas, 0);
    return {
      programaId: prog.id,
      programaNombre: prog.nombre,
      talleresEvaluados: lista.length,
      porcentaje: calcularPorcentaje(pres, reg)
    };
  });

  const talleresResumen = {
    totalTalleres: talleresNoCancelados.length,
    talleresEvaluados: talleresConRegistro.length,
    asistenciasPresentes: sumaPresentes,
    asistenciasRegistradas: sumaRegistradas,
    porcentajeGlobal: calcularPorcentaje(sumaPresentes, sumaRegistradas)
  };

  return {
    filtros: {
      periodo,
      periodoLabel: obtenerLabelPeriodo(periodo),
      programa,
      programaLabel: programa ? obtenerNombrePrograma(programa) : 'Todos los programas'
    },
    captacion: {
      totalProspectos,
      totalMatDeProspecto,
      totalMatDirectas,
      totalMatriculas,
      conversionGlobal,
      porPrograma: captacionPorPrograma,
      hayDatos: totalProspectos > 0 || totalMatriculas > 0
    },
    imas: {
      resumen: imasResumen,
      porPrograma: imasPorPrograma,
      hayDatos: proformasFiltradas.length > 0
    },
    permanencia: {
      resumen: permanenciaResumen,
      porPrograma: permanenciaPorPrograma,
      hayDatos: totalEstudiantes > 0
    },
    talleres: {
      resumen: talleresResumen,
      detalle: talleresDetalle,
      porPrograma: asistenciaPorPrograma,
      hayDatos: talleresNoCancelados.length > 0
    }
  };
}

/**
 * Construye CSV con metadatos de encabezado (filtros, período y fecha de generación — HU-10-06).
 */
export function construirCsvReporte(tabId, datos) {
  const escCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const fechaGen = new Date().toLocaleString('es-CR');
  const { filtros } = datos;

  const meta = [
    ['CEFI Smart Closer — Reporte Gerencial'],
    ['Período', filtros.periodoLabel],
    ['Programa', filtros.programaLabel],
    ['Fecha de generación', fechaGen],
    []
  ];

  let titulo;
  let filas;

  if (tabId === 'captacion') {
    titulo = 'Captación y Matrícula';
    filas = [
      [
        'Programa',
        'Prospectos',
        'Matrículas de prospecto',
        'Matrículas directas',
        'Total matrículas',
        'Conversión'
      ],
      ...datos.captacion.porPrograma.map((r) => [
        r.programaNombre,
        r.prospectos,
        r.matriculasDeProspecto,
        r.matriculasDirectas,
        r.totalMatriculas,
        r.conversion.texto
      ])
    ];
  } else if (tabId === 'imas') {
    titulo = 'Proformas IMAS';
    filas = [
      ['Programa', 'Entregadas', 'Aprobadas', 'Convertidas a matrícula', 'Tasa de conversión'],
      ...datos.imas.porPrograma.map((r) => [
        r.programaNombre,
        r.entregadas,
        r.aprobadas,
        r.convertidas,
        r.tasaConversion.texto
      ])
    ];
  } else if (tabId === 'permanencia') {
    titulo = 'Permanencia y Deserción';
    filas = [
      [
        'Programa',
        'Activos',
        'Congelados',
        'Desertados',
        'Reincorporados',
        'Tasa deserción',
        'Tasa reincorporación'
      ],
      ...datos.permanencia.porPrograma.map((r) => [
        r.programaNombre,
        r.activos,
        r.congelados,
        r.desertados,
        r.reincorporados,
        r.tasaDesercion.texto,
        r.tasaReincorporacion.texto
      ])
    ];
  } else {
    titulo = 'Asistencia a Talleres';
    filas = [
      ['Taller', 'Programa', 'Grupo', 'Fecha', 'Presentes', 'Registrados', 'Asistencia'],
      ...datos.talleres.detalle.map((t) => [
        t.nombre,
        t.programaNombre,
        t.grupo,
        t.fecha,
        t.sinAsistenciaRegistrada ? '-' : t.asistenciasPresentes,
        t.sinAsistenciaRegistrada ? '-' : t.asistenciasRegistradas,
        t.porcentaje.texto
      ])
    ];
  }

  meta[0] = [`CEFI Smart Closer — ${titulo}`];
  const csv = [...meta, ...filas].map((row) => row.map(escCsv).join(',')).join('\r\n');
  return { titulo, csv: `\uFEFF${csv}` };
}
