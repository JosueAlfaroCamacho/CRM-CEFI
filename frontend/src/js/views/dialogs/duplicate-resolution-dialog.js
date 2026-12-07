const escapeHtml = (s = '') => {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
};

// Resuelve con: 'usar_existente' | 'persona_distinta' | 'cancelar'
// Si es 'usar_existente' devuelve también el id del expediente elegido.
export class DuplicateResolutionDialog {
  static show(matches) {
    return new Promise((resolve) => {
      const id = `dup-modal-${Date.now()}`;
      const items = matches
        .map(
          (m, i) => `
        <label class="list-group-item d-flex gap-2">
          <input class="form-check-input mt-1" type="radio" name="dupChoice" value="${m.prospecto.id}" ${i === 0 ? 'checked' : ''}>
          <span>
            <strong>${escapeHtml(m.prospecto.nombre)}</strong> · ${escapeHtml(m.prospecto.telefono)}<br>
            <small class="text-muted">Coincide por: ${m.criterios.includes('telefono') ? 'teléfono' : ''}${m.criterios.length > 1 ? ' y ' : ''}${m.criterios.includes('nombre') ? 'nombre' : ''}</small>
          </span>
        </label>`
        )
        .join('');

      document.body.insertAdjacentHTML(
        'beforeend',
        `
        <div class="modal fade" id="${id}" tabindex="-1" data-bs-backdrop="static" aria-hidden="true">
          <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content">
              <div class="modal-header">
                <h5 class="modal-title"><i class="fas fa-exclamation-triangle text-warning me-2"></i>Posible prospecto duplicado</h5>
              </div>
              <div class="modal-body">
                <p>Se encontraron expedientes con datos similares:</p>
                <div class="list-group mb-2">${items}</div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-action="cancelar">Cancelar</button>
                <button type="button" class="btn btn-outline-primary" data-action="persona_distinta">Registrar como persona distinta</button>
                <button type="button" class="btn btn-primary" data-action="usar_existente">Usar expediente existente</button>
              </div>
            </div>
          </div>
        </div>`
      );

      const el = document.getElementById(id);
      const modal = new window.bootstrap.Modal(el);
      let decided = false;

      const finish = (accion) => {
        if (decided) return;
        decided = true;
        const chosen = el.querySelector('input[name="dupChoice"]:checked');
        modal.hide();
        resolve({ accion, prospectoId: chosen ? chosen.value : null });
      };

      el.querySelectorAll('[data-action]').forEach((btn) =>
        btn.addEventListener('click', () => finish(btn.dataset.action))
      );
      el.addEventListener('hidden.bs.modal', () => {
        finish('cancelar');
        el.remove();
      });
      modal.show();
    });
  }
}