// Catálogos y constantes oficiales — CEFI Smart Closer
// Fuente única de verdad alineada con IN01, IN02 y HUs (HU-01 a HU-20)

export const PROGRAMAS_CEFI = [
  { id: 'preescolar', nombre: 'Técnico en Preescolar' },
  { id: 'asistente-dental', nombre: 'Asistente Dental' },
  { id: 'red-cuido', nombre: 'Red de Cuido y Asistente de Pacientes' },
  { id: 'veterinaria', nombre: 'Auxiliar en Veterinaria' },
  { id: 'pecuaria', nombre: 'Técnico en Explotación Pecuaria' }
];

export const MEDIOS_CAPTACION = [
  'WhatsApp',
  'Llamada telefónica',
  'Redes sociales',
  'Referido',
  'Visita presencial'
];

export const MOTIVOS_NO_MATRICULA = [
  { id: 'economico', label: 'Económico' },
  { id: 'horario', label: 'Horario' },
  { id: 'ubicacion', label: 'Ubicación' },
  { id: 'cambio_decision', label: 'Cambio de decisión' },
  { id: 'otro', label: 'Otro (requiere descripción)' }
];

export const OBJECIONES_SMART_CLOSER = [
  { id: 'precio', label: 'Precio' },
  { id: 'horario', label: 'Horario' },
  { id: 'ubicacion', label: 'Ubicación' },
  { id: 'indecision', label: 'Indecisión' },
  { id: 'consultar_tercero', label: 'Consultar con un tercero' },
  { id: 'mas_informacion', label: 'Solicitud de más información' },
  { id: 'inicio_posterior', label: 'Intención de iniciar en un período posterior' }
];

export const ESTADOS_PROFORMA_IMAS = [
  { id: 'entregada', label: 'Entregada', badge: 'bg-secondary' },
  { id: 'en_revision', label: 'En revisión', badge: 'bg-info' },
  { id: 'aprobada', label: 'Aprobada', badge: 'bg-primary' },
  { id: 'rechazada', label: 'Rechazada', badge: 'bg-danger' },
  { id: 'matriculada', label: 'Matriculada', badge: 'bg-success' }
];

export const ESTADOS_ACADEMICOS = [
  { id: 'activo', label: 'Activo', badge: 'bg-success' },
  { id: 'congelado', label: 'Congelado', badge: 'bg-warning' },
  { id: 'desertado', label: 'Desertado', badge: 'bg-danger' },
  { id: 'reincorporado', label: 'Reincorporado', badge: 'bg-primary' }
];

// Tabla de puntuación de prioridad por defecto (HU-13-01 / HU-13-04)
export const PESOS_PRIORIDAD_DEFAULT = {
  programa: 15,
  interacciones: 35,
  tiempoRespuesta: 20,
  estado: 30,
  umbralAlta: 70,
  umbralMedia: 40
};

// Límite máximo obligatorio sin seguimiento (RF-04 / HU-11-02 / HU-18-05)
export const MAX_HORAS_SEGUIMIENTO = 48;
