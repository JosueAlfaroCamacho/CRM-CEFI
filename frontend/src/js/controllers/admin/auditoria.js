// M19 — Bitácora de Auditoría con verificación de integridad (HU-19-01 a HU-19-05)
// Responsable: Kevin Salas · Rama: feat/auditoria-integridad

import { hasAccess } from '../../core/roles.js';
import { showToast } from '../../views/feedback/toast.js';
import { confirmDialog } from '../../views/dialogs/confirm-dialog.js';
import {
  listarAuditoria,
  registrarAuditoria,
  migrarSiEsNecesario,
  verificarIntegridad,
  sembrarEjemplos,
  alterarRegistroParaPruebas,
  borrarUltimoParaPruebas,
  restablecerAuditoria
} from '../../models/admin/audit-log.js';

const ROLES_PAGINA = 'direccion,administrador';
const MAX_FILAS = 200;

const esc = (s = '') => {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
};

const fechaHora = (iso) =>
  new Date(iso).toLocaleString('es-CR', { dateStyle: 'short', timeStyle: 'medium' });

const ACCIONES = {
  crear_usuario: 'Crear usuario',
  editar_usuario: 'Editar usuario',
  cambiar_rol: 'Cambiar rol',
  deshabilitar_usuario: 'Deshabilitar usuario',
  habilitar_usuario: 'Habilitar usuario',
  cambiar_plazo: 'Cambiar plazo',
  atender_alerta: 'Atender alerta',
  cambiar_frecuencia: 'Cambiar frecuencia',
  activar_regla: 'Activar regla',
  desactivar_regla: 'Desactivar regla',
  verificar_integridad: 'Verificar integridad',
  exportar_bitacora: 'Exportar bitácora',
  acceso_no_autorizado: 'Acceso no autorizado'
};
const accionLabel = (a) => ACCIONES[a] ?? a.replaceAll('_', ' ');

const BADGE_MODULO = (m) => (m === 'Seguridad' ? 'bg-danger' : 'bg-primary');

// Evita que una celda de CSV se interprete como fórmula en Excel
const csvCelda = (valor) => {
  let t = String(valor ?? '');
  if (/^[=+\-@]/.test(t)) t = `'${t}`;
  return `"${t.replaceAll('"', '""')}"`;
};

document.addEventListener('DOMContentLoaded', () => {
  const tbody = document.getElementById('auditoriaTbody');
  if (!tbody) return;

  const buscar = document.getElementById('audBuscar');
  const fUsuario = document.getElementById('audUsuario');
  const fModulo = document.getElementById('audModulo');
  const fAccion = document.getElementById('audAccion');
  const fDesde = document.getElementById('audDesde');
  const fHasta = document.getElementById('audHasta');
  const resultado = document.getElementById('integridadResultado');
  const kpiIntegridad = document.getElementById('kpiIntegridad');

  let estadoIntegridad = 'sin-verificar';

  // ---------- Filtros ----------
  function llenarSelect(select, etiqueta, valores, mapa = (v) => v) {
    const actual = select.value;
    select.innerHTML = `<option value="">${etiqueta}</option>${valores
      .map((v) => `<option value="${esc(v)}">${esc(mapa(v))}</option>`)
      .join('')}`;
    select.value = valores.includes(actual) ? actual : '';
  }

  function actualizarOpciones(todos) {
    const unicos = (campo) => [...new Set(todos.map((r) => r[campo]))].sort();
    llenarSelect(fUsuario, 'Todos los usuarios', unicos('usuario'));
    llenarSelect(fModulo, 'Todos los módulos', unicos('modulo'));
    llenarSelect(fAccion, 'Todas las acciones', unicos('accion'), accionLabel);
  }

  function filtrar(todos) {
    const q = buscar.value.trim().toLowerCase();
    const desde = fDesde.value ? new Date(`${fDesde.value}T00:00:00`) : null;
    const hasta = fHasta.value ? new Date(`${fHasta.value}T23:59:59.999`) : null;

    return todos
      .filter((r) => !fUsuario.value || r.usuario === fUsuario.value)
      .filter((r) => !fModulo.value || r.modulo === fModulo.value)
      .filter((r) => !fAccion.value || r.accion === fAccion.value)
      .filter((r) => !desde || new Date(r.fecha) >= desde)
      .filter((r) => !hasta || new Date(r.fecha) <= hasta)
      .filter(
        (r) => !q || r.detalle.toLowerCase().includes(q) || r.usuario.toLowerCase().includes(q)
      )
      .sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  }

  // ---------- Render ----------
  function renderKpis(todos) {
    document.getElementById('kpiTotal').textContent = todos.length;
    document.getElementById('kpiSeguridad').textContent = todos.filter(
      (r) => r.accion === 'acceso_no_autorizado'
    ).length;
    const ultimo = [...todos].sort((a, b) => new Date(b.fecha) - new Date(a.fecha))[0];
    document.getElementById('kpiUltimo').textContent = ultimo
      ? fechaHora(ultimo.fecha)
      : 'Sin registros';

    const mapa = {
      'sin-verificar': ['Sin verificar', 'text-muted'],
      integra: ['Íntegra', 'text-success'],
      alterada: ['Alterada', 'text-danger']
    };
    kpiIntegridad.textContent = mapa[estadoIntegridad][0];
    kpiIntegridad.className = `fs-5 fw-bold ${mapa[estadoIntegridad][1]}`;
  }

  function render() {
    const todos = listarAuditoria();
    actualizarOpciones(todos);
    renderKpis(todos);

    const filtrados = filtrar(todos);
    const visibles = filtrados.slice(0, MAX_FILAS);
    document.getElementById('audContador').textContent =
      `Mostrando ${visibles.length} de ${filtrados.length} registro(s)`;
    document.getElementById('audVacio').classList.toggle('d-none', todos.length > 0);

    tbody.innerHTML =
      visibles
        .map(
          (r) => `
        <tr class="${r.accion === 'acceso_no_autorizado' ? 'table-danger' : ''}">
          <td class="small text-nowrap">${fechaHora(r.fecha)}</td>
          <td>
            <div class="fw-semibold">${esc(r.usuario)}</div>
            <div class="small text-muted">${esc(r.correo)}</div>
          </td>
          <td><span class="badge ${BADGE_MODULO(r.modulo)}">${esc(r.modulo)}</span></td>
          <td>${esc(accionLabel(r.accion))}</td>
          <td class="small">${esc(r.detalle)}</td>
          <td><code class="small" title="${esc(r.hash ?? 'sin sello')}">${esc((r.hash ?? '—').slice(0, 10))}</code></td>
        </tr>`
        )
        .join('') ||
      (todos.length
        ? '<tr><td colspan="6" class="text-center text-muted py-4">Ningún registro coincide con los filtros</td></tr>'
        : '');
  }

  // ---------- HU-19-04: intentos de acceso no autorizado ----------
  function registrarSiNoTieneAcceso() {
    if (hasAccess(ROLES_PAGINA)) return false;
    registrarAuditoria(
      'Seguridad',
      'acceso_no_autorizado',
      `Intento de acceso a la Bitácora de Auditoría con el rol ${document.getElementById('roleSwitcher')?.selectedOptions?.[0]?.textContent?.trim() ?? 'sin permiso'}`
    );
    return true;
  }

  // ---------- HU-19-03: verificación de integridad ----------
  document.getElementById('btnVerificar').addEventListener('click', () => {
    const res = verificarIntegridad();
    estadoIntegridad = res.ok ? 'integra' : 'alterada';

    resultado.className = `alert mb-3 ${res.ok ? 'alert-success' : 'alert-danger'}`;
    resultado.innerHTML = res.ok
      ? `<i class="fas fa-shield-check me-2"></i><strong>Cadena íntegra.</strong> Se verificaron ${res.total} registro(s) sin encontrar alteraciones.`
      : `<i class="fas fa-triangle-exclamation me-2"></i><strong>Se detectó una alteración</strong> cerca del registro #${res.posicion} (${esc(res.id)}). ${esc(res.motivo)}`;
    resultado.classList.remove('d-none');

    registrarAuditoria(
      'Auditoría',
      'verificar_integridad',
      res.ok
        ? `Resultado: íntegra (${res.total} registros)`
        : `Resultado: alterada en #${res.posicion}`
    );
    render();
  });

  // ---------- Exportar CSV ----------
  document.getElementById('btnExportar').addEventListener('click', () => {
    const filas = filtrar(listarAuditoria());
    if (filas.length === 0) {
      showToast('No hay registros para exportar', 'warning');
      return;
    }
    const encabezado = ['Fecha', 'Usuario', 'Correo', 'Módulo', 'Acción', 'Detalle', 'Sello'];
    const lineas = filas.map((r) =>
      [fechaHora(r.fecha), r.usuario, r.correo, r.modulo, accionLabel(r.accion), r.detalle, r.hash]
        .map(csvCelda)
        .join(',')
    );
    const csv = `\uFEFF${[encabezado.map(csvCelda).join(','), ...lineas].join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `bitacora-auditoria-${new Date().toISOString().slice(0, 10)}.csv`;
    enlace.click();
    URL.revokeObjectURL(url);
    registrarAuditoria(
      'Auditoría',
      'exportar_bitacora',
      `Se exportaron ${filas.length} registro(s) a CSV`
    );
    showToast('Bitácora exportada', 'success');
    render();
  });

  // ---------- Herramientas de prueba ----------
  document.getElementById('btnEjemplos').addEventListener('click', () => {
    sembrarEjemplos();
    showToast('Registros de ejemplo cargados', 'info');
    render();
  });

  document.getElementById('btnAlterar').addEventListener('click', () => {
    if (!alterarRegistroParaPruebas()) showToast('No hay registros para alterar', 'warning');
    else showToast('Se alteró un registro. Ahora pulsa "Verificar integridad"', 'warning');
    render();
  });

  document.getElementById('btnBorrar').addEventListener('click', () => {
    if (!borrarUltimoParaPruebas()) showToast('No hay registros para borrar', 'warning');
    else showToast('Se borró el último registro. Ahora pulsa "Verificar integridad"', 'warning');
    render();
  });

  document.getElementById('btnRestablecerAud').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Restablecer bitácora de pruebas',
      message:
        'Se borrarán TODOS los registros de la bitácora de prueba. Esto solo existe para pruebas con datos ficticios.',
      confirmText: 'Restablecer',
      confirmClass: 'btn-danger'
    });
    if (!ok) return;
    restablecerAuditoria();
    estadoIntegridad = 'sin-verificar';
    resultado.classList.add('d-none');
    showToast('Bitácora restablecida', 'info');
    render();
  });

  [buscar, fUsuario, fModulo, fAccion, fDesde, fHasta].forEach((el) =>
    el.addEventListener('input', render)
  );

  document.getElementById('btnLimpiarFiltros').addEventListener('click', () => {
    [buscar, fUsuario, fModulo, fAccion, fDesde, fHasta].forEach((el) => {
      el.value = '';
    });
    render();
  });

  // Al cambiar el rol de prueba: si no tiene acceso se registra el intento
  const switcher = document.getElementById('roleSwitcher');
  if (switcher) {
    switcher.addEventListener('change', () => {
      if (!registrarSiNoTieneAcceso()) render();
    });
  }

  // Carga inicial
  if (!registrarSiNoTieneAcceso()) {
    migrarSiEsNecesario();
    render();
  }
});
