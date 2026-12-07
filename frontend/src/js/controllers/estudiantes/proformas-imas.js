import { PROGRAMAS_CEFI, ESTADOS_PROFORMA_IMAS } from '@core/constants.js';
import { storage } from '@core/storage.js';
import { getActiveRole } from '@core/roles.js';
import { showToast } from '../../views/feedback/toast.js';
import { confirmDialog } from '../../views/dialogs/confirm-dialog.js';


const BENEFICIARIOS = [
  { id: 'B1', nombre: 'Ana Mora Vargas' },
  { id: 'B2', nombre: 'Karla Jiménez Cruz' },
  { id: 'B3', nombre: 'Sofía Araya Núñez' }
];
const GRUPOS = [
  { id: 'G-PRE-01', nombre: 'Preescolar - Grupo 1' },
  { id: 'G-DEN-01', nombre: 'Asistente Dental - Grupo 1' }
];
const MATRICULAS = [
  { id: 'M1', estudiante: 'Ana Mora Vargas', esIMAS: true },
  { id: 'M2', estudiante: 'Luis Rojas Soto', esIMAS: false },
  { id: 'M3', estudiante: 'Karla Jiménez Cruz', esIMAS: true },
  { id: 'M4', estudiante: 'Sofía Araya Núñez', esIMAS: true }
];

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nombrePrograma = (id) => PROGRAMAS_CEFI.find((p) => p.id === id)?.nombre ?? id;
const estadoInfo = (id) => ESTADOS_PROFORMA_IMAS.find((e) => e.id === id);
const matricula = (id) => MATRICULAS.find((m) => m.id === id);
const puedeGestionar = () => getActiveRole() === 'administrativo';
const colones = (n) => `₡${Number(n).toLocaleString('es-CR')}`;
const destinatario = (p) => (p.tipo === 'grupal'
  ? `Grupo: ${GRUPOS.find((g) => g.id === p.destinoId)?.nombre ?? p.destinoId}`
  : BENEFICIARIOS.find((b) => b.id === p.destinoId)?.nombre ?? p.destinoId);

let proformas = storage.get('proformas_imas', []);
const guardar = () => storage.set('proformas_imas', proformas);

const modalProforma = new window.bootstrap.Modal($('modalProforma'));
const modalEstado = new window.bootstrap.Modal($('modalEstado'));
const modalVinculo = new window.bootstrap.Modal($('modalVinculo'));

const opciones = (lista, texto) => `<option value="">${texto}</option>` + lista.map((i) => `<option value="${i.id}">${esc(i.nombre ?? i.label)}</option>`).join('');

function filtradas() {
  const estado = $('filtroEstado').value;
  const prog = $('filtroPrograma').value;
  const desde = $('filtroDesde').value;
  const hasta = $('filtroHasta').value;
  return proformas.filter((p) => (!estado || p.estado === estado) && (!prog || p.programa === prog)
    && (!desde || p.fechaEntrega >= desde) && (!hasta || p.fechaEntrega <= hasta));
}

function renderIndicador() {
  const convertidas = proformas.filter((p) => p.matriculaId).length;
  $('kpiEntregadas').textContent = proformas.length;
  $('kpiConvertidas').textContent = convertidas;
  $('kpiNota').textContent = !proformas.length ? 'No hay registros'
    : !convertidas ? 'Aún no hay proformas convertidas en matrícula' : '';
}

function render() {
  const lista = filtradas();
  const gestiona = puedeGestionar();
  $('btnNuevaProforma').classList.toggle('d-none', !gestiona);
  $('tbodyProformas').innerHTML = lista.map((p) => {
    const est = estadoInfo(p.estado);
    return `<tr>
      <td>${esc(p.id)}</td><td>${esc(nombrePrograma(p.programa))}</td><td>${colones(p.monto)}</td>
      <td>${esc(p.fechaEntrega)}</td><td>${esc(destinatario(p))}</td><td>${esc(p.plazoRespuesta) || '—'}</td>
      <td><span class="badge ${est.badge}">${est.label}</span></td>
      <td>${p.matriculaId ? esc(matricula(p.matriculaId)?.estudiante) : '—'}</td>
      <td class="text-end">${gestiona ? `
        <button class="btn btn-sm btn-outline-secondary" data-accion="estado" data-id="${p.id}">Estado</button>
        ${p.matriculaId
          ? `<button class="btn btn-sm btn-outline-danger" data-accion="desvincular" data-id="${p.id}">Desvincular</button>`
          : `<button class="btn btn-sm btn-outline-primary" data-accion="vincular" data-id="${p.id}">Vincular</button>`}`
        : '<span class="text-muted small">Solo consulta</span>'}</td></tr>`;
  }).join('');
  $('cantidadFiltradas').textContent = lista.length ? `${lista.length} proforma(s)` : '';
  const vacio = $('mensajeVacio');
  vacio.classList.toggle('d-none', lista.length > 0);
  vacio.textContent = proformas.length ? 'No hay proformas para los filtros seleccionados' : 'No hay proformas registradas';
  renderIndicador();
}

function cambiarTipo() {
  const grupal = $('pTipo').value === 'grupal';
  $('grupoBeneficiario').classList.toggle('d-none', grupal);
  $('grupoGrupal').classList.toggle('d-none', !grupal);
}
function abrirNueva() {
  $('formProforma').reset();
  $('errorProforma').classList.add('d-none');
  cambiarTipo();
  modalProforma.show();
}
$('formProforma').addEventListener('submit', (e) => {
  e.preventDefault();
  const tipo = $('pTipo').value;
  const d = {
    programa: $('pPrograma').value, monto: $('pMonto').value, fechaEntrega: $('pFecha').value,
    destinoId: tipo === 'grupal' ? $('pGrupo').value : $('pBeneficiario').value
  };
  const falta = [];
  if (!d.programa) falta.push('programa');
  if (!d.monto || Number(d.monto) <= 0) falta.push('monto');
  if (!d.fechaEntrega) falta.push('fecha de entrega');
  if (!d.destinoId) falta.push(tipo === 'grupal' ? 'grupo' : 'beneficiario');
  const error = $('errorProforma');
  if (falta.length) {
    error.textContent = `Datos obligatorios faltantes: ${falta.join(', ')}.`;
    return error.classList.remove('d-none');
  }
  proformas.push({
    id: `P-${String(proformas.length + 1).padStart(3, '0')}`, tipo, ...d, monto: Number(d.monto),
    plazoRespuesta: $('pPlazo').value, estado: 'entregada', matriculaId: null // el plazo alimenta HU-04-02
  });
  guardar(); modalProforma.hide(); render();
  showToast('Proforma registrada con estado entregada', 'success');
});

function abrirEstado(p) {
  if (p.matriculaId) return showToast('La proforma está vinculada a una matrícula. Desvincúlela antes de cambiar su estado', 'warning');
  $('estadoProformaId').value = p.id;
  $('modalEstadoTitulo').textContent = `Actualizar estado — ${p.id}`;
  $('estadoNuevo').innerHTML = ESTADOS_PROFORMA_IMAS.filter((s) => s.id !== 'matriculada')
    .map((s) => `<option value="${s.id}" ${s.id === p.estado ? 'selected' : ''}>${s.label}</option>`).join('');
  modalEstado.show();
}
$('formEstado').addEventListener('submit', (e) => {
  e.preventDefault();
  proformas.find((p) => p.id === $('estadoProformaId').value).estado = $('estadoNuevo').value;
  guardar(); modalEstado.hide(); render();
  showToast('Estado actualizado correctamente', 'success');
});


function abrirVinculo(p) {
  if (p.estado !== 'aprobada') return showToast('Solo se pueden vincular proformas aprobadas', 'warning');
  $('vinculoProformaId').value = p.id;
  $('modalVinculoTitulo').textContent = `Vincular ${p.id} con matrícula`;
  $('vinculoMatricula').innerHTML = opciones(MATRICULAS.map((m) => ({ id: m.id, nombre: m.estudiante })), 'Seleccione...');
  $('errorVinculo').classList.add('d-none');
  modalVinculo.show();
}
$('formVinculo').addEventListener('submit', (e) => {
  e.preventDefault();
  const p = proformas.find((x) => x.id === $('vinculoProformaId').value);
  const error = $('errorVinculo');
  const mostrar = (m) => { error.textContent = m; error.classList.remove('d-none'); };
  const m = matricula($('vinculoMatricula').value);
  if (p.matriculaId) return mostrar('La proforma ya tiene una matrícula vinculada. Primero debe desvincularse');
  if (!m) return mostrar('Seleccione la matrícula del beneficiario');
  if (!m.esIMAS) return mostrar('Identifique al estudiante como beneficiario IMAS antes de vincular');
  const otra = proformas.find((x) => x.matriculaId === m.id);
  if (otra) return mostrar(`La matrícula ya está vinculada a la proforma ${otra.id}`);
  p.matriculaId = m.id;
  if (p.tipo === 'individual') p.estado = 'matriculada'; // en grupales se conserva "aprobada"
  guardar(); modalVinculo.hide(); render();
  showToast('Proforma vinculada con la matrícula', 'success');
});
async function desvincular(p) {
  const ok = await confirmDialog({
    title: 'Desvincular proforma', message: `¿Retirar el vínculo de ${p.id} con la matrícula? La proforma y la matrícula se conservan.`,
    confirmText: 'Sí, desvincular', cancelText: 'Volver', confirmClass: 'btn-danger'
  });
  if (!ok) return;
  p.matriculaId = null;
  if (p.estado === 'matriculada') p.estado = 'aprobada'; 
  guardar(); render();
  showToast('Vínculo retirado', 'success');
}


$('tbodyProformas').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-accion]');
  if (!btn) return;
  const p = proformas.find((x) => x.id === btn.dataset.id);
  if (btn.dataset.accion === 'estado') abrirEstado(p);
  if (btn.dataset.accion === 'vincular') abrirVinculo(p);
  if (btn.dataset.accion === 'desvincular') desvincular(p);
});
$('btnNuevaProforma').addEventListener('click', abrirNueva);
$('pTipo').addEventListener('change', cambiarTipo);
$('btnAplicarFiltros').addEventListener('click', render);
$('btnLimpiarFiltros').addEventListener('click', () => {
  ['filtroEstado', 'filtroPrograma', 'filtroDesde', 'filtroHasta'].forEach((id) => { $(id).value = ''; });
  render();
});

document.getElementById('roleSwitcher')?.addEventListener('change', () => setTimeout(render, 0));

$('filtroEstado').innerHTML = opciones(ESTADOS_PROFORMA_IMAS, 'Todos');
$('filtroPrograma').innerHTML = opciones(PROGRAMAS_CEFI, 'Todos');
$('pPrograma').innerHTML = opciones(PROGRAMAS_CEFI, 'Seleccione...');
$('pBeneficiario').innerHTML = opciones(BENEFICIARIOS, 'Seleccione...');
$('pGrupo').innerHTML = opciones(GRUPOS, 'Seleccione...');
render();