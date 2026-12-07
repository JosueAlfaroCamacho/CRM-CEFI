// M14 — Administración de Usuarios y Control de Acceso (HU-14-01 a HU-14-03)
// Responsable: Kevin Salas · Rama: feat/usuarios-roles

import { getActiveUser } from '../../core/roles.js';
import { showToast } from '../../views/feedback/toast.js';
import { confirmDialog } from '../../views/dialogs/confirm-dialog.js';
import { ROLES, UsuariosRepository, rolLabel, rolBadge } from '../../models/admin/usuarios-repository.js';

const esc = (s = '') => {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
};

const iniciales = (nombre) =>
  nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

document.addEventListener('DOMContentLoaded', () => {
  const tbody = document.getElementById('usuariosTbody');
  if (!tbody) return;

  const repo = new UsuariosRepository();
  const form = document.getElementById('usuarioForm');
  const modalEl = document.getElementById('usuarioModal');
  const modal = new window.bootstrap.Modal(modalEl);
  const modalTitle = document.getElementById('usuarioModalTitle');
  const formError = document.getElementById('usuarioFormError');
  const buscar = document.getElementById('usuarioBuscar');
  const filtroRol = document.getElementById('filtroRol');
  const filtroEstado = document.getElementById('filtroEstado');
  const rolSelect = form.elements.rol;

  // Catálogos
  rolSelect.innerHTML = `<option value="">Seleccione…</option>${ROLES.map(
    (r) => `<option value="${r.id}">${r.label}</option>`
  ).join('')}`;
  filtroRol.innerHTML = `<option value="">Todos los roles</option>${ROLES.map(
    (r) => `<option value="${r.id}">${r.label}</option>`
  ).join('')}`;

  // ---------- Render ----------
  function renderKpis(lista) {
    document.getElementById('kpiTotal').textContent = lista.length;
    document.getElementById('kpiActivos').textContent = lista.filter((u) => u.activo).length;
    document.getElementById('kpiInactivos').textContent = lista.filter((u) => !u.activo).length;
  }

  function render() {
    const todos = repo.listar();
    renderKpis(todos);

    const q = buscar.value.trim().toLowerCase();
    const rol = filtroRol.value;
    const estado = filtroEstado.value;

    const filas = todos
      .filter(
        (u) =>
          !q ||
          u.nombre.toLowerCase().includes(q) ||
          u.correo.includes(q) ||
          u.identificacion.includes(q)
      )
      .filter((u) => !rol || u.rol === rol)
      .filter((u) => !estado || (estado === 'activo' ? u.activo : !u.activo))
      .map(
        (u) => `
        <tr class="${u.activo ? '' : 'table-light text-muted'}">
          <td>
            <div class="d-flex align-items-center gap-2">
              <span class="badge rounded-circle bg-cefi-navy d-inline-flex align-items-center justify-content-center" style="width:36px;height:36px;">${esc(iniciales(u.nombre))}</span>
              <div>
                <div class="fw-semibold">${esc(u.nombre)}</div>
                <div class="small text-muted">${esc(u.correo)}</div>
              </div>
            </div>
          </td>
          <td>${esc(u.identificacion)}</td>
          <td><span class="badge ${rolBadge(u.rol)}">${esc(rolLabel(u.rol))}</span></td>
          <td><span class="badge ${u.activo ? 'bg-success' : 'bg-secondary'}">${u.activo ? 'Activo' : 'Deshabilitado'}</span></td>
          <td class="text-end text-nowrap">
            <button class="btn btn-sm btn-outline-primary" data-accion="editar" data-id="${u.id}" title="Editar / cambiar rol">
              <i class="fas fa-pen"></i>
            </button>
            <button class="btn btn-sm ${u.activo ? 'btn-outline-danger' : 'btn-outline-success'}" data-accion="estado" data-id="${u.id}" title="${u.activo ? 'Deshabilitar' : 'Habilitar'} cuenta">
              <i class="fas ${u.activo ? 'fa-user-slash' : 'fa-user-check'}"></i>
            </button>
          </td>
        </tr>`
      );

    tbody.innerHTML =
      filas.join('') ||
      '<tr><td colspan="5" class="text-center text-muted py-4">Sin usuarios que coincidan con el filtro</td></tr>';
  }

  // ---------- Formulario ----------
  function abrirModal(usuario = null) {
    form.reset();
    form.classList.remove('was-validated');
    formError.classList.add('d-none');
    form.elements.id.value = usuario?.id ?? '';
    modalTitle.textContent = usuario ? 'Editar usuario / cambiar rol' : 'Nuevo usuario';
    if (usuario) {
      form.elements.nombre.value = usuario.nombre;
      form.elements.identificacion.value = usuario.identificacion;
      form.elements.correo.value = usuario.correo;
      form.elements.rol.value = usuario.rol;
    }
    modal.show();
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    formError.classList.add('d-none');

    // HU-14-01 esc. 2: campos obligatorios
    if (!form.checkValidity()) {
      form.classList.add('was-validated');
      return;
    }

    const datos = {
      nombre: form.elements.nombre.value,
      identificacion: form.elements.identificacion.value,
      correo: form.elements.correo.value,
      rol: form.elements.rol.value
    };
    const id = form.elements.id.value;
    const res = id ? repo.actualizar(id, datos) : repo.crear(datos);

    if (!res.ok) {
      formError.textContent = res.error;
      formError.classList.remove('d-none');
      return;
    }

    modal.hide();
    showToast(
      id ? 'Usuario actualizado correctamente' : 'Usuario registrado correctamente',
      'success'
    );
    render();
  });

  document.getElementById('btnNuevoUsuario').addEventListener('click', () => abrirModal());

  // ---------- Acciones de la tabla ----------
  tbody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-accion]');
    if (!btn) return;
    const usuario = repo.obtener(btn.dataset.id);
    if (!usuario) return;

    if (btn.dataset.accion === 'editar') {
      abrirModal(usuario);
      return;
    }

    // HU-14-03: habilitar / deshabilitar con confirmación
    const nuevoEstado = !usuario.activo;
    const ok = await confirmDialog({
      title: nuevoEstado ? 'Habilitar cuenta' : 'Deshabilitar cuenta',
      message: nuevoEstado
        ? `¿Habilitar la cuenta de <strong>${esc(usuario.nombre)}</strong>?`
        : `¿Deshabilitar la cuenta de <strong>${esc(usuario.nombre)}</strong>? Se cerrará su sesión activa y se conservará todo su historial.`,
      confirmText: nuevoEstado ? 'Habilitar' : 'Deshabilitar',
      confirmClass: nuevoEstado ? 'btn-success' : 'btn-danger'
    });
    if (!ok) return;

    const res = repo.cambiarEstado(usuario.id, nuevoEstado, getActiveUser().email);
    if (!res.ok) {
      showToast(res.error, 'warning');
      return;
    }
    showToast(nuevoEstado ? 'Cuenta habilitada' : 'Cuenta deshabilitada', 'success');
    render();
  });

  [buscar, filtroRol, filtroEstado].forEach((el) => el.addEventListener('input', render));

  render();
});
