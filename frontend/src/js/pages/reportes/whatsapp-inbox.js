// Esqueleto visual de Inbox WhatsApp Cloud API (Meta) con asignación entre asesores — Solo Frontend
// Responsable: Román Elizondo · Rama: feat/whatsapp-inbox

import { DEMO_USERS, getActiveUser } from '../../core/roles.js';
import { storage } from '../../core/storage.js';
import { showToast } from '../../utils/toast.js';
import { registrarAuditoria } from '../admin/audit-log.js';

const KEY_CHATS = 'whatsapp_inbox_demo_v1';

const $ = (id) => document.getElementById(id);

const esc = (str = '') => {
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
};

const EQUIPO_CEFI = Object.values(DEMO_USERS);

function buscarMiembro(email) {
  return EQUIPO_CEFI.find((u) => u.email === email) || null;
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

function crearConversacionesIniciales() {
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

document.addEventListener('DOMContentLoaded', () => {
  if (!$('waListaChats')) {
    return;
  }

  const chats = obtenerConversacionesWhatsApp();

  const params = new URLSearchParams(window.location.search);
  const chatSolicitado = params.get('chat');
  const chatInicial = chats.find((c) => c.id === chatSolicitado) || chats[0];

  let filtroActivo = 'todos';
  let chatActivoId = chatInicial.id;
  let conectadoSimulado = false;

  const metaModal = window.bootstrap ? new window.bootstrap.Modal($('waMetaModal')) : null;
  const asignarModal = window.bootstrap ? new window.bootstrap.Modal($('waAsignarModal')) : null;

  function guardarChats() {
    storage.set(KEY_CHATS, chats);
  }

  function poblarSelectorEquipo() {
    $('waAsignarSelect').innerHTML = [
      '<option value="">Sin asignar (devolver a cola)</option>',
      ...EQUIPO_CEFI.map(
        (u) => `<option value="${esc(u.email)}">${esc(u.name)} — ${esc(u.roleLabel)}</option>`
      )
    ].join('');
  }

  function actualizarContadores() {
    const activo = getActiveUser();
    const mios = chats.filter((c) => c.asesorEmail === activo.email).length;
    const sinAsignar = chats.filter((c) => !c.asesorEmail).length;
    $('waCountMios').textContent = String(mios);
    $('waCountSinAsignar').textContent = String(sinAsignar);
  }

  function filtrarChats() {
    const q = $('waBuscarInput').value.trim().toLowerCase();
    const activo = getActiveUser();

    return chats.filter((c) => {
      if (filtroActivo === 'mios' && c.asesorEmail !== activo.email) {
        return false;
      }
      if (filtroActivo === 'sin_asignar' && c.asesorEmail) {
        return false;
      }
      if (filtroActivo === 'no_leidos' && c.noLeidos === 0) {
        return false;
      }
      if (q) {
        const matchNombre = c.nombre.toLowerCase().includes(q);
        const matchTel = c.telefono.toLowerCase().includes(q);
        const matchProg = c.programa.toLowerCase().includes(q);
        return matchNombre || matchTel || matchProg;
      }
      return true;
    });
  }

  function renderLista() {
    actualizarContadores();
    const lista = filtrarChats();
    if (lista.length === 0) {
      $('waListaChats').innerHTML =
        '<div class="p-4 text-center text-muted small">No hay conversaciones en esta bandeja.</div>';
      return;
    }

    if (!lista.some((c) => c.id === chatActivoId)) {
      chatActivoId = lista[0].id;
    }

    const usuarioActual = getActiveUser();

    $('waListaChats').innerHTML = lista
      .map((c) => {
        const ultimoMsgCliente =
          [...c.mensajes].reverse().find((m) => m.dir !== 'system')?.texto ||
          c.mensajes.at(-1)?.texto ||
          '';
        const badge = c.noLeidos > 0 ? `<span class="wa-unread-badge">${c.noLeidos}</span>` : '';
        const miembro = buscarMiembro(c.asesorEmail);
        const etiquetaAsesor = miembro
          ? `<span class="text-muted" style="font-size: 0.7rem">${esc(miembro.name.split(' ')[0])}</span>`
          : '<span class="badge bg-warning text-dark" style="font-size: 0.64rem">Sin asignar</span>';
        const notaActiva = obtenerNotaActiva(c, usuarioActual);
        const notaPreviewHtml = notaActiva
          ? `<div class="wa-thread-note-preview" title="${esc(notaActiva.texto)}">
              <i class="fas fa-note-sticky flex-shrink-0"></i>
              <span>Nota: &ldquo;${esc(notaActiva.texto)}&rdquo;</span>
            </div>`
          : '';

        return `
          <button
            type="button"
            class="wa-thread-item ${c.id === chatActivoId ? 'is-active' : ''}"
            data-chat-id="${esc(c.id)}"
          >
            <div class="wa-avatar">${esc(c.iniciales)}</div>
            <div class="flex-grow-1 min-w-0 overflow-hidden">
              <div class="d-flex justify-content-between align-items-baseline gap-2">
                <span class="fw-semibold text-cefi-navy text-truncate small">${esc(c.nombre)}</span>
                <span class="text-muted flex-shrink-0" style="font-size: 0.7rem">${esc(c.hora)}</span>
              </div>
              <div class="d-flex justify-content-between align-items-center gap-2 mt-1">
                <span class="small text-muted text-truncate">${esc(ultimoMsgCliente)}</span>
                ${badge}
              </div>
              <div class="d-flex align-items-center gap-2 mt-1">${etiquetaAsesor}</div>
              ${notaPreviewHtml}
            </div>
          </button>`;
      })
      .join('');
  }

  function renderChatActivo() {
    const chat = chats.find((c) => c.id === chatActivoId);
    if (!chat) {
      return;
    }

    const miembro = buscarMiembro(chat.asesorEmail);
    $('waChatAvatar').textContent = chat.iniciales;
    $('waChatNombre').textContent = chat.nombre;
    $('waChatMeta').textContent = `${chat.telefono} · ${chat.programa}`;
    $('waAsesorAsignado').textContent = miembro
      ? `Asignado a: ${miembro.name} (${miembro.roleLabel})`
      : 'Sin asignar';

    // Banner fijo destacado solo si hay nota interna dirigida al usuario actual
    const usuarioActual = getActiveUser();
    const handoff = obtenerNotaActiva(chat, usuarioActual);
    $('waHandoffBanner').classList.toggle('d-none', !handoff);
    $('waHandoffBanner').classList.toggle('d-flex', Boolean(handoff));
    if (handoff) {
      $('waHandoffAutor').textContent =
        `Nota interna de transferencia · de ${handoff.autor}${handoff.hora ? ` (${handoff.hora})` : ''}`;
      $('waHandoffTexto').textContent = handoff.texto;
    }

    // Mostrar barra "Tomar chat" si no tiene dueño; si tiene dueño, mostrar caja de respuesta
    const sinDueno = !chat.asesorEmail;
    $('waSinAsignarBar').classList.toggle('d-none', !sinDueno);
    $('waSinAsignarBar').classList.toggle('d-flex', sinDueno);
    $('waComposerForm').classList.toggle('d-none', sinDueno);
    $('waComposerForm').classList.toggle('d-flex', !sinDueno);

    $('waMensajesCanvas').innerHTML = chat.mensajes
      .map((m) => {
        if (m.dir === 'system') {
          const destinoEmail = m.paraEmail || chat.asesorEmail;
          const puedeVerNota = destinoEmail === usuarioActual.email;
          const textoBase = String(m.texto || '').replace(/\s*—\s*"[^"]*"\s*$/, '');
          const notaTexto = m.nota || (String(m.texto || '').match(/—\s*"([^"]+)"/)?.[1] ?? '');
          const bloqueNota =
            puedeVerNota && notaTexto
              ? `<div class="wa-system-note-body mt-1">&ldquo;${esc(notaTexto)}&rdquo;</div>`
              : '';
          return `
            <div class="wa-msg-row is-system">
              <div class="wa-system-note">
                <div class="wa-system-note-head">
                  <i class="fas fa-user-tag me-1"></i>Asignación · ${esc(m.hora)}
                </div>
                <div>${esc(textoBase)}</div>
                ${bloqueNota}
              </div>
            </div>`;
        }

        const esSaliente = m.dir === 'out';
        const checks = esSaliente
          ? '<i class="fas fa-check-double text-primary" aria-hidden="true"></i>'
          : '';
        return `
          <div class="wa-msg-row ${esSaliente ? 'is-outgoing' : 'is-incoming'}">
            <div class="wa-msg-bubble">
              <div>${esc(m.texto)}</div>
              <div class="wa-msg-meta">
                <span>${esc(m.hora)}</span>
                ${checks}
              </div>
            </div>
          </div>`;
      })
      .join('');

    $('waMensajesCanvas').scrollTop = $('waMensajesCanvas').scrollHeight;
  }

  function abrirModalAsignar() {
    const chat = chats.find((c) => c.id === chatActivoId);
    if (!chat) {
      return;
    }
    $('waAsignarProspectoNombre').textContent = chat.nombre;
    $('waAsignarSelect').value = chat.asesorEmail || '';
    $('waAsignarNota').value = '';
    if (asignarModal) {
      asignarModal.show();
    }
  }

  function aplicarAsignacion(nuevoEmail, nota = '') {
    const chat = chats.find((c) => c.id === chatActivoId);
    if (!chat) {
      return;
    }

    const actor = getActiveUser();
    const destino = buscarMiembro(nuevoEmail);
    const horaActual = new Date().toLocaleTimeString('es-CR', {
      hour: '2-digit',
      minute: '2-digit'
    });

    chat.asesorEmail = destino ? destino.email : null;
    chat.asignadoPor = destino ? actor.name : null;
    const notaLimpia = nota.trim();
    const resumenAccion = destino
      ? `${actor.name} asignó este chat a ${destino.name} (${destino.roleLabel})`
      : `${actor.name} devolvió este chat a la cola Sin asignar`;

    chat.notaTransferencia = notaLimpia
      ? { autor: actor.name, texto: notaLimpia, hora: horaActual }
      : null;
    chat.notaLeida = false;

    chat.mensajes.push({
      dir: 'system',
      texto: resumenAccion,
      nota: notaLimpia,
      paraEmail: destino ? destino.email : null,
      hora: horaActual
    });
    chat.hora = horaActual;
    guardarChats();

    registrarAuditoria(
      'Inbox WhatsApp',
      'asignar_chat',
      `${chat.nombre}: ${resumenAccion}${notaLimpia ? ` — "${notaLimpia}"` : ''}`
    );

    renderLista();
    renderChatActivo();

    showToast(
      destino
        ? `Chat asignado a ${destino.name}. Ya aparece en su bandeja "Asignados a mí".`
        : 'Chat devuelto a la cola Sin asignar.',
      'success'
    );
  }

  function actualizarEstadoVisual() {
    const pill = $('waEstadoConexion');
    pill.classList.toggle('is-connected', conectadoSimulado);
    $('waEstadoTexto').textContent = conectadoSimulado
      ? 'Conectado · Simulación Meta Cloud API'
      : 'Desconectado · Vista previa';
  }

  // Eventos
  $('waBuscarInput').addEventListener('input', () => {
    renderLista();
    renderChatActivo();
  });

  $('waFiltrosPills').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-filtro]');
    if (!btn) {
      return;
    }
    filtroActivo = btn.dataset.filtro;
    $('waFiltrosPills')
      .querySelectorAll('.wa-filter-pill')
      .forEach((p) => p.classList.toggle('is-active', p === btn));
    renderLista();
    renderChatActivo();
  });

  $('waListaChats').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-chat-id]');
    if (!btn) {
      return;
    }
    chatActivoId = btn.dataset.chatId;
    renderLista();
    renderChatActivo();
  });

  $('waBtnAbrirAsignar').addEventListener('click', abrirModalAsignar);
  $('waBtnAsignarDesdeBar').addEventListener('click', abrirModalAsignar);

  $('waBtnTomarChat').addEventListener('click', () => {
    const actor = getActiveUser();
    aplicarAsignacion(actor.email, 'Chat tomado desde cola sin asignar');
  });

  $('waBtnMarcarNotaLeida').addEventListener('click', () => {
    const chat = chats.find((c) => c.id === chatActivoId);
    if (!chat) {
      return;
    }
    chat.notaTransferencia = null;
    chat.notaLeida = true;
    guardarChats();
    renderLista();
    renderChatActivo();
    showToast('Nota interna marcada como leída (sigue visible en el historial del chat)', 'info');
  });

  $('waAsignarForm').addEventListener('submit', (e) => {
    e.preventDefault();
    aplicarAsignacion($('waAsignarSelect').value, $('waAsignarNota').value);
    if (asignarModal) {
      asignarModal.hide();
    }
  });

  $('waBtnConectarMeta').addEventListener('click', () => {
    if (metaModal) {
      metaModal.show();
    }
  });

  $('waBtnCopiarWebhook').addEventListener('click', async () => {
    const url = $('waWebhookUrl').value;
    try {
      await navigator.clipboard.writeText(url);
      showToast('URL del Webhook copiada al portapapeles', 'success');
    } catch {
      showToast('Copie la URL manualmente desde el campo', 'info');
    }
  });

  $('waBtnSimularConexion').addEventListener('click', () => {
    conectadoSimulado = !conectadoSimulado;
    actualizarEstadoVisual();
    $('waBtnSimularConexion').innerHTML = conectadoSimulado
      ? '<i class="fas fa-unlink me-1"></i>Volver a estado desconectado'
      : '<i class="fas fa-link me-1"></i>Simular conexión (vista previa)';
    if (metaModal) {
      metaModal.hide();
    }
    showToast(
      conectadoSimulado
        ? 'Conexión simulada en vista previa (sin envío real a Meta API)'
        : 'Estado restaurado a desconectado',
      'info'
    );
  });

  $('waBtnPlantilla').addEventListener('click', () => {
    showToast(
      'Las plantillas aprobadas de Meta se cargarán al conectar WhatsApp Cloud API',
      'info'
    );
  });

  $('waComposerForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const texto = $('waMensajeInput').value.trim();
    if (!texto) {
      return;
    }
    showToast(
      'Vista previa: el envío y recepción real se habilitará al conectar el backend con Meta Cloud API',
      'info'
    );
    $('waMensajeInput').value = '';
  });

  // Reactividad inmediata al cambiar de usuario/rol en el header (permite probar "Asignados a mí")
  const switcher = $('roleSwitcher');
  if (switcher) {
    switcher.addEventListener('change', () => {
      renderLista();
      renderChatActivo();
    });
  }

  poblarSelectorEquipo();
  renderLista();
  renderChatActivo();
  actualizarEstadoVisual();
});
