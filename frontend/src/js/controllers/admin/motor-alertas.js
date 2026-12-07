// M11 + M18 — Motor de Alertas configurable y proceso en segundo plano
// Responsable: Kevin Salas · Rama: feat/motor-alertas

import { showToast } from '../../views/feedback/toast.js';
import { confirmDialog } from '../../views/dialogs/confirm-dialog.js';
import { MAX_HORAS_SEGUIMIENTO } from '../../core/constants.js';
import { FRECUENCIAS, MotorRepository, frecuenciaLabel, peorCaso } from '../../models/admin/motor-repository.js';

const esc = (s = '') => {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
};

const fechaHora = (iso) =>
  new Date(iso).toLocaleString('es-CR', { dateStyle: 'short', timeStyle: 'short' });

const ESTADO_EJECUCION = {
  exitosa: { label: 'Exitosa', badge: 'bg-success' },
  fallida: { label: 'Fallida', badge: 'bg-danger' },
  reintentada: { label: 'Reintentada', badge: 'bg-secondary' }
};

const ESTADO_CORREO = {
  enviado: { label: 'Enviado', badge: 'bg-success' },
  pendiente: { label: 'Pendiente', badge: 'bg-warning text-dark' },
  fallido: { label: 'Fallido', badge: 'bg-danger' }
};

document.addEventListener('DOMContentLoaded', () => {
  const reglasTbody = document.getElementById('reglasTbody');
  if (!reglasTbody) return;

  const repo = new MotorRepository();

  const plazoModal = new window.bootstrap.Modal(document.getElementById('plazoModal'));
  const plazoForm = document.getElementById('plazoForm');
  const plazoError = document.getElementById('plazoError');
  const plazoHint = document.getElementById('plazoHint');

  const frecuenciaSelect = document.getElementById('frecuenciaSelect');
  const frecuenciaAviso = document.getElementById('frecuenciaAviso');
  const btnGuardarFrecuencia = document.getElementById('btnGuardarFrecuencia');

  frecuenciaSelect.innerHTML = FRECUENCIAS.map(
    (f) => `<option value="${f.min}">${f.label}</option>`
  ).join('');

  // ---------- KPIs ----------
  function renderKpis() {
    const reglas = repo.listarReglas();
    const ejecuciones = repo.listarEjecuciones();
    const ultima = ejecuciones[0];
    document.getElementById('kpiReglas').textContent =
      `${reglas.filter((r) => r.activa).length} / ${reglas.length}`;
    document.getElementById('kpiFrecuencia').textContent = frecuenciaLabel(
      repo.obtenerConfig().frecuenciaMin
    );
    document.getElementById('kpiUltima').textContent = ultima
      ? ESTADO_EJECUCION[ultima.estado].label
      : 'Sin datos';
    document.getElementById('kpiCorreosFallidos').textContent = repo
      .listarCorreos()
      .filter((c) => c.estado === 'fallido').length;
  }

  // ---------- Reglas ----------
  function renderReglas() {
    reglasTbody.innerHTML = repo
      .listarReglas()
      .map(
        (r) => `
        <tr class="${r.activa ? '' : 'table-light text-muted'}">
          <td><span class="badge bg-cefi-navy">${esc(r.id)}</span></td>
          <td>
            <div class="fw-semibold">${esc(r.nombre)}</div>
            <div class="small text-muted">${esc(r.descripcion)}</div>
          </td>
          <td class="fw-semibold">${r.plazoHoras} h</td>
          <td class="small">Máx. ${r.maxHoras} h${r.protegida ? ' <i class="fas fa-lock ms-1 text-muted" title="Regla protegida: no se puede desactivar"></i>' : ''}</td>
          <td>
            <div class="form-check form-switch">
              <input class="form-check-input" type="checkbox" role="switch" data-accion="toggle" data-id="${r.id}" ${r.activa ? 'checked' : ''} aria-label="Activar regla ${esc(r.id)}">
            </div>
          </td>
          <td class="text-end">
            <button class="btn btn-sm btn-outline-primary" data-accion="plazo" data-id="${r.id}">
              <i class="fas fa-pen me-1"></i>Editar plazo
            </button>
          </td>
        </tr>`
      )
      .join('');
  }

  reglasTbody.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-accion="plazo"]');
    if (!btn) return;
    const regla = repo.listarReglas().find((r) => r.id === btn.dataset.id);
    plazoForm.elements.id.value = regla.id;
    plazoForm.elements.plazo.value = regla.plazoHoras;
    plazoForm.elements.plazo.max = regla.maxHoras;
    document.getElementById('plazoReglaNombre').textContent = `${regla.id} · ${regla.nombre}`;
    plazoError.classList.add('d-none');
    actualizarHintPlazo();
    plazoModal.show();
  });

  reglasTbody.addEventListener('change', async (e) => {
    const sw = e.target.closest('input[data-accion="toggle"]');
    if (!sw) return;
    const activa = sw.checked;
    const regla = repo.listarReglas().find((r) => r.id === sw.dataset.id);

    if (!activa) {
      const ok = await confirmDialog({
        title: 'Desactivar regla',
        message: `¿Desactivar la regla <strong>${esc(regla.nombre)}</strong>? Dejarán de generarse sus alertas.`,
        confirmText: 'Desactivar',
        confirmClass: 'btn-danger'
      });
      if (!ok) {
        renderReglas();
        return;
      }
    }

    const res = repo.cambiarActiva(regla.id, activa);
    if (!res.ok) showToast(res.error, 'warning');
    else showToast(`Regla ${activa ? 'activada' : 'desactivada'}`, 'success');
    renderTodo();
  });

  function actualizarHintPlazo() {
    const reglas = repo.listarReglas();
    const regla = reglas.find((r) => r.id === plazoForm.elements.id.value);
    const valor = Number(plazoForm.elements.plazo.value);
    const frec = repo.obtenerConfig().frecuenciaMin;
    if (regla?.protegida && Number.isFinite(valor)) {
      plazoHint.textContent = `Peor caso de detección: ${valor} h + ${frec / 60} h de ejecución = ${peorCaso(valor, frec)} h (límite ${MAX_HORAS_SEGUIMIENTO} h).`;
    } else {
      plazoHint.textContent = `Valor entre 1 y ${regla?.maxHoras ?? ''} horas.`;
    }
  }

  plazoForm.elements.plazo.addEventListener('input', actualizarHintPlazo);

  plazoForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const res = repo.actualizarPlazo(
      plazoForm.elements.id.value,
      Number(plazoForm.elements.plazo.value)
    );
    if (!res.ok) {
      plazoError.textContent = res.error;
      plazoError.classList.remove('d-none');
      return;
    }
    plazoModal.hide();
    showToast('Plazo actualizado y registrado en el historial', 'success');
    renderTodo();
  });

  // ---------- Proceso en segundo plano ----------
  function actualizarAvisoFrecuencia() {
    const min = Number(frecuenciaSelect.value);
    const error = repo.validarFrecuencia(min);
    frecuenciaAviso.className = `alert small mb-0 ${error ? 'alert-danger' : 'alert-success'}`;
    const r01 = repo.listarReglas().find((r) => r.protegida);
    frecuenciaAviso.textContent =
      error ??
      `Compatible: plazo de prospectos ${r01.plazoHoras} h + ejecución cada ${min / 60} h = ${peorCaso(r01.plazoHoras, min)} h (límite ${MAX_HORAS_SEGUIMIENTO} h).`;
    btnGuardarFrecuencia.disabled = Boolean(error);
  }

  function renderEjecuciones() {
    const tbody = document.getElementById('ejecucionesTbody');
    tbody.innerHTML = repo
      .listarEjecuciones()
      .map((x) => {
        const est = ESTADO_EJECUCION[x.estado];
        const reintento =
          x.estado === 'fallida'
            ? `<button class="btn btn-sm btn-outline-warning" data-accion="reintentar" data-id="${x.id}"><i class="fas fa-rotate-right me-1"></i>Reintentar</button>`
            : '';
        return `
        <tr>
          <td>${esc(x.id)}</td>
          <td class="small">${fechaHora(x.fecha)}</td>
          <td class="small">${esc(x.origen)}${x.reintentoDe ? ` de ${esc(x.reintentoDe)}` : ''}</td>
          <td>${x.alertasGeneradas}</td>
          <td class="small">${(x.duracionMs / 1000).toFixed(1)} s</td>
          <td>${x.intento}</td>
          <td>
            <span class="badge ${est.badge}">${est.label}</span>
            ${x.error ? `<div class="small text-danger">${esc(x.error)}</div>` : ''}
          </td>
          <td class="text-end">${reintento}</td>
        </tr>`;
      })
      .join('');
  }

  document.getElementById('ejecucionesTbody').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-accion="reintentar"]');
    if (!btn) return;
    const res = repo.reintentar(btn.dataset.id);
    if (!res.ok) showToast(res.error, 'warning');
    else showToast('Reintento ejecutado correctamente', 'success');
    renderTodo();
  });

  document.getElementById('btnEjecutarAhora').addEventListener('click', () => {
    const res = repo.ejecutarAhora();
    if (!res.ok) showToast(res.error, 'warning');
    else
      showToast(
        `Ejecución manual: ${res.ejecucion.alertasGeneradas} alerta(s) generada(s)`,
        'success'
      );
    renderTodo();
  });

  frecuenciaSelect.addEventListener('input', actualizarAvisoFrecuencia);

  btnGuardarFrecuencia.addEventListener('click', () => {
    const res = repo.guardarFrecuencia(Number(frecuenciaSelect.value));
    if (!res.ok) {
      showToast(res.error, 'warning');
      return;
    }
    showToast('Frecuencia actualizada y registrada en el historial', 'success');
    renderTodo();
  });

  // ---------- Correos ----------
  function renderCorreos() {
    const tbody = document.getElementById('correosTbody');
    tbody.innerHTML = repo
      .listarCorreos()
      .map((c) => {
        const est = ESTADO_CORREO[c.estado];
        const accion =
          c.estado === 'fallido'
            ? `<button class="btn btn-sm btn-outline-primary" data-accion="reenviar" data-id="${c.id}"><i class="fas fa-paper-plane me-1"></i>Reenviar</button>`
            : '';
        return `
        <tr>
          <td class="small">${fechaHora(c.fecha)}</td>
          <td>${esc(c.destinatario)}</td>
          <td>${esc(c.asunto)}</td>
          <td>
            <span class="badge ${est.badge}">${est.label}</span>
            ${c.error ? `<div class="small text-danger">${esc(c.error)}</div>` : ''}
          </td>
          <td>${c.intentos}</td>
          <td class="text-end">${accion}</td>
        </tr>`;
      })
      .join('');
  }

  document.getElementById('correosTbody').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-accion="reenviar"]');
    if (!btn) return;
    const res = repo.reenviarCorreo(btn.dataset.id);
    if (!res.ok) showToast(res.error, 'warning');
    else showToast('Correo reenviado', 'success');
    renderTodo();
  });

  // ---------- Historial ----------
  function renderHistorial() {
    const tbody = document.getElementById('historialTbody');
    const lista = repo.listarHistorial();
    tbody.innerHTML =
      lista
        .map(
          (h) => `
        <tr>
          <td class="small">${fechaHora(h.fecha)}</td>
          <td>${esc(h.usuario)}</td>
          <td>${esc(h.regla)}</td>
          <td>${esc(h.campo)}</td>
          <td>${esc(h.antes)} <i class="fas fa-arrow-right mx-1 text-muted"></i> <strong>${esc(h.despues)}</strong></td>
        </tr>`
        )
        .join('') ||
      '<tr><td colspan="5" class="text-center text-muted py-4">Aún no hay cambios registrados</td></tr>';
  }

  function renderTodo() {
    frecuenciaSelect.value = String(repo.obtenerConfig().frecuenciaMin);
    renderKpis();
    renderReglas();
    renderEjecuciones();
    renderCorreos();
    renderHistorial();
    actualizarAvisoFrecuencia();
  }

  document.getElementById('btnRestablecerMotor').addEventListener('click', () => {
    repo.restablecer();
    showToast('Datos de prueba restablecidos', 'info');
    renderTodo();
  });

  renderTodo();
});
