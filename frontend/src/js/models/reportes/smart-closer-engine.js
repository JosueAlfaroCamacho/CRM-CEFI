// Motor de Inteligencia y Priorización — CEFI Smart Closer (M12 + M13)
// Responsable: Román Elizondo · Rama: feat/smart-closer
// Alineado con HU-12-01 a HU-12-04, HU-13-01 a HU-13-03 y Oferta Académica CEFI 2026.

import {
  PROGRAMAS_CEFI,
  OBJECIONES_SMART_CLOSER,
  PESOS_PRIORIDAD_DEFAULT,
  MAX_HORAS_SEGUIMIENTO
} from '../../core/constants.js';
import { PROSPECT_STATES } from '../../core/state-machine.js';

const HORA_MS = 3600 * 1000;

export const NOTA_INTERPRETACION_PRIORIDAD =
  'Esta puntuación orienta la atención del asesor; no es una probabilidad exacta de matrícula.';

// Metadatos visuales por objeción (ícono y tono para chips/tarjetas)
export const OBJECION_VISUAL = {
  precio: { icon: 'fa-coins', tone: 'precio' },
  horario: { icon: 'fa-clock', tone: 'horario' },
  ubicacion: { icon: 'fa-location-dot', tone: 'ubicacion' },
  indecision: { icon: 'fa-scale-unbalanced', tone: 'indecision' },
  consultar_tercero: { icon: 'fa-people-group', tone: 'tercero' },
  mas_informacion: { icon: 'fa-file-lines', tone: 'info' },
  inicio_posterior: { icon: 'fa-calendar-days', tone: 'posterior' },
  sin_objecion: { icon: 'fa-circle-question', tone: 'neutral' }
};

// Catálogo extendido con programas reales de la Oferta Académica CEFI 2026
export const OFERTA_CEFI_2026 = [
  ...PROGRAMAS_CEFI,
  { id: 'auxiliar-farmacia', nombre: 'Auxiliar en Farmacia' },
  { id: 'grooming-canino', nombre: 'Especializado en Grooming y Estética Canina' },
  { id: 'estimulacion-temprana', nombre: 'Técnico Especializado en Estimulación Temprana' },
  { id: 'registros-medicos', nombre: 'Técnico Especializado en Registros Médicos' },
  { id: 'marketing-digital', nombre: 'Técnico Especializado en Marketing Digital y Social Media' },
  { id: 'informatica-empresarial', nombre: 'Técnico Especializado en Informática Empresarial' },
  { id: 'salud-ocupacional', nombre: 'Técnico en Seguridad y Salud Ocupacional' },
  { id: 'diplomado-veterinaria', nombre: 'Diplomado en Asistencia Veterinaria' }
];

// Metadatos de programas reales de CEFI 2026 (categoría, modalidad y programas afines)
export const CATALOGO_PROGRAMAS_DETALLE = {
  preescolar: {
    categoria: 'Técnico',
    modalidad: 'Presencial',
    demandaScore: 86,
    diferenciador: 'alta demanda en centros infantiles y formación práctica guiada',
    afines: [
      {
        nombre: 'Técnico Especializado en Estimulación Temprana',
        categoria: 'Programa Especializado',
        modalidad: 'Presencial',
        razon: 'Complemento ideal para especializarse en desarrollo infantil temprano.'
      },
      {
        nombre: 'Red de Cuido y Asistente de Pacientes',
        categoria: 'Técnico',
        modalidad: 'Presencial',
        razon: 'Comparte vocación de cuido integral y atención directa.'
      },
      {
        nombre: 'Lectoescritura Método Natural Integral',
        categoria: 'Curso Libre',
        modalidad: 'Virtual',
        razon: 'Alternativa 100 % virtual si busca iniciar con flexibilidad de traslado u horario.'
      }
    ]
  },
  'asistente-dental': {
    categoria: 'Técnico',
    modalidad: 'Presencial',
    demandaScore: 92,
    diferenciador: 'rápida inserción en clínicas odontológicas y práctica directa',
    afines: [
      {
        nombre: 'Auxiliar en Farmacia',
        categoria: 'Técnico',
        modalidad: 'Presencial',
        razon: 'Excelente opción dentro del área de salud con alta demanda en farmacias.'
      },
      {
        nombre: 'Técnico Especializado en Registros Médicos',
        categoria: 'Programa Especializado',
        modalidad: 'Presencial / Virtual',
        razon: 'Alternativa híbrida en el sector salud ideal si requiere menor presencialidad.'
      },
      {
        nombre: 'Curso Integral de Primeros Auxilios y RCP',
        categoria: 'Curso Libre',
        modalidad: 'Presencial',
        razon: 'Puerta de entrada práctica para reforzar su perfil clínico.'
      }
    ]
  },
  'red-cuido': {
    categoria: 'Técnico',
    modalidad: 'Presencial',
    demandaScore: 80,
    diferenciador: 'enfoque humano con salida laboral en centros de cuido y atención a pacientes',
    afines: [
      {
        nombre: 'Técnico en Coach de Salud y Bienestar',
        categoria: 'Técnico',
        modalidad: 'Presencial / Virtual',
        razon: 'Modalidad híbrida enfocada en acompañamiento y bienestar integral.'
      },
      {
        nombre: 'Técnico Especializado en Estimulación Temprana',
        categoria: 'Programa Especializado',
        modalidad: 'Presencial',
        razon: 'Enfoque especializado si prefiere trabajar con primera infancia.'
      },
      {
        nombre: 'Auxiliar en Farmacia',
        categoria: 'Técnico',
        modalidad: 'Presencial',
        razon: 'Opción complementaria dentro del área asistencial y de salud.'
      }
    ]
  },
  veterinaria: {
    categoria: 'Técnico',
    modalidad: 'Presencial',
    demandaScore: 88,
    diferenciador: 'formación práctica en clínica menor y apoyo veterinario',
    afines: [
      {
        nombre: 'Diplomado en Asistencia Veterinaria',
        categoria: 'Diplomado',
        modalidad: 'Presencial',
        razon: 'Ruta de mayor profundidad académica para potenciar su perfil profesional.'
      },
      {
        nombre: 'Especializado en Grooming y Estética Canina',
        categoria: 'Programa Especializado',
        modalidad: 'Presencial',
        razon: 'Alternativa práctica de rápida empleabilidad o emprendimiento propio.'
      },
      {
        nombre: 'Sanidad y Primeros Auxilios Especies Menores',
        categoria: 'Curso Libre',
        modalidad: 'Presencial',
        razon: 'Curso corto ideal para iniciar de inmediato mientras decide su técnico.'
      }
    ]
  },
  pecuaria: {
    categoria: 'Programa Especializado',
    modalidad: 'Presencial',
    demandaScore: 76,
    diferenciador: 'enfoque en desarrollo de fincas, sanidad y gestión productiva',
    afines: [
      {
        nombre: 'Diplomado en Producción Agropecuaria',
        categoria: 'Diplomado',
        modalidad: 'Presencial',
        razon: 'Nivel de diplomado orientado a dirección y productividad agropecuaria.'
      },
      {
        nombre: 'Técnico Especializado en Ciencias Agrícolas con Énfasis en Agronegocios',
        categoria: 'Programa Especializado',
        modalidad: 'Presencial / Virtual',
        razon: 'Opción híbrida que combina campo con administración de agronegocios.'
      },
      {
        nombre: 'Certificación en Porcicultura Sostenible y Eficiente',
        categoria: 'Curso Libre',
        modalidad: 'Presencial / Virtual',
        razon: 'Especialización puntual con modalidad flexible.'
      }
    ]
  },
  'auxiliar-farmacia': {
    categoria: 'Técnico',
    modalidad: 'Presencial',
    demandaScore: 85,
    diferenciador: 'alta empleabilidad en farmacias privadas y atención al paciente',
    afines: [
      {
        nombre: 'Técnico Especializado en Registros Médicos',
        categoria: 'Programa Especializado',
        modalidad: 'Presencial / Virtual',
        razon: 'Modalidad híbrida en gestión clínica y administrativa de salud.'
      },
      {
        nombre: 'Asistente Dental',
        categoria: 'Técnico',
        modalidad: 'Presencial',
        razon: 'Alternativa técnica en salud con fuerte componente práctico.'
      }
    ]
  },
  'grooming-canino': {
    categoria: 'Programa Especializado',
    modalidad: 'Presencial',
    demandaScore: 84,
    diferenciador: 'oficio técnico de rápida salida laboral y alta oportunidad de emprendimiento',
    afines: [
      {
        nombre: 'Auxiliar en Veterinaria',
        categoria: 'Técnico',
        modalidad: 'Presencial',
        razon: 'Complemento clínico ideal para ampliar servicios en veterinarias.'
      },
      {
        nombre: 'Sanidad y Primeros Auxilios Especies Menores',
        categoria: 'Curso Libre',
        modalidad: 'Presencial',
        razon: 'Refuerza seguridad y manejo de mascotas.'
      }
    ]
  },
  'estimulacion-temprana': {
    categoria: 'Programa Especializado',
    modalidad: 'Presencial',
    demandaScore: 82,
    diferenciador: 'especialización práctica en desarrollo infantil y atención pedagógica',
    afines: [
      {
        nombre: 'Técnico en Preescolar',
        categoria: 'Técnico',
        modalidad: 'Presencial',
        razon: 'Formación integral para desempeñarse en centros educativos.'
      }
    ]
  },
  'registros-medicos': {
    categoria: 'Programa Especializado',
    modalidad: 'Presencial / Virtual',
    demandaScore: 86,
    diferenciador: 'modalidad híbrida con alta proyección en clínicas y hospitales',
    afines: [
      {
        nombre: 'Auxiliar en Farmacia',
        categoria: 'Técnico',
        modalidad: 'Presencial',
        razon: 'Alternativa presencial en el sector salud.'
      }
    ]
  },
  'marketing-digital': {
    categoria: 'Programa Especializado',
    modalidad: 'Presencial / Virtual',
    demandaScore: 88,
    diferenciador: 'modalidad híbrida orientada a redes sociales, pauta y crecimiento comercial',
    afines: [
      {
        nombre: 'Técnico en Diseño Gráfico Digital con IA',
        categoria: 'Técnico',
        modalidad: 'Presencial',
        razon: 'Ideal si busca crear piezas visuales y contenido con inteligencia artificial.'
      },
      {
        nombre: 'Aprende a usar ChatGPT como Asistente para el Trabajo y Estudio',
        categoria: 'Curso Libre',
        modalidad: 'Presencial / Virtual',
        razon: 'Curso corto práctico para acelerar productividad digital.'
      }
    ]
  },
  'informatica-empresarial': {
    categoria: 'Programa Especializado',
    modalidad: 'Presencial / Virtual',
    demandaScore: 87,
    diferenciador: 'competencias tecnológicas aplicables a PYMES y entorno corporativo',
    afines: [
      {
        nombre: 'Excel Empresarial de 0 a 100',
        categoria: 'Curso Libre',
        modalidad: 'Presencial / Virtual',
        razon: 'Opción corta e inmediata para dominar análisis de datos.'
      },
      {
        nombre: 'Creación de páginas web de 0 a 100 con WordPress',
        categoria: 'Curso Libre',
        modalidad: 'Presencial',
        razon: 'Enfoque práctico para lanzar proyectos web.'
      }
    ]
  },
  'salud-ocupacional': {
    categoria: 'Técnico',
    modalidad: 'Presencial / Virtual',
    demandaScore: 84,
    diferenciador: 'modalidad híbrida muy solicitada por empresas e industria',
    afines: [
      {
        nombre: 'Técnico Especializado en Supervisión y Control de Calidad',
        categoria: 'Programa Especializado',
        modalidad: 'Presencial / Virtual',
        razon: 'Combina prevención con estándares de calidad empresarial.'
      }
    ]
  },
  'diplomado-veterinaria': {
    categoria: 'Diplomado',
    modalidad: 'Presencial',
    demandaScore: 90,
    diferenciador: 'nivel de diplomado parauniversitario con práctica clínica integral',
    afines: [
      {
        nombre: 'Auxiliar en Veterinaria',
        categoria: 'Técnico',
        modalidad: 'Presencial',
        razon: 'Alternativa técnica más corta si busca ingreso laboral más rápido.'
      }
    ]
  }
};

// Reglas léxicas para clasificación de las 7 objeciones definidas (HU-12-01)
const REGLAS_OBJECIONES = {
  precio: [
    'precio',
    'caro',
    'costoso',
    'costo',
    'cuota',
    'cuotas',
    'mensualidad',
    'pago',
    'pagos',
    'dinero',
    'plata',
    'economico',
    'presupuesto',
    'imas',
    'beca',
    'financiamiento',
    'descuento',
    'no me alcanza',
    'muy alto'
  ],
  horario: [
    'horario',
    'horarios',
    'hora',
    'horas',
    'nocturno',
    'noche',
    'sabado',
    'sabados',
    'fin de semana',
    'trabajo',
    'turno',
    'turnos',
    'diurno',
    'manana',
    'tarde',
    'choca',
    'disponibilidad'
  ],
  ubicacion: [
    'ubicacion',
    'lejos',
    'sede',
    'distancia',
    'transporte',
    'bus',
    'viajar',
    'traslado',
    'virtual',
    'presencial',
    'direccion',
    'donde quedan',
    'puriscal',
    'zona'
  ],
  indecision: [
    'indeciso',
    'indecisa',
    'indecision',
    'duda',
    'dudas',
    'no se',
    'pensar',
    'pensarlo',
    'comparando',
    'otra opcion',
    'otro instituto',
    'inseguro',
    'insegura',
    'no estoy seguro',
    'no estoy segura'
  ],
  consultar_tercero: [
    'esposo',
    'esposa',
    'pareja',
    'mama',
    'papa',
    'padres',
    'familia',
    'jefe',
    'jefa',
    'consultar',
    'hablar con',
    'preguntarle',
    'permiso',
    'patrono',
    'encargado'
  ],
  mas_informacion: [
    'informacion',
    'info',
    'plan de estudios',
    'malla',
    'requisitos',
    'duracion',
    'titulo',
    'acreditado',
    'detalles',
    'folleto',
    'brochure',
    'temario',
    'cursos',
    'talleres',
    'que incluye'
  ],
  inicio_posterior: [
    'proximo',
    'proxima',
    'otro cuatrimestre',
    'siguiente cuatrimestre',
    'mas adelante',
    'despues',
    'otro ano',
    'proximo ano',
    'periodo posterior',
    'enero',
    'mayo',
    'setiembre',
    'septiembre',
    'luego',
    'aguinaldo'
  ]
};

// Playbook táctico por objeción (HU-12-02)
const PLAYBOOK_OBJECIONES = {
  precio: {
    titulo: 'Presentar cuotas accesibles y ruta de proforma IMAS',
    resumen:
      'Reduzca la fricción económica explicando las cuotas mensuales y ofreciendo emitir proforma oficial para trámite de ayuda ante el IMAS.',
    canalSugerido: 'WhatsApp + llamada breve de 3 min',
    tiempoOptimo: 'Responder en menos de 2 horas',
    alertaImas: true,
    argumentoClave:
      'CEFI ofrece facilidades de pago y emite proformas oficiales para respaldo de solicitud ante el IMAS.',
    pasos: [
      'Confirmar si el prospecto desea gestionar ayuda ante el IMAS para emitirle la proforma.',
      'Desglosar la inversión en cuotas mensuales claras y sin cargos sorpresa.',
      'Destacar el enfoque práctico del técnico para una pronta inserción laboral.'
    ]
  },
  horario: {
    titulo: 'Proponer grupo compatible (nocturno / fin de semana) o modalidad híbrida',
    resumen:
      'Confirme la disponibilidad laboral del prospecto y ofrezca el horario compatible o una alternativa Presencial / Virtual de la Oferta 2026.',
    canalSugerido: 'WhatsApp con tabla corta de horarios',
    tiempoOptimo: 'Responder hoy mismo',
    alertaImas: false,
    argumentoClave:
      'Nuestros horarios y opciones híbridas están diseñados para quienes trabajan o tienen compromisos familiares.',
    pasos: [
      'Preguntar exactamente qué días y franja horaria tiene libre durante la semana.',
      'Confirmar cupo en horario nocturno o sabatino, o presentar programas afines en modalidad Presencial / Virtual.',
      'Invitar a reservar su espacio en el grupo que mejor se adapte antes del cierre.'
    ]
  },
  ubicacion: {
    titulo: 'Aclarar sede, transporte y destacar opciones Presencial / Virtual',
    resumen:
      'Mitigue la preocupación por traslados aclarando días reales de presencialidad y mostrando programas afines con componente virtual.',
    canalSugerido: 'WhatsApp con ubicación y modalidad',
    tiempoOptimo: 'Responder en menos de 4 horas',
    alertaImas: false,
    argumentoClave:
      'En CEFI aprovechamos al máximo las sesiones presenciales y contamos con programas Presencial / Virtual en la Oferta 2026.',
    pasos: [
      'Compartir ubicación de la sede y frecuencia semanal de asistencia presencial.',
      'Mostrar si existe un programa afín en modalidad Presencial / Virtual o 100 % Virtual.',
      'Proponer una llamada corta para definir la opción más cómoda según su zona.'
    ]
  },
  indecision: {
    titulo: 'Destacar práctica supervisada y orientación vocacional',
    resumen:
      'Sin presionar el cierre, resuelva dudas comparativas destacando la práctica supervisada y los casos reales de inserción laboral en CEFI.',
    canalSugerido: 'Llamada consultiva + resumen por WhatsApp',
    tiempoOptimo: 'Contactar dentro de las próximas 12 horas',
    alertaImas: false,
    argumentoClave:
      'La práctica supervisada acerca al estudiante al área laboral; muchos reciben oferta de empleo antes de concluirla.',
    pasos: [
      'Identificar la duda central: empleabilidad, modalidad o comparación entre dos carreras.',
      'Explicar cómo funciona la práctica supervisada y los casos reales de estudiantes contratados al finalizar.',
      'Presentar 1 o 2 programas afines de la Oferta 2026 si todavía explora su vocación.'
    ]
  },
  consultar_tercero: {
    titulo: 'Enviar ficha ejecutiva lista para reenviar a su familia o patrono',
    resumen:
      'Facilite la conversación con quien le apoya enviando un resumen claro y acordando día y hora concretos para retomar contacto.',
    canalSugerido: 'WhatsApp con mensaje reenviable',
    tiempoOptimo: 'Enviar ahora y reagendar seguimiento a 24–48 h',
    alertaImas: true,
    argumentoClave:
      'Un resumen claro de modalidad, inversión y opción IMAS ayuda a que su familia o patrono respalde su matrícula.',
    pasos: [
      'Enviar en un solo bloque fácil de reenviar: programa, modalidad, requisitos y opciones de pago/IMAS.',
      'Ponerse a disposición para aclarar cualquier consulta directa del familiar o encargado.',
      'Acordar cuándo volver a escribirle para no exceder las 48 h sin seguimiento.'
    ]
  },
  mas_informacion: {
    titulo: 'Entregar ficha resumida del programa y cerrar con pregunta de avance',
    resumen:
      'Responda con claridad el plan de estudios, modalidad y requisitos en viñetas cortas y proponga el siguiente paso concreto.',
    canalSugerido: 'WhatsApp estructurado en viñetas',
    tiempoOptimo: 'Responder en menos de 2 horas',
    alertaImas: false,
    argumentoClave:
      'Información clara sobre modalidad, talleres prácticos y requisitos facilita una decisión rápida.',
    pasos: [
      'Compartir en 3 o 4 puntos: modalidad, enfoque práctico, requisitos básicos y fecha de inicio.',
      'Evitar mensajes demasiado extensos que dificulten la lectura en el teléfono.',
      'Cerrar con pregunta abierta: ¿qué horario prefiere o desea que revisemos opciones de matrícula?'
    ]
  },
  inicio_posterior: {
    titulo: 'Mantener interés activo y ofrecer preinscripción o proforma anticipada',
    resumen:
      'Valide su planificación para el próximo período, ofrezca adelantar requisitos/IMAS y deje programado un seguimiento oportuno.',
    canalSugerido: 'WhatsApp amable + seguimiento programado',
    tiempoOptimo: 'Confirmar hoy y agendar recordatorio',
    alertaImas: true,
    argumentoClave:
      'Adelantar requisitos o la proforma IMAS desde hoy asegura su cupo sin contratiempos en el próximo inicio.',
    pasos: [
      'Confirmar el mes o cuatrimestre exacto en el que planea matricularse.',
      'Ofrecer emitir la proforma IMAS o revisar requisitos con anticipación.',
      'Sugerir un curso libre corto de la Oferta 2026 si desea empezar a capacitarse desde ya.'
    ]
  }
};

export function normalizarTexto(texto = '') {
  return String(texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function obtenerNombrePrograma(programaId) {
  if (!programaId) {
    return '';
  }
  return OFERTA_CEFI_2026.find((p) => p.id === programaId)?.nombre || programaId;
}

export function obtenerDetallePrograma(programaId) {
  return (
    CATALOGO_PROGRAMAS_DETALLE[programaId] || {
      categoria: 'Técnico',
      modalidad: 'Presencial',
      demandaScore: 80,
      diferenciador: 'formación técnica práctica orientada a empleabilidad',
      afines: []
    }
  );
}

export function obtenerEtiquetaObjecion(objecionId) {
  if (!objecionId || objecionId === 'sin_objecion') {
    return 'Sin objeción identificada';
  }
  return OBJECIONES_SMART_CLOSER.find((o) => o.id === objecionId)?.label || objecionId;
}

export function obtenerVisualObjecion(objecionId) {
  return OBJECION_VISUAL[objecionId] || OBJECION_VISUAL.sin_objecion;
}

/**
 * Clasifica observaciones o interacciones en las 7 objeciones definidas (HU-12-01).
 * Escenario 4: devuelve la principal y mantiene visibles las secundarias detectadas.
 */
export function clasificarObjecion(texto = '', motivoNoMatricula = null) {
  const limpio = normalizarTexto(texto);
  const resultados = [];

  if (limpio) {
    OBJECIONES_SMART_CLOSER.forEach((obj) => {
      const palabras = REGLAS_OBJECIONES[obj.id] || [];
      const coincidencias = [];
      let puntaje = 0;

      palabras.forEach((termino) => {
        if (limpio.includes(termino)) {
          coincidencias.push(termino);
          puntaje += termino.includes(' ') ? 2 : 1;
        }
      });

      if (puntaje > 0) {
        resultados.push({
          id: obj.id,
          label: obj.label,
          puntaje,
          coincidencias
        });
      }
    });
  }

  resultados.sort((a, b) => b.puntaje - a.puntaje);

  if (resultados.length > 0) {
    const [mejor, ...secundarias] = resultados;
    const confianza = mejor.puntaje >= 3 ? 'Alta' : mejor.puntaje === 2 ? 'Media' : 'Inicial';
    return {
      id: mejor.id,
      label: mejor.label,
      confianza,
      coincidencias: mejor.coincidencias,
      origen: 'automatica',
      secundarias,
      todasDetectadas: resultados
    };
  }

  const mapaMotivo = {
    economico: 'precio',
    horario: 'horario',
    ubicacion: 'ubicacion',
    cambio_decision: 'indecision'
  };
  const fallbackId = motivoNoMatricula?.motivo ? mapaMotivo[motivoNoMatricula.motivo] : null;
  if (fallbackId) {
    return {
      id: fallbackId,
      label: obtenerEtiquetaObjecion(fallbackId),
      confianza: 'Media',
      coincidencias: [`motivo registrado: ${motivoNoMatricula.motivo}`],
      origen: 'historial',
      secundarias: [],
      todasDetectadas: []
    };
  }

  return {
    id: 'sin_objecion',
    label: 'Sin objeción identificada',
    confianza: 'Sin coincidencia',
    coincidencias: [],
    origen: 'ninguna',
    secundarias: [],
    todasDetectadas: []
  };
}

/**
 * Obtiene la estrategia recomendada y programas afines reales de CEFI 2026 (HU-12-02).
 */
export function obtenerRecomendacion(objecionId, programaId) {
  const playbook = PLAYBOOK_OBJECIONES[objecionId] || null;
  const detalleProg = obtenerDetallePrograma(programaId);

  return {
    disponible: Boolean(playbook),
    ...(playbook || {
      titulo: 'Seguimiento manual del asesor',
      resumen:
        'Aún no se cumplen todas las condiciones para una recomendación automática de Smart Closer.',
      canalSugerido: 'Seguimiento manual',
      tiempoOptimo: 'Según criterio del asesor',
      alertaImas: false,
      argumentoClave: 'Registre una observación del prospecto para activar recomendaciones.',
      pasos: []
    }),
    programaNombre: obtenerNombrePrograma(programaId) || 'Sin programa definido',
    programaDetalle: detalleProg,
    programasAfines: detalleProg.afines || []
  };
}

/**
 * Genera borrador editable para WhatsApp sin envío automático (HU-12-03 / HU-12-04).
 * Escenario 3 de HU-12-03: detecta datos faltantes y no deja variables sin resolver.
 */
export function generarBorradorWhatsApp({
  prospecto,
  objecionId = 'sin_objecion',
  asesorNombre = 'Equipo de Admisiones CEFI',
  tono = 'cercano',
  incluirImas = false,
  incluirPractica = false,
  incluirGanchoCierre = false,
  variante = 0
}) {
  const datosFaltantes = [];
  const nombreLimpio = (prospecto?.nombre || '').trim();
  const programaNombre = obtenerNombrePrograma(prospecto?.programaInteres);

  if (!nombreLimpio) {
    datosFaltantes.push('Nombre del prospecto');
  }
  if (!programaNombre) {
    datosFaltantes.push('Programa de interés');
  }

  const primerNombre = nombreLimpio ? nombreLimpio.split(/\s+/)[0] : 'estimado(a) interesado(a)';
  const programaTexto = programaNombre || 'el programa técnico de su interés';
  const detalle = obtenerDetallePrograma(prospecto?.programaInteres);
  const idx = Math.abs(Number(variante) || 0);
  const elegir = (lista) => lista[idx % lista.length];

  const saludos = {
    cercano: [
      `¡Hola ${primerNombre}! Te saluda ${asesorNombre} de CEFI Parauniversitario.`,
      `¡Hola ${primerNombre}, espero estés súper bien! Soy ${asesorNombre} del equipo de CEFI.`,
      `¡Buenas ${primerNombre}! Te escribe ${asesorNombre} de Admisiones de CEFI Parauniversitario.`
    ],
    formal: [
      `Estimado(a) ${primerNombre}, le saluda ${asesorNombre} del área de Admisiones de CEFI Parauniversitario.`,
      `Buenas tardes ${primerNombre}, le escribe ${asesorNombre} desde CEFI Parauniversitario para dar seguimiento a su consulta.`,
      `Cordial saludo ${primerNombre}. Mi nombre es ${asesorNombre}, asesor(a) de matrícula en CEFI Parauniversitario.`
    ],
    directo: [
      `Hola ${primerNombre}, soy ${asesorNombre} de CEFI. Te escribo sobre ${programaTexto}:`,
      `Hola ${primerNombre} 👋 Soy ${asesorNombre} de CEFI, te comparto esta actualización sobre ${programaTexto}:`,
      `Buenas ${primerNombre}, te saluda ${asesorNombre} de CEFI respecto a tu interés en ${programaTexto}:`
    ]
  };

  const cuerpos = {
    precio:
      tono === 'formal'
        ? [
            `Respecto a su consulta sobre la inversión de ${programaTexto} (${detalle.modalidad}), deseamos comentarle que contamos con planes de cuotas accesibles para facilitar su matrícula.`,
            `En relación con el costo de ${programaTexto}, en CEFI ofrecemos facilidades de pago mensuales diseñadas para que pueda iniciar sin comprometer su presupuesto.`,
            `Sobre la inversión del programa ${programaTexto} (${detalle.categoria}), podemos revisarle un esquema de cuotas mensual muy accesible según sus posibilidades.`
          ]
        : [
            `Sobre tu consulta del costo de ${programaTexto} (${detalle.modalidad}), quiero contarte que tenemos facilidades de pago en cuotas accesibles para que podás iniciar sin que el presupuesto sea una traba.`,
            `Sé que el presupuesto cuenta mucho; para ${programaTexto} manejamos mensualidades accesibles y opciones pensadas para que podás estudiar sin apretarte.`,
            `Respecto a la inversión en ${programaTexto}, te cuento que podés llevarlo con cuotas cómodas y además es una formación con ${detalle.diferenciador}.`
          ],
    horario:
      tono === 'formal'
        ? [
            `Con relación a la disponibilidad de horarios para ${programaTexto} (${detalle.modalidad}), contamos con alternativas pensadas para quienes laboran.`,
            `Respecto a su horario, disponemos de grupos organizados para compatibilizar ${programaTexto} con sus responsabilidades laborales o familiares.`,
            `Para cursar ${programaTexto} sin afectar su jornada actual, podemos revisar juntos las franjas disponibles y opciones flexibles de nuestra Oferta 2026.`
          ]
        : [
            `Vi que te interesa ajustar el horario para ${programaTexto}. Contamos con grupos pensados para personas que trabajan y podemos revisar juntos la opción que mejor se adapte a tu rutina.`,
            `Sobre los horarios de ${programaTexto}, tenemos alternativas súper prácticas para quienes trabajan o tienen compromisos entre semana.`,
            `No te preocupés por el horario para ${programaTexto}: revisemos qué días te quedan libres y te ubico en el grupo que mejor te calce.`
          ],
    ubicacion:
      tono === 'formal'
        ? [
            `Respecto a la ubicación para cursar ${programaTexto} (${detalle.modalidad}), nuestras sesiones están organizadas para optimizar cada visita presencial con talleres prácticos.`,
            `En cuanto al traslado hacia sede para ${programaTexto}, estructuramos las clases para aprovechar al máximo cada asistencia y también contamos con opciones Presencial / Virtual en la Oferta 2026.`,
            `Comprendemos la importancia de la cercanía. Podemos indicarle la frecuencia exacta de presencialidad de ${programaTexto} y las rutas de acceso más cómodas.`
          ]
        : [
            `Entiendo tu consulta sobre el traslado para ${programaTexto}. Organizamos las clases para aprovechar al máximo cada día que venís a sede; también te puedo mostrar alternativas Presencial / Virtual de nuestra Oferta 2026.`,
            `Sobre la ubicación para llevar ${programaTexto}, te cuento que optimizamos los días presenciales para que valga cada viaje y además tenemos opciones híbridas afines.`,
            `Si el traslado es lo que te hace dudar con ${programaTexto}, te puedo pasar los días exactos de asistencia y ver si alguna modalidad Presencial / Virtual te queda aún mejor.`
          ],
    indecision:
      tono === 'formal'
        ? [
            `Comprendemos que elegir carrera es una decisión importante. ${programaTexto} se caracteriza por su ${detalle.diferenciador}.`,
            `Sabemos que comparar opciones toma tiempo; en CEFI destacamos en ${programaTexto} por el acompañamiento personalizado y su ${detalle.diferenciador}.`,
            `Con gusto le ayudamos a aclarar cualquier inquietud sobre ${programaTexto} (${detalle.categoria}, ${detalle.modalidad}) para que tome la mejor decisión para su futuro.`
          ]
        : [
            `Sé que tomar la decisión de estudiar toma su tiempo. En ${programaTexto} te acompañamos paso a paso y el enfoque es súper práctico (${detalle.diferenciador}).`,
            `Es totalmente normal pensarlo bien antes de matricular. Lo que más valoran nuestros estudiantes de ${programaTexto} es su ${detalle.diferenciador}.`,
            `Si todavía estás comparando opciones, con gusto te aclaro sin compromiso cómo funciona ${programaTexto} y qué salida laboral tiene.`
          ],
    consultar_tercero:
      tono === 'formal'
        ? [
            `Para facilitarle la conversación con su familia o encargado sobre ${programaTexto}, le resumo los puntos clave: nivel ${detalle.categoria}, modalidad ${detalle.modalidad} y ${detalle.diferenciador}.`,
            `Le comparto un resumen breve de ${programaTexto} listo para mostrar en casa: categoría ${detalle.categoria}, modalidad ${detalle.modalidad} y acompañamiento completo en matrícula.`,
            `Entendemos que desea conversarlo con su familia antes de decidir. Aquí tiene los datos esenciales de ${programaTexto} (${detalle.modalidad}) y quedamos atentos a cualquier consulta de ellos.`
          ]
        : [
            `Para que te sea más fácil comentarlo en casa, aquí te dejo el resumen rápido de ${programaTexto}: es ${detalle.categoria} en modalidad ${detalle.modalidad} y destaca por su ${detalle.diferenciador}.`,
            `¡Me parece súper bien que lo conversés en familia! Te resumo ${programaTexto} en corto para que se los podás pasar: modalidad ${detalle.modalidad}, enfoque práctico y respaldo de CEFI.`,
            `Te dejo este resumen reenviable de ${programaTexto} (${detalle.categoria} · ${detalle.modalidad}) para que lo revisés con calma en casa; si tienen dudas, también se las respondo con gusto.`
          ],
    mas_informacion:
      tono === 'formal'
        ? [
            `Con mucho gusto le amplío la información de ${programaTexto}: nivel ${detalle.categoria}, modalidad ${detalle.modalidad} y enfoque en ${detalle.diferenciador}.`,
            `Atendiendo su solicitud sobre ${programaTexto}, le detallo que es un programa de nivel ${detalle.categoria} en modalidad ${detalle.modalidad}, con talleres prácticos orientados a empleabilidad.`,
            `Le comparto los aspectos principales de ${programaTexto}: modalidad ${detalle.modalidad}, formación práctica y acompañamiento institucional en cada etapa.`
          ]
        : [
            `Con gusto te comparto los detalles de ${programaTexto}: es nivel ${detalle.categoria}, modalidad ${detalle.modalidad} y destaca por su ${detalle.diferenciador}.`,
            `Aquí tenés lo principal de ${programaTexto}: se cursa en modalidad ${detalle.modalidad}, incluye práctica real y está enfocado en que salgás listo(a) para trabajar.`,
            `Te resumo rápido cómo funciona ${programaTexto}: nivel ${detalle.categoria}, modalidad ${detalle.modalidad} y respaldo directo de CEFI con talleres prácticos.`
          ],
    inicio_posterior:
      tono === 'formal'
        ? [
            `Tomamos nota de su interés en iniciar ${programaTexto} en un próximo período. Podemos dejarle reservado el seguimiento y adelantar requisitos con anticipación.`,
            `Nos alegra saber que proyecta cursar ${programaTexto} en el siguiente período. Si lo desea, podemos avanzar desde ahora con los requisitos para asegurar su espacio.`,
            `Respetamos su planificación para el próximo inicio de ${programaTexto}. Podemos agendar un recordatorio previo a la apertura de matrícula para apoyarle a tiempo.`
          ]
        : [
            `¡Súper bien que estés planificando iniciar ${programaTexto} en el próximo período! Podemos ir adelantando requisitos desde ahora para que asegurés tu espacio sin carreras.`,
            `Me parece genial que ya tengás en mente ${programaTexto} para el próximo inicio. Si querés, te anoto en seguimiento prioritario para avisarte apenas abra matrícula.`,
            `Para que llegués listo(a) al próximo cuatrimestre de ${programaTexto}, podemos dejar revisados los requisitos desde ya y así no perdés tu cupo.`
          ],
    sin_objecion:
      tono === 'formal'
        ? [
            `Damos seguimiento a su interés en ${programaTexto} (${detalle.modalidad}). Quedamos a su disposición para brindarle detalles de horarios, plan de estudios y matrícula.`,
            `Le contactamos para conocer si pudo revisar la información de ${programaTexto} y si podemos apoyarle con algún detalle adicional sobre la matrícula.`,
            `Agradecemos su interés en ${programaTexto}. Con mucho gusto le brindamos orientación sobre horarios, requisitos y opciones disponibles para el próximo inicio.`
          ]
        : [
            `Paso por aquí para dar seguimiento a tu interés en ${programaTexto}. Me encantaría ayudarte con cualquier duda sobre horarios, cuotas o el plan de estudios.`,
            `Te escribo para saber cómo te fue revisando ${programaTexto} y en qué te puedo ayudar para que podás dar el siguiente paso.`,
            `Quería saludarte y ver si tenés alguna consulta sobre ${programaTexto} (${detalle.modalidad}) para ayudarte a resolverla hoy mismo.`
          ]
  };

  const extras = [];
  if (incluirImas) {
    extras.push(
      tono === 'formal'
        ? 'Adicionalmente, si desea gestionar apoyo ante el IMAS, en CEFI le emitimos la proforma oficial para su trámite.'
        : 'Además, si estás tramitando o querés consultar por ayuda del IMAS, aquí te generamos la proforma oficial sin problema.'
    );
  }
  if (incluirPractica) {
    extras.push(
      tono === 'formal'
        ? 'El programa cuenta con práctica supervisada para fomentar su introducción al área laboral y que pueda darse a conocer; contamos con casos en los que los mismos estudiantes, aún sin haber finalizado la práctica supervisada, ya reciben ofertas de empleo de las instituciones para cuando la finalicen.'
        : 'El programa cuenta con práctica supervisada para fomentar la introducción al área laboral y que te vayas dando a conocer; contamos con casos en los que los mismos estudiantes, aún sin haber finalizado la práctica supervisada, ya las instituciones les ofrecen empleo para cuando finalicen la práctica.'
    );
  }

  const ganchosCierre = {
    cercano: [
      'Si te consigo un beneficio especial en el costo de la matrícula para ayudarte a iniciar hoy mismo, ¿te animarías a apartar tu espacio?',
      'Si te consigo que nos autoricen un descuento en la matrícula únicamente por hoy, ¿darías el paso para matricular de una vez?',
      'Si te consigo una tarifa preferencial en la matrícula válida solo por hoy, ¿reservarías tu cupo?'
    ],
    formal: [
      'Si le consigo una autorización de descuento especial en la matrícula válida únicamente por hoy, ¿desearía formalizar su inscripción?',
      'Si le consigo un beneficio preferencial en el costo de matrícula para iniciar hoy mismo, ¿le gustaría apartar su espacio?',
      'Si le consigo un ajuste especial en el monto de matrícula válido solo por el día de hoy, ¿podríamos proceder con su registro?'
    ],
    directo: [
      'Si te consigo un descuento especial en la matrícula válido solo por hoy, ¿matriculás hoy mismo?',
      'Si te consigo una rebaja autorizada en la matrícula para hoy, ¿apartamos tu espacio de una vez?',
      'Si te consigo un precio especial de matrícula únicamente por hoy, ¿te apuntás?'
    ]
  };

  const cierres = {
    cercano: [
      '¿Qué día u horario te funciona mejor para conversar 5 minutos o resolver tus dudas por aquí?',
      '¿Preferís que te envíe los horarios disponibles o conversamos un momentito por llamada?',
      'Contame qué aspecto te gustaría revisar primero y con gusto te ayudo.'
    ],
    formal: [
      '¿Podría indicarnos cuál aspecto desea revisar primero o en qué horario prefiere que le contactemos?',
      'Quedamos atentos a su respuesta para coordinar una breve orientación en el horario que mejor le convenga.',
      '¿Le gustaría que le enviemos los requisitos y horarios disponibles para su revisión?'
    ],
    directo: [
      '¿Te comparto los horarios disponibles o preferís que coordinemos tu espacio hoy?',
      '¿Revisamos horarios o te paso de una vez los requisitos de matrícula?',
      'Avisame si querés que te aparte información para este grupo o el próximo.'
    ]
  };

  const cierreElegido = incluirGanchoCierre
    ? elegir(ganchosCierre[tono] || ganchosCierre.cercano)
    : elegir(cierres[tono] || cierres.cercano);

  const texto = [
    elegir(saludos[tono] || saludos.cercano),
    '',
    elegir(cuerpos[objecionId] || cuerpos.sin_objecion),
    ...extras,
    '',
    cierreElegido
  ].join('\n');

  return { texto, datosFaltantes };
}

/**
 * Genera el mensaje de seguimiento posterior al gancho "Si te consigo..." con oferta de matrícula ₡18,000.
 */
export function generarMensajeDescuentoMatricula({ prospecto, tono = 'cercano' }) {
  const nombreLimpio = (prospecto?.nombre || '').trim();
  const primerNombre = nombreLimpio ? nombreLimpio.split(/\s+/)[0] : '';
  const programa = obtenerNombrePrograma(prospecto?.programaInteres);

  if (tono === 'formal') {
    return [
      `${primerNombre ? `Estimado(a) ${primerNombre}, ` : ''}me autorizaron hacerle un descuento en la matrícula${programa ? ` para ${programa}` : ''} con el fin de ayudarle a matricular hoy mismo: podemos dejarle el precio de la matrícula en tan solo ₡18,000. Esto es válido únicamente por hoy.`,
      '',
      '¿Desea que le comparta los pasos para asegurar su espacio de una vez?'
    ].join('\n');
  }

  return [
    `${primerNombre ? `¡Buenas noticias, ${primerNombre}! ` : ''}Me autorizaron hacerte un descuento en la matrícula${programa ? ` de ${programa}` : ''} para ayudarte a matricular hoy mismo, te podemos dejar el precio de la matrícula en tan solo ₡18,000. Esto es válido únicamente por hoy.`,
    '',
    '¿Te paso los datos para formalizar tu matrícula de una vez?'
  ].join('\n');
}

export function calcularHorasSinContacto(prospecto, ahoraMs = Date.now()) {
  const fechas = [prospecto.creadoEn];
  if (prospecto.fechaPrimerContacto) {
    fechas.push(`${prospecto.fechaPrimerContacto}T12:00:00.000Z`);
  }
  (prospecto.interacciones || []).forEach((i) => {
    if (i?.fecha) {
      fechas.push(i.fecha);
    }
  });
  (prospecto.historialEstados || []).forEach((h) => {
    if (h?.fecha) {
      fechas.push(h.fecha);
    }
  });

  const timestamps = fechas.map((f) => new Date(f).getTime()).filter((t) => Number.isFinite(t));

  if (timestamps.length === 0) {
    return 0;
  }

  const ultimaMs = Math.max(...timestamps);
  return Math.max(0, Math.round((ahoraMs - ultimaMs) / HORA_MS));
}

/**
 * Motor de Priorización Ponderada (M13: HU-13-01 a HU-13-03).
 * Respeta escenario 2 de HU-13-01: sin programa o sin interacciones → "Sin puntuación".
 */
export function evaluarPrioridad(
  prospecto,
  configPesos = PESOS_PRIORIDAD_DEFAULT,
  { observacionesExtra = 0, ahoraMs = Date.now() } = {}
) {
  const pesos = {
    ...PESOS_PRIORIDAD_DEFAULT,
    ...(configPesos || {})
  };

  const esCerrado = prospecto.estado === 'matriculado' || prospecto.estado === 'no_matriculado';
  const tienePrograma = Boolean(prospecto.programaInteres);
  const totalInteracciones = (prospecto.interacciones || []).length + observacionesExtra;
  const horasSinContacto = calcularHorasSinContacto(prospecto, ahoraMs);
  const excedeSla = !esCerrado && horasSinContacto > MAX_HORAS_SEGUIMIENTO;

  const datosFaltantes = [];
  if (!tienePrograma) {
    datosFaltantes.push('Programa de interés');
  }
  if (totalInteracciones === 0) {
    datosFaltantes.push('Al menos una interacción u observación registrada');
  }

  // 1. Criterio Programa
  const detalleProg = obtenerDetallePrograma(prospecto.programaInteres);
  const scorePrograma = tienePrograma ? detalleProg.demandaScore : null;
  const expPrograma = tienePrograma
    ? `${obtenerNombrePrograma(prospecto.programaInteres)} (${detalleProg.modalidad}) posee demanda estimada de ${scorePrograma}/100.`
    : 'Sin dato: no se ha definido el programa de interés (no aporta a la puntuación).';

  // 2. Criterio Interacciones
  let scoreInteracciones = null;
  let expInteracciones =
    'Sin dato: no hay interacciones u observaciones registradas (no aporta a la puntuación).';
  if (totalInteracciones === 1) {
    scoreInteracciones = 65;
    expInteracciones = '1 interacción registrada: muestra interés inicial activo.';
  } else if (totalInteracciones === 2) {
    scoreInteracciones = 84;
    expInteracciones = '2 interacciones registradas: conversación en avance hacia cierre.';
  } else if (totalInteracciones >= 3) {
    scoreInteracciones = 96;
    expInteracciones = `${totalInteracciones} interacciones registradas: alto compromiso y diálogo continuo.`;
  }

  // 3. Criterio Tiempo de respuesta / SLA
  let scoreTiempo;
  let expTiempo;
  if (esCerrado) {
    scoreTiempo = 10;
    expTiempo = 'Prospecto en estado cerrado; no requiere seguimiento de urgencia.';
  } else if (horasSinContacto <= 24) {
    scoreTiempo = 92;
    expTiempo = `Última actividad hace ${horasSinContacto} h (ventana óptima ≤ 24 h para cerrar).`;
  } else if (horasSinContacto <= MAX_HORAS_SEGUIMIENTO) {
    scoreTiempo = 78;
    expTiempo = `Última actividad hace ${horasSinContacto} h (dentro del límite de ${MAX_HORAS_SEGUIMIENTO} h).`;
  } else if (horasSinContacto <= 120) {
    scoreTiempo = 58;
    expTiempo = `Atención urgente: ${horasSinContacto} h sin seguimiento (supera el límite de ${MAX_HORAS_SEGUIMIENTO} h).`;
  } else {
    scoreTiempo = 32;
    expTiempo = `${horasSinContacto} h sin contacto (riesgo de enfriamiento; requiere reactivación).`;
  }

  // 4. Criterio Estado
  const mapaEstado = {
    en_seguimiento: {
      score: 95,
      exp: 'Estado "En seguimiento": mayor intención activa hacia la matrícula.'
    },
    contactado: {
      score: 70,
      exp: 'Estado "Contactado": oportunidad abierta pendiente de avanzar.'
    },
    sin_respuesta: {
      score: 24,
      exp: 'Estado "Sin respuesta": requiere intento estructurado de recuperación.'
    },
    matriculado: {
      score: 0,
      exp: 'Estado "Matriculado": objetivo cumplido (cerrado).'
    },
    no_matriculado: {
      score: 10,
      exp: 'Estado "No matriculado": cerrado (solo aplica si se reactiva a seguimiento).'
    }
  };
  const infoEstado = mapaEstado[prospecto.estado] || {
    score: 50,
    exp: `Estado actual: ${PROSPECT_STATES[prospecto.estado]?.label || prospecto.estado}.`
  };

  const criterios = [
    {
      id: 'estado',
      nombre: 'Estado de seguimiento',
      peso: pesos.estado,
      sinDato: false,
      scoreCriterio: infoEstado.score,
      aporte: Number(((infoEstado.score * pesos.estado) / 100).toFixed(1)),
      explicacion: infoEstado.exp
    },
    {
      id: 'interacciones',
      nombre: 'Historial de interacciones',
      peso: pesos.interacciones,
      sinDato: scoreInteracciones === null,
      scoreCriterio: scoreInteracciones ?? 0,
      aporte:
        scoreInteracciones === null
          ? 0
          : Number(((scoreInteracciones * pesos.interacciones) / 100).toFixed(1)),
      explicacion: expInteracciones
    },
    {
      id: 'tiempoRespuesta',
      nombre: 'Tiempo de respuesta y SLA',
      peso: pesos.tiempoRespuesta,
      sinDato: false,
      scoreCriterio: scoreTiempo,
      aporte: Number(((scoreTiempo * pesos.tiempoRespuesta) / 100).toFixed(1)),
      explicacion: expTiempo
    },
    {
      id: 'programa',
      nombre: 'Programa de interés',
      peso: pesos.programa,
      sinDato: scorePrograma === null,
      scoreCriterio: scorePrograma ?? 0,
      aporte:
        scorePrograma === null ? 0 : Number(((scorePrograma * pesos.programa) / 100).toFixed(1)),
      explicacion: expPrograma
    }
  ];

  // HU-13-01 Escenario 2: información insuficiente en prospecto activo
  if (!esCerrado && datosFaltantes.length > 0) {
    return {
      puntaje: null,
      sinPuntuacion: true,
      datosFaltantes,
      mensajeInsuficiente: 'Información insuficiente para calcular la prioridad',
      nivel: 'sin_puntuacion',
      nivelLabel: 'Sin puntuación',
      nivelBadge: 'bg-light text-dark border',
      horasSinContacto,
      excedeSla,
      esCerrado,
      criterios,
      pesosUsados: pesos,
      notaInterpretacion: NOTA_INTERPRETACION_PRIORIDAD
    };
  }

  const puntajeBruto = criterios.reduce((acc, c) => acc + c.aporte, 0);
  const puntaje = Math.max(0, Math.min(100, Math.round(puntajeBruto)));

  let nivel = 'baja';
  let nivelLabel = 'Prioridad Baja';
  let nivelBadge = 'bg-secondary';

  if (esCerrado) {
    nivel = 'cerrado';
    nivelLabel =
      prospecto.estado === 'matriculado' ? 'Cerrado · Matriculado' : 'Cerrado · No matriculado';
    nivelBadge = prospecto.estado === 'matriculado' ? 'bg-success' : 'bg-dark';
  } else if (puntaje >= pesos.umbralAlta) {
    nivel = 'alta';
    nivelLabel = 'Prioridad Alta';
    nivelBadge = 'bg-danger';
  } else if (puntaje >= pesos.umbralMedia) {
    nivel = 'media';
    nivelLabel = 'Prioridad Media';
    nivelBadge = 'bg-warning';
  }

  return {
    puntaje,
    sinPuntuacion: false,
    datosFaltantes: [],
    mensajeInsuficiente: '',
    nivel,
    nivelLabel,
    nivelBadge,
    horasSinContacto,
    excedeSla,
    esCerrado,
    criterios,
    pesosUsados: pesos,
    notaInterpretacion: NOTA_INTERPRETACION_PRIORIDAD
  };
}

/**
 * Construye el diagnóstico integral de un prospecto (M12 + M13).
 */
export function analizarProspecto(
  prospecto,
  { pesosConfig, metaSmartCloser = null, ahoraMs = Date.now() } = {}
) {
  const notasExpediente = (prospecto.interacciones || []).map((i) => i.nota).filter(Boolean);
  const notaAnalizada = (metaSmartCloser?.textoAnalizado || '').trim();
  const notaDemo = (metaSmartCloser?.observacionDemo || '').trim();

  const observacionesList = [...notasExpediente];
  if (notaAnalizada) {
    observacionesList.push(notaAnalizada);
  }
  if (notasExpediente.length === 0 && notaDemo) {
    observacionesList.push(notaDemo);
  }

  const tieneObservaciones = observacionesList.length > 0;
  const observacionesExtra =
    (notaAnalizada ? 1 : 0) + (notasExpediente.length === 0 && notaDemo ? 1 : 0);

  const prioridad = evaluarPrioridad(prospecto, pesosConfig, {
    observacionesExtra,
    ahoraMs
  });

  const textoCombinado = observacionesList.join(' | ');
  const deteccionAuto = tieneObservaciones
    ? clasificarObjecion(textoCombinado, prospecto.motivoNoMatricula)
    : {
        id: 'sin_objecion',
        label: 'No hay observaciones para analizar',
        confianza: 'Sin datos',
        coincidencias: [],
        origen: 'sin_observaciones',
        secundarias: [],
        todasDetectadas: []
      };

  let objecionActiva = deteccionAuto;
  if (metaSmartCloser?.objecionManual) {
    objecionActiva = {
      id: metaSmartCloser.objecionManual,
      label: obtenerEtiquetaObjecion(metaSmartCloser.objecionManual),
      confianza: 'Confirmada',
      coincidencias:
        deteccionAuto.id === metaSmartCloser.objecionManual ? deteccionAuto.coincidencias : [],
      origen: 'manual',
      secundarias: deteccionAuto.todasDetectadas.filter(
        (o) => o.id !== metaSmartCloser.objecionManual
      ),
      todasDetectadas: deteccionAuto.todasDetectadas
    };
  }

  const esActivo = !prioridad.esCerrado;
  const tieneObjecionValida = objecionActiva.id !== 'sin_objecion';
  const puedeRecomendar =
    esActivo && (tieneObservaciones || objecionActiva.origen === 'manual') && tieneObjecionValida;

  let motivoSinRecomendacion = '';
  if (!esActivo) {
    motivoSinRecomendacion =
      'Este prospecto está cerrado (Matriculado o No matriculado). Smart Closer solo genera recomendaciones para prospectos activos (HU-12-02).';
  } else if (!tieneObservaciones && objecionActiva.origen !== 'manual') {
    motivoSinRecomendacion =
      'No hay observaciones para analizar. Registre una interacción o analice un comentario del prospecto para identificar la objeción (HU-12-01).';
  } else if (!tieneObjecionValida) {
    motivoSinRecomendacion =
      'No se identificó una objeción definida en las observaciones. Puede continuar el seguimiento manual o elegir una objeción de la lista (HU-12-01).';
  }

  const recomendacion = obtenerRecomendacion(
    puedeRecomendar ? objecionActiva.id : 'sin_objecion',
    prospecto.programaInteres
  );

  return {
    prospecto,
    prioridad,
    objecion: objecionActiva,
    deteccionAuto,
    tieneObservaciones,
    observacionesUsadas: observacionesList,
    condicionesRecomendacion: {
      esActivo,
      tieneObservaciones: tieneObservaciones || objecionActiva.origen === 'manual',
      tieneObjecionValida,
      puedeRecomendar,
      motivoSinRecomendacion
    },
    recomendacion,
    meta: metaSmartCloser || null
  };
}
