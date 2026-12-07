import { PROGRAMAS_CEFI, ESTADOS_ACADEMICOS } from '@core/constants.js';
import { storage } from '@core/storage.js';
import { getActiveRole } from '@core/roles.js';
import { showToast } from '../../views/feedback/toast.js';
import { confirmDialog } from '../../views/dialogs/confirm-dialog.js';


const GRUPOS = [
  { id: 'G-PRE-01', nombre: 'Preescolar - Grupo 1' },
  { id: 'G-DEN-01', nombre: 'Asistente Dental - Grupo 1' },
  { id: 'G-VET-01', nombre: 'Veterinaria - Grupo 1' }
];
const MOTIVOS = ['Económico', 'Laboral', 'Salud', 'Familiar', 'Académico', 'Otro'].map((m) => ({ id: m, nombre: m }));
const MEDIOS = ['Llamada', 'WhatsApp', 'Correo', 'Presencial'].map((m) => ({ id: m, nombre: m }));
const ESTUDIANTES_DEMO = [
  { id: 'E1', nombre: 'Ana Mora Vargas', programa: 'preescolar', grupoId: 'G-PRE-01', estadoAcademico: 'activo' },
  { id: 'E2', nombre: 'Luis Rojas Soto', programa: 'preescolar', grupoId: 'G-PRE-01', estadoAcademico: 'activo' },
  { id: 'E3', nombre: 'Karla Jiménez Cruz', programa: 'asistente-dental', grupoId: 'G-DEN-01', estadoAcademico: 'activo' },
  { id: 'E5', nombre: 'Sofía Araya Núñez', programa: 'asistente-dental', grupoId: 'G-DEN-01', estadoAcademico: 'reincorporado' },
  { id: 'E6', nombre: 'Valeria Cordero Pérez', programa: 'veterinaria', grupoId: 'G-VET-01', estadoAcademico: 'activo' }
];
const CASOS_DEMO = [
  { id: 'C1', estudianteId: 'E5', tipo: 'congelado', fecha: '2026-04-01', motivo: 'Laboral',
    contactos: [{ fecha: '2026-05-10', medio: 'Llamada', comentario: 'Se le informó sobre la reincorporación' }] },
  { id: 'C2', estudianteId: 'E5', tipo: 'reincorporado', fecha: '2026-06-01', motivo: 'Retomó sus estudios', contactos: [] }
];

const ASISTENCIA_DEMO = {
  E1: ['presente', 'ausente', 'ausente'],
  E2: ['presente', 'presente'],
  E6: ['ausente', 'presente', 'ausente']
};
const SIN_AUTORIZACION = 'No cuenta con autorización para realizar esta acción';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hoy = () => new Date().toISOString().slice(0, 10);
const nombrePrograma = (id) => PROGRAMAS_CEFI.find((p) => p.id === id)?.nombre ?? id;
const nombreGrupo = (id) => GRUPOS.find((g) => g.id === id)?.nombre ?? id;
const estadoAcad = (id) => ESTADOS_ACADEMICOS.find((e) => e.id === id);
const badge = (id) => `<span class="badge ${estadoAcad(id).badge}">${estadoAcad(id).label}</span>`;
const puedeGestionar = () => getActiveRole() === 'administrativo';
const opciones = (lista, texto) => `<option value="">${texto}</option>` + lista.map((i) => `<option value="${i.id}">${esc(i.nombre ?? i.label)}</option>`).join('');

let estudiantes = storage.get('permanencia_estudiantes', null) ?? ESTUDIANTES_DEMO;
let casos = storage.get('permanencia_casos', null) ?? CASOS_DEMO;
let contactosRiesgo = storage.get('permanencia_contactos_riesgo', {});
let snapshots = storage.get('permanencia_riesgo_snapshots', {});
const guardar = () => {
  storage.set('permanencia_estudiantes', estudiantes);
  storage.set('permanencia_casos', casos);
  storage.set('permanencia_contactos_riesgo', contactosRiesgo);
  storage.set('permanencia_riesgo_snapshots', snapshots);
};
const estudiante = (id) => estudiantes.find((e) => e.id === id);

const modalCaso = new window.bootstrap.Modal($('modalCaso'));
const modalHistorial = new window.bootstrap.Modal($('modalHistorial'));
const modalContacto = new window.bootstrap.Modal($('modalContacto'));

function secuenciaAsistencia(est) {
  const talleres = storage.get('talleres', []);
  const regs = storage.get('asistencias_talleres', [])
    .filter((a) => a.estudianteId === est.id)
    .map((a) => ({ fecha: talleres.find((t) => t.id === a.tallerId)?.fecha ?? '', valor: a.valor }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  return regs.length ? regs.map((r) => r.valor) : (ASISTENCIA_DEMO[est.id] ?? []);
}
function evaluarRiesgo(est) {
  if (['congelado', 'desertado'].includes(est.estadoAcademico)) return { estado: 'no_aplica', criterios: [] };
  const seq = secuenciaAsistencia(est);
  let consecutivas = 0;
  for (let i = seq.length - 1; i >= 0 && seq[i] === 'ausente'; i -= 1) consecutivas += 1;
  const criterios = [];
  if (consecutivas >= 2) criterios.push(`${consecutivas} inasistencias consecutivas a talleres`);
  if (casos.some((c) => c.estudianteId === est.id && c.tipo === 'congelado')) criterios.push('Congelamiento previo');
  if (criterios.length) return { estado: 'riesgo', criterios };
  return { estado: seq.length ? 'sin_riesgo' : 'insuficiente', criterios: [] };
}
const enRiesgo = () => estudiantes.map((e) => ({ est: e, ...evaluarRiesgo(e) })).filter((r) => r.estado === 'riesgo');
const contactadoRiesgo = (est, corte = '9999-12-31') => (contactosRiesgo[est.id] ?? []).some((c) => c.fecha <= corte);

function renderCasos() {
  const fe = $('fEstado').value;
  const fp = $('fPrograma').value;
  const fm = $('fMotivo').value;
  const lista = casos
    .map((c) => ({ ...c, est: estudiante(c.estudianteId) }))
    .filter((c) => (!fe || c.tipo === fe) && (!fp || c.est.programa === fp) && (!fm || c.motivo === fm))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  const gestiona = puedeGestionar();
  $('btnNuevoCaso').classList.toggle('d-none', !gestiona);
  $('tbodyCasos').innerHTML = lista.map((c) => `<tr>
    <td>${esc(c.est.nombre)}</td><td>${esc(nombrePrograma(c.est.programa))}</td><td>${badge(c.tipo)}</td>
    <td>${esc(c.fecha)}</td><td>${esc(c.motivo)}</td><td>${badge(c.est.estadoAcademico)}</td>
    <td class="text-end">
      <button class="btn btn-sm btn-outline-primary" data-accion="historial" data-est="${c.est.id}">Historial</button>
      ${gestiona ? `
        ${c.tipo === 'congelado' ? `<button class="btn btn-sm btn-outline-secondary" data-accion="contactos" data-caso="${c.id}">Contactos</button>` : ''}
        <button class="btn btn-sm btn-outline-success" data-accion="reincorporar" data-est="${c.est.id}">Reincorporar</button>` : ''}
    </td></tr>`).join('');
  const vacio = $('mensajeVacioCasos');
  vacio.classList.toggle('d-none', lista.length > 0);
  vacio.textContent = casos.length ? 'No hay casos para los filtros seleccionados' : 'No hay casos de deserción o congelamiento registrados';
}

function abrirCaso(estId = '', tipo = 'congelado') {
  if (!puedeGestionar()) return showToast(SIN_AUTORIZACION, 'warning');
  $('formCaso').reset();
  $('errorCaso').classList.add('d-none');
  $('cEstudiante').value = estId;
  $('cTipo').value = tipo;
  modalCaso.show();
}
$('formCaso').addEventListener('submit', (e) => {
  e.preventDefault();
  const error = $('errorCaso');
  const mostrar = (m) => { error.textContent = m; error.classList.remove('d-none'); };
  const estId = $('cEstudiante').value;
  const fecha = $('cFecha').value;
  const motivo = $('cMotivo').value;
  if (!estId) return mostrar('Seleccione al estudiante correspondiente');
  const falta = [!fecha && 'fecha', !motivo && 'motivo'].filter(Boolean);
  if (falta.length) return mostrar(`Datos obligatorios faltantes: ${falta.join(', ')}.`);
  const tipo = $('cTipo').value;
  casos.push({ id: `C${Date.now()}`, estudianteId: estId, tipo, fecha, motivo, contactos: [] });
  estudiante(estId).estadoAcademico = tipo; // solo por decisión del personal, nunca automático
  guardar(); modalCaso.hide(); renderTodo();
  showToast('Caso registrado correctamente', 'success');
});

async function reincorporar(est) {
  if (!puedeGestionar()) return showToast(SIN_AUTORIZACION, 'warning');
  if (!['congelado', 'desertado'].includes(est.estadoAcademico)) {
    return showToast('Solo se pueden reincorporar estudiantes congelados o desertados', 'warning');
  }
  const ok = await confirmDialog({
    title: 'Reincorporar estudiante', message: `¿Marcar a ${est.nombre} como reincorporado? El caso anterior se conserva en el historial.`,
    confirmText: 'Sí, reincorporar', cancelText: 'Volver', confirmClass: 'btn-success'
  });
  if (!ok) return;
  casos.push({ id: `C${Date.now()}`, estudianteId: est.id, tipo: 'reincorporado', fecha: hoy(), motivo: 'Retomó sus estudios', contactos: [] });
  est.estadoAcademico = 'reincorporado';
  guardar(); renderTodo();
  showToast('Estudiante reincorporado', 'success');
}

function abrirHistorial(est) {
  const lista = casos.filter((c) => c.estudianteId === est.id).sort((a, b) => a.fecha.localeCompare(b.fecha));
  $('historialTitulo').textContent = `Historial — ${est.nombre}`;
  $('tbodyHistorial').innerHTML = lista.map((c) => `<tr><td>${esc(c.fecha)}</td><td>${badge(c.tipo)}</td><td>${esc(c.motivo)}</td></tr>`).join('');
  const vacio = $('mensajeHistorialVacio');
  vacio.classList.toggle('d-none', lista.length > 0);
  vacio.textContent = 'No hay casos de deserción o congelamiento registrados';
  modalHistorial.show();
}

function contactosDe(contexto, ref) {
  if (contexto === 'caso') return casos.find((c) => c.id === ref).contactos;
  return (contactosRiesgo[ref] ??= []);
}
function abrirContactos(contexto, ref, titulo) {
  $('contactoContexto').value = contexto;
  $('contactoRef').value = ref;
  $('contactoTitulo').textContent = titulo;
  $('formContacto').reset();
  $('errorContacto').classList.add('d-none');
  renderContactos();
  modalContacto.show();
}
function renderContactos() {
  const lista = contactosDe($('contactoContexto').value, $('contactoRef').value);
  $('tbodyContactos').innerHTML = lista.map((c) => `<tr><td>${esc(c.fecha)}</td><td>${esc(c.medio)}</td><td>${esc(c.comentario)}</td></tr>`).join('');
  $('mensajeSinContactos').classList.toggle('d-none', lista.length > 0);
}
$('formContacto').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!puedeGestionar()) return showToast(SIN_AUTORIZACION, 'warning');
  const error = $('errorContacto');
  const fecha = $('kFecha').value;
  const medio = $('kMedio').value;
  const comentario = $('kComentario').value.trim();
  const falta = [!fecha && 'fecha', !medio && 'medio', !comentario && 'comentario'].filter(Boolean);
  if (falta.length) {
    error.textContent = `Complete los datos faltantes: ${falta.join(', ')}.`;
    return error.classList.remove('d-none');
  }
  error.classList.add('d-none');
  contactosDe($('contactoContexto').value, $('contactoRef').value).push({ fecha, medio, comentario });
  guardar(); renderContactos(); renderTodo();
  $('formContacto').reset();
  showToast('Contacto registrado correctamente', 'success');
});

function renderRiesgo() {
  const fp = $('rPrograma').value;
  const fg = $('rGrupo').value;
  const lista = enRiesgo().filter((r) => (!fp || r.est.programa === fp) && (!fg || r.est.grupoId === fg));
  $('tbodyRiesgo').innerHTML = lista.map((r) => `<tr>
    <td>${esc(r.est.nombre)}<div class="small"><span class="badge bg-warning text-dark">En riesgo (preventivo)</span> ${badge(r.est.estadoAcademico)}</div></td>
    <td>${esc(nombrePrograma(r.est.programa))}</td><td>${esc(nombreGrupo(r.est.grupoId))}</td>
    <td>${r.criterios.map(esc).join('<br>')}</td>
    <td>${(contactosRiesgo[r.est.id] ?? []).length ? 'Sí' : 'No'}</td>
    <td class="text-end">
      <button class="btn btn-sm btn-outline-primary" data-accion="contacto-riesgo" data-est="${r.est.id}">Registrar contacto</button>
      <button class="btn btn-sm btn-outline-danger" data-accion="congelar" data-est="${r.est.id}">Registrar congelamiento</button>
    </td></tr>`).join('');
  const vacio = $('mensajeVacioRiesgo');
  vacio.classList.toggle('d-none', lista.length > 0);
  vacio.textContent = 'No hay estudiantes en riesgo de deserción';
  const insuf = estudiantes.filter((e) => evaluarRiesgo(e).estado === 'insuficiente');
  $('listaInsuficiente').innerHTML = insuf.length
    ? `Información insuficiente para evaluar el riesgo: ${insuf.map((e) => esc(e.nombre)).join(', ')}.` : '';
}

function renderIndicadores() {
  const periodo = $('iPeriodo').value || hoy().slice(0, 7);
  const [y, m] = periodo.split('-').map(Number);
  const corte = `${periodo}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
  const riesgo = enRiesgo();
  const activos = estudiantes.filter((e) => ['activo', 'reincorporado'].includes(e.estadoAcademico)).length;
  const contactados = riesgo.filter((r) => contactadoRiesgo(r.est, corte)).length;
  const ids = new Set(riesgo.map((r) => r.est.id));
  const inicio = snapshots[periodo] ?? [];
  $('kpiRiesgo').textContent = riesgo.length;
  $('kpiContactados').textContent = contactados;
  $('kpiSinContactar').textContent = riesgo.length - contactados;
  $('kpiSalieron').textContent = inicio.filter((id) => !ids.has(id)).length;
  $('kpiPorcentaje').textContent = `${activos ? ((riesgo.length / activos) * 100).toFixed(1) : '0.0'}% de los estudiantes activos`;
  $('kpiNota').textContent = riesgo.length || inicio.length
    ? `Fecha de corte: ${corte}. "Salieron del riesgo" compara con los marcados al inicio del período (definición de "recuperado" pendiente de validar con CEFI).`
    : 'No hay estudiantes en riesgo en el período seleccionado.';
}
function asegurarSnapshot() { 
  const clave = hoy().slice(0, 7);
  if (!snapshots[clave]) { snapshots[clave] = enRiesgo().map((r) => r.est.id); guardar(); }
}

function renderTodo() { renderCasos(); renderRiesgo(); renderIndicadores(); }

/* ---------- Eventos ---------- */
$('tbodyCasos').addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-accion]');
  if (!btn) return;
  if (btn.dataset.accion === 'historial') abrirHistorial(estudiante(btn.dataset.est));
  if (btn.dataset.accion === 'reincorporar') reincorporar(estudiante(btn.dataset.est));
  if (btn.dataset.accion === 'contactos') {
    const c = casos.find((x) => x.id === btn.dataset.caso);
    abrirContactos('caso', c.id, `Contactos — ${estudiante(c.estudianteId).nombre}`);
  }
});
$('tbodyRiesgo').addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-accion]');
  if (!btn) return;
  const est = estudiante(btn.dataset.est);
  if (btn.dataset.accion === 'contacto-riesgo') abrirContactos('riesgo', est.id, `Contacto — ${est.nombre}`);
  if (btn.dataset.accion === 'congelar') abrirCaso(est.id, 'congelado'); // HU-15-03 escenario 4 (usa HU-06-01)
});
$('btnNuevoCaso').addEventListener('click', () => abrirCaso());
['fEstado', 'fPrograma', 'fMotivo'].forEach((id) => $(id).addEventListener('change', renderCasos));
['rPrograma', 'rGrupo'].forEach((id) => $(id).addEventListener('change', renderRiesgo));
$('iPeriodo').addEventListener('change', renderIndicadores);
// setTimeout para que roles.js guarde el rol nuevo antes de volver a pintar
document.getElementById('roleSwitcher')?.addEventListener('change', () => setTimeout(() => {
  renderTodo();
  window.bootstrap.Tab.getOrCreateInstance(document.querySelector('[data-bs-target="#tabCasos"]')).show();
}, 0));
window.addEventListener('focus', renderTodo); 

$('fEstado').innerHTML = opciones(ESTADOS_ACADEMICOS.filter((e) => e.id !== 'activo'), 'Todos');
$('fPrograma').innerHTML = opciones(PROGRAMAS_CEFI, 'Todos');
$('fMotivo').innerHTML = opciones(MOTIVOS, 'Todos');
$('rPrograma').innerHTML = opciones(PROGRAMAS_CEFI, 'Todos');
$('rGrupo').innerHTML = opciones(GRUPOS, 'Todos');
$('cEstudiante').innerHTML = opciones(estudiantes, 'Seleccione...');
$('cMotivo').innerHTML = opciones(MOTIVOS, 'Seleccione...');
$('kMedio').innerHTML = opciones(MEDIOS, 'Seleccione...');
$('iPeriodo').value = hoy().slice(0, 7);
asegurarSnapshot();
renderTodo();