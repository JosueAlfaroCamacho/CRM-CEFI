import { PROGRAMAS_CEFI } from '@core/constants.js';
import { storage } from '@core/storage.js';
import { getActiveRole } from '@core/roles.js';
import { showToast } from '../../views/feedback/toast.js';
import { confirmDialog } from '../../views/dialogs/confirm-dialog.js';

// Datos ficticios. Cuando exista HU-09-01 se reemplazan por la matrícula oficial.
const GRUPOS = [
  { id: 'G-PRE-01', programa: 'preescolar', nombre: 'Preescolar - Grupo 1' },
  { id: 'G-DEN-01', programa: 'asistente-dental', nombre: 'Asistente Dental - Grupo 1' },
  { id: 'G-CUI-01', programa: 'red-cuido', nombre: 'Red de Cuido - Grupo 1' },
  { id: 'G-VET-01', programa: 'veterinaria', nombre: 'Veterinaria - Grupo 1' },
  { id: 'G-PEC-01', programa: 'pecuaria', nombre: 'Pecuaria - Grupo 1' }
];
const ESTUDIANTES = [
  { id: 'E1', nombre: 'Ana Mora Vargas', grupoId: 'G-PRE-01' },
  { id: 'E2', nombre: 'Luis Rojas Soto', grupoId: 'G-PRE-01' },
  { id: 'E3', nombre: 'Karla Jiménez Cruz', grupoId: 'G-DEN-01' },
  { id: 'E4', nombre: 'Mario Chaves León', grupoId: null } // sin matrícula vigente
];

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nombrePrograma = (id) => PROGRAMAS_CEFI.find((p) => p.id === id)?.nombre ?? id;
const nombreGrupo = (id) => GRUPOS.find((g) => g.id === id)?.nombre ?? id;

let talleres = storage.get('talleres', []);
let asistencias = storage.get('asistencias_talleres', []);
const guardar = () => { storage.set('talleres', talleres); storage.set('asistencias_talleres', asistencias); };

const modalTaller = new window.bootstrap.Modal($('modalTaller'));
const modalAsistencia = new window.bootstrap.Modal($('modalAsistencia'));
const puedeEditar = () => getActiveRole() === 'administrativo';

function llenarProgramas(select, conTodos) {
  select.innerHTML = `<option value="">${conTodos ? 'Todos' : 'Seleccione...'}</option>` +
    PROGRAMAS_CEFI.map((p) => `<option value="${p.id}">${esc(p.nombre)}</option>`).join('');
}
function llenarGrupos(select, programaId, conTodos) {
  const lista = GRUPOS.filter((g) => !programaId || g.programa === programaId);
  select.innerHTML = `<option value="">${conTodos ? 'Todos' : 'Seleccione...'}</option>` +
    lista.map((g) => `<option value="${g.id}">${esc(g.nombre)}</option>`).join('');
}

// HU-05-02: consulta por programa y grupo
function render() {
  const prog = $('filtroPrograma').value;
  const grupo = $('filtroGrupo').value;
  const lista = talleres.filter((t) => (!prog || t.programa === prog) && (!grupo || t.grupoId === grupo));
  const vacio = $('mensajeVacio');
  $('tbodyTalleres').innerHTML = lista.map((t) => {
    const cancelado = t.estado === 'cancelado';
    const badge = cancelado ? 'bg-danger' : 'bg-success';
    return `<tr>
      <td>${esc(nombrePrograma(t.programa))}</td><td>${esc(nombreGrupo(t.grupoId))}</td>
      <td>${esc(t.fecha)}</td><td>${esc(t.lugar)}</td><td>${esc(t.facilitador)}</td>
      <td class="text-center">${esc(t.cupo)}</td>
      <td><span class="badge ${badge}">${cancelado ? 'Cancelado' : 'Programado'}</span></td>
      <td class="text-end">
        <button class="btn btn-sm btn-outline-primary" data-accion="asistencia" data-id="${t.id}">Asistencia</button>
        ${puedeEditar() && !cancelado ? `
        <button class="btn btn-sm btn-outline-secondary" data-accion="editar" data-id="${t.id}">Editar</button>
        <button class="btn btn-sm btn-outline-danger" data-accion="cancelar" data-id="${t.id}">Cancelar</button>` : ''}
      </td></tr>`;
  }).join('');
  vacio.classList.toggle('d-none', lista.length > 0);
  if (!lista.length) {
    vacio.textContent = talleres.length
      ? 'No hay talleres para el programa y grupo seleccionados'
      : 'No hay talleres registrados';
  }
}

// HU-05-01 / HU-05-04: validación de obligatorios
function leerFormulario() {
  return {
    programa: $('tallerPrograma').value, grupoId: $('tallerGrupo').value,
    fecha: $('tallerFecha').value, lugar: $('tallerLugar').value.trim(),
    facilitador: $('tallerFacilitador').value.trim(), cupo: $('tallerCupo').value
  };
}
function faltantes(d) {
  const etiquetas = { programa: 'programa', grupoId: 'grupo', fecha: 'fecha', lugar: 'lugar', facilitador: 'facilitador', cupo: 'cupo' };
  return Object.keys(etiquetas).filter((k) => !d[k] || (k === 'cupo' && Number(d[k]) < 1)).map((k) => etiquetas[k]);
}
function abrirTaller(t) {
  $('errorTaller').classList.add('d-none');
  $('modalTallerTitulo').textContent = t ? 'Modificar taller' : 'Nuevo taller';
  $('tallerId').value = t?.id ?? '';
  $('tallerPrograma').value = t?.programa ?? '';
  llenarGrupos($('tallerGrupo'), t?.programa ?? '', false);
  $('tallerGrupo').value = t?.grupoId ?? '';
  $('tallerFecha').value = t?.fecha ?? '';
  $('tallerLugar').value = t?.lugar ?? '';
  $('tallerFacilitador').value = t?.facilitador ?? '';
  $('tallerCupo').value = t?.cupo ?? '';
  modalTaller.show();
}
$('formTaller').addEventListener('submit', (e) => {
  e.preventDefault();
  const d = leerFormulario();
  const falta = faltantes(d);
  const error = $('errorTaller');
  if (falta.length) {
    error.textContent = `Datos obligatorios faltantes: ${falta.join(', ')}.`;
    error.classList.remove('d-none');
    return;
  }
  const id = $('tallerId').value;
  if (id) {
    Object.assign(talleres.find((t) => t.id === id), d);
    showToast('Taller actualizado correctamente', 'success');
  } else {
    talleres.push({ id: `T-${Date.now()}`, ...d, estado: 'programado' });
    showToast('Taller registrado correctamente', 'success');
  }
  guardar(); modalTaller.hide(); render();
});

// HU-05-03: asistencia
function renderAsistencia(tallerId) {
  const reg = asistencias.filter((a) => a.tallerId === tallerId);
  $('tbodyAsistencia').innerHTML = reg.map((a) => `<tr><td>${esc(ESTUDIANTES.find((s) => s.id === a.estudianteId)?.nombre)}</td>
    <td><span class="badge ${a.valor === 'presente' ? 'bg-success' : 'bg-secondary'}">${a.valor === 'presente' ? 'Presente' : 'Ausente'}</span></td></tr>`).join('');
  $('mensajeSinAsistencia').classList.toggle('d-none', reg.length > 0); // no se asume ausencia
}
function abrirAsistencia(t) {
  $('modalAsistenciaTitulo').textContent = `Asistencia — ${nombreGrupo(t.grupoId)} (${t.fecha})`;
  $('asistenciaTallerId').value = t.id;
  $('asistenciaEstudiante').innerHTML = '<option value="">Seleccione...</option>' +
    ESTUDIANTES.map((s) => `<option value="${s.id}">${esc(s.nombre)}</option>`).join('');
  $('asistenciaValor').value = '';
  $('errorAsistencia').classList.add('d-none');
  renderAsistencia(t.id);
  modalAsistencia.show();
}
$('formAsistencia').addEventListener('submit', (e) => {
  e.preventDefault();
  const error = $('errorAsistencia');
  const tallerId = $('asistenciaTallerId').value;
  const estudianteId = $('asistenciaEstudiante').value;
  const valor = $('asistenciaValor').value;
  const mostrar = (m) => { error.textContent = m; error.classList.remove('d-none'); };
  if (!tallerId || !estudianteId || !valor) return mostrar('Complete los datos faltantes: taller, estudiante y valor de asistencia.');
  const taller = talleres.find((t) => t.id === tallerId);
  const est = ESTUDIANTES.find((s) => s.id === estudianteId);
  if (est.grupoId !== taller.grupoId) return mostrar('El estudiante no tiene matrícula vigente en el grupo del taller');
  error.classList.add('d-none');
  const previo = asistencias.find((a) => a.tallerId === tallerId && a.estudianteId === estudianteId);
  if (previo) previo.valor = valor; else asistencias.push({ tallerId, estudianteId, valor });
  guardar(); renderAsistencia(tallerId);
  showToast('Asistencia registrada correctamente', 'success');
});

// HU-05-04: cancelar (bloqueado si ya hay asistencia)
async function cancelar(t) {
  if (asistencias.some((a) => a.tallerId === t.id)) {
    showToast('No se puede cancelar: el taller ya tiene asistencia registrada', 'warning');
    return;
  }
  const ok = await confirmDialog({
    title: 'Cancelar taller', message: '¿Desea cancelar este taller? El registro se conserva.',
    confirmText: 'Sí, cancelar', cancelText: 'Volver', confirmClass: 'btn-danger'
  });
  if (!ok) return;
  t.estado = 'cancelado'; guardar(); render();
  showToast('Taller cancelado', 'success');
}

// Eventos
$('tbodyTalleres').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-accion]');
  if (!btn) return;
  const t = talleres.find((x) => x.id === btn.dataset.id);
  if (btn.dataset.accion === 'asistencia') abrirAsistencia(t);
  if (btn.dataset.accion === 'editar') abrirTaller(t);
  if (btn.dataset.accion === 'cancelar') cancelar(t);
});
$('btnNuevoTaller').addEventListener('click', () => abrirTaller(null));
$('filtroPrograma').addEventListener('change', () => llenarGrupos($('filtroGrupo'), $('filtroPrograma').value, true));
$('tallerPrograma').addEventListener('change', () => llenarGrupos($('tallerGrupo'), $('tallerPrograma').value, false));
$('btnAplicarFiltros').addEventListener('click', render);
$('btnLimpiarFiltros').addEventListener('click', () => {
  $('filtroPrograma').value = ''; llenarGrupos($('filtroGrupo'), '', true); $('filtroGrupo').value = ''; render();
});

llenarProgramas($('filtroPrograma'), true);
llenarProgramas($('tallerPrograma'), false);
llenarGrupos($('filtroGrupo'), '', true);
render();