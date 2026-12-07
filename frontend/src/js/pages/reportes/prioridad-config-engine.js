// Motor de Configuración de Pesos, Umbrales y Consistencia Histórica (M13-04)
// Responsable: Román Elizondo · Rama: feat/priorizacion-config
// Alineado con HU-13-01 (Escenarios 6–8) y HU-13-04. Datos históricos ficticios (IN02 §5.14).

import { PESOS_PRIORIDAD_DEFAULT } from '../../core/constants.js';
import { evaluarPrioridad, obtenerNombrePrograma } from './smart-closer-engine.js';

export const KEY_PRIORIDAD_CONFIG = 'prioridad_config';
export const KEY_PRIORIDAD_HISTORIAL = 'prioridad_config_historial';

export const CRITERIOS_PESO = [
  {
    key: 'interacciones',
    nombre: 'Historial de interacciones',
    descripcion: 'Cantidad y continuidad de conversaciones u observaciones registradas.',
    dotClass: 'dot-interacciones',
    segClass: 'seg-interacciones',
    defaultVal: PESOS_PRIORIDAD_DEFAULT.interacciones
  },
  {
    key: 'estado',
    nombre: 'Estado de seguimiento',
    descripcion: 'Avance del prospecto en el embudo (En seguimiento, Contactado, Sin respuesta).',
    dotClass: 'dot-estado',
    segClass: 'seg-estado',
    defaultVal: PESOS_PRIORIDAD_DEFAULT.estado
  },
  {
    key: 'tiempoRespuesta',
    nombre: 'Tiempo de respuesta y SLA',
    descripcion: 'Recencia del último contacto respecto al límite institucional de 48 horas.',
    dotClass: 'dot-tiempo',
    segClass: 'seg-tiempo',
    defaultVal: PESOS_PRIORIDAD_DEFAULT.tiempoRespuesta
  },
  {
    key: 'programa',
    nombre: 'Programa de interés',
    descripcion: 'Demanda histórica del programa técnico en la Oferta Académica CEFI.',
    dotClass: 'dot-programa',
    segClass: 'seg-programa',
    defaultVal: PESOS_PRIORIDAD_DEFAULT.programa
  }
];

export const PRESETS_PRIORIDAD = [
  {
    id: 'estandar',
    label: 'Estándar CEFI',
    config: { ...PESOS_PRIORIDAD_DEFAULT }
  },
  {
    id: 'seguimiento',
    label: 'Foco en seguimiento',
    config: {
      interacciones: 40,
      estado: 35,
      tiempoRespuesta: 15,
      programa: 10,
      umbralAlta: 72,
      umbralMedia: 42
    }
  },
  {
    id: 'sla',
    label: 'Urgencia SLA 48 h',
    config: {
      interacciones: 25,
      estado: 25,
      tiempoRespuesta: 35,
      programa: 15,
      umbralAlta: 68,
      umbralMedia: 38
    }
  }
];

// Registros ficticios de períodos cerrados (IN02 §5.14) para verificación histórica HU-13-04.
// Cada registro conserva las puntuaciones base (0–100) al cierre del período para re-evaluar bajo cualquier configuración.
const DATASET_HISTORICO_CERRADO = {
  '2026-Q1': {
    id: '2026-Q1',
    label: 'Cuatrimestre I – 2026 (Cerrado)',
    rango: 'Ene – Abr 2026',
    registros: [
      { id: 'H-01', prog: 92, inter: 96, tiempo: 92, estado: 95, matriculado: true },
      { id: 'H-02', prog: 88, inter: 96, tiempo: 78, estado: 95, matriculado: true },
      { id: 'H-03', prog: 86, inter: 84, tiempo: 92, estado: 95, matriculado: true },
      { id: 'H-04', prog: 90, inter: 84, tiempo: 78, estado: 95, matriculado: true },
      { id: 'H-05', prog: 85, inter: 96, tiempo: 92, estado: 70, matriculado: true },
      { id: 'H-06', prog: 84, inter: 84, tiempo: 78, estado: 95, matriculado: false },
      { id: 'H-07', prog: 88, inter: 96, tiempo: 58, estado: 95, matriculado: true },
      { id: 'H-08', prog: 86, inter: 84, tiempo: 92, estado: 70, matriculado: true },
      { id: 'H-09', prog: 80, inter: 84, tiempo: 78, estado: 95, matriculado: false },
      { id: 'H-10', prog: 92, inter: 65, tiempo: 92, estado: 95, matriculado: true },
      { id: 'H-11', prog: 82, inter: 65, tiempo: 78, estado: 70, matriculado: true },
      { id: 'H-12', prog: 80, inter: 65, tiempo: 58, estado: 70, matriculado: false },
      { id: 'H-13', prog: 86, inter: 65, tiempo: 58, estado: 70, matriculado: true },
      { id: 'H-14', prog: 76, inter: 65, tiempo: 78, estado: 70, matriculado: false },
      { id: 'H-15', prog: 84, inter: 65, tiempo: 58, estado: 70, matriculado: false },
      { id: 'H-16', prog: 88, inter: 65, tiempo: 32, estado: 70, matriculado: true },
      { id: 'H-17', prog: 80, inter: 65, tiempo: 58, estado: 24, matriculado: false },
      { id: 'H-18', prog: 86, inter: 45, tiempo: 58, estado: 70, matriculado: false },
      { id: 'H-19', prog: 76, inter: 45, tiempo: 58, estado: 24, matriculado: false },
      { id: 'H-20', prog: 80, inter: 30, tiempo: 32, estado: 24, matriculado: false },
      { id: 'H-21', prog: 76, inter: 30, tiempo: 32, estado: 24, matriculado: false },
      { id: 'H-22', prog: 84, inter: 30, tiempo: 32, estado: 24, matriculado: true },
      { id: 'H-23', prog: 76, inter: 20, tiempo: 32, estado: 24, matriculado: false },
      { id: 'H-24', prog: 82, inter: 25, tiempo: 32, estado: 24, matriculado: false }
    ]
  },
  '2025-Q3': {
    id: '2025-Q3',
    label: 'Cuatrimestre III – 2025 (Cerrado)',
    rango: 'Set – Dic 2025',
    registros: [
      { id: 'H-31', prog: 92, inter: 96, tiempo: 92, estado: 95, matriculado: true },
      { id: 'H-32', prog: 88, inter: 96, tiempo: 78, estado: 95, matriculado: true },
      { id: 'H-33', prog: 86, inter: 84, tiempo: 92, estado: 95, matriculado: true },
      { id: 'H-34', prog: 84, inter: 84, tiempo: 78, estado: 95, matriculado: true },
      { id: 'H-35', prog: 88, inter: 84, tiempo: 78, estado: 70, matriculado: false },
      { id: 'H-36', prog: 92, inter: 65, tiempo: 92, estado: 95, matriculado: false },
      { id: 'H-37', prog: 86, inter: 65, tiempo: 78, estado: 70, matriculado: true },
      { id: 'H-38', prog: 80, inter: 65, tiempo: 58, estado: 70, matriculado: true },
      { id: 'H-39', prog: 76, inter: 65, tiempo: 58, estado: 70, matriculado: false },
      { id: 'H-40', prog: 85, inter: 65, tiempo: 58, estado: 70, matriculado: false },
      { id: 'H-41', prog: 80, inter: 65, tiempo: 32, estado: 70, matriculado: true },
      { id: 'H-42', prog: 76, inter: 50, tiempo: 58, estado: 70, matriculado: false },
      { id: 'H-43', prog: 82, inter: 35, tiempo: 32, estado: 24, matriculado: false },
      { id: 'H-44', prog: 76, inter: 30, tiempo: 32, estado: 24, matriculado: false },
      { id: 'H-45', prog: 80, inter: 25, tiempo: 32, estado: 24, matriculado: false },
      { id: 'H-46', prog: 86, inter: 30, tiempo: 32, estado: 24, matriculado: true },
      { id: 'H-47', prog: 76, inter: 20, tiempo: 32, estado: 24, matriculado: false },
      { id: 'H-48', prog: 80, inter: 25, tiempo: 32, estado: 24, matriculado: false }
    ]
  },
  '2025-Q2': {
    id: '2025-Q2',
    label: 'Cuatrimestre II – 2025 (Descalibrado · prueba)',
    rango: 'May – Ago 2025',
    registros: [
      { id: 'H-51', prog: 92, inter: 96, tiempo: 92, estado: 95, matriculado: false },
      { id: 'H-52', prog: 90, inter: 96, tiempo: 78, estado: 95, matriculado: false },
      { id: 'H-53', prog: 88, inter: 84, tiempo: 92, estado: 95, matriculado: true },
      { id: 'H-54', prog: 86, inter: 84, tiempo: 78, estado: 95, matriculado: false },
      { id: 'H-55', prog: 84, inter: 84, tiempo: 78, estado: 70, matriculado: true },
      { id: 'H-56', prog: 80, inter: 65, tiempo: 78, estado: 70, matriculado: true },
      { id: 'H-57', prog: 82, inter: 65, tiempo: 58, estado: 70, matriculado: true },
      { id: 'H-58', prog: 76, inter: 65, tiempo: 58, estado: 70, matriculado: true },
      { id: 'H-59', prog: 85, inter: 65, tiempo: 58, estado: 70, matriculado: false },
      { id: 'H-60', prog: 80, inter: 30, tiempo: 32, estado: 24, matriculado: false },
      { id: 'H-61', prog: 76, inter: 30, tiempo: 32, estado: 24, matriculado: false },
      { id: 'H-62', prog: 78, inter: 25, tiempo: 32, estado: 24, matriculado: true }
    ]
  },
  vacio: {
    id: 'vacio',
    label: 'Cuatrimestre en curso (Sin cierres suficientes)',
    rango: 'Período abierto',
    registros: []
  }
};

export const PERIODOS_CERRADOS = Object.values(DATASET_HISTORICO_CERRADO).map((p) => ({
  id: p.id,
  label: p.label,
  rango: p.rango
}));

/**
 * Valida pesos (enteros 0–100 con suma obligatoria = 100) y umbrales estrictamente ascendentes
 * según HU-13-01 Escenarios 6–8.
 */
export function validarConfiguracionPrioridad(config) {
  const erroresPesos = [];
  const erroresUmbrales = [];

  const keysPeso = ['programa', 'interacciones', 'tiempoRespuesta', 'estado'];
  let suma = 0;

  keysPeso.forEach((key) => {
    const val = Number(config?.[key]);
    if (!Number.isInteger(val) || val < 0 || val > 100) {
      erroresPesos.push(`El peso de "${key}" debe ser un número entero entre 0 y 100.`);
    } else {
      suma += val;
    }
  });

  const diferencia = 100 - suma;
  if (erroresPesos.length === 0 && suma !== 100) {
    const accion =
      diferencia > 0
        ? `faltan ${diferencia} puntos para llegar a 100`
        : `sobran ${Math.abs(diferencia)} puntos sobre 100`;
    erroresPesos.push(`La suma de los pesos debe ser exactamente 100 (${accion}).`);
  }

  const umbralMedia = Number(config?.umbralMedia);
  const umbralAlta = Number(config?.umbralAlta);

  if (!Number.isInteger(umbralMedia) || umbralMedia < 1 || umbralMedia > 98) {
    erroresUmbrales.push('El umbral de Prioridad Media debe ser un entero entre 1 y 98.');
  }
  if (!Number.isInteger(umbralAlta) || umbralAlta < 2 || umbralAlta > 100) {
    erroresUmbrales.push('El umbral de Prioridad Alta debe ser un entero entre 2 y 100.');
  }
  if (erroresUmbrales.length === 0 && umbralMedia >= umbralAlta) {
    erroresUmbrales.push(
      `Los umbrales deben ser estrictamente ascendentes: Prioridad Media (${umbralMedia}) debe ser menor que Prioridad Alta (${umbralAlta}).`
    );
  }

  const errores = [...erroresPesos, ...erroresUmbrales];
  return {
    valido: errores.length === 0,
    suma,
    diferencia,
    erroresPesos,
    erroresUmbrales,
    errores
  };
}

/**
 * Reequilibra automáticamente los 4 pesos para que sumen 100 conservando su proporción.
 */
export function autoAjustarPesosA100(config) {
  const keys = ['interacciones', 'estado', 'tiempoRespuesta', 'programa'];
  const valores = keys.map((k) => Math.max(0, Math.round(Number(config?.[k]) || 0)));
  const total = valores.reduce((acc, v) => acc + v, 0);

  if (total === 0) {
    return { ...config, ...PESOS_PRIORIDAD_DEFAULT };
  }

  const escalados = valores.map((v) => Math.round((v / total) * 100));
  const nuevaSuma = escalados.reduce((acc, v) => acc + v, 0);
  const diff = 100 - nuevaSuma;

  // Aplicar ajuste residual de ±1..2 puntos al criterio con mayor peso
  let idxMayor = 0;
  for (let i = 1; i < escalados.length; i += 1) {
    if (escalados[i] > escalados[idxMayor]) {
      idxMayor = i;
    }
  }
  escalados[idxMayor] = Math.max(0, Math.min(100, escalados[idxMayor] + diff));

  return {
    ...config,
    interacciones: escalados[0],
    estado: escalados[1],
    tiempoRespuesta: escalados[2],
    programa: escalados[3]
  };
}

/**
 * Simula el impacto del borrador de configuración sobre los prospectos activos del CRM.
 */
export function simularImpactoAgenda(
  prospectos,
  configActual,
  configBorrador,
  metaPorProspecto = {}
) {
  const ahoraMs = Date.now();
  const activos = prospectos.filter(
    (p) => p.estado !== 'matriculado' && p.estado !== 'no_matriculado'
  );

  const contar = () => ({ alta: 0, media: 0, baja: 0, sin_puntuacion: 0 });
  const antes = contar();
  const despues = contar();
  const cambios = [];

  activos.forEach((prospecto) => {
    const meta = metaPorProspecto[prospecto.id] || null;
    const notasExp = (prospecto.interacciones || []).filter((i) => i?.nota).length;
    const obsExtra =
      (meta?.textoAnalizado?.trim() ? 1 : 0) +
      (notasExp === 0 && meta?.observacionDemo?.trim() ? 1 : 0);

    const evalAntes = evaluarPrioridad(prospecto, configActual, {
      observacionesExtra: obsExtra,
      ahoraMs
    });
    const evalDespues = evaluarPrioridad(prospecto, configBorrador, {
      observacionesExtra: obsExtra,
      ahoraMs
    });

    antes[evalAntes.nivel] = (antes[evalAntes.nivel] || 0) + 1;
    despues[evalDespues.nivel] = (despues[evalDespues.nivel] || 0) + 1;

    if (evalAntes.puntaje !== evalDespues.puntaje || evalAntes.nivel !== evalDespues.nivel) {
      cambios.push({
        id: prospecto.id,
        nombre: prospecto.nombre,
        programa: obtenerNombrePrograma(prospecto.programaInteres) || 'Sin programa',
        puntajeAntes: evalAntes.puntaje,
        puntajeDespues: evalDespues.puntaje,
        nivelAntes: evalAntes.nivel,
        nivelDespues: evalDespues.nivel,
        labelAntes: evalAntes.nivelLabel,
        labelDespues: evalDespues.nivelLabel,
        cambioNivel: evalAntes.nivel !== evalDespues.nivel
      });
    }
  });

  cambios.sort((a, b) => {
    if (a.cambioNivel !== b.cambioNivel) {
      return a.cambioNivel ? -1 : 1;
    }
    const diffA = Math.abs((a.puntajeDespues ?? 0) - (a.puntajeAntes ?? 0));
    const diffB = Math.abs((b.puntajeDespues ?? 0) - (b.puntajeAntes ?? 0));
    return diffB - diffA;
  });

  return {
    totalActivos: activos.length,
    antes,
    despues,
    cambios
  };
}

/**
 * Verificación histórica de consistencia en períodos cerrados (HU-13-04).
 * Evalúa si los prospectos clasificados en Prioridad Alta muestran mayor conversión real que Media y Baja.
 */
export function evaluarConsistenciaHistorica(periodoId, config) {
  const periodo = DATASET_HISTORICO_CERRADO[periodoId] || DATASET_HISTORICO_CERRADO['2026-Q1'];
  const { registros } = periodo;

  if (!registros || registros.length === 0) {
    return {
      periodo,
      totalCerrados: 0,
      totalMatriculados: 0,
      conversionGlobal: 0,
      estado: 'sin_datos',
      tituloEstado: 'Sin datos suficientes en el período seleccionado',
      mensajeEstado:
        'Aún no existen suficientes prospectos cerrados en este período para verificar la consistencia entre prioridad y matrícula.',
      niveles: []
    };
  }

  const grupos = {
    alta: {
      id: 'alta',
      label: 'Prioridad Alta',
      rango: `${config.umbralAlta} – 100`,
      total: 0,
      matriculados: 0
    },
    media: {
      id: 'media',
      label: 'Prioridad Media',
      rango: `${config.umbralMedia} – ${Math.max(config.umbralMedia, config.umbralAlta - 1)}`,
      total: 0,
      matriculados: 0
    },
    baja: {
      id: 'baja',
      label: 'Prioridad Baja',
      rango: `0 – ${Math.max(0, config.umbralMedia - 1)}`,
      total: 0,
      matriculados: 0
    }
  };

  registros.forEach((reg) => {
    const puntaje = Math.round(
      (reg.prog * config.programa +
        reg.inter * config.interacciones +
        reg.tiempo * config.tiempoRespuesta +
        reg.estado * config.estado) /
        100
    );

    let key = 'baja';
    if (puntaje >= config.umbralAlta) {
      key = 'alta';
    } else if (puntaje >= config.umbralMedia) {
      key = 'media';
    }

    grupos[key].total += 1;
    if (reg.matriculado) {
      grupos[key].matriculados += 1;
    }
  });

  const niveles = ['alta', 'media', 'baja'].map((key) => {
    const g = grupos[key];
    const noMatriculados = g.total - g.matriculados;
    const conversionPct =
      g.total > 0 ? Number(((g.matriculados / g.total) * 100).toFixed(1)) : null;
    return {
      ...g,
      noMatriculados,
      conversionPct
    };
  });

  const totalCerrados = registros.length;
  const totalMatriculados = registros.filter((r) => r.matriculado).length;
  const conversionGlobal = Number(((totalMatriculados / totalCerrados) * 100).toFixed(1));

  const [alta, media, baja] = niveles;
  const todosConMuestra = alta.total > 0 && media.total > 0 && baja.total > 0;

  let estado = 'consistente';
  let tituloEstado = 'Modelo consistente con la conversión real';
  let mensajeEstado =
    'La tasa de matrícula histórica sigue el orden esperado (Alta > Media > Baja), confirmando que la priorización orienta adecuadamente el esfuerzo de los asesores.';

  if (!todosConMuestra) {
    estado = 'inconsistente';
    tituloEstado = 'Distribución desbalanceada por umbrales';
    mensajeEstado =
      'Al menos un nivel quedó sin prospectos en este período con los umbrales actuales. Ajuste los puntos de corte para distribuir mejor la cartera.';
  } else if (
    alta.conversionPct <= media.conversionPct ||
    media.conversionPct <= baja.conversionPct
  ) {
    estado = 'inconsistente';
    tituloEstado = 'Inconsistencia detectada entre prioridad y conversión';
    mensajeEstado =
      'Un nivel inferior presenta igual o mayor conversión real que un nivel superior. Considere recalibrar los pesos de interacciones/estado o revisar los umbrales.';
  }

  return {
    periodo,
    totalCerrados,
    totalMatriculados,
    conversionGlobal,
    estado,
    tituloEstado,
    mensajeEstado,
    niveles
  };
}
