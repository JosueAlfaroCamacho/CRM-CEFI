// Modelo / Repositorio de Inbox WhatsApp Cloud API (Meta)
// Responsable: Román Elizondo · Datos ficticios de demostración en localStorage (IN02 §5.14).

import { storage } from '../../core/storage.js';

const KEY_CHATS = 'whatsapp_inbox_demo_v1';

export function crearConversacionesIniciales() {
  return [
    {
      id: 'wa_1',
      nombre: 'Andrea Rodríguez Mora',
      iniciales: 'AR',
      telefono: '+506 8845-1203',
      programa: 'Técnico en Preescolar',
      asesorEmail: 'asesor@ceficr.com',
      noLeidos: 2,
      hora: '10:42 a. m.',
      mensajes: [
        {
          dir: 'in',
          texto:
            'Hola, vi información del Técnico en Preescolar. ¿Qué horarios tienen disponibles?',
          hora: '10:35 a. m.'
        },
        {
          dir: 'out',
          texto:
            '¡Hola Andrea! Te saluda María Fernanda de CEFI. Contamos con grupos presenciales y práctica supervisada para que te vayás dando a conocer en el área laboral.',
          hora: '10:38 a. m.'
        },
        {
          dir: 'in',
          texto: '¡Qué bien! ¿Y tienen opción nocturna o los sábados?',
          hora: '10:42 a. m.'
        }
      ]
    },
    {
      id: 'wa_2',
      nombre: 'Luis Carlos Vargas Jiménez',
      iniciales: 'LV',
      telefono: '+506 7012-9981',
      programa: 'Asistente Dental',
      asesorEmail: 'asesor@ceficr.com',
      noLeidos: 1,
      hora: '9:15 a. m.',
      mensajes: [
        {
          dir: 'in',
          texto:
            'Buenos días, me interesa Asistente Dental. ¿Emiten proforma para trámite del IMAS?',
          hora: '9:15 a. m.'
        }
      ]
    },
    {
      id: 'wa_3',
      nombre: 'Esteban Mora Salas',
      iniciales: 'EM',
      telefono: '+506 8899-1020',
      programa: 'Auxiliar en Farmacia',
      asesorEmail: 'asesor@ceficr.com',
      noLeidos: 0,
      hora: 'Ayer',
      mensajes: [
        {
          dir: 'in',
          texto: 'Hola, ¿cuándo inicia el próximo grupo de Auxiliar en Farmacia?',
          hora: 'Ayer · 3:10 p. m.'
        },
        {
          dir: 'out',
          texto:
            'Hola Esteban, tenemos apertura próxima y matrícula habilitada. Si te consigo un beneficio especial en la matrícula válido solo por hoy, ¿te animás a apartar tu espacio?',
          hora: 'Ayer · 3:18 p. m.'
        },
        {
          dir: 'in',
          texto: 'Sí claro, decime de cuánto sería.',
          hora: 'Ayer · 3:25 p. m.'
        }
      ]
    },
    {
      id: 'wa_4',
      nombre: 'Karla Sofía Quesada Brenes',
      iniciales: 'KQ',
      telefono: '+506 8777-3321',
      programa: 'Red de Cuido y Asistente de Pacientes',
      asesorEmail: 'registro@ceficr.com',
      noLeidos: 0,
      hora: 'Ayer',
      mensajes: [
        {
          dir: 'in',
          texto: 'Quisiera consultar sobre el estado de mi carné y proforma IMAS.',
          hora: 'Ayer · 11:05 a. m.'
        },
        {
          dir: 'out',
          texto: 'Con mucho gusto Karla, te atiende Ángel desde Registro para revisar tu trámite.',
          hora: 'Ayer · 11:12 a. m.'
        }
      ]
    },
    {
      id: 'wa_5',
      nombre: 'Valeria Núñez Campos',
      iniciales: 'VN',
      telefono: '+506 6001-2233',
      programa: 'Diplomado en Asistencia Veterinaria',
      asesorEmail: null,
      noLeidos: 1,
      hora: 'Hoy · 8:50 a. m.',
      mensajes: [
        {
          dir: 'in',
          texto:
            'Hola, ¿me podrían enviar el plan de estudios del Diplomado en Asistencia Veterinaria?',
          hora: 'Hoy · 8:50 a. m.'
        }
      ]
    }
  ];
}

export function obtenerConversacionesWhatsApp() {
  const saved = storage.get(KEY_CHATS);
  if (Array.isArray(saved) && saved.length > 0) {
    return saved;
  }
  const iniciales = crearConversacionesIniciales();
  storage.set(KEY_CHATS, iniciales);
  return iniciales;
}

export function guardarConversacionesWhatsApp(chats) {
  storage.set(KEY_CHATS, chats);
}

/**
 * Obtiene la nota interna pendiente SOLO si el chat está asignado al usuario actual.
 */
export function obtenerNotaActiva(chat, usuarioActual) {
  if (!usuarioActual || chat.asesorEmail !== usuarioActual.email) {
    return null;
  }
  if (chat.notaTransferencia?.texto) {
    return chat.notaTransferencia;
  }
  if (chat.notaLeida) {
    return null;
  }
  const ultimoSys = [...(chat.mensajes || [])].reverse().find((m) => m.dir === 'system');
  if (!ultimoSys) {
    return null;
  }
  if (ultimoSys.nota) {
    return { autor: 'Compañero CEFI', texto: ultimoSys.nota, hora: ultimoSys.hora || '' };
  }
  const match = String(ultimoSys.texto || '').match(/—\s*"([^"]+)"/);
  if (match && match[1]) {
    const autor = String(ultimoSys.texto).split(' asignó ')[0] || 'Compañero CEFI';
    return { autor, texto: match[1], hora: ultimoSys.hora || '' };
  }
  return null;
}
