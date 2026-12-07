import { showToast } from '../../views/feedback/toast.js';
import { confirmDialog } from '../../views/dialogs/confirm-dialog.js';
import { ProspectoRepository } from '../../models/prospectos/prospecto-repository.js';
import { DuplicateDetector } from '../../models/prospectos/duplicate-detector.js';

const esc = (s = '') => {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
};

export class DuplicateReviewController {
  constructor(container, repo) {
    this.container = container;
    this.repo = repo;
  }

  init() {
    this.container.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const { action, a, b, principal } = btn.dataset;
      if (action === 'consolidar') this.#consolidar(a, b, principal);
      if (action === 'descartar') this.#descartar(a, b);
    });
    this.render();
  }

  render() {
    const pares = DuplicateDetector.findPairs(this.repo.getAll(), (x, y) =>
      this.repo.isDiscarded(x, y)
    );
    if (!pares.length) {
      this.container.innerHTML =
        '<div class="alert alert-success">No hay posibles duplicados pendientes.</div>';
      return;
    }
    this.container.innerHTML = pares
      .map(
        ({ a, b, criterios }) => `
      <div class="card mb-3"><div class="card-body">
        <p class="mb-2"><span class="badge bg-warning text-dark">${DuplicateDetector.criterioLabel(criterios)}</span></p>
        <div class="row g-3">
          ${[a, b]
            .map(
              (p) => `
            <div class="col-md-6">
              <div class="border rounded p-2 h-100">
                <strong>${esc(p.nombre)}</strong><br>
                <small>Tel: ${esc(p.telefono)} · ${esc(p.programaInteres)} · ${esc(p.estado)}</small><br>
                <small class="text-muted">${p.interacciones.length} interacciones</small>
              </div>
            </div>`
            )
            .join('')}
        </div>
        <div class="mt-3 d-flex flex-wrap gap-2">
          <button class="btn btn-primary btn-sm" data-action="consolidar" data-a="${a.id}" data-b="${b.id}" data-principal="${a.id}">Consolidar (principal: ${esc(a.nombre)})</button>
          <button class="btn btn-outline-primary btn-sm" data-action="consolidar" data-a="${a.id}" data-b="${b.id}" data-principal="${b.id}">Consolidar (principal: ${esc(b.nombre)})</button>
          <button class="btn btn-outline-secondary btn-sm" data-action="descartar" data-a="${a.id}" data-b="${b.id}">No es duplicado</button>
        </div>
      </div></div>`
      )
      .join('');
  }

  async #consolidar(a, b, principalId) {
    const secundarioId = principalId === a ? b : a;
    const ok = await confirmDialog({
      title: 'Consolidar registros',
      message:
        'Se unificarán ambos expedientes y se transferirá todo el historial al principal. ¿Continuar?',
      confirmText: 'Consolidar',
      cancelText: 'Cancelar'
    });
    if (!ok) return;
    try {
      this.repo.merge(principalId, secundarioId);
    } catch (err) {
      showToast(err.message, 'warning'); // p. ej. ambos expedientes ya tienen matrícula vinculada
      return;
    }
    showToast('Registros consolidados correctamente', 'success');
    this.render();
  }

  #descartar(a, b) {
    this.repo.discardPair(a, b);
    showToast('Par marcado como "No es duplicado"', 'info');
    this.render();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('paresDuplicados');
  if (container) new DuplicateReviewController(container, new ProspectoRepository()).init();
});
