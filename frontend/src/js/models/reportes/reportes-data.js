// Fuente de datos ficticios para Reportería Gerencial (M10: HU-10-01 a HU-10-06)
// Responsable: Román Elizondo · Rama: feat/reporteria-panel
// Integra los prospectos reales del localStorage (ProspectoRepository) con datasets ficticios
// de matrículas, proformas IMAS, permanencia y talleres (IN02 §5.14).

import { ProspectoRepository } from '../prospectos/prospecto-repository.js';

const DIA_MS = 24 * 60 * 60 * 1000;

function fechaRelativa(diasAtras) {
  return new Date(Date.now() - diasAtras * DIA_MS).toISOString().slice(0, 10);
}

export const PERIODOS_REPORTE = [
  { id: '30d', label: 'Últimos 30 días', dias: 30 },
  { id: '90d', label: 'Últimos 90 días (Cuatrimestre)', dias: 90 },
  { id: '365d', label: 'Últimos 12 meses', dias: 365 },
  { id: 'todo', label: 'Todo el histórico', dias: null },
  { id: 'vacio', label: 'Período sin registros (prueba)', dias: 0 }
];

// Matrículas oficiales ficticias (HU-10-01: distingue las de prospecto vs. directas)
function construirMatriculasDemo(prospectos) {
  const desdeProspectos = prospectos
    .filter((p) => p.estado === 'matriculado')
    .map((p, idx) => ({
      id: `MAT-P-${idx + 1}`,
      programa: p.programaInteres,
      fechaMatricula: p.historialEstados?.at(-1)?.fecha?.slice(0, 10) || fechaRelativa(4),
      origen: 'prospecto',
      prospectoId: p.id
    }));

  // Complemento ficticio para mostrar variedad por los 5 programas y matrículas directas (esc. 5)
  const adicionales = [
    {
      id: 'MAT-101',
      programa: 'preescolar',
      fechaMatricula: fechaRelativa(6),
      origen: 'prospecto'
    },
    { id: 'MAT-102', programa: 'preescolar', fechaMatricula: fechaRelativa(14), origen: 'directa' },
    {
      id: 'MAT-103',
      programa: 'asistente-dental',
      fechaMatricula: fechaRelativa(9),
      origen: 'prospecto'
    },
    {
      id: 'MAT-104',
      programa: 'asistente-dental',
      fechaMatricula: fechaRelativa(18),
      origen: 'prospecto'
    },
    {
      id: 'MAT-105',
      programa: 'asistente-dental',
      fechaMatricula: fechaRelativa(22),
      origen: 'directa'
    },
    {
      id: 'MAT-106',
      programa: 'red-cuido',
      fechaMatricula: fechaRelativa(11),
      origen: 'prospecto'
    },
    { id: 'MAT-107', programa: 'red-cuido', fechaMatricula: fechaRelativa(42), origen: 'directa' },
    {
      id: 'MAT-108',
      programa: 'veterinaria',
      fechaMatricula: fechaRelativa(15),
      origen: 'directa'
    },
    { id: 'MAT-109', programa: 'pecuaria', fechaMatricula: fechaRelativa(55), origen: 'prospecto' },
    {
      id: 'MAT-110',
      programa: 'preescolar',
      fechaMatricula: fechaRelativa(68),
      origen: 'prospecto'
    },
    {
      id: 'MAT-111',
      programa: 'veterinaria',
      fechaMatricula: fechaRelativa(74),
      origen: 'prospecto'
    }
  ];

  return [...desdeProspectos, ...adicionales];
}

// Proformas IMAS ficticias (HU-10-02: entregadas, aprobadas y convertidas por vínculo único HU-03-03)
function construirProformasImasDemo() {
  return [
    {
      id: 'PRF-01',
      programa: 'preescolar',
      fechaEntrega: fechaRelativa(5),
      estado: 'matriculada',
      matriculaVinculadaId: 'MAT-101'
    },
    {
      id: 'PRF-02',
      programa: 'preescolar',
      fechaEntrega: fechaRelativa(12),
      estado: 'aprobada',
      matriculaVinculadaId: null
    },
    {
      id: 'PRF-03',
      programa: 'preescolar',
      fechaEntrega: fechaRelativa(20),
      estado: 'en_revision',
      matriculaVinculadaId: null
    },
    {
      id: 'PRF-04',
      programa: 'asistente-dental',
      fechaEntrega: fechaRelativa(7),
      estado: 'matriculada',
      matriculaVinculadaId: 'MAT-103'
    },
    {
      id: 'PRF-05',
      programa: 'asistente-dental',
      fechaEntrega: fechaRelativa(16),
      estado: 'matriculada',
      matriculaVinculadaId: 'MAT-104'
    },
    {
      id: 'PRF-06',
      programa: 'asistente-dental',
      fechaEntrega: fechaRelativa(24),
      estado: 'aprobada',
      matriculaVinculadaId: null
    },
    {
      id: 'PRF-07',
      programa: 'red-cuido',
      fechaEntrega: fechaRelativa(8),
      estado: 'matriculada',
      matriculaVinculadaId: 'MAT-106'
    },
    {
      id: 'PRF-08',
      programa: 'red-cuido',
      fechaEntrega: fechaRelativa(19),
      estado: 'entregada',
      matriculaVinculadaId: null
    },
    {
      id: 'PRF-09',
      programa: 'veterinaria',
      fechaEntrega: fechaRelativa(10),
      estado: 'aprobada',
      matriculaVinculadaId: null
    },
    {
      id: 'PRF-10',
      programa: 'veterinaria',
      fechaEntrega: fechaRelativa(48),
      estado: 'rechazada',
      matriculaVinculadaId: null
    },
    {
      id: 'PRF-11',
      programa: 'pecuaria',
      fechaEntrega: fechaRelativa(50),
      estado: 'matriculada',
      matriculaVinculadaId: 'MAT-109'
    },
    {
      id: 'PRF-12',
      programa: 'pecuaria',
      fechaEntrega: fechaRelativa(62),
      estado: 'entregada',
      matriculaVinculadaId: null
    }
  ];
}

// Población estudiantil y casos de permanencia (HU-10-03: separa riesgo preventivo de deserción/congelamiento)
function construirEstudiantesPermanenciaDemo() {
  return [
    // Preescolar
    {
      id: 'EST-01',
      programa: 'preescolar',
      estado: 'activo',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(10)
    },
    {
      id: 'EST-02',
      programa: 'preescolar',
      estado: 'activo',
      enRiesgoPreventivo: true,
      fechaRegistro: fechaRelativa(14)
    },
    {
      id: 'EST-03',
      programa: 'preescolar',
      estado: 'activo',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(22)
    },
    {
      id: 'EST-04',
      programa: 'preescolar',
      estado: 'reincorporado',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(18)
    },
    {
      id: 'EST-05',
      programa: 'preescolar',
      estado: 'congelado',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(26)
    },
    {
      id: 'EST-06',
      programa: 'preescolar',
      estado: 'desertado',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(45)
    },

    // Asistente Dental
    {
      id: 'EST-07',
      programa: 'asistente-dental',
      estado: 'activo',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(5)
    },
    {
      id: 'EST-08',
      programa: 'asistente-dental',
      estado: 'activo',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(12)
    },
    {
      id: 'EST-09',
      programa: 'asistente-dental',
      estado: 'activo',
      enRiesgoPreventivo: true,
      fechaRegistro: fechaRelativa(19)
    },
    {
      id: 'EST-10',
      programa: 'asistente-dental',
      estado: 'activo',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(25)
    },
    {
      id: 'EST-11',
      programa: 'asistente-dental',
      estado: 'reincorporado',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(15)
    },
    {
      id: 'EST-12',
      programa: 'asistente-dental',
      estado: 'desertado',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(28)
    },

    // Red de Cuido
    {
      id: 'EST-13',
      programa: 'red-cuido',
      estado: 'activo',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(8)
    },
    {
      id: 'EST-14',
      programa: 'red-cuido',
      estado: 'activo',
      enRiesgoPreventivo: true,
      fechaRegistro: fechaRelativa(17)
    },
    {
      id: 'EST-15',
      programa: 'red-cuido',
      estado: 'congelado',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(21)
    },
    {
      id: 'EST-16',
      programa: 'red-cuido',
      estado: 'reincorporado',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(52)
    },

    // Auxiliar en Veterinaria
    {
      id: 'EST-17',
      programa: 'veterinaria',
      estado: 'activo',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(4)
    },
    {
      id: 'EST-18',
      programa: 'veterinaria',
      estado: 'activo',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(11)
    },
    {
      id: 'EST-19',
      programa: 'veterinaria',
      estado: 'activo',
      enRiesgoPreventivo: true,
      fechaRegistro: fechaRelativa(20)
    },
    {
      id: 'EST-20',
      programa: 'veterinaria',
      estado: 'desertado',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(16)
    },
    {
      id: 'EST-21',
      programa: 'veterinaria',
      estado: 'congelado',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(64)
    },

    // Explotación Pecuaria
    {
      id: 'EST-22',
      programa: 'pecuaria',
      estado: 'activo',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(13)
    },
    {
      id: 'EST-23',
      programa: 'pecuaria',
      estado: 'activo',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(48)
    },
    {
      id: 'EST-24',
      programa: 'pecuaria',
      estado: 'desertado',
      enRiesgoPreventivo: false,
      fechaRegistro: fechaRelativa(60)
    }
  ];
}

// Talleres por programa y grupo (HU-10-04: incluye 1 sin asistencia registrada y 1 cancelado)
function construirTalleresDemo() {
  return [
    {
      id: 'TAL-01',
      nombre: 'Estimulación y juego temprano',
      programa: 'preescolar',
      grupo: 'Preescolar · G1',
      fecha: fechaRelativa(6),
      estado: 'programado',
      asistenciasRegistradas: 18,
      asistenciasPresentes: 16
    },
    {
      id: 'TAL-02',
      nombre: 'Bioseguridad e instrumental clínico',
      programa: 'asistente-dental',
      grupo: 'Dental · G1',
      fecha: fechaRelativa(9),
      estado: 'programado',
      asistenciasRegistradas: 22,
      asistenciasPresentes: 20
    },
    {
      id: 'TAL-03',
      nombre: 'Primeros auxilios y signos vitales',
      programa: 'red-cuido',
      grupo: 'Red de Cuido · G1',
      fecha: fechaRelativa(14),
      estado: 'programado',
      asistenciasRegistradas: 15,
      asistenciasPresentes: 12
    },
    {
      id: 'TAL-04',
      nombre: 'Manejo clínico de especies menores',
      programa: 'veterinaria',
      grupo: 'Veterinaria · G1',
      fecha: fechaRelativa(12),
      estado: 'programado',
      asistenciasRegistradas: 20,
      asistenciasPresentes: 17
    },
    {
      id: 'TAL-05',
      nombre: 'Sanidad y nutrición de finca',
      programa: 'pecuaria',
      grupo: 'Pecuaria · G1',
      fecha: fechaRelativa(42),
      estado: 'programado',
      asistenciasRegistradas: 14,
      asistenciasPresentes: 11
    },
    // HU-10-04 Escenario 2: sin asistencia registrada (no se interpreta como ausentes)
    {
      id: 'TAL-06',
      nombre: 'Práctica supervisada de consultorio',
      programa: 'asistente-dental',
      grupo: 'Dental · G2',
      fecha: fechaRelativa(2),
      estado: 'programado',
      asistenciasRegistradas: 0,
      asistenciasPresentes: 0
    },
    // HU-10-04 Escenario 1: taller cancelado (excluido del porcentaje)
    {
      id: 'TAL-07',
      nombre: 'Gira de campo reprogramada',
      programa: 'veterinaria',
      grupo: 'Veterinaria · G2',
      fecha: fechaRelativa(18),
      estado: 'cancelado',
      asistenciasRegistradas: 0,
      asistenciasPresentes: 0
    }
  ];
}

export class ReportesRepository {
  constructor() {
    this.prospectoRepo = new ProspectoRepository();
  }

  obtenerFuentes() {
    const prospectos = this.prospectoRepo.getAll();
    return {
      prospectos,
      matriculas: construirMatriculasDemo(prospectos),
      proformas: construirProformasImasDemo(),
      estudiantes: construirEstudiantesPermanenciaDemo(),
      talleres: construirTalleresDemo()
    };
  }
}
