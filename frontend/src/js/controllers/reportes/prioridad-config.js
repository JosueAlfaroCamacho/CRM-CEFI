// Controlador UI — Configuración de Pesos y Umbrales de Priorización (M13-04)
// Responsable: Román Elizondo · Rama: feat/priorizacion-config
// Alineado con HU-13-01 (Escenarios 6–8) y HU-13-04.

import { PESOS_PRIORIDAD_DEFAULT } from '../../core/constants.js';
import { getActiveUser } from '../../core/roles.js';
import { storage } from '../../core/storage.js';
import { showToast } from '../../views/feedback/toast.js';
import { confirmDialog } from '../../views/dialogs/confirm-dialog.js';
import { registrarAuditoria } from '../../models/admin/audit-log.js';
import { ProspectoRepository } from '../../models/prospectos/prospecto-repository.js';
import {
  CRITERIOS_PESO,
  KEY_PRIORIDAD_CONFIG,
  KEY_PRIORIDAD_HISTORIAL,
  PERIODOS_CERRADOS,
  PRESETS_PRIORIDAD,
  autoAjustarPesosA100,
  evaluarConsistenciaHistorica,
  simularImpactoAgenda,
  validarConfiguracionPrioridad
} from '../../models/reportes/prioridad-config-engine.js';

const KEY_SMART_CLOSER_STATE = 'smart_closer_state_v2';
const $ = (id) => document.getElementById(id);

const esc = (str = '') => {
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
};

const fmtFechaHora = (iso) =>
  new Date(iso).toLocaleString('es-CR', { dateStyle: 'short', timeStyle: 'short' });

function cargarConfigGuardada() {
  const saved = storage.get(KEY_PRIORIDAD_CONFIG);
  return {
    ...PESOS_PRIORIDAD_DEFAULT,
    ...(saved || {})
  };
}

function configsIguales(a, b) {
  return (
    a.interacciones === b.interacciones &&
    a.estado === b.estado &&
    a.tiempoRespuesta === b.tiempoRespuesta &&
    a.programa === b.programa &&
    a.umbralMedia === b.umbralMedia &&
    a.umbralAlta === b.umbralAlta
  );
}

function badgeNivelHtml(nivel, label) {
  const mapa = {
    alta: 'bg-danger',
    media: 'bg-warning text-dark',
    baja: 'bg-secondary',
    sin_puntuacion: 'bg-light text-dark border'
  };
  return `<span class="badge ${mapa[nivel] || 'bg-secondary'}">${esc(label)}</span>`;
}

document.addEventListener('DOMContentLoaded', () => {
  const form = $('prioridadConfigForm');
  if (!form) {
    return;
  }

  const prospectoRepo = new ProspectoRepository();
  let configGuardada = cargarConfigGuardada();
  let borrador = { ...configGuardada };

  const criteriosContainer = $('criteriosContainer');
  const presetsContainer = $('presetsContainer');
  const inputUmbralMedia = $('inputUmbralMedia');
  const inputUmbralAlta = $('inputUmbralAlta');
  const selectPeriodo = $('selectPeriodoHistorico');
  const selectModo = $('selectModoEvaluacion');

  // Render inicial de controles de criterios (slider + número sincronizados)
  function montarCriterios() {
    criteriosContainer.innerHTML = CRITERIOS_PESO.map(
      (c) => `
      <div class="pc-weight-row">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
          <div class="d-flex align-items-center gap-2">
            <span class="pc-dot ${c.dotClass}" aria-hidden="true"></span>
            <div>
              <label for="num_${c.key}" class="fw-semibold text-dark small mb-0">${esc(c.nombre)}</label>
              <div class="text-muted" style="font-size: 0.76rem">${esc(c.descripcion)}</div>
            </div>
          </div>
          <div class="d-flex align-items-center gap-2">
            <input
              type="number"
              class="form-control form-control-sm pc-num-input"
              id="num_${c.key}"
              data-peso-num="${c.key}"
              min="0"
              max="100"
              step="1"
              value="${borrador[c.key]}"
              aria-label="Peso de ${esc(c.nombre)}"
            >
            <span class="small text-muted fw-semibold">%</span>
          </div>
        </div>
        <input
          type="range"
          class="form-range"
          id="range_${c.key}"
          data-peso-range="${c.key}"
          min="0"
          max="100"
          step="1"
          value="${borrador[c.key]}"
          aria-label="Deslizador de peso para ${esc(c.nombre)}"
        >
      </div>
    `
    ).join('');
  }

  function montarPresets() {
    presetsContainer.innerHTML = PRESETS_PRIORIDAD.map(
      (p) => `
      <button type="button" class="btn btn-light btn-sm border py-0 px-2 small" data-preset="${p.id}">
        ${esc(p.label)}
      </button>
    `
    ).join('');
  }

  function montarPeriodos() {
    selectPeriodo.innerHTML = PERIODOS_CERRADOS.map(
      (p) => `<option value="${esc(p.id)}">${esc(p.label)}</option>`
    ).join('');
  }

  function sincronizarInputsDesdeBorrador() {
    CRITERIOS_PESO.forEach((c) => {
      const numEl = $(`num_${c.key}`);
      const rangeEl = $(`range_${c.key}`);
      if (numEl) {
        numEl.value = borrador[c.key];
      }
      if (rangeEl) {
        rangeEl.value = Math.max(0, Math.min(100, Number(borrador[c.key]) || 0));
      }
    });
    inputUmbralMedia.value = borrador.umbralMedia;
    inputUmbralAlta.value = borrador.umbralAlta;
  }

  function renderBarrasYValidacion() {
    const validacion = validarConfiguracionPrioridad(borrador);
    const hayCambios = !configsIguales(borrador, configGuardada);

    // Badge de estado en cabecera
    const badgeEstado = $('estadoGuardadoBadge');
    if (hayCambios) {
      badgeEstado.className = 'badge bg-warning text-dark fw-semibold';
      badgeEstado.textContent = 'Cambios sin guardar';
    } else {
      badgeEstado.className = 'badge bg-light text-muted border fw-normal';
      badgeEstado.textContent = 'Configuración vigente';
    }

    // Badge de suma
    const sumaBadge = $('pesosSumaBadge');
    sumaBadge.textContent = `${validacion.suma} / 100`;
    sumaBadge.classList.toggle('is-valid', validacion.suma === 100);
    sumaBadge.classList.toggle('is-invalid', validacion.suma !== 100);
    $('btnAutoAjustar').classList.toggle('d-none', validacion.suma === 100);

    // Barra apilada proporcional
    const base = Math.max(100, validacion.suma || 100);
    $('segInteracciones').style.width = `${(Math.max(0, borrador.interacciones) / base) * 100}%`;
    $('segEstado').style.width = `${(Math.max(0, borrador.estado) / base) * 100}%`;
    $('segTiempo').style.width = `${(Math.max(0, borrador.tiempoRespuesta) / base) * 100}%`;
    $('segPrograma').style.width = `${(Math.max(0, borrador.programa) / base) * 100}%`;

    // Escala visual de umbrales
    const mediaVal = Math.max(0, Math.min(100, Number(borrador.umbralMedia) || 0));
    const altaVal = Math.max(0, Math.min(100, Number(borrador.umbralAlta) || 0));
    if (mediaVal < altaVal && mediaVal >= 1 && altaVal <= 100) {
      const anchoBaja = mediaVal;
      const anchoMedia = altaVal - mediaVal;
      const anchoAlta = 100 - altaVal;

      $('bandBaja').style.width = `${anchoBaja}%`;
      $('bandBaja').textContent = `Baja (0–${mediaVal - 1})`;
      $('bandMedia').style.width = `${anchoMedia}%`;
      $('bandMedia').textContent = `Media (${mediaVal}–${altaVal - 1})`;
      $('bandAlta').style.width = `${anchoAlta}%`;
      $('bandAlta').textContent = `Alta (${altaVal}–100)`;

      $('tickMedia').textContent = `Media ≥ ${mediaVal}`;
      $('tickAlta').textContent = `Alta ≥ ${altaVal}`;
      $('rangoBajaMediaHelp').textContent =
        `Prioridad Baja: 0–${mediaVal - 1} · Media: ${mediaVal}–${altaVal - 1}`;
      $('rangoAltaHelp').textContent = `Prioridad Alta: ${altaVal}–100 puntos`;
    } else {
      $('rangoBajaMediaHelp').textContent =
        'El umbral Media debe ser estrictamente menor que Alta.';
      $('rangoAltaHelp').textContent = 'Ajusta los valores para formar rangos ascendentes.';
    }

    // Errores de validación
    const alertEl = $('configValidationAlert');
    if (validacion.errores.length > 0) {
      alertEl.innerHTML = validacion.errores
        .map((err) => `<div><i class="fas fa-circle-exclamation me-1"></i>${esc(err)}</div>`)
        .join('');
      alertEl.classList.remove('d-none');
    } else {
      alertEl.classList.add('d-none');
      alertEl.textContent = '';
    }

    $('btnGuardarConfig').disabled = !validacion.valido || !hayCambios;
    $('btnDescartarCambios').disabled = !hayCambios;

    return validacion;
  }

  function renderImpactoEnVivo() {
    const validacion = validarConfiguracionPrioridad(borrador);
    const prospectos = prospectoRepo.getVisibles();
    const scState = storage.get(KEY_SMART_CLOSER_STATE, { porProspecto: {} });
    const configSimulada = validacion.valido ? borrador : configGuardada;

    const sim = simularImpactoAgenda(
      prospectos,
      configGuardada,
      configSimulada,
      scState?.porProspecto || {}
    );

    $('impactoResumenSub').textContent = validacion.valido
      ? `Simulación sobre ${sim.totalActivos} prospectos activos en el CRM.`
      : 'Corrige los errores de validación para simular el borrador.';

    const niveles = [
      { key: 'alta', label: 'Alta', color: 'text-danger' },
      { key: 'media', label: 'Media', color: 'text-warning' },
      { key: 'baja', label: 'Baja', color: 'text-secondary' },
      { key: 'sin_puntuacion', label: 'Sin nota', color: 'text-muted' }
    ];

    $('impactoTiles').innerHTML = niveles
      .map((n) => {
        const val = sim.despues[n.key] || 0;
        const diff = val - (sim.antes[n.key] || 0);
        let deltaText = 'Sin cambio';
        let deltaCls = 'text-muted';
        if (diff > 0) {
          deltaText = `+${diff} vs actual`;
          deltaCls = 'text-success';
        } else if (diff < 0) {
          deltaText = `${diff} vs actual`;
          deltaCls = 'text-danger';
        }
        return `
        <div class="col-6">
          <div class="pc-stat-tile">
            <div class="pc-stat-label">${n.label}</div>
            <div class="pc-stat-val ${n.color}">${val}</div>
            <div class="pc-stat-delta ${deltaCls}">${deltaText}</div>
          </div>
        </div>
      `;
      })
      .join('');

    const tbody = $('impactoCambiosBody');
    if (sim.cambios.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="3" class="text-center text-muted small py-3">
            No hay variaciones de puntaje respecto a la configuración vigente.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = sim.cambios
      .slice(0, 8)
      .map(
        (c) => `
        <tr class="small">
          <td>
            <div class="fw-semibold text-dark">${esc(c.nombre)}</div>
            <div class="text-muted" style="font-size: 0.74rem">${esc(c.programa)}</div>
          </td>
          <td class="text-center">
            <div class="fw-semibold">${c.puntajeAntes ?? '—'}</div>
            ${badgeNivelHtml(c.nivelAntes, c.labelAntes.replace('Prioridad ', ''))}
          </td>
          <td class="text-center">
            <div class="fw-bold text-primary">${c.puntajeDespues ?? '—'}</div>
            ${badgeNivelHtml(c.nivelDespues, c.labelDespues.replace('Prioridad ', ''))}
          </td>
        </tr>
      `
      )
      .join('');
  }

  function renderConsistenciaHistorica() {
    const periodoId = selectPeriodo.value || '2026-Q1';
    const modo = selectModo.value;
    const validacion = validarConfiguracionPrioridad(borrador);
    const configEval = modo === 'borrador' && validacion.valido ? borrador : configGuardada;

    $('resumenPesosEvaluados').textContent =
      `Pesos ${configEval.interacciones}/${configEval.estado}/${configEval.tiempoRespuesta}/${configEval.programa} · Umbrales ${configEval.umbralMedia}/${configEval.umbralAlta}`;

    const res = evaluarConsistenciaHistorica(periodoId, configEval);
    const banner = $('consistenciaBanner');

    let bannerClass = 'is-ok';
    let icono = 'fa-circle-check';
    if (res.estado === 'inconsistente') {
      bannerClass = 'is-warn';
      icono = 'fa-triangle-exclamation';
    } else if (res.estado === 'sin_datos') {
      bannerClass = 'is-empty';
      icono = 'fa-circle-info';
    }

    banner.className = `pc-consistency-banner ${bannerClass} mb-3`;
    banner.innerHTML = `
      <div class="d-flex align-items-start gap-2">
        <i class="fas ${icono} mt-1"></i>
        <div>
          <div class="fw-bold small">${esc(res.tituloEstado)}</div>
          <div class="small">${esc(res.mensajeEstado)}</div>
        </div>
      </div>
    `;

    $('consistenciaKpis').innerHTML = `
      <div class="col-md-4">
        <div class="pc-stat-tile">
          <div class="pc-stat-label">Cerrados analizados</div>
          <div class="pc-stat-val">${res.totalCerrados}</div>
          <div class="small text-muted">${esc(res.periodo.rango)}</div>
        </div>
      </div>
      <div class="col-md-4">
        <div class="pc-stat-tile">
          <div class="pc-stat-label">Matriculados reales</div>
          <div class="pc-stat-val text-success">${res.totalMatriculados}</div>
          <div class="small text-muted">Cierres efectivos del período</div>
        </div>
      </div>
      <div class="col-md-4">
        <div class="pc-stat-tile">
          <div class="pc-stat-label">Conversión global</div>
          <div class="pc-stat-val">${res.totalCerrados > 0 ? `${res.conversionGlobal}%` : '—'}</div>
          <div class="small text-muted">Promedio del período</div>
        </div>
      </div>
    `;

    const tbody = $('consistenciaTablaBody');
    if (res.niveles.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="text-center text-muted small py-4">
            No existen registros cerrados suficientes en este período para calcular tasas por nivel.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = res.niveles
      .map((n) => {
        const pctTexto = n.conversionPct === null ? 'Sin muestra' : `${n.conversionPct}%`;
        const pctAncho = n.conversionPct === null ? 0 : n.conversionPct;
        return `
          <tr>
            <td>${badgeNivelHtml(n.id, n.label)}</td>
            <td class="small text-muted">${esc(n.rango)} pts</td>
            <td class="text-center fw-semibold">${n.total}</td>
            <td class="text-center text-success fw-semibold">${n.matriculados}</td>
            <td class="text-center text-muted">${n.noMatriculados}</td>
            <td>
              <div class="d-flex justify-content-between small mb-1">
                <span class="fw-semibold text-dark">${pctTexto}</span>
              </div>
              <div class="pc-conv-bar">
                <div class="pc-conv-fill fill-${n.id}" style="width: ${pctAncho}%"></div>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderHistorialCambios() {
    const historial = storage.get(KEY_PRIORIDAD_HISTORIAL, []);
    const tbody = $('historialCambiosBody');

    if (!historial.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" class="text-center text-muted small py-4">
            Aún no se han guardado cambios personalizados. Se utilizan los valores iniciales de CEFI (35 / 30 / 20 / 15 · Umbrales 40 / 70).
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = historial
      .map(
        (h) => `
        <tr class="small">
          <td class="text-nowrap text-muted">${esc(fmtFechaHora(h.fecha))}</td>
          <td class="fw-semibold text-dark">${esc(h.usuario)}</td>
          <td>${esc(h.accion)}</td>
          <td>
            <code>${h.config.interacciones} / ${h.config.estado} / ${h.config.tiempoRespuesta} / ${h.config.programa}</code>
          </td>
          <td>
            <code>Media ≥ ${h.config.umbralMedia} · Alta ≥ ${h.config.umbralAlta}</code>
          </td>
        </tr>
      `
      )
      .join('');
  }

  function actualizarTodo() {
    renderBarrasYValidacion();
    renderImpactoEnVivo();
    renderConsistenciaHistorica();
  }

  function guardarHistorial(accionLabel, nuevaConfig) {
    const actor = getActiveUser();
    const historial = storage.get(KEY_PRIORIDAD_HISTORIAL, []);
    historial.unshift({
      id: `PC-${Date.now()}`,
      fecha: new Date().toISOString(),
      usuario: actor.name,
      accion: accionLabel,
      config: { ...nuevaConfig }
    });
    storage.set(KEY_PRIORIDAD_HISTORIAL, historial.slice(0, 25));
  }

  // Eventos de sliders y campos numéricos de pesos
  criteriosContainer.addEventListener('input', (e) => {
    const { pesoRange, pesoNum } = e.target.dataset;
    const key = pesoRange || pesoNum;
    if (!key) {
      return;
    }
    const raw = e.target.value;
    borrador[key] = raw === '' ? NaN : Number(raw);

    if (pesoRange) {
      const numEl = $(`num_${key}`);
      if (numEl) {
        numEl.value = borrador[key];
      }
    } else {
      const rangeEl = $(`range_${key}`);
      if (rangeEl && Number.isFinite(borrador[key])) {
        rangeEl.value = Math.max(0, Math.min(100, borrador[key]));
      }
    }
    actualizarTodo();
  });

  // Eventos de umbrales
  inputUmbralMedia.addEventListener('input', () => {
    borrador.umbralMedia = inputUmbralMedia.value === '' ? NaN : Number(inputUmbralMedia.value);
    actualizarTodo();
  });

  inputUmbralAlta.addEventListener('input', () => {
    borrador.umbralAlta = inputUmbralAlta.value === '' ? NaN : Number(inputUmbralAlta.value);
    actualizarTodo();
  });

  // Presets rápidos
  presetsContainer.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-preset]');
    if (!btn) {
      return;
    }
    const preset = PRESETS_PRIORIDAD.find((p) => p.id === btn.dataset.preset);
    if (!preset) {
      return;
    }
    borrador = { ...preset.config };
    sincronizarInputsDesdeBorrador();
    actualizarTodo();
  });

  // Auto-ajustar a 100
  $('btnAutoAjustar').addEventListener('click', () => {
    borrador = autoAjustarPesosA100(borrador);
    sincronizarInputsDesdeBorrador();
    actualizarTodo();
  });

  // Descartar cambios
  $('btnDescartarCambios').addEventListener('click', () => {
    borrador = { ...configGuardada };
    sincronizarInputsDesdeBorrador();
    actualizarTodo();
  });

  // Restablecer valores iniciales CEFI
  $('btnRestablecerDefault').addEventListener('click', async () => {
    const actor = getActiveUser();
    if (actor.role !== 'administrador') {
      showToast('Solo el rol Administrador puede restablecer esta configuración.', 'danger');
      return;
    }

    const confirmado = await confirmDialog({
      title: 'Restablecer valores CEFI',
      message:
        'Se restaurarán los pesos iniciales (Interacciones 35, Estado 30, SLA 20, Programa 15) y los umbrales (Media 40, Alta 70). ¿Deseas continuar?',
      confirmText: 'Restablecer',
      cancelText: 'Cancelar',
      confirmClass: 'btn-primary'
    });

    if (!confirmado) {
      return;
    }

    configGuardada = { ...PESOS_PRIORIDAD_DEFAULT };
    borrador = { ...PESOS_PRIORIDAD_DEFAULT };
    storage.set(KEY_PRIORIDAD_CONFIG, configGuardada);
    guardarHistorial('Restablecimiento a valores iniciales CEFI', configGuardada);
    registrarAuditoria(
      'Priorización',
      'restablecer_pesos_umbrales',
      'Restablecidos pesos (35/30/20/15) y umbrales (Media 40 / Alta 70) por defecto'
    );
    sincronizarInputsDesdeBorrador();
    actualizarTodo();
    renderHistorialCambios();
    showToast('Valores iniciales de CEFI restaurados y aplicados a Smart Closer.', 'success');
  });

  // Guardar configuración
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const actor = getActiveUser();
    if (actor.role !== 'administrador') {
      showToast('Solo el rol Administrador puede guardar pesos y umbrales.', 'danger');
      return;
    }

    const validacion = validarConfiguracionPrioridad(borrador);
    if (!validacion.valido) {
      renderBarrasYValidacion();
      showToast('Corrige los errores de pesos o umbrales antes de guardar.', 'danger');
      return;
    }

    configGuardada = {
      interacciones: Number(borrador.interacciones),
      estado: Number(borrador.estado),
      tiempoRespuesta: Number(borrador.tiempoRespuesta),
      programa: Number(borrador.programa),
      umbralMedia: Number(borrador.umbralMedia),
      umbralAlta: Number(borrador.umbralAlta)
    };
    borrador = { ...configGuardada };

    storage.set(KEY_PRIORIDAD_CONFIG, configGuardada);
    guardarHistorial('Actualización de pesos y umbrales', configGuardada);
    registrarAuditoria(
      'Priorización',
      'actualizar_pesos_umbrales',
      `Pesos: Int=${configGuardada.interacciones}, Est=${configGuardada.estado}, SLA=${configGuardada.tiempoRespuesta}, Prog=${configGuardada.programa} | Umbrales: Media>=${configGuardada.umbralMedia}, Alta>=${configGuardada.umbralAlta}`
    );

    actualizarTodo();
    renderHistorialCambios();
    showToast(
      'Configuración guardada. Smart Closer ya utiliza los nuevos pesos y umbrales.',
      'success'
    );
  });

  // Controles de pestaña Consistencia Histórica
  selectPeriodo.addEventListener('change', renderConsistenciaHistorica);
  selectModo.addEventListener('change', renderConsistenciaHistorica);

  // Inicialización
  montarCriterios();
  montarPresets();
  montarPeriodos();
  sincronizarInputsDesdeBorrador();
  actualizarTodo();
  renderHistorialCambios();
});
