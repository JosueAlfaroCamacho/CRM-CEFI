import { PROGRAMAS_CEFI, ESTADOS_ACADEMICOS, ESTADOS_PROFORMA_IMAS } from '@core/constants.js';
import { storage } from '@core/storage.js';
import { getActiveRole } from '@core/roles.js';
import { showToast } from '../../views/feedback/toast.js';
import { confirmDialog } from '../../views/dialogs/confirm-dialog.js';

const GRUPOS = {
  'G-PRE-01': 'Preescolar - Grupo 1',
  'G-DEN-01': 'Asistente Dental - Grupo 1',
  'G-VET-01': 'Veterinaria - Grupo 1'
};
const ESTUDIANTES_DEMO = [
  { id: 'M1', nombre: 'Ana Mora Vargas', programa: 'preescolar', grupoId: 'G-PRE-01', fechaMatricula: '2026-02-10', estadoAcademico: 'activo', matriculado: true, esIMAS: true },
  { id: 'M2', nombre: 'Luis Rojas Soto', programa: 'preescolar', grupoId: 'G-PRE-01', fechaMatricula: '2026-02-12', estadoAcademico: 'desertado', matriculado: true, esIMAS: false },
  { id: 'M3', nombre: 'Karla Jiménez Cruz', programa: 'asistente-dental', grupoId: 'G-DEN-01', fechaMatricula: '2026-03-01', estadoAcademico: 'congelado', matriculado: true, esIMAS: true },
  { id: 'M4', nombre: 'Sofía Araya Núñez', programa: 'asistente-dental', grupoId: 'G-DEN-01', fechaMatricula: '2026-03-05', estadoAcademico: 'reincorporado', matriculado: true, esIMAS: true },
  { id: 'P1', nombre: 'Pedro Salas Mora (solo prospecto)', programa: 'veterinaria', grupoId: null, fechaMatricula: null, estadoAcademico: null, matriculado: false, esIMAS: false }
];

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nombrePrograma = (id) => PROGRAMAS_CEFI.find((p) => p.id === id)?.nombre ?? id;
const estadoAcad = (id) => ESTADOS_ACADEMICOS.find((e) => e.id === id);
const puedeGestionar = () => getActiveRole() === 'administrativo';
const SIN_AUTORIZACION = 'No cuenta con autorización para modificar beneficiarios';

let estudiantes = storage.get('estudiantes_imas', null) ?? ESTUDIANTES_DEMO;
const guardar = () => storage.set('estudiantes_imas', estudiantes);

// HU-08-02: el vínculo se lee siempre de la clave de Proformas (única fuente, HU-03-03)
const proformaDe = (est) => storage.get('proformas_imas', []).find((p) => p.matriculaId === est.id) ?? null;
const etiquetaProforma = (p) => {
  const e = ESTADOS_PROFORMA_IMAS.find((x) => x.id === p.estado);
  return `${esc(p.id)} <span class="badge ${e.badge}">${e.label}</span>`;
};

const modalExpediente = new window.bootstrap.Modal($('modalExpediente'));
let expedienteActual = null;

function render() {
  const beneficiarios = estudiantes.filter((e) => e.matriculado && e.esIMAS);
  const filtro = $('filtroEstado').value;
  const lista = beneficiarios.filter((e) => !filtro || e.estadoAcademico === filtro); // HU-08-03 #3: solo beneficiarios

  // HU-08-04 #2: total por estado
  $('resumenEstados').innerHTML = ESTADOS_ACADEMICOS.map((s) => `
    <div class="col-6 col-md-3"><div class="card h-100"><div class="card-body py-3">
      <span class="badge ${s.badge}">${s.label}</span>
      <div class="fs-3 fw-bold">${beneficiarios.filter((e) => e.estadoAcademico === s.id).length}</div>
    </div></div></div>`).join('');

  const gestiona = puedeGestionar();
  $('tbodyBeneficiarios').innerHTML = lista.map((e) => {
    const p = proformaDe(e);
    return `<tr>
      <td>${esc(e.nombre)}</td><td>${esc(nombrePrograma(e.programa))}</td><td>${esc(GRUPOS[e.grupoId])}</td>
      <td><span class="badge ${estadoAcad(e.estadoAcademico).badge}">${estadoAcad(e.estadoAcademico).label}</span></td>
      <td>${p ? etiquetaProforma(p) : '<span class="text-muted">Sin proforma asociada</span>'}</td>
      <td class="text-end">
        <button class="btn btn-sm btn-outline-primary" data-accion="expediente" data-id="${e.id}">Expediente</button>
        ${gestiona ? `<button class="btn btn-sm btn-outline-danger" data-accion="retirar" data-id="${e.id}">Retirar</button>` : ''}
      </td></tr>`;
  }).join('');

  const vacio = $('mensajeVacio');
  vacio.classList.toggle('d-none', lista.length > 0);
  vacio.textContent = beneficiarios.length
    ? 'No hay beneficiarios IMAS con el estado seleccionado'
    : 'No hay beneficiarios IMAS registrados';
}

function identificar() {
  if (!puedeGestionar()) return showToast(SIN_AUTORIZACION, 'warning');
  const est = estudiantes.find((e) => e.id === $('selEstudiante').value);
  if (!est) return showToast('Seleccione un estudiante', 'warning');
  if (!est.matriculado) return showToast('Solo se puede identificar como beneficiario IMAS a un estudiante matriculado', 'warning');
  if (est.esIMAS) return showToast('El estudiante ya está identificado como beneficiario IMAS', 'info');
  est.esIMAS = true; // misma ficha del estudiante, sin duplicar; no requiere proforma
  guardar(); render();
  showToast(`${est.nombre} fue identificado como beneficiario IMAS`, 'success');
}

async function retirar(est) {
  if (!puedeGestionar()) return showToast(SIN_AUTORIZACION, 'warning');
  if (!est) return showToast('Seleccione un estudiante', 'warning');
  if (!est.esIMAS) return showToast('El estudiante no está identificado como beneficiario IMAS', 'info');
  if (proformaDe(est)) {
    return showToast('No se puede retirar la identificación: tiene una proforma asociada. Desvincúlela primero desde Gestión de Proformas IMAS (HU-03-03)', 'warning', 8000);
  }
  const ok = await confirmDialog({
    title: 'Retirar identificación', message: `¿Retirar la identificación de beneficiario IMAS de ${est.nombre}? El resto de su registro se conserva.`,
    confirmText: 'Sí, retirar', cancelText: 'Volver', confirmClass: 'btn-danger'
  });
  if (!ok) return;
  est.esIMAS = false;
  guardar(); render();
  showToast('Identificación retirada', 'success');
}

function abrirExpediente(est) {
  expedienteActual = est;
  const p = proformaDe(est);
  $('expedienteTitulo').textContent = `Expediente — ${est.nombre}`;
  $('expedienteCuerpo').innerHTML = `
    <h6 class="text-cefi-navy">Información académica</h6>
    <dl class="row mb-3">
      <dt class="col-5">Programa</dt><dd class="col-7">${esc(nombrePrograma(est.programa))}</dd>
      <dt class="col-5">Grupo</dt><dd class="col-7">${esc(GRUPOS[est.grupoId])}</dd>
      <dt class="col-5">Fecha de matrícula</dt><dd class="col-7">${esc(est.fechaMatricula)}</dd>
      <dt class="col-5">Estado actual</dt>
      <dd class="col-7"><span class="badge ${estadoAcad(est.estadoAcademico).badge}">${estadoAcad(est.estadoAcademico).label}</span></dd>
    </dl>
    <h6 class="text-cefi-navy">Proforma asociada</h6>
    ${p ? `<p class="mb-0">${etiquetaProforma(p)}</p>`
        : '<p class="mb-0 text-muted">Sin proforma asociada. El vínculo se registra desde Gestión de Proformas IMAS.</p>'}`;
  modalExpediente.show();
}

$('btnAsociar').addEventListener('click', () => {
  $('expedienteCuerpo').insertAdjacentHTML('beforeend',
    `<div class="alert alert-info small mt-3 mb-0">El vínculo con la proforma no se puede crear ni modificar aquí.
     Hágalo desde <a href="/pages/imas/proformas.html">Gestión de Proformas IMAS</a> (HU-03-03).</div>`);
  $('btnAsociar').disabled = true;
});
$('modalExpediente').addEventListener('hidden.bs.modal', () => { $('btnAsociar').disabled = false; });

// Eventos
$('tbodyBeneficiarios').addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-accion]');
  if (!btn) return;
  const est = estudiantes.find((x) => x.id === btn.dataset.id);
  if (btn.dataset.accion === 'expediente') abrirExpediente(est);
  if (btn.dataset.accion === 'retirar') retirar(est);
});
$('btnIdentificar').addEventListener('click', identificar);
$('btnRetirar').addEventListener('click', () => retirar(estudiantes.find((e) => e.id === $('selEstudiante').value)));
$('filtroEstado').addEventListener('change', render);

document.getElementById('roleSwitcher')?.addEventListener('change', () => setTimeout(render, 0));

window.addEventListener('storage', render);
window.addEventListener('focus', render);

$('selEstudiante').innerHTML = '<option value="">Seleccione...</option>' +
  estudiantes.map((e) => `<option value="${e.id}">${esc(e.nombre)}</option>`).join('');
$('filtroEstado').innerHTML = '<option value="">Todos los estados</option>' +
  ESTADOS_ACADEMICOS.map((s) => `<option value="${s.id}">${s.label}</option>`).join('');
render();