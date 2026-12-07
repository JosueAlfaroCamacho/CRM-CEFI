// Datos ficticios de demostración
// Incluye pares duplicados a propósito para probar HU-16-01, HU-16-02 y HU-16-03.
const ASESOR = 'asesor@ceficr.com';
const NOMBRE_ASESOR = 'María Fernanda Solís';

const dias = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();
const soloFecha = (n) => dias(n).slice(0, 10);

const hist = (nuevo, n, anterior = null) => ({
  anterior,
  nuevo,
  fecha: dias(n),
  usuario: NOMBRE_ASESOR
});

// HU-01-02: cada interacción lleva fecha, medio y comentario ("nota" se conserva para Smart Closer, HU-12)
const inter = (nota, n, medio = 'WhatsApp') => ({
  fecha: dias(n),
  medio,
  comentario: nota,
  nota,
  usuario: NOMBRE_ASESOR
});

const base = (id, nombre, telefono, medio, programa, diasAtras, estado, extra = {}) => ({
  id,
  nombre,
  telefono,
  medioCaptacion: medio,
  programaInteres: programa,
  fechaPrimerContacto: soloFecha(diasAtras),
  estado,
  asesorId: ASESOR,
  confirmadoPersonaDistinta: false,
  interacciones: [],
  historialEstados: [hist('contactado', diasAtras)],
  creadoEn: dias(diasAtras),
  ...extra
});

export const PROSPECTOS_SEED = [
  base(
    'p_seed_01',
    'Andrea Rodríguez Mora',
    '8845-1203',
    'WhatsApp',
    'preescolar',
    12,
    'en_seguimiento',
    {
      interacciones: [
        inter('Llamada inicial, pidió información de horarios', 11, 'Llamada telefónica')
      ],
      historialEstados: [hist('contactado', 12), hist('en_seguimiento', 11, 'contactado')]
    }
  ),
  base(
    'p_seed_02',
    'Luis Carlos Vargas Jiménez',
    '+506 7012-9981',
    'Redes sociales',
    'asistente-dental',
    9,
    'contactado'
  ),
  base(
    'p_seed_03',
    'Daniela Castro Pérez',
    '8300-4417',
    'Referido',
    'veterinaria',
    20,
    'matriculado',
    {
      interacciones: [inter('Entregó documentos de matrícula', 3)],
      historialEstados: [
        hist('contactado', 20),
        hist('en_seguimiento', 18, 'contactado'),
        hist('matriculado', 3, 'en_seguimiento')
      ]
    }
  ),
  base(
    'p_seed_04',
    'José Pablo Araya Solano',
    '6120-7745',
    'Visita presencial',
    'pecuaria',
    25,
    'no_matriculado',
    {
      motivoNoMatricula: { motivo: 'economico', descripcion: '' },
      historialEstados: [
        hist('contactado', 25),
        { ...hist('no_matriculado', 7, 'contactado'), motivo: 'economico' }
      ]
    }
  ),
  base(
    'p_seed_05',
    'Karla Sofía Quesada Brenes',
    '8777-3321',
    'Llamada telefónica',
    'red-cuido',
    5,
    'sin_respuesta',
    {
      historialEstados: [hist('contactado', 5), hist('sin_respuesta', 1, 'contactado')]
    }
  ),
  base(
    'p_seed_06',
    'Mariana Alfaro Chaves',
    '7099-6650',
    'WhatsApp',
    'preescolar',
    3,
    'contactado'
  ),

  // Par duplicado 1: mismo teléfono con distinto formato (HU-16-03)
  base(
    'p_seed_07',
    'Esteban Mora Salas',
    '8899-1020',
    'WhatsApp',
    'asistente-dental',
    6,
    'en_seguimiento',
    {
      interacciones: [inter('Interesado en el grupo nocturno', 5)],
      historialEstados: [hist('contactado', 6), hist('en_seguimiento', 5, 'contactado')]
    }
  ),
  base(
    'p_seed_08',
    'Esteban Mora',
    '+506 88991020',
    'Redes sociales',
    'asistente-dental',
    2,
    'contactado'
  ),

  // Par duplicado 2: mismo nombre con tildes y orden de apellidos distinto, teléfonos distintos
  base(
    'p_seed_09',
    'Valeria Núñez Campos',
    '6001-2233',
    'Referido',
    'veterinaria',
    8,
    'contactado'
  ),
  base(
    'p_seed_10',
    'Campos Nunez Valeria',
    '7112-8890',
    'Visita presencial',
    'veterinaria',
    4,
    'contactado'
  )
];
