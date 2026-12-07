// Controlador minimalista del Panel Principal — CEFI Smart Closer
// Muestra únicamente los indicadores clave, chats asignados al usuario y pendientes del día.

import { getActiveUser } from '../../core/roles.js';
import { ProspectoRepository } from '../../models/prospectos/prospecto-repository.js';
import { EstudianteRepository } from '../../models/prospectos/estudiante-repository.js';
import {
  AlertasRepository,
  PRIORIDADES as PRIORIDADES_ALERTA,
  TIPOS as TIPOS_ALERTA,
  describirSituacion
} from '../../models/admin/alertas-repository.js';
import { SmartCloserRepository } from '../../models/reportes/smart-closer-repository.js';
import { obtenerNombrePrograma } from '../../models/reportes/smart-closer-engine.js';
import {
  obtenerConversacionesWhatsApp,
  obtenerNotaActiva
} from '../../models/reportes/whatsapp-repository.js';

const $ = (id) => document.getElementById(id);

const esc = (str = '') => {
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
};

function saludoSegunHora() {
  const hora = new Date().getHours();
  if (hora < 12) {
    return 'Buenos días';
  }
  if (hora < 18) {
    return 'Buenas tardes';
  }
  return 'Buenas noches';
}

function formatearFechaHoy() {
  const texto = new Date().toLocaleDateString('es-CR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function fmtHoras(horas) {
  if (horas < 24) {
    return `${horas} h`;
  }
  return `${Math.floor(horas / 24)} d`;
}

function ultimoTextoChat(chat) {
  const mensajes = (chat.mensajes || []).filter((m) => m.dir !== 'system');
  return mensajes.at(-1)?.texto || 'Conversación iniciada';
}

document.addEventListener('DOMContentLoaded', () => {
  if (!$('dashHeroGreeting')) {
    return;
  }

  const prospectoRepo = new ProspectoRepository();
  const estudianteRepo = new EstudianteRepository();
  const alertasRepo = new AlertasRepository();
  const smartCloserRepo = new SmartCloserRepository();

  function renderSaludoYChats() {
    const user = getActiveUser();
    const primerNombre = (user.name || 'Equipo CEFI').split(/\s+/)[0];
    $('dashHeroGreeting').textContent = `${saludoSegunHora()}, ${primerNombre}`;
    $('dashHeroMeta').textContent = `${formatearFechaHoy()} · ${user.roleLabel}`;

    const chats = obtenerConversacionesWhatsApp();
    const misChats = chats.filter((c) => c.asesorEmail === user.email);
    const sinLeerMios = misChats.reduce((acc, c) => acc + (c.noLeidos || 0), 0);
    const sinAsignar = chats.filter((c) => !c.asesorEmail).length;

    $('kpiMisChats').textContent = String(misChats.length);
    if (sinLeerMios > 0) {
      $('kpiMisChatsSub').textContent = `${sinLeerMios} mensajes sin leer`;
    } else if (sinAsignar > 0) {
      $('kpiMisChatsSub').textContent = `${sinAsignar} sin asignar en cola`;
    } else {
      $('kpiMisChatsSub').textContent = 'Todos respondidos';
    }

    $('dashMisChatsBadge').textContent = String(misChats.length);

    const whatsappHref =
      $('dashWhatsappLink')?.getAttribute('href') || '/pages/inteligencia/whatsapp-inbox.html';
    const chatsListEl = $('dashMisChatsList');

    if (misChats.length === 0) {
      chatsListEl.innerHTML = `
        <div class="p-4 text-center">
          <div class="text-muted small mb-2">
            No tienes chats asignados en este momento${sinAsignar > 0 ? ` · Hay <strong>${sinAsignar}</strong> sin asignar en cola` : ''}.
          </div>
          <a href="${esc(whatsappHref)}" class="btn btn-outline-success btn-sm">
            <i class="fab fa-whatsapp me-1"></i>Abrir Inbox WhatsApp
          </a>
        </div>
      `;
      return;
    }

    chatsListEl.innerHTML = misChats
      .slice(0, 4)
      .map((chat) => {
        const preview = ultimoTextoChat(chat);
        const notaActiva = obtenerNotaActiva(chat, user);
        const ultimoSys = [...(chat.mensajes || [])].reverse().find((m) => m.dir === 'system');
        const asignadoPorSys = ultimoSys?.texto?.includes(' asignó ')
          ? ultimoSys.texto.split(' asignó ')[0]
          : null;
        const asignadoPor = notaActiva?.autor || chat.asignadoPor || asignadoPorSys;
        const badgeNoLeidos =
          chat.noLeidos > 0
            ? `<span class="badge rounded-pill bg-success">${chat.noLeidos}</span>`
            : '';
        let bloqueAsignacion = '';
        if (notaActiva) {
          bloqueAsignacion = `
            <div class="dash-chat-note mt-1">
              <i class="fas fa-note-sticky me-1"></i>
              <strong>Asignado por:</strong> ${esc(asignadoPor || 'Compañero CEFI')} · ${esc(notaActiva.texto)}
            </div>
          `;
        } else if (asignadoPor) {
          bloqueAsignacion = `
            <div class="text-muted mt-1" style="font-size: 0.74rem">
              <i class="fas fa-user-check me-1"></i><strong>Asignado por:</strong> ${esc(asignadoPor)}
            </div>
          `;
        }

        const chatUrl = `${whatsappHref}?chat=${encodeURIComponent(chat.id)}`;

        return `
          <a href="${esc(chatUrl)}" class="dash-list-row dash-list-link d-flex align-items-start justify-content-between gap-3">
            <div class="min-w-0 flex-grow-1">
              <div class="d-flex align-items-center gap-2">
                <span class="fw-semibold text-dark text-truncate">${esc(chat.nombre)}</span>
                ${badgeNoLeidos}
              </div>
              <div class="small text-muted text-truncate">${esc(preview)}</div>
              ${bloqueAsignacion}
            </div>
            <div class="d-flex align-items-center gap-2 flex-shrink-0 pt-1">
              <span class="small text-muted d-none d-sm-inline">${esc(chat.hora || '')}</span>
              <span class="btn btn-light btn-sm border py-1 px-2 small">
                Abrir
              </span>
            </div>
          </a>
        `;
      })
      .join('');
  }

  function renderIndicadoresYAgenda() {
    const prospectos = prospectoRepo.getVisibles();
    const agendaActiva = smartCloserRepo.listarAgenda({ incluirCerrados: false });
    const estudiantes = estudianteRepo.getAll();
    const alertasPendientes = alertasRepo.listar().filter((a) => a.estado === 'pendiente');
    const alertasUrgentes = alertasPendientes.filter((a) => a.prioridad === 'alta');

    const matriculadosLead = prospectos.filter((p) => p.estado === 'matriculado').length;
    const cerrados = prospectos.filter(
      (p) => p.estado === 'matriculado' || p.estado === 'no_matriculado'
    ).length;
    const tasaConversion =
      cerrados > 0
        ? `${((matriculadosLead / cerrados) * 100).toFixed(0)}% conversión`
        : 'Cartera activa';

    const altaPrioridad = agendaActiva.filter((i) => i.prioridad.nivel === 'alta').length;

    $('kpiProspectosActivos').textContent = String(agendaActiva.length);
    $('kpiProspectosSub').textContent = `${altaPrioridad} en prioridad alta`;

    $('kpiAlertasPendientes').textContent = String(alertasPendientes.length);
    $('kpiAlertasSub').textContent =
      alertasUrgentes.length > 0 ? `${alertasUrgentes.length} urgentes hoy` : 'Sin urgentes';
    $('dashAlertasTabBadge').textContent = String(alertasPendientes.length);

    $('kpiEstudiantes').textContent = String(estudiantes.length);
    $('kpiEstudiantesSub').textContent = tasaConversion;

    // Top 4 prospectos prioritarios
    const smartCloserHref =
      $('dashSmartCloserLink')?.getAttribute('href') || '/pages/inteligencia/smart-closer.html';
    const topAgenda = agendaActiva.slice(0, 4);
    const topListEl = $('dashTopPrioridadList');

    if (topAgenda.length === 0) {
      topListEl.innerHTML = `
        <div class="p-4 text-center text-muted small">
          No hay prospectos activos pendientes hoy.
        </div>
      `;
    } else {
      topListEl.innerHTML = topAgenda
        .map(({ prospecto, prioridad }) => {
          const progNombre = obtenerNombrePrograma(prospecto.programaInteres) || 'Sin programa';
          const scoreTexto = prioridad.puntaje === null ? '—' : String(prioridad.puntaje);
          return `
            <div class="dash-list-row d-flex align-items-center justify-content-between gap-3">
              <div class="d-flex align-items-center gap-3 min-w-0">
                <span class="dash-score-pill is-${esc(prioridad.nivel)}" title="${esc(prioridad.nivelLabel)}">
                  ${scoreTexto}
                </span>
                <div class="min-w-0">
                  <div class="fw-semibold text-dark text-truncate">${esc(prospecto.nombre)}</div>
                  <div class="small text-muted text-truncate">${esc(progNombre)}</div>
                </div>
              </div>
              <div class="d-flex align-items-center gap-3 flex-shrink-0">
                <span class="small ${prioridad.excedeSla ? 'text-danger fw-semibold' : 'text-muted'} d-none d-sm-inline">
                  ${fmtHoras(prioridad.horasSinContacto)}
                </span>
                <a href="${esc(smartCloserHref)}" class="btn btn-light btn-sm border py-1 px-2 small">
                  Atender
                </a>
              </div>
            </div>
          `;
        })
        .join('');
    }

    // Top 4 alertas pendientes
    const topAlertas = alertasPendientes.slice(0, 4);
    const alertasListEl = $('dashAlertasList');

    if (topAlertas.length === 0) {
      alertasListEl.innerHTML = `
        <div class="p-4 text-center text-muted small">
          <i class="fas fa-circle-check text-success me-1"></i>Todo al día.
        </div>
      `;
    } else {
      alertasListEl.innerHTML = topAlertas
        .map((alerta) => {
          const tipo = TIPOS_ALERTA[alerta.tipo] || { icon: 'fa-bell' };
          const prio = PRIORIDADES_ALERTA[alerta.prioridad] || {
            label: alerta.prioridad,
            badge: 'bg-secondary'
          };
          return `
            <div class="dash-list-row d-flex align-items-start justify-content-between gap-3">
              <div class="d-flex align-items-start gap-2 min-w-0">
                <span class="text-muted mt-1"><i class="fas ${tipo.icon}"></i></span>
                <div class="min-w-0">
                  <div class="fw-semibold text-dark small text-truncate">${esc(alerta.sujeto)}</div>
                  <div class="text-muted" style="font-size: 0.78rem">${esc(describirSituacion(alerta))}</div>
                </div>
              </div>
              <span class="badge ${prio.badge} flex-shrink-0">${esc(prio.label)}</span>
            </div>
          `;
        })
        .join('');
    }
  }

  // Cambiar enlace "Ver todo" según pestaña activa en la tarjeta derecha
  const linkVerTodo = $('dashPendientesVerTodo');
  const smartCloserHref =
    $('dashSmartCloserLink')?.getAttribute('href') || '/pages/inteligencia/smart-closer.html';
  const alertasHref =
    $('dashAlertasLink')?.getAttribute('href') || '/pages/alertas/pendientes.html';

  $('dash-tab-agenda')?.addEventListener('shown.bs.tab', () => {
    if (linkVerTodo) {
      linkVerTodo.setAttribute('href', smartCloserHref);
    }
  });

  $('dash-tab-alertas')?.addEventListener('shown.bs.tab', () => {
    if (linkVerTodo) {
      linkVerTodo.setAttribute('href', alertasHref);
    }
  });

  renderSaludoYChats();
  renderIndicadoresYAgenda();

  // Al cambiar de rol en el header se actualiza el saludo y los chats asignados al instante
  const roleSwitcher = $('roleSwitcher');
  if (roleSwitcher) {
    roleSwitcher.addEventListener('change', renderSaludoYChats);
  }
});
