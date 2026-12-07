// Controlador de Recuperación de Contraseña — CEFI Smart Closer (M14: HU-14-05)
// Simulación frontend con mensaje neutro y enlace de un solo uso.

const $ = (id) => document.getElementById(id);

document.addEventListener('DOMContentLoaded', () => {
  const requestForm = $('forgotPasswordForm');
  if (!requestForm) {
    return;
  }

  let enlaceUsado = false;

  function mostrarVista(vistaId) {
    [
      'recoveryRequestView',
      'recoveryConfirmationView',
      'recoveryResetView',
      'recoveryDoneView'
    ].forEach((id) => {
      $(id).classList.toggle('d-none', id !== vistaId);
    });
  }

  // Paso 1: Solicitud neutra (no revela si el correo existe — HU-14-05 esc. 1 y 4)
  requestForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = $('recoveryErrorAlert');
    const correo = $('recoveryEmail').value.trim();

    if (!correo || !$('recoveryEmail').checkValidity()) {
      err.textContent = 'Ingresa un correo institucional válido.';
      err.classList.remove('d-none');
      return;
    }

    err.classList.add('d-none');
    enlaceUsado = false;
    mostrarVista('recoveryConfirmationView');
  });

  // Abrir enlace demo de un solo uso
  $('btnSimularEnlace').addEventListener('click', () => {
    $('resetErrorAlert').classList.add('d-none');
    $('newPassword').value = '';
    $('confirmPassword').value = '';
    mostrarVista('recoveryResetView');
  });

  // Paso 3: Validar y guardar nueva contraseña (HU-14-05 esc. 2)
  $('resetPasswordForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const err = $('resetErrorAlert');
    const p1 = $('newPassword').value;
    const p2 = $('confirmPassword').value;

    if (enlaceUsado) {
      err.textContent = 'Este enlace ya fue utilizado o venció. Solicita uno nuevo.';
      err.classList.remove('d-none');
      return;
    }

    if (p1.length < 8) {
      err.textContent = 'La nueva contraseña debe tener al menos 8 caracteres.';
      err.classList.remove('d-none');
      return;
    }

    if (p1 !== p2) {
      err.textContent = 'Las contraseñas no coinciden.';
      err.classList.remove('d-none');
      return;
    }

    err.classList.add('d-none');
    enlaceUsado = true;
    mostrarVista('recoveryDoneView');
  });

  // Escenario 3: demostrar rechazo al reutilizar enlace invalidado
  $('btnProbarEnlaceUsado').addEventListener('click', () => {
    mostrarVista('recoveryRequestView');
    const err = $('recoveryErrorAlert');
    err.textContent = 'El enlace de recuperación ya fue utilizado o venció. Solicita uno nuevo.';
    err.classList.remove('d-none');
  });
});
