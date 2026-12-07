// Esqueleto visual de Inbox WhatsApp Cloud API (Meta) con asignación entre asesores — Solo Frontend
// Responsable: Román Elizondo · Rama: feat/whatsapp-inbox

import { DEMO_USERS, getActiveUser } from '../../core/roles.js';
import { showToast } from '../../views/feedback/toast.js';
import { registrarAuditoria } from '../../models/admin/audit-log.js';
import {
  guardarConversacionesWhatsApp,
  obtenerConversacionesWhatsApp,
  obtenerNotaActiva
} from '../../models/reportes/whatsapp-repository.js';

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
    guardarConversacionesWhatsApp(chats);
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
