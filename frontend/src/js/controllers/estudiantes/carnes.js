import { PROGRAMAS_CEFI } from '@core/constants.js';
import { storage } from '@core/storage.js';
import { getActiveRole } from '@core/roles.js';
import { showToast } from '../../views/feedback/toast.js';

// Datos ficticios (IN02 §5.14). Cuando exista HU-09-01 se reemplazan por el registro oficial de matrícula.
const GRUPOS = [
    { id: 'G-PRE-01', nombre: 'Preescolar - Grupo 1' },
    { id: 'G-DEN-01', nombre: 'Asistente Dental - Grupo 1' },
    { id: 'G-VET-01', nombre: 'Veterinaria - Grupo 1' }
];
const ESTUDIANTES_DEMO = [
    { id: 'E1', nombre: 'Ana Mora Vargas', identificacion: '1-1234-5678', programa: 'preescolar', grupoId: 'G-PRE-01', vigencia: '2027-06-30', matriculado: true },
    { id: 'E2', nombre: 'Luis Rojas Soto', identificacion: '2-0456-0789', programa: 'preescolar', grupoId: 'G-PRE-01', vigencia: '2025-12-31', matriculado: true },
    { id: 'E3', nombre: 'Karla Jiménez Cruz', identificacion: '', programa: 'asistente-dental', grupoId: 'G-DEN-01', vigencia: '2027-06-30', matriculado: true },
    { id: 'E4', nombre: 'Mario Chaves León', identificacion: '3-0222-0333', programa: 'veterinaria', grupoId: 'G-VET-01', vigencia: '2027-06-30', matriculado: false },
    { id: 'E5', nombre: 'Sofía Araya Núñez', identificacion: '4-0111-0222', programa: 'asistente-dental', grupoId: 'G-DEN-01', vigencia: '2027-06-30', matriculado: true }
];
// Plantilla de carné por programa (HU-07-04 escenario 3)
const PLANTILLAS = {
    preescolar: '#8e44ad',
    'asistente-dental': '#0d6efd',
    'red-cuido': '#198754',
    veterinaria: '#fd7e14',
    pecuaria: '#795548'
};
const ESTADOS = {
    sin_generar: { label: 'Sin generar', badge: 'bg-secondary' },
    vigente: { label: 'Vigente', badge: 'bg-success' },
    vencido: { label: 'Vencido', badge: 'bg-danger' },
    no_vigente: { label: 'No vigente (datos modificados)', badge: 'bg-warning text-dark' }
};

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nombrePrograma = (id) => PROGRAMAS_CEFI.find((p) => p.id === id)?.nombre ?? id;
const nombreGrupo = (id) => GRUPOS.find((g) => g.id === id)?.nombre ?? id;
const hoy = () => new Date().toISOString().slice(0, 10);
const puedeGestionar = () => getActiveRole() === 'administrativo';

let estudiantes = storage.get('carnes_estudiantes', null) ?? ESTUDIANTES_DEMO;
let carnes = storage.get('carnes_generados', {}); // un solo carné vigente por estudiante
let fotos = storage.get('carnes_fotos', {});
const guardar = () => {
    storage.set('carnes_estudiantes', estudiantes);
    storage.set('carnes_generados', carnes);
    return storage.set('carnes_fotos', fotos);
};

const modalPrevia = new window.bootstrap.Modal($('modalPrevia'));
const modalFoto = new window.bootstrap.Modal($('modalFoto'));
let pendiente = null; // estudiante en vista previa

const datosCarne = (e) => ({ nombre: e.nombre, programa: e.programa, identificacion: e.identificacion, vigencia: e.vigencia });

// HU-07-01 escenario 3: datos requeridos del registro
function datosFaltantes(e) {
    const req = { nombre: 'nombre', identificacion: 'número de identificación', programa: 'programa', vigencia: 'período de vigencia' };
    return Object.keys(req).filter((k) => !e[k]).map((k) => req[k]);
}

// HU-07-01 escenarios 4 y 5: vencido / datos modificados
function estadoCarne(e) {
    const c = carnes[e.id];
    if (!c) return 'sin_generar';
    if (c.snapshot.vigencia < hoy()) return 'vencido';
    if (JSON.stringify(c.snapshot) !== JSON.stringify(datosCarne(e))) return 'no_vigente';
    return 'vigente';
}

function htmlCarne(d, foto, enArchivo = false) {
    const color = PLANTILLAS[d.programa] ?? '#0b2a4a';
    const logo = enArchivo ? '' : '<img src="/assets/brand/logo-cefi-parauniversitario.png" alt="CEFI" style="height:34px;background:#fff;border-radius:4px;padding:2px">';
    return `<div style="width:320px;border:2px solid ${color};border-radius:12px;overflow:hidden;font-family:Arial,sans-serif;background:#fff">
    <div style="background:${color};color:#fff;padding:10px 14px;display:flex;justify-content:space-between;align-items:center">
      <strong>CEFI · Carné estudiantil</strong>${logo}
    </div>
    <div style="display:flex;gap:12px;padding:14px">
      <div style="width:90px;height:110px;background:#e9ecef;display:flex;align-items:center;justify-content:center;font-size:11px;color:#6c757d;text-align:center">
        ${foto ? `<img src="${foto}" alt="Foto" style="width:90px;height:110px;object-fit:cover">` : 'Sin fotografía'}
      </div>
      <div style="font-size:13px;line-height:1.5">
        <div style="font-weight:bold;font-size:15px">${esc(d.nombre)}</div>
        <div>ID: ${esc(d.identificacion)}</div>
        <div>${esc(nombrePrograma(d.programa))}</div>
        <div>Vigente hasta: ${esc(d.vigencia)}</div>
      </div>
    </div></div>`;
}

function render() {
    const grupo = $('filtroGrupo').value;
    const lista = estudiantes.filter((e) => !grupo || e.grupoId === grupo);
    const gestiona = puedeGestionar();
    $('btnGenerarGrupo').classList.toggle('d-none', !gestiona);
    $('tbodyCarnes').innerHTML = lista.map((e) => {
        const est = estadoCarne(e);
        const necesitaNuevo = est !== 'vigente';
        return `<tr>
      <td>${esc(e.nombre)}${e.matriculado ? '' : ' <span class="badge bg-secondary">No matriculado</span>'}</td>
      <td>${esc(e.identificacion) || '—'}</td><td>${esc(nombrePrograma(e.programa))}</td><td>${esc(nombreGrupo(e.grupoId))}</td>
      <td>${fotos[e.id] ? '<i class="fas fa-check text-success"></i>' : '—'}</td>
      <td><span class="badge ${ESTADOS[est].badge}">${ESTADOS[est].label}</span></td>
      <td class="text-end">${gestiona ? `
        <button class="btn btn-sm btn-outline-secondary" data-accion="foto" data-id="${e.id}">Foto</button>
        <button class="btn btn-sm btn-outline-primary" data-accion="previa" data-id="${e.id}">${necesitaNuevo ? 'Generar' : 'Vista previa'}</button>
        <        <button class="btn btn-sm btn-outline-success" data-accion="descargar" data-id="${e.id}">Descargar PDF</button>`
                : '<span class="text-muted small">Solo consulta</span>'}</td></tr>`;
    }).join('');
    const vacio = $('mensajeVacio');
    vacio.classList.toggle('d-none', lista.length > 0);
    vacio.textContent = 'No hay estudiantes matriculados en el grupo';
}

// HU-07-01 / HU-07-02: validar y mostrar vista previa antes de generar
function abrirPrevia(e) {
    if (!e.matriculado) return showToast('Solo se pueden generar carnés de estudiantes matriculados', 'warning');
    const falta = datosFaltantes(e);
    if (falta.length) return showToast(`No se puede generar el carné. Complete en el registro del estudiante: ${falta.join(', ')}.`, 'warning', 8000);
    pendiente = e;
    $('contenidoPrevia').innerHTML = htmlCarne(datosCarne(e), fotos[e.id]); // sin foto: se genera sin fotografía (regla pendiente de CEFI)
    modalPrevia.show();
}
$('btnConfirmarGeneracion').addEventListener('click', () => {
    carnes[pendiente.id] = { snapshot: datosCarne(pendiente), generadoEn: hoy() };
    guardar(); modalPrevia.hide(); render();
    showToast('Carné generado correctamente', 'success');
});
$('btnCancelarGeneracion').addEventListener('click', () => {
    modalPrevia.hide();
    showToast('Generación cancelada. El registro se conserva sin cambios.', 'info');
});

// HU-07-03: descarga en PDF (el usuario elige "Guardar como PDF" en el diálogo de impresión)
function descargar(e) {
    const est = estadoCarne(e);
    if (est === 'sin_generar') return showToast('Debe generar el carné primero', 'warning');
    if (est !== 'vigente') return showToast('El carné no está vigente. Debe generarlo nuevamente', 'warning');
    const ventana = window.open('', '_blank');
    if (!ventana) return showToast('El navegador bloqueó la ventana emergente. Permítala e intente de nuevo', 'warning');
    ventana.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
    <title>Carné ${esc(e.nombre)}</title>
    <style>@page { margin: 10mm; } body { margin: 20px; }</style></head>
    <body>${htmlCarne(carnes[e.id].snapshot, fotos[e.id], true)}
    <script>window.onload = () => window.print();<\/script></body></html>`);
    ventana.document.close();
}

// HU-07-04: fotografía
$('formFoto').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const error = $('errorFoto');
    const file = $('fotoArchivo').files[0];
    const invalido = !file || !['image/png', 'image/jpeg'].includes(file.type) || file.size > 2 * 1024 * 1024;
    if (invalido) {
        error.textContent = 'Archivo de fotografía no válido';
        error.classList.remove('d-none');
        return;
    }
    const lector = new FileReader();
    lector.onload = () => {
        fotos[$('fotoEstudianteId').value] = lector.result;
        if (!guardar()) showToast('No se pudo guardar la fotografía (almacenamiento local lleno)', 'warning');
        else showToast('Fotografía guardada correctamente', 'success');
        modalFoto.hide(); render();
    };
    lector.readAsDataURL(file);
});

// HU-07-05: generación por grupo
function generarGrupo() {
    const grupo = $('filtroGrupo').value;
    const caja = $('resultadoGrupo');
    const lista = estudiantes.filter((e) => e.matriculado && (!grupo || e.grupoId === grupo));
    if (!lista.length) {
        caja.textContent = 'No hay estudiantes matriculados en el grupo';
        return caja.classList.remove('d-none');
    }
    const omitidos = [];
    let generados = 0;
    lista.forEach((e) => {
        const falta = datosFaltantes(e);
        if (falta.length) return omitidos.push(`${e.nombre} (falta: ${falta.join(', ')})`);
        carnes[e.id] = { snapshot: datosCarne(e), generadoEn: hoy() };
        generados += 1;
    });
    guardar(); render();
    caja.innerHTML = `Carnés generados: <strong>${generados}</strong>.` +
        (omitidos.length ? `<br>Omitidos por datos incompletos: ${omitidos.map(esc).join('; ')}.` : '');
    caja.classList.remove('d-none');
}

// Eventos
$('tbodyCarnes').addEventListener('click', (ev) => {
    const btn = ev.target.closest('button[data-accion]');
    if (!btn) return;
    const e = estudiantes.find((x) => x.id === btn.dataset.id);
    if (btn.dataset.accion === 'previa') abrirPrevia(e);
    if (btn.dataset.accion === 'descargar') descargar(e);
    if (btn.dataset.accion === 'foto') {
        $('fotoEstudianteId').value = e.id;
        $('modalFotoTitulo').textContent = `Fotografía — ${e.nombre}`;
        $('fotoArchivo').value = '';
        $('errorFoto').classList.add('d-none');
        modalFoto.show();
    }
});
$('filtroGrupo').addEventListener('change', () => { $('resultadoGrupo').classList.add('d-none'); render(); });
$('btnGenerarGrupo').addEventListener('click', generarGrupo);
// setTimeout para que roles.js guarde el rol nuevo antes de volver a pintar
document.getElementById('roleSwitcher')?.addEventListener('change', () => setTimeout(render, 0));

$('filtroGrupo').innerHTML = '<option value="">Todos los grupos</option>' +
    GRUPOS.map((g) => `<option value="${g.id}">${esc(g.nombre)}</option>`).join('');
render();