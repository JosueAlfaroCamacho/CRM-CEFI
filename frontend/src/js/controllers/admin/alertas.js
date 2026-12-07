// M04 — Panel de Alertas y Notificaciones de Seguimiento (HU-04-01 a HU-04-06)
// Responsable: Kevin Salas · Rama: feat/panel-alertas

import { getActiveUser, hasAccess } from '../../core/roles.js';
import { showToast } from '../../views/feedback/toast.js';
import { AlertasRepository, TIPOS, PRIORIDADES, describirSituacion } from '../../models/admin/alertas-repository.js';

const esc = (s = '') => {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
};

const fechaHora = (iso) =>
  new Date(iso).toLocaleString('es-CR', { dateStyle: 'short', timeStyle: 'short' });

// Roles que pueden marcar alertas como atendidas (HU-04-04)
const ROLES_ATIENDEN = 'asesor,administrativo';

document.addEventListener('DOMContentLoaded', () => {
  const tbody = document.getElementById('alertasTbody');
  if (!tbody) return;

  const repo = new AlertasRepository();
  const buscar = document.getElementById('alertaBuscar');
  const filtroTipo = document.getElementById('filtroTipo');
  const filtroEstado = document.getElementById('filtroEstadoAlerta');

  const atenderModalEl = document.getElementById('atenderModal');
  const atenderModal = new window.bootstrap.Modal(atenderModalEl);
  const atenderForm = document.getElementById('atenderForm');

  const reglaModalEl = document.getElementById('reglaModal');
  const reglaModal = new window.bootstrap.Modal(reglaModalEl);

  filtroTipo.innerHTML = `<option value="">Todos los tipos</option>${Object.entries(TIPOS)
    .map(([id, t]) => `<option value="${id}">${t.label}</option>`)
    .join('')}`;

  function renderKpis(lista) {
    const pendientes = lista.filter((a) => a.estado === 'pendiente');
    document.getElementById('kpiPendientes').textContent = pendientes.length;
    document.getElementById('kpiUrgentes').textContent = pendientes.filter(
      (a) => a.prioridad === 'alta'
    ).length;
    document.getElementById('kpiAtendidas').textContent = lista.length - pendientes.length;
  }

  function render() {
    const todas = repo.listar();
    renderKpis(todas);

    const puedeAtender = hasAccess(ROLES_ATIENDEN);
    const q = buscar.value.trim().toLowerCase();
    const tipo = filtroTipo.value;
    const estado = filtroEstado.value;

    const filas = todas
      .filter((a) => !estado || a.estado === estado)
      .filter((a) => !tipo || a.tipo === tipo)
      .filter(
        (a) => !q || a.sujeto.toLowerCase().includes(q) || a.detalle.toLowerCase().includes(q)
      )
      .map((a) => {
        const t = TIPOS[a.tipo];
        const p = PRIORIDADES[a.prioridad];
        const atendida = a.estado === 'atendida';
        const accion = atendida
          ? `<div class="small text-muted">Atendida por ${esc(a.atendidaPor)}<br>${fechaHora(a.atendidaEn)}</div>`
          : puedeAtender
            ? `<button class="btn btn-sm btn-success" data-accion="atender" data-id="${a.id}"><i class="fas fa-check me-1"></i>Atender</button>`
            : '<span class="small text-muted">Solo consulta</span>';

        return `
        <tr class="${atendida ? 'table-light text-muted' : ''}">
          <td><span class="badge ${atendida ? 'bg-light text-dark' : p.badge}">${atendida ? 'Atendida' : p.label}</span></td>
          <td>
            <div class="fw-semibold"><i class="fas ${t.icon} me-2 text-primary"></i>${esc(a.sujeto)}</div>
            <div class="small text-muted">${esc(a.detalle)}</div>
            <div class="small ${atendida ? '' : 'text-danger'}">${esc(describirSituacion(a))}</div>
            ${a.nota ? `<div class="small fst-italic mt-1">Nota: ${esc(a.nota)}</div>` : ''}
          </td>
          <td>${esc(t.label)}</td>
          <td class="small">${fechaHora(a.generadaEn)}</td>
          <td class="text-nowrap">
            <button class="btn btn-sm btn-outline-primary" data-accion="regla" data-id="${a.id}" title="Ver regla de origen">
              <i class="fas fa-circle-info me-1"></i>${esc(a.regla.id)}
            </button>
          </td>
          <td class="text-end">${accion}</td>
        </tr>`;
      });

    tbody.innerHTML =
      filas.join('') ||
      '<tr><td colspan="6" class="text-center text-muted py-4">No hay alertas para este filtro</td></tr>';
  }

  // ---------- Acciones de la tabla ----------
  tbody.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-accion]');
    if (!btn) return;
    const alerta = repo.obtener(btn.dataset.id);
    if (!alerta) return;

    if (btn.dataset.accion === 'atender') {
      atenderForm.reset();
      atenderForm.elements.id.value = alerta.id;
      document.getElementById('atenderResumen').textContent =
        `${alerta.sujeto} · ${alerta.detalle}`;
      atenderModal.show();
      return;
    }

    // HU-04-03: regla de origen en solo lectura, con el plazo vigente al generarse
    document.getElementById('reglaNombre').textContent = alerta.regla.nombre;
    document.getElementById('reglaId').textContent = alerta.regla.id;
    document.getElementById('reglaPlazo').textContent = `${alerta.regla.plazoHoras} horas`;
    document.getElementById('reglaGenerada').textContent = fechaHora(alerta.generadaEn);
    reglaModal.show();
  });

  atenderForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const res = repo.marcarAtendida(
      atenderForm.elements.id.value,
      getActiveUser().name,
      atenderForm.elements.nota.value
    );
    if (!res.ok) {
      showToast(res.error, 'warning');
      return;
    }
    atenderModal.hide();
    showToast('Alerta marcada como atendida', 'success');
    render();
  });

  document.getElementById('btnRestablecer').addEventListener('click', () => {
    repo.restablecer();
    showToast('Datos de prueba restablecidos', 'info');
    render();
  });

  [buscar, filtroTipo, filtroEstado].forEach((el) => el.addEventListener('input', render));

  // Al cambiar el rol de prueba se vuelven a mostrar/ocultar los botones
  const switcher = document.getElementById('roleSwitcher');
  if (switcher) switcher.addEventListener('change', render);

  render();
});
