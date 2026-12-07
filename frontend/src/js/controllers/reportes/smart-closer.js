// Controlador UI — Asesor Inteligente de Matrícula (CEFI Smart Closer · M12 + M13)
// Responsable: Román Elizondo · Rama: feat/smart-closer

import { OBJECIONES_SMART_CLOSER, MAX_HORAS_SEGUIMIENTO } from '../../core/constants.js';
import { PROSPECT_STATES } from '../../core/state-machine.js';
import { getActiveUser } from '../../core/roles.js';
import { showToast } from '../../views/feedback/toast.js';
import { confirmDialog } from '../../views/dialogs/confirm-dialog.js';
import {
  OFERTA_CEFI_2026,
  clasificarObjecion,
  generarBorradorWhatsApp,
  generarMensajeDescuentoMatricula,
  obtenerDetallePrograma,
  obtenerNombrePrograma,
  obtenerRecomendacion,
  obtenerVisualObjecion
} from '../../models/reportes/smart-closer-engine.js';
import { SmartCloserRepository } from '../../models/reportes/smart-closer-repository.js';

const $ = (id) => document.getElementById(id);

const esc = (str = '') => {
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
};

const fmtFechaHora = (iso) =>
  new Date(iso).toLocaleString('es-CR', { dateStyle: 'short', timeStyle: 'short' });

function obtenerIniciales(nombre = '') {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) {
    return 'SC';
  }
  if (partes.length === 1) {
    return partes[0].slice(0, 2).toUpperCase();
  }
  return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
}

function fmtHoras(horas) {
  if (horas < 24) {
    return `Hace ${horas} h`;
  }
  const dias = Math.floor(horas / 24);
  return `Hace ${dias} d`;
}

/**
 * Medidor circular SVG compacto para agenda (sm) y cabecera (lg).
 */
function renderScoreRing(puntaje, nivel, size = 'sm') {
  const esGrande = size === 'lg';
  const dim = esGrande ? 68 : 44;
  const stroke = esGrande ? 6 : 4.5;
  const r = (dim - stroke) / 2;
  const circunferencia = 2 * Math.PI * r;
  const valor = puntaje === null ? 0 : Math.max(0, Math.min(100, puntaje));
  const offset = circunferencia - (valor / 100) * circunferencia;
  const textoCentro = puntaje === null ? '—' : String(puntaje);
  const subTexto = esGrande
    ? `<span class="sc-ring-sub">${puntaje === null ? 'sin nota' : 'de 100'}</span>`
    : '';

  return `
    <div class="sc-ring-wrap ring-${size}" aria-label="Prioridad ${puntaje === null ? 'sin puntuación' : `${puntaje} de 100`}">
      <svg width="${dim}" height="${dim}" viewBox="0 0 ${dim} ${dim}" aria-hidden="true">
        <circle class="sc-ring-track" cx="${dim / 2}" cy="${dim / 2}" r="${r}" stroke-width="${stroke}"></circle>
        <circle
          class="sc-ring-progress sc-stroke-${esc(nivel)}"
          cx="${dim / 2}"
          cy="${dim / 2}"
          r="${r}"
          stroke-width="${stroke}"
          stroke-dasharray="${circunferencia.toFixed(1)}"
          stroke-dashoffset="${offset.toFixed(1)}"
        ></circle>
      </svg>
      <div class="sc-ring-text">
        <span class="sc-ring-val">${textoCentro}</span>
        ${subTexto}
      </div>
    </div>`;
}

async function copiarAlPortapapeles(texto) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(texto);
      return true;
    } catch {
      // Continúa con respaldo local
    }
  }
  const temp = document.createElement('textarea');
  temp.value = texto;
  temp.style.position = 'fixed';
  temp.style.opacity = '0';
  document.body.appendChild(temp);
  temp.select();
  let ok;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  temp.remove();
  return ok;
}

class SmartCloserController {
  constructor() {
    this.repo = new SmartCloserRepository();
    this.agendaCompleta = [];
    this.agendaFiltrada = [];
    this.filtroPrioridad = '';
    this.tonoActivo = 'cercano';
    this.borradorVariante = 0;
    this.selectedId = null;
    this.simuladorModal = null;
  }

  init() {
    if (!$('scAgendaLista')) {
      return;
    }

    this.#poblarSelectoresEstaticos();
    this.#inicializarEventos();

    const params = new URLSearchParams(window.location.search);
    const idInicial = params.get('prospecto') || params.get('id');
    if (idInicial) {
      this.selectedId = idInicial;
    }

    this.renderTodo();
  }

  #poblarSelectoresEstaticos() {
    $('scObjecionSelect').innerHTML = [
      '<option value="auto">Automática (según observaciones)</option>',
      ...OBJECIONES_SMART_CLOSER.map((o) => `<option value="${o.id}">${esc(o.label)}</option>`)
    ].join('');

    $('scSimPrograma').innerHTML = OFERTA_CEFI_2026.map(
      (p) => `<option value="${p.id}">${esc(p.nombre)}</option>`
    ).join('');
    this.#actualizarMetaProgramaSimulador();

    const modalEl = $('scAnalizadorModal');
    if (modalEl && window.bootstrap) {
      this.simuladorModal = new window.bootstrap.Modal(modalEl);
    }
  }

  #inicializarEventos() {
    // Pills de prioridad en agenda
    $('scPrioridadPills').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-prioridad]');
      if (!btn) {
        return;
      }
      this.filtroPrioridad = btn.dataset.prioridad;
      $('scPrioridadPills')
        .querySelectorAll('.sc-filter-pill')
        .forEach((pill) => pill.classList.toggle('is-active', pill === btn));
      this.#aplicarFiltrosYRender();
    });

    $('scBuscarInput').addEventListener('input', () => this.#aplicarFiltrosYRender());
    $('scIncluirCerrados').addEventListener('change', () => this.renderTodo());

    // Selección en agenda
    $('scAgendaLista').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-prospecto-id]');
      if (!btn) {
        return;
      }
      this.selectedId = btn.dataset.prospectoId;
      this.borradorVariante = 0;
      this.#renderListaAgenda();
      this.#renderDetalle();
    });

    // Atajo directo al borrador WhatsApp
    $('scBtnIrBorrador').addEventListener('click', () => {
      const tabBtn = $('tabBtnBorrador');
      if (tabBtn && window.bootstrap) {
        new window.bootstrap.Tab(tabBtn).show();
      }
    });

    // Acciones del menú superior
    $('btnRecalcularAgenda').addEventListener('click', () => {
      this.renderTodo();
      showToast('Agenda y puntuaciones recalculadas', 'info');
    });

    $('btnRestablecerDemo').addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Restablecer datos demo de Smart Closer',
        message:
          'Se restablecerán las clasificaciones manuales, borradores guardados y acciones de demostración.',
        confirmText: 'Restablecer',
        confirmClass: 'btn-primary'
      });
      if (!ok) {
        return;
      }
      this.repo.restablecerDemo();
      this.renderTodo();
      showToast('Datos de demostración restablecidos', 'info');
    });

    // Clasificación manual y análisis de observación (panel colapsable)
    $('scBtnGuardarObjecion').addEventListener('click', () => this.#guardarObjecionSeleccionada());
    $('scBtnDetectarComentario').addEventListener('click', () => this.#analizarComentarioActual());

    // Selector de tono segmentado del borrador WhatsApp
    $('scToneGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-tono]');
      if (!btn) {
        return;
      }
      this.#marcarTonoActivo(btn.dataset.tono);
      this.#regenerarBorrador(true);
    });

    $('scCheckImas').addEventListener('change', () => this.#regenerarBorrador(true));
    $('scCheckPractica').addEventListener('change', () => this.#regenerarBorrador(true));
    $('scCheckGancho').addEventListener('change', () => this.#regenerarBorrador(true));
    $('scBtnRegenerarBorrador').addEventListener('click', () => {
      this.borradorVariante = (this.borradorVariante + 1) % 3;
      this.#regenerarBorrador(true);
      showToast(`Borrador regenerado (opción ${this.borradorVariante + 1} de 3)`, 'info');
    });

    $('scBtnMensajeDescuento').addEventListener('click', () => {
      const item = this.#obtenerSeleccionActual();
      if (!item) {
        return;
      }
      const texto = generarMensajeDescuentoMatricula({
        prospecto: item.prospecto,
        tono: this.tonoActivo
      });
      $('scBorradorTextarea').value = texto;
      this.#actualizarContadorBorrador();
      this.repo.guardarPreferenciasBorrador(item.prospecto.id, {
        texto,
        tono: this.tonoActivo,
        incluirImas: $('scCheckImas').checked,
        incluirPractica: $('scCheckPractica').checked,
        incluirGanchoCierre: $('scCheckGancho').checked
      });
      showToast('Mensaje de seguimiento con descuento de matrícula (₡18,000) cargado', 'success');
    });

    $('scBtnDescartarBorrador').addEventListener('click', () => {
      if (!this.selectedId) {
        return;
      }
      this.repo.descartarBorrador(this.selectedId);
      $('scBorradorTextarea').value = '';
      this.#actualizarContadorBorrador();
      showToast('Borrador descartado. El expediente no sufrió cambios.', 'info');
    });

    $('scBorradorTextarea').addEventListener('input', () => {
      this.#actualizarContadorBorrador();
      if (this.selectedId) {
        this.repo.guardarPreferenciasBorrador(this.selectedId, {
          texto: $('scBorradorTextarea').value,
          tono: this.tonoActivo,
          incluirImas: $('scCheckImas').checked,
          incluirPractica: $('scCheckPractica').checked,
          incluirGanchoCierre: $('scCheckGancho').checked
        });
      }
    });

    $('scBtnCopiarMensaje').addEventListener('click', () => this.#copiarBorradorActual());
    $('scBtnRegistrarSeguimiento').addEventListener('click', () =>
      this.#registrarSeguimientoActual()
    );

    // Modal clasificador rápido
    $('btnAbrirAnalizadorRapido').addEventListener('click', () => {
      $('scSimResultado').classList.add('d-none');
      if (this.simuladorModal) {
        this.simuladorModal.show();
      }
    });

    $('scSimPrograma').addEventListener('change', () => this.#actualizarMetaProgramaSimulador());
    $('scBtnEjecutarSimulador').addEventListener('click', () => this.#ejecutarSimulador());

    document.querySelectorAll('.sc-ejemplo-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.programa) {
          $('scSimPrograma').value = btn.dataset.programa;
          this.#actualizarMetaProgramaSimulador();
        }
        $('scSimTexto').value = btn.dataset.texto || '';
        this.#ejecutarSimulador();
      });
    });

    // Reactividad al cambiar de rol en el header
    const switcher = $('roleSwitcher');
    if (switcher) {
      switcher.addEventListener('change', () => {
        this.selectedId = null;
        this.renderTodo();
      });
    }
  }

  #marcarTonoActivo(tono) {
    this.tonoActivo = tono || 'cercano';
    $('scToneGroup')
      .querySelectorAll('.sc-tone-btn')
      .forEach((btn) => btn.classList.toggle('is-active', btn.dataset.tono === this.tonoActivo));
  }

  #actualizarMetaProgramaSimulador() {
    const id = $('scSimPrograma').value;
    const det = obtenerDetallePrograma(id);
    $('scSimProgramaMeta').innerHTML =
      `<span class="badge bg-light text-dark border me-1">${esc(det.categoria)}</span><span class="badge bg-light text-primary border">${esc(det.modalidad)}</span>`;
  }

  renderTodo() {
    this.#actualizarModoRol();
    const incluirCerrados = $('scIncluirCerrados').checked;
    this.agendaCompleta = this.repo.listarAgenda({ incluirCerrados });
    this.#renderMetricasEnLinea();
    this.#actualizarContadoresPills();
    this.#aplicarFiltrosYRender();
  }

  #actualizarModoRol() {
    const user = getActiveUser();
    const esAdmin = user.role === 'administrador';
    const banner = $('scModoConsultaBanner');
    if (banner) {
      banner.classList.toggle('d-none', !esAdmin);
      banner.classList.toggle('d-flex', esAdmin);
    }
  }

  #renderMetricasEnLinea() {
    const activos = this.repo.listarAgenda({ incluirCerrados: false });
    const alta = activos.filter((item) => item.prioridad.nivel === 'alta').length;
    const excedeSla = activos.filter((item) => item.prioridad.excedeSla).length;

    $('kpiPrioridadAlta').textContent = String(alta);
    $('kpiExcedeSla').textContent = String(excedeSla);

    const conteo = new Map();
    activos.forEach((item) => {
      if (item.objecion.id !== 'sin_objecion') {
        conteo.set(item.objecion.label, (conteo.get(item.objecion.label) || 0) + 1);
      }
    });

    let topLabel = 'Sin detectar';
    let topCount = 0;
    conteo.forEach((count, label) => {
      if (count > topCount) {
        topCount = count;
        topLabel = label;
      }
    });
    $('kpiObjecionTop').textContent = topLabel;
  }

  #actualizarContadoresPills() {
    const lista = this.agendaCompleta;
    $('pillCountTodos').textContent = String(lista.length);
    $('pillCountAlta').textContent = String(
      lista.filter((i) => i.prioridad.nivel === 'alta').length
    );
    $('pillCountMedia').textContent = String(
      lista.filter((i) => i.prioridad.nivel === 'media').length
    );
    $('pillCountSin').textContent = String(
      lista.filter((i) => i.prioridad.nivel === 'sin_puntuacion').length
    );
  }

  #aplicarFiltrosYRender() {
    const termino = $('scBuscarInput').value.trim().toLowerCase();

    this.agendaFiltrada = this.agendaCompleta.filter((item) => {
      const { prospecto, prioridad } = item;
      if (termino) {
        const coincideNombre = prospecto.nombre.toLowerCase().includes(termino);
        const coincideTel = prospecto.telefono.toLowerCase().includes(termino);
        if (!coincideNombre && !coincideTel) {
          return false;
        }
      }
      if (this.filtroPrioridad && prioridad.nivel !== this.filtroPrioridad) {
        return false;
      }
      return true;
    });

    if (
      !this.selectedId ||
      !this.agendaFiltrada.some((item) => item.prospecto.id === this.selectedId)
    ) {
      this.selectedId = this.agendaFiltrada[0]?.prospecto.id || null;
    }

    const total = this.agendaFiltrada.length;
    $('scAgendaCount').textContent = `${total} ${total === 1 ? 'prospecto' : 'prospectos'}`;
    this.#renderListaAgenda();
    this.#renderDetalle();
  }

  #renderListaAgenda() {
    const contenedor = $('scAgendaLista');
    if (this.agendaCompleta.length === 0) {
      contenedor.innerHTML =
        '<div class="p-4 text-center text-muted small">No hay prospectos para priorizar.</div>';
      return;
    }

    if (this.agendaFiltrada.length === 0) {
      contenedor.innerHTML =
        '<div class="p-4 text-center text-muted small">Sin coincidencias para este filtro.</div>';
      return;
    }

    contenedor.innerHTML = this.agendaFiltrada
      .map((item) => {
        const { prospecto, prioridad, objecion } = item;
        const seleccionado = prospecto.id === this.selectedId;
        const programaNombre = obtenerNombrePrograma(prospecto.programaInteres) || 'Sin programa';
        const visObj = obtenerVisualObjecion(objecion.id);
        const objTexto =
          objecion.origen === 'sin_observaciones' ? 'Sin observaciones' : objecion.label;
        const alertaPunto = prioridad.excedeSla
          ? '<span class="sc-sla-dot" title="Supera 48 h sin contacto"></span>'
          : '';

        return `
          <button
            type="button"
            class="sc-agenda-item is-priority-${esc(prioridad.nivel)} ${seleccionado ? 'is-selected' : ''}"
            data-prospecto-id="${esc(prospecto.id)}"
          >
            <div class="d-flex align-items-center gap-3">
              ${renderScoreRing(prioridad.puntaje, prioridad.nivel, 'sm')}
              <div class="flex-grow-1 min-w-0">
                <div class="d-flex align-items-center justify-content-between gap-2">
                  <span class="fw-semibold text-cefi-navy text-truncate">${esc(prospecto.nombre)}</span>
                  ${alertaPunto}
                </div>
                <div class="small text-muted text-truncate mb-1">${esc(programaNombre)}</div>
                <span class="sc-objection-chip tone-${visObj.tone}">
                  <i class="fas ${visObj.icon}"></i>${esc(objTexto)}
                </span>
              </div>
            </div>
          </button>`;
      })
      .join('');
  }

  #obtenerSeleccionActual() {
    if (!this.selectedId) {
      return null;
    }
    return this.agendaFiltrada.find((item) => item.prospecto.id === this.selectedId) || null;
  }

  #renderDetalle() {
    const item = this.#obtenerSeleccionActual();
    const panelVacio = $('scPanelVacio');
    const panelDetalle = $('scPanelDetalle');

    if (!item) {
      panelVacio.classList.remove('d-none');
      panelDetalle.classList.add('d-none');
      $('scPanelVacioTitulo').textContent =
        this.agendaCompleta.length === 0
          ? 'No hay prospectos para priorizar'
          : 'Seleccione un prospecto de la agenda';
      return;
    }

    panelVacio.classList.add('d-none');
    panelDetalle.classList.remove('d-none');

    const { prospecto, prioridad, objecion, recomendacion, condicionesRecomendacion, meta } = item;
    const st = PROSPECT_STATES[prospecto.estado] || {
      label: prospecto.estado,
      badge: 'bg-secondary'
    };

    // Cabecera compacta
    $('scHeroGauge').innerHTML = renderScoreRing(prioridad.puntaje, prioridad.nivel, 'lg');
    $('scDetalleNombre').textContent = prospecto.nombre;
    $('scDetalleNivelBadge').className = `badge rounded-pill ${prioridad.nivelBadge}`;
    $('scDetalleNivelBadge').textContent = prioridad.nivelLabel;
    $('scDetalleEstadoBadge').className = `badge rounded-pill ${st.badge}`;
    $('scDetalleEstadoBadge').textContent = st.label;
    $('scDetallePrograma').textContent =
      `${recomendacion.programaNombre} (${recomendacion.programaDetalle.modalidad})`;
    $('scDetalleTelefono').textContent = prospecto.telefono;

    const tiempoEl = $('scDetalleTiempo');
    tiempoEl.className = prioridad.excedeSla ? 'text-danger fw-semibold' : '';
    tiempoEl.textContent = `${fmtHoras(prioridad.horasSinContacto)}${
      prioridad.excedeSla ? ` (> ${MAX_HORAS_SEGUIMIENTO} h)` : ''
    }`;

    $('scBtnVerExpediente').href =
      `/pages/prospectos/expediente.html?id=${encodeURIComponent(prospecto.id)}`;

    // Tab 1: Diagnóstico y Acción
    this.#renderDiagnostico(objecion, recomendacion, condicionesRecomendacion, meta);

    // Tab 2: Borrador WhatsApp
    this.#cargarBorrador(item);

    // Tab 3: Prioridad e Historial
    this.#renderExplicabilidadYHistorial(prospecto, prioridad, meta);
  }

  #renderDiagnostico(objecion, recomendacion, condiciones, meta) {
    const vis = obtenerVisualObjecion(objecion.id);
    $('scObjecionIconBox').innerHTML = `<i class="fas ${vis.icon}"></i>`;

    const etiquetasOrigen = {
      automatica: `Detectada · ${objecion.confianza}`,
      manual: 'Ajustada manualmente',
      historial: 'Desde historial',
      sin_observaciones: 'Sin observaciones',
      ninguna: 'Sin coincidencia'
    };
    $('scObjecionOrigen').textContent = etiquetasOrigen[objecion.origen] || objecion.confianza;
    $('scObjecionLabel').textContent = objecion.label;

    if (objecion.coincidencias && objecion.coincidencias.length > 0) {
      $('scObjecionEvidencia').textContent =
        `Claves detectadas: ${objecion.coincidencias.join(', ')}.`;
    } else if (objecion.origen === 'manual') {
      $('scObjecionEvidencia').textContent = 'Objeción seleccionada manualmente por el asesor.';
    } else if (objecion.origen === 'sin_observaciones') {
      $('scObjecionEvidencia').textContent = 'No hay observaciones para analizar.';
    } else {
      $('scObjecionEvidencia').textContent =
        'No se identificó una objeción definida en las observaciones actuales.';
    }

    // Objeciones secundarias (HU-12-01 esc. 4)
    const secWrap = $('scObjecionesSecundariasWrap');
    const secundarias = objecion.secundarias || [];
    secWrap.classList.toggle('d-none', secundarias.length === 0);
    if (secundarias.length > 0) {
      $('scObjecionesSecundarias').innerHTML = secundarias
        .map((s) => {
          const v = obtenerVisualObjecion(s.id);
          return `<span class="sc-objection-chip tone-${v.tone}"><i class="fas ${v.icon}"></i>${esc(s.label)}</span>`;
        })
        .join('');
    }

    $('scObjecionSelect').value = meta?.objecionManual ? meta.objecionManual : 'auto';
    $('scComentarioAnalisis').value = meta?.textoAnalizado || '';

    // Recomendación o aviso limpio
    const sinRecBox = $('scSinRecomendacionBox');
    const recCard = $('scRecomendacionCard');
    sinRecBox.classList.toggle('d-none', condiciones.puedeRecomendar);
    recCard.classList.toggle('d-none', !condiciones.puedeRecomendar);

    if (!condiciones.puedeRecomendar) {
      $('scSinRecomendacionMsg').textContent = condiciones.motivoSinRecomendacion;
    } else {
      $('scRecTitulo').textContent = recomendacion.titulo;
      $('scRecResumen').textContent = recomendacion.resumen;
      $('scRecTiempo').textContent = recomendacion.tiempoOptimo;
      $('scRecImasTip').classList.toggle('d-none', !recomendacion.alertaImas);

      $('scRecPasos').innerHTML = recomendacion.pasos
        .map(
          (paso, idx) => `
            <li>
              <span class="sc-step-num">${idx + 1}</span>
              <span>${esc(paso)}</span>
            </li>`
        )
        .join('');
    }

    // Programas afines en lista limpia dentro del panel colapsable
    $('scProgramasAfines').innerHTML =
      recomendacion.programasAfines
        .map(
          (afin) => `
            <div class="sc-program-row">
              <div>
                <div class="fw-semibold text-cefi-navy small">${esc(afin.nombre)}</div>
                <div class="small text-muted">${esc(afin.razon)}</div>
              </div>
              <span class="badge bg-white text-primary border">${esc(afin.modalidad)}</span>
            </div>`
        )
        .join('') || '<div class="small text-muted">Sin programas alternativos registrados.</div>';
  }

  #cargarBorrador(item) {
    const { prospecto, meta, recomendacion } = item;

    $('scWaAvatar').textContent = obtenerIniciales(prospecto.nombre);
    $('scWaNombre').textContent = prospecto.nombre;
    $('scWaTelefono').textContent = prospecto.telefono;

    this.#marcarTonoActivo(meta?.tono || 'cercano');
    $('scCheckImas').checked =
      typeof meta?.incluirImas === 'boolean' ? meta.incluirImas : Boolean(recomendacion.alertaImas);
    $('scCheckPractica').checked =
      typeof meta?.incluirPractica === 'boolean'
        ? meta.incluirPractica
        : item.objecion.id === 'indecision';
    $('scCheckGancho').checked =
      typeof meta?.incluirGanchoCierre === 'boolean'
        ? meta.incluirGanchoCierre
        : item.objecion.id === 'precio' || item.objecion.id === 'indecision';

    if (meta?.borradorGuardado) {
      $('scBorradorTextarea').value = meta.borradorGuardado;
      $('scDatosFaltantesAlert').classList.add('d-none');
      this.#actualizarContadorBorrador();
    } else {
      this.#regenerarBorrador(false);
    }
  }

  #regenerarBorrador(guardar = true) {
    const item = this.#obtenerSeleccionActual();
    if (!item) {
      return;
    }

    const user = getActiveUser();
    const incluirImas = $('scCheckImas').checked;
    const incluirPractica = $('scCheckPractica').checked;
    const incluirGanchoCierre = $('scCheckGancho').checked;

    const { texto, datosFaltantes } = generarBorradorWhatsApp({
      prospecto: item.prospecto,
      objecionId: item.objecion.id,
      asesorNombre: user.name,
      tono: this.tonoActivo,
      incluirImas,
      incluirPractica,
      incluirGanchoCierre,
      variante: this.borradorVariante
    });

    const alertFalt = $('scDatosFaltantesAlert');
    alertFalt.classList.toggle('d-none', datosFaltantes.length === 0);
    if (datosFaltantes.length > 0) {
      $('scDatosFaltantesTexto').textContent =
        `Dato faltante en el expediente (${datosFaltantes.join(', ')}): complételo antes de enviar.`;
    }

    $('scBorradorTextarea').value = texto;
    this.#actualizarContadorBorrador();

    if (guardar) {
      this.repo.guardarPreferenciasBorrador(item.prospecto.id, {
        texto,
        tono: this.tonoActivo,
        incluirImas,
        incluirPractica,
        incluirGanchoCierre
      });
    }
  }

  #actualizarContadorBorrador() {
    const len = $('scBorradorTextarea').value.length;
    $('scBorradorContador').textContent = `${len} caracteres`;
  }

  #renderExplicabilidadYHistorial(prospecto, prioridad, meta) {
    const { pesosUsados, criterios, sinPuntuacion, datosFaltantes, puntaje, notaInterpretacion } =
      prioridad;
    const sumaPesos =
      pesosUsados.programa +
      pesosUsados.interacciones +
      pesosUsados.tiempoRespuesta +
      pesosUsados.estado;

    $('scSinPuntajeAlert').classList.toggle('d-none', !sinPuntuacion);
    $('scRulerCard').classList.toggle('d-none', sinPuntuacion);

    if (sinPuntuacion) {
      $('scSinPuntajeDetalle').textContent =
        `Información insuficiente para calcular la prioridad. Falta: ${datosFaltantes.join(' y ')}.`;
    } else {
      $('scUmbralesTexto').textContent =
        `Baja < ${pesosUsados.umbralMedia} · Media ${pesosUsados.umbralMedia}–${pesosUsados.umbralAlta - 1} · Alta ≥ ${pesosUsados.umbralAlta}`;
      $('scSumaPesosBadge').textContent = `Pesos: ${sumaPesos} %`;
      $('scRulerMarker').style.left = `${puntaje ?? 0}%`;
      $('scNotaInterpretacion').textContent = notaInterpretacion;
    }

    $('scCriteriosLista').innerHTML = criterios
      .map((c) => {
        const aporteTexto = c.sinDato
          ? '<span class="text-muted small">Sin dato · 0 pts</span>'
          : `<strong class="text-cefi-indigo">+${c.aporte} pts</strong> <span class="text-muted small">(${c.peso} %)</span>`;

        return `
          <div>
            <div class="d-flex justify-content-between align-items-baseline small mb-1">
              <span class="fw-semibold text-cefi-navy">${esc(c.nombre)}</span>
              <span>${aporteTexto}</span>
            </div>
            <div class="sc-criterion-bar mb-1 ${c.sinDato ? 'is-empty' : ''}">
              <div class="sc-criterion-fill" style="width: ${c.sinDato ? 0 : c.scoreCriterio}%"></div>
            </div>
            <div class="small text-muted">${esc(c.explicacion)}</div>
          </div>`;
      })
      .join('');

    const interacciones = [...(prospecto.interacciones || [])].reverse();
    $('scInteraccionesLista').innerHTML =
      interacciones
        .map(
          (i) => `
            <li class="is-expediente">
              <div>${esc(i.nota)}</div>
              <small class="text-muted">${fmtFechaHora(i.fecha)} · ${esc(i.usuario)}</small>
            </li>`
        )
        .join('') || '<li class="is-expediente text-muted">Sin interacciones registradas.</li>';

    const acciones = meta?.acciones || [];
    $('scAccionesLista').innerHTML =
      acciones
        .map(
          (a) => `
            <li>
              <div>${esc(a.detalle)}</div>
              <small class="text-muted">${fmtFechaHora(a.fecha)} · ${esc(a.usuario)}</small>
            </li>`
        )
        .join('') || '<li class="text-muted">Sin acciones registradas aún.</li>';
  }

  #guardarObjecionSeleccionada() {
    const item = this.#obtenerSeleccionActual();
    if (!item) {
      return;
    }

    const objecionSel = $('scObjecionSelect').value;
    const textoAnalisis = $('scComentarioAnalisis').value;

    this.repo.guardarObjecion(item.prospecto.id, objecionSel, textoAnalisis);
    this.renderTodo();
    this.#regenerarBorrador(true);
    showToast('Clasificación actualizada', 'success');
  }

  #analizarComentarioActual() {
    const item = this.#obtenerSeleccionActual();
    if (!item) {
      return;
    }

    const texto = $('scComentarioAnalisis').value.trim();
    if (!texto) {
      showToast('Escriba una observación para analizar', 'warning');
      return;
    }

    const deteccion = clasificarObjecion(texto, item.prospecto.motivoNoMatricula);
    this.repo.guardarObjecion(
      item.prospecto.id,
      deteccion.id === 'sin_objecion' ? 'auto' : deteccion.id,
      texto
    );
    this.renderTodo();
    this.#regenerarBorrador(true);

    if (deteccion.id === 'sin_objecion') {
      showToast('No se identificó una objeción definida en ese texto', 'info');
    } else {
      showToast(`Objeción detectada: ${deteccion.label}`, 'success');
    }
  }

  async #copiarBorradorActual() {
    const item = this.#obtenerSeleccionActual();
    if (!item) {
      return;
    }

    const texto = $('scBorradorTextarea').value.trim();
    if (!texto) {
      showToast('El mensaje está vacío. Redacte o regenere antes de copiar.', 'warning');
      return;
    }

    const copiado = await copiarAlPortapapeles(texto);
    if (!copiado) {
      showToast('Seleccione y copie el texto manualmente', 'warning');
      return;
    }

    this.repo.registrarCopiaBorrador(item.prospecto.id, item.objecion.id);
    this.renderTodo();
    showToast('Mensaje copiado. Listo para pegar en WhatsApp.', 'success');
  }

  #registrarSeguimientoActual() {
    const item = this.#obtenerSeleccionActual();
    if (!item) {
      return;
    }

    const texto = $('scBorradorTextarea').value.trim();
    if (!texto) {
      showToast('Redacte el mensaje antes de registrarlo.', 'warning');
      return;
    }

    const resumen = texto.length > 180 ? `${texto.slice(0, 177)}...` : texto;
    const res = this.repo.registrarSeguimientoEnExpediente(
      item.prospecto.id,
      `Mensaje preparado para WhatsApp: "${resumen}"`,
      item.objecion.id
    );

    if (!res.ok) {
      showToast(res.error, 'warning');
      return;
    }

    this.renderTodo();
    showToast('Interacción guardada en el expediente', 'success');
  }

  #ejecutarSimulador() {
    const texto = $('scSimTexto').value.trim();
    if (!texto) {
      showToast('Ingrese un mensaje de prueba para clasificar', 'warning');
      return;
    }

    const programaId = $('scSimPrograma').value;
    const deteccion = clasificarObjecion(texto);
    const rec = obtenerRecomendacion(deteccion.id, programaId);

    $('scSimObjecion').textContent = deteccion.label;
    $('scSimConfianza').textContent = `Confianza: ${deteccion.confianza}`;
    $('scSimCoincidencias').textContent =
      deteccion.coincidencias.length > 0
        ? `Claves detectadas: ${deteccion.coincidencias.join(', ')}`
        : 'Sin coincidencia con las 7 objeciones definidas.';

    const secEl = $('scSimSecundarias');
    const secundarias = deteccion.secundarias || [];
    secEl.classList.toggle('d-none', secundarias.length === 0);
    if (secundarias.length > 0) {
      secEl.innerHTML = `<strong class="text-muted">Secundarias:</strong> ${secundarias.map((s) => `<span class="badge bg-white text-dark border me-1">${esc(s.label)}</span>`).join('')}`;
    }

    $('scSimAccion').textContent = `Acción sugerida: ${rec.titulo}`;
    $('scSimResumen').textContent = rec.resumen;
    $('scSimResultado').classList.remove('d-none');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new SmartCloserController().init();
});
