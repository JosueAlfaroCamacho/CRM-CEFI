// Controlador de Inicio de Sesión — CEFI Smart Closer (M14: HU-14-04 / HU-19-05)
// Validación frontend con cuentas demo sincronizadas con UsuariosRepository (IN02 §5.14).

import { clearAuthSession, markAuthSession, setActiveRole } from '../../core/roles.js';
import { storage } from '../../core/storage.js';
import { UsuariosRepository } from '../../models/admin/usuarios-repository.js';
import { registrarAuditoria } from '../../models/admin/audit-log.js';

const $ = (id) => document.getElementById(id);

const DEMO_PASSWORD = 'cefi2026';
const MAX_INTENTOS_FALLIDOS = 3;
const KEY_REMEMBER = 'auth_remember_email';
const KEY_INTENTOS = 'auth_login_attempts';

function normalizarCorreo(correo = '') {
  return String(correo).trim().toLowerCase();
}

function obtenerMapaIntentos() {
  return storage.get(KEY_INTENTOS, {});
}

function guardarMapaIntentos(mapa) {
  storage.set(KEY_INTENTOS, mapa);
}

document.addEventListener('DOMContentLoaded', () => {
  const form = $('loginForm');
  if (!form) {
    return;
  }

  // Al entrar a la pantalla de inicio de sesión se reinicia la sesión activa
  clearAuthSession();

  const emailInput = $('loginEmail');
  const passwordInput = $('loginPassword');
  const rememberCheck = $('rememberEmailCheck');
  const errorAlert = $('loginErrorAlert');
  const inactivityAlert = $('loginInactivityAlert');
  const toggleBtn = $('togglePasswordBtn');
  const toggleIcon = $('togglePasswordIcon');
  const submitBtn = $('loginSubmitBtn');

  const usuariosRepo = new UsuariosRepository();

  function mostrarError(mensajeHtml) {
    errorAlert.innerHTML = mensajeHtml;
    errorAlert.classList.remove('d-none');
  }

  function limpiarError() {
    errorAlert.classList.add('d-none');
    errorAlert.textContent = '';
  }

  // HU-14-04 esc. 4: aviso si regresó por cierre de sesión inactiva
  const params = new URLSearchParams(window.location.search);
  if (params.get('motivo') === 'inactividad' && inactivityAlert) {
    inactivityAlert.classList.remove('d-none');
  }

  // Restaurar correo recordado si existe
  const correoRecordado = storage.get(KEY_REMEMBER, '');
  if (correoRecordado) {
    emailInput.value = correoRecordado;
    rememberCheck.checked = true;
  }

  // Mostrar / ocultar contraseña
  toggleBtn.addEventListener('click', () => {
    const visible = passwordInput.type === 'text';
    passwordInput.type = visible ? 'password' : 'text';
    toggleIcon.className = visible ? 'fas fa-eye' : 'fas fa-eye-slash';
  });

  // Accesos rápidos de prueba por rol
  $('demoAccountsGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-demo-email]');
    if (!btn) {
      return;
    }
    limpiarError();
    emailInput.value = btn.dataset.demoEmail;
    passwordInput.value = DEMO_PASSWORD;
    passwordInput.focus();
  });

  // Enlace dentro del aviso de bloqueo para desbloquear en pruebas demo
  errorAlert.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-desbloquear]');
    if (!btn) {
      return;
    }
    const correo = btn.dataset.desbloquear;
    const mapa = obtenerMapaIntentos();
    delete mapa[correo];
    guardarMapaIntentos(mapa);
    limpiarError();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    limpiarError();

    const correo = normalizarCorreo(emailInput.value);
    const clave = passwordInput.value;

    if (!correo || !clave.trim()) {
      mostrarError(
        '<i class="fas fa-circle-exclamation me-2"></i>Complete su correo y contraseña.'
      );
      return;
    }

    const intentosMapa = obtenerMapaIntentos();
    const fallosPrevios = intentosMapa[correo] || 0;

    // HU-14-04 esc. 3: bloqueo preventivo tras intentos fallidos consecutivos
    if (fallosPrevios >= MAX_INTENTOS_FALLIDOS) {
      mostrarError(
        `<i class="fas fa-lock me-2"></i>Cuenta bloqueada temporalmente por superar ${MAX_INTENTOS_FALLIDOS} intentos fallidos. ` +
          `<button type="button" class="btn btn-link btn-sm p-0 ms-1 align-baseline text-danger fw-semibold" data-desbloquear="${correo}">Desbloquear (prueba)</button>`
      );
      return;
    }

    const usuario = usuariosRepo.listar().find((u) => normalizarCorreo(u.correo) === correo);

    // HU-14-03 esc. 2: cuenta deshabilitada
    if (usuario && !usuario.activo && clave === DEMO_PASSWORD) {
      registrarAuditoria(
        'Seguridad',
        'acceso_cuenta_deshabilitada',
        `Intento de ingreso con cuenta deshabilitada: ${correo}`
      );
      mostrarError(
        '<i class="fas fa-ban me-2"></i>Esta cuenta no está habilitada. Comuníquese con el administrador.'
      );
      return;
    }

    // HU-14-04 esc. 2: credenciales inválidas sin revelar qué dato falló (ni guardar contraseña en HU-19-05)
    if (!usuario || !usuario.activo || clave !== DEMO_PASSWORD) {
      const nuevosFallos = fallosPrevios + 1;
      intentosMapa[correo] = nuevosFallos;
      guardarMapaIntentos(intentosMapa);

      registrarAuditoria(
        'Seguridad',
        'intento_fallido_login',
        `Intento fallido de inicio de sesión para ${correo} (intento ${nuevosFallos}/${MAX_INTENTOS_FALLIDOS})`
      );

      if (nuevosFallos >= MAX_INTENTOS_FALLIDOS) {
        registrarAuditoria(
          'Seguridad',
          'bloqueo_preventivo_cuenta',
          `Bloqueo preventivo aplicado a ${correo} tras ${MAX_INTENTOS_FALLIDOS} intentos fallidos`
        );
        mostrarError(
          `<i class="fas fa-lock me-2"></i>Cuenta bloqueada temporalmente tras ${MAX_INTENTOS_FALLIDOS} intentos fallidos consecutivos. ` +
            `<button type="button" class="btn btn-link btn-sm p-0 ms-1 align-baseline text-danger fw-semibold" data-desbloquear="${correo}">Desbloquear (prueba)</button>`
        );
        return;
      }

      mostrarError(
        '<i class="fas fa-circle-exclamation me-2"></i>Usuario o contraseña incorrectos.'
      );
      return;
    }

    // HU-14-04 esc. 1: inicio exitoso
    delete intentosMapa[correo];
    guardarMapaIntentos(intentosMapa);

    if (rememberCheck.checked) {
      storage.set(KEY_REMEMBER, usuario.correo);
    } else {
      storage.remove(KEY_REMEMBER);
    }

    setActiveRole(usuario.rol);
    markAuthSession();
    registrarAuditoria(
      'Seguridad',
      'inicio_sesion_exitoso',
      `Inicio de sesión exitoso de ${usuario.nombre} (${usuario.correo})`
    );

    submitBtn.disabled = true;
    submitBtn.innerHTML =
      '<span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Ingresando...';

    setTimeout(() => {
      window.location.href = '../../index.html';
    }, 280);
  });
});
