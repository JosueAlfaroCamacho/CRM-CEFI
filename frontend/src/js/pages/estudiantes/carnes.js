import { PROGRAMAS_CEFI } from '@core/constants.js';
import { storage } from '@core/storage.js';
import { getActiveRole } from '@core/roles.js';
import { showToast } from '../../utils/toast.js';

// Datos ficticios (IN02 §5.14). Conserva casos de prueba HU-07 (vigente, vencido, sin cédula, no matriculado).
const GRUPOS = [
  { id: 'G-PRE-01', nombre: 'Preescolar - Grupo 1' },
  { id: 'G-DEN-01', nombre: 'Asistente Dental - Grupo 1' },
  { id: 'G-VET-01', nombre: 'Veterinaria - Grupo 1' }
];

const ESTUDIANTES_DEMO = [
  {
    id: 'E1',
    codigo: '2026-1649',
    nombre: 'Ana Mora Vargas',
    identificacion: '1-1234-5678',
    programa: 'preescolar',
    grupoId: 'G-PRE-01',
    vigencia: '2027-06-30',
    matriculado: true
  },
  {
    id: 'E2',
    codigo: '2025-1412',
    nombre: 'Luis Rojas Soto',
    identificacion: '2-0456-0789',
    programa: 'preescolar',
    grupoId: 'G-PRE-01',
    vigencia: '2025-12-31',
    matriculado: true
  },
  {
    id: 'E3',
    codigo: '2026-1650',
    nombre: 'Karla Jiménez Cruz',
    identificacion: '',
    programa: 'asistente-dental',
    grupoId: 'G-DEN-01',
    vigencia: '2027-06-30',
    matriculado: true
  },
  {
    id: 'E4',
    codigo: '2026-1651',
    nombre: 'Mario Chaves León',
    identificacion: '3-0222-0333',
    programa: 'veterinaria',
    grupoId: 'G-VET-01',
    vigencia: '2027-06-30',
    matriculado: false
  },
  {
    id: 'E5',
    codigo: '2026-1652',
    nombre: 'Sofía Araya Núñez',
    identificacion: '4-0111-0222',
    programa: 'asistente-dental',
    grupoId: 'G-DEN-01',
    vigencia: '2027-06-30',
    matriculado: true
  }
];

const MESES_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre'
];

const ESTADOS = {
  sin_generar: { label: 'Sin generar', badge: 'bg-secondary' },
  vigente: { label: 'Vigente', badge: 'bg-success' },
  vencido: { label: 'Vencido', badge: 'bg-danger' },
  no_vigente: { label: 'No vigente (datos modificados)', badge: 'bg-warning text-dark' }
};

const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
const nombrePrograma = (id) => PROGRAMAS_CEFI.find((p) => p.id === id)?.nombre ?? id;
const nombreGrupo = (id) => GRUPOS.find((g) => g.id === id)?.nombre ?? id;
const hoy = () => new Date().toISOString().slice(0, 10);
const puedeGestionar = () => ['administrativo', 'administrador'].includes(getActiveRole());

function codigoEstudiante(e) {
  if (e.codigo && /^\d{4}-\d{4}$/.test(e.codigo)) {
    return e.codigo;
  }
  const demo = ESTUDIANTES_DEMO.find((d) => d.id === e.id);
  if (demo?.codigo) {
    return demo.codigo;
  }
  const num = Number(String(e.id || '1').replace(/\D/g, '')) || 1;
  const anio = Number(String(e.vigencia || '').slice(0, 4)) - 1 || new Date().getFullYear();
  return `${anio}-${String(1648 + num).padStart(4, '0')}`;
}

function formatearValidez(fechaIso = '') {
  const partes = String(fechaIso).split('-');
  if (partes.length >= 2) {
    const anio = Number(partes[0]);
    const mesIdx = Number(partes[1]) - 1;
    if (Number.isInteger(anio) && mesIdx >= 0 && mesIdx < 12) {
      return `Válido hasta ${MESES_ES[mesIdx]} de ${anio}.`;
    }
  }
  return `Válido hasta ${fechaIso}.`;
}

function obtenerUrlLogoCarne() {
  const favicon = document.querySelector('link[rel="icon"]')?.getAttribute('href');
  if (favicon && favicon.includes('logo-cefi.png')) {
    return new URL(
      favicon.replace('logo-cefi.png', 'logo-cefi-parauniversitario.png'),
      window.location.href
    ).href;
  }
  return new URL('/assets/brand/logo-cefi-parauniversitario.png', window.location.origin).href;
}

const ICONOS_REDES_SVG = `
  <div style="display:flex;align-items:center;gap:8px;color:#0a456c" aria-label="Redes sociales CEFI">
    <!-- Facebook -->
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z"/>
    </svg>
    <!-- Instagram -->
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="2.5" y="2.5" width="19" height="19" rx="5" ry="5"/>
      <circle cx="12" cy="12" r="4.2"/>
      <circle cx="17.5" cy="6.5" r="1.1" fill="currentColor" stroke="none"/>
    </svg>
    <!-- WhatsApp -->
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M21 11.5a8.5 8.5 0 0 1-12.5 7.5L3 20.5l1.6-5.2A8.5 8.5 0 1 1 21 11.5z"/>
      <path d="M9.5 9.2c.2-.4.5-.4.8-.3l.9.4c.2.1.3.4.2.6l-.4.8c.5.9 1.3 1.7 2.2 2.2l.8-.4c.2-.1.5 0 .6.2l.4.9c.1.3.1.6-.3.8-.7.4-1.7.4-2.8-.2-1.4-.7-2.6-1.9-3.3-3.3-.6-1.1-.6-2.1-.1-2.7z" fill="currentColor" stroke="none"/>
    </svg>
    <!-- TikTok -->
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.6 5.8A4.8 4.8 0 0 1 15.3 2h-3.1v12.8a2.7 2.7 0 1 1-1.9-2.6V9a5.8 5.8 0 1 0 5 5.8V8.3a7.9 7.9 0 0 0 4.6 1.5V6.7a4.9 4.9 0 0 1-3.3-.9z"/>
    </svg>
    <!-- YouTube -->
    <svg width="19" height="16" viewBox="0 0 28 20" fill="currentColor" aria-hidden="true">
      <rect x="1" y="1" width="26" height="18" rx="4.5" ry="4.5"/>
      <polygon points="11.5,6.2 18.5,10 11.5,13.8" fill="#ffffff"/>
    </svg>
  </div>
`;

const estudiantes = storage.get('carnes_estudiantes', null) ?? ESTUDIANTES_DEMO;
const carnes = storage.get('carnes_generados', {}); // un solo carné vigente por estudiante
const fotos = storage.get('carnes_fotos', {});
const guardar = () => {
  storage.set('carnes_estudiantes', estudiantes);
  storage.set('carnes_generados', carnes);
  return storage.set('carnes_fotos', fotos);
};

const modalPrevia = new window.bootstrap.Modal($('modalPrevia'));
const modalFoto = new window.bootstrap.Modal($('modalFoto'));
let pendiente = null; // estudiante en vista previa

const datosCarne = (e) => ({
  codigo: codigoEstudiante(e),
  nombre: e.nombre,
  programa: e.programa,
  identificacion: e.identificacion,
  vigencia: e.vigencia
});

// HU-07-01 escenario 3: datos requeridos del registro
function datosFaltantes(e) {
  const req = {
    nombre: 'nombre',
    identificacion: 'número de identificación',
    programa: 'programa',
    vigencia: 'período de vigencia'
  };
  return Object.keys(req)
    .filter((k) => !e[k])
    .map((k) => req[k]);
}

// HU-07-01 escenarios 4 y 5: vencido / datos modificados
function estadoCarne(e) {
  const c = carnes[e.id];
  if (!c) {
    return 'sin_generar';
  }
  if (c.snapshot.vigencia < hoy()) {
    return 'vencido';
  }
  const snapConCodigo = {
    codigo: c.snapshot.codigo || codigoEstudiante(e),
    nombre: c.snapshot.nombre,
    programa: c.snapshot.programa,
    identificacion: c.snapshot.identificacion,
    vigencia: c.snapshot.vigencia
  };
  if (JSON.stringify(snapConCodigo) !== JSON.stringify(datosCarne(e))) {
    return 'no_vigente';
  }
  return 'vigente';
}

/**
 * Genera el HTML del carné estudiantil oficial CEFI (formato horizontal con curva verde lima,
 * logo oficial Parauniversitario, código, nombre, cédula, vigencia y redes sociales).
 */
function htmlCarne(d, foto) {
  const logoUrl = obtenerUrlLogoCarne();
  const programaTexto = nombrePrograma(d.programa).toUpperCase();
  const nombreTexto = String(d.nombre || '').toUpperCase();
  const codigoTexto = d.codigo || '2026-1649';
  const validezTexto = formatearValidez(d.vigencia);

  const bloqueFoto = foto
    ? `<div style="margin-top:8px">
         <img src="${foto}" alt="Foto estudiante" style="width:52px;height:52px;object-fit:cover;border-radius:10px;border:2px solid #e2e8f0;display:block">
       </div>`
    : '';

  return `
    <div class="cefi-id-card" style="position:relative;width:480px;max-width:100%;height:296px;background:#ffffff;border:1px solid #d7e0ea;border-radius:18px;overflow:hidden;box-shadow:0 12px 28px rgba(10,69,108,0.14);font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;color:#101820;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact">
      <!-- Curva decorativa verde lima oficial CEFI (esquina superior derecha) -->
      <svg viewBox="0 0 480 296" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none" aria-hidden="true">
        <defs>
          <mask id="cefiCrescentMask">
            <rect width="480" height="296" fill="#ffffff"/>
            <circle cx="378" cy="78" r="102" fill="#000000"/>
          </mask>
        </defs>
        <circle cx="364" cy="70" r="126" fill="#8cc63f" mask="url(#cefiCrescentMask)"/>
      </svg>

      <!-- Logo oficial CEFI Parauniversitario -->
      <img
        src="${esc(logoUrl)}"
        alt="CEFI Parauniversitario"
        style="position:absolute;top:14px;right:20px;width:154px;height:154px;object-fit:contain;z-index:2;pointer-events:none"
      >

      <!-- Contenido tipográfico alineado al formato oficial -->
      <div style="position:relative;z-index:2;height:100%;padding:22px 26px 18px 26px;display:flex;flex-direction:column;justify-content:space-between;box-sizing:border-box">
        <div style="max-width:235px">
          <div style="font-family:'Bebas Neue','Helvetica Neue',Arial,sans-serif;font-size:21px;line-height:1.08;letter-spacing:0.025em;color:#0a456c;text-transform:uppercase">
            ${esc(programaTexto)}
          </div>
          ${bloqueFoto}
        </div>

        <div>
          <div style="font-size:13.5px;color:#334155;font-weight:500;margin-bottom:2px">
            Código: ${esc(codigoTexto)}
          </div>
          <div style="font-family:'Bebas Neue','Helvetica Neue',Arial,sans-serif;font-size:32px;line-height:1.02;letter-spacing:0.02em;color:#0a456c;text-transform:uppercase;margin-bottom:3px;max-width:415px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
            ${esc(nombreTexto)}
          </div>
          <div style="font-size:15.5px;font-weight:600;color:#0a456c;margin-bottom:4px">
            Cédula: ${esc(d.identificacion)}
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
            <div style="font-size:13.5px;color:#334155;font-weight:500">
              ${esc(validezTexto)}
            </div>
            ${ICONOS_REDES_SVG}
          </div>
        </div>
      </div>
    </div>
  `;
}

function render() {
  const grupo = $('filtroGrupo').value;
  const lista = estudiantes.filter((e) => !grupo || e.grupoId === grupo);
  const gestiona = puedeGestionar();
  $('btnGenerarGrupo').classList.toggle('d-none', !gestiona);
  $('tbodyCarnes').innerHTML = lista
    .map((e) => {
      const est = estadoCarne(e);
      const necesitaNuevo = est !== 'vigente';
      return `<tr>
      <td>
        <div class="fw-semibold">${esc(e.nombre)}${e.matriculado ? '' : ' <span class="badge bg-secondary ms-1">No matriculado</span>'}</div>
        <div class="small text-muted">${esc(codigoEstudiante(e))}</div>
      </td>
      <td>${esc(e.identificacion) || '—'}</td>
      <td>${esc(nombrePrograma(e.programa))}</td>
      <td>${esc(nombreGrupo(e.grupoId))}</td>
      <td>${fotos[e.id] ? '<i class="fas fa-check text-success"></i>' : '—'}</td>
      <td><span class="badge ${ESTADOS[est].badge}">${ESTADOS[est].label}</span></td>
      <td class="text-end">${
        gestiona
          ? `
        <button type="button" class="btn btn-sm btn-outline-secondary" data-accion="foto" data-id="${e.id}">Foto</button>
        <button type="button" class="btn btn-sm btn-outline-primary" data-accion="previa" data-id="${e.id}">${necesitaNuevo ? 'Generar' : 'Vista previa'}</button>
        <button type="button" class="btn btn-sm btn-outline-success" data-accion="descargar" data-id="${e.id}">Descargar PDF</button>`
          : '<span class="text-muted small">Solo consulta</span>'
      }</td></tr>`;
    })
    .join('');
  const vacio = $('mensajeVacio');
  vacio.classList.toggle('d-none', lista.length > 0);
  vacio.textContent = 'No hay estudiantes matriculados en el grupo';
}

// HU-07-01 / HU-07-02: validar y mostrar vista previa antes de generar
function abrirPrevia(e) {
  if (!e.matriculado) {
    showToast('Solo se pueden generar carnés de estudiantes matriculados', 'warning');
    return;
  }
  const falta = datosFaltantes(e);
  if (falta.length) {
    showToast(
      `No se puede generar el carné. Complete en el registro del estudiante: ${falta.join(', ')}.`,
      'warning',
      8000
    );
    return;
  }
  pendiente = e;
  $('contenidoPrevia').innerHTML = htmlCarne(datosCarne(e), fotos[e.id]);
  modalPrevia.show();
}

$('btnConfirmarGeneracion').addEventListener('click', () => {
  if (!pendiente) {
    return;
  }
  carnes[pendiente.id] = { snapshot: datosCarne(pendiente), generadoEn: hoy() };
  guardar();
  modalPrevia.hide();
  render();
  showToast('Carné generado correctamente', 'success');
});

$('btnCancelarGeneracion').addEventListener('click', () => {
  modalPrevia.hide();
  showToast('Generación cancelada. El registro se conserva sin cambios.', 'info');
});

// HU-07-03: descarga en PDF (el usuario elige "Guardar como PDF" en el diálogo de impresión)
function descargar(e) {
  const est = estadoCarne(e);
  if (est === 'sin_generar') {
    showToast('Debe generar el carné primero', 'warning');
    return;
  }
  if (est !== 'vigente') {
    showToast('El carné no está vigente. Debe generarlo nuevamente', 'warning');
    return;
  }
  const ventana = window.open('', '_blank');
  if (!ventana) {
    showToast('El navegador bloqueó la ventana emergente. Permítala e intente de nuevo', 'warning');
    return;
  }

  const snap = {
    codigo: carnes[e.id].snapshot.codigo || codigoEstudiante(e),
    ...carnes[e.id].snapshot
  };

  ventana.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>Carné CEFI — ${esc(e.nombre)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap" rel="stylesheet">
  <style>
    @page { size: auto; margin: 12mm; }
    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 24px;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      background: #ffffff;
    }
    @media print {
      body { margin: 0; }
      .cefi-id-card { box-shadow: none !important; }
    }
  </style>
</head>
<body>
  ${htmlCarne(snap, fotos[e.id])}
  <script>
    window.addEventListener('load', () => {
      const esperarFuentes = document.fonts ? document.fonts.ready : Promise.resolve();
      esperarFuentes.then(() => setTimeout(() => window.print(), 250));
    });
  </script>
</body>
</html>`);
  ventana.document.close();
}

// HU-07-04: fotografía
$('formFoto').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const error = $('errorFoto');
  const file = $('fotoArchivo').files[0];
  const invalido =
    !file || !['image/png', 'image/jpeg'].includes(file.type) || file.size > 2 * 1024 * 1024;
  if (invalido) {
    error.textContent = 'Archivo de fotografía no válido';
    error.classList.remove('d-none');
    return;
  }
  const lector = new FileReader();
  lector.onload = () => {
    fotos[$('fotoEstudianteId').value] = lector.result;
    if (!guardar()) {
      showToast('No se pudo guardar la fotografía (almacenamiento local lleno)', 'warning');
    } else {
      showToast('Fotografía guardada correctamente', 'success');
    }
    modalFoto.hide();
    render();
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
    caja.classList.remove('d-none');
    return;
  }
  const omitidos = [];
  let generados = 0;
  lista.forEach((e) => {
    const falta = datosFaltantes(e);
    if (falta.length) {
      omitidos.push(`${e.nombre} (falta: ${falta.join(', ')})`);
      return;
    }
    carnes[e.id] = { snapshot: datosCarne(e), generadoEn: hoy() };
    generados += 1;
  });
  guardar();
  render();
  caja.innerHTML = `Carnés generados: <strong>${generados}</strong>.${
    omitidos.length ? `<br>Omitidos por datos incompletos: ${omitidos.map(esc).join('; ')}.` : ''
  }`;
  caja.classList.remove('d-none');
}

// Eventos
$('tbodyCarnes').addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-accion]');
  if (!btn) {
    return;
  }
  const e = estudiantes.find((x) => x.id === btn.dataset.id);
  if (!e) {
    return;
  }
  if (btn.dataset.accion === 'previa') {
    abrirPrevia(e);
  }
  if (btn.dataset.accion === 'descargar') {
    descargar(e);
  }
  if (btn.dataset.accion === 'foto') {
    $('fotoEstudianteId').value = e.id;
    $('modalFotoTitulo').textContent = `Fotografía — ${e.nombre}`;
    $('fotoArchivo').value = '';
    $('errorFoto').classList.add('d-none');
    modalFoto.show();
  }
});

$('filtroGrupo').addEventListener('change', () => {
  $('resultadoGrupo').classList.add('d-none');
  render();
});

$('btnGenerarGrupo').addEventListener('click', generarGrupo);

// setTimeout para que roles.js guarde el rol nuevo antes de volver a pintar
document.getElementById('roleSwitcher')?.addEventListener('change', () => setTimeout(render, 0));

$('filtroGrupo').innerHTML = `<option value="">Todos los grupos</option>${GRUPOS.map(
  (g) => `<option value="${g.id}">${esc(g.nombre)}</option>`
).join('')}`;
render();
