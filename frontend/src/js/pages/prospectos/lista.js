import { PROGRAMAS_CEFI, MEDIOS_CAPTACION } from '../../core/constants.js';
import { PROSPECT_STATES } from '../../core/state-machine.js';
import { showToast } from '../../utils/toast.js';
import { ProspectoRepository } from './prospecto-repository.js';
import { DuplicateDetector } from './duplicate-detector.js';
import { DuplicateResolutionDialog } from './duplicate-resolution-dialog.js';

const OBLIGATORIOS = ['nombre', 'telefono', 'medioCaptacion', 'programaInteres', 'fechaPrimerContacto'];

const esc = (s = '') => {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
};

export class ProspectoFormController {
  constructor(form, repo, onChange = () => { }) {
    this.form = form;
    this.repo = repo;
    this.onChange = onChange;
  }

  init() {
    this.#fillSelects();
    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.#submit();
    });
  }

  #fillSelects() {
    const prog = this.form.elements.programaInteres;
    const medio = this.form.elements.medioCaptacion;
    if (prog) prog.innerHTML = '<option value="">Seleccione…</option>' + PROGRAMAS_CEFI.map((p) => `<option value="${p.id}">${p.nombre}</option>`).join('');
    if (medio) medio.innerHTML = '<option value="">Seleccione…</option>' + MEDIOS_CAPTACION.map((m) => `<option>${m}</option>`).join('');
  }

  #readData() {
    return Object.fromEntries(OBLIGATORIOS.map((k) => [k, (this.form.elements[k]?.value || '').trim()]));
  }

  async #submit() {
    const data = this.#readData();

    // HU-01-01 esc. 2
    const faltantes = OBLIGATORIOS.filter((k) => !data[k]);
    OBLIGATORIOS.forEach((k) => this.form.elements[k]?.classList.toggle('is-invalid', faltantes.includes(k)));
    if (faltantes.length) {
      showToast('Complete los campos obligatorios', 'warning');
      return;
    }

    // HU-16-01 / HU-16-03: validación centralizada
    const matches = DuplicateDetector.findMatches(data, this.repo.getVisibles());
    if (!matches.length) {
      this.repo.create(data);
      showToast('Prospecto registrado correctamente', 'success');
      return this.#done();
    }

    const { accion, prospectoId } = await DuplicateResolutionDialog.show(matches);

    if (accion === 'usar_existente') {
      const nota = `Nueva interacción desde registro (${data.medioCaptacion}, ${data.programaInteres})`;
      this.repo.addInteraccion(prospectoId, nota);
      showToast('Interacción agregada al expediente existente', 'info');
      window.location.href = `/pages/prospectos/expediente.html?id=${encodeURIComponent(prospectoId)}`;
    } else if (accion === 'persona_distinta') {
      this.repo.create(data, { confirmadoPersonaDistinta: true });
      showToast('Prospecto registrado correctamente', 'success');
      this.#done();
    } else {
      showToast('Registro cancelado', 'info'); // no se altera nada (HU-01-01 esc. 4)
    }
  }

  #done() {
    this.form.reset();
    this.onChange();
  }
}

export class ProspectoListController {
  constructor(tbody, repo) {
    this.tbody = tbody;
    this.repo = repo;
  }

  render(filtro = '') {
    const q = filtro.toLowerCase();
    const rows = this.repo
      .getVisibles()
      .filter((p) => !q || p.nombre.toLowerCase().includes(q) || p.telefono.includes(q))
      .map((p) => {
        const st = PROSPECT_STATES[p.estado];
        const prog = PROGRAMAS_CEFI.find((x) => x.id === p.programaInteres)?.nombre || p.programaInteres;
        return `<tr>
          <td>${esc(p.nombre)}</td><td>${esc(p.telefono)}</td><td>${esc(prog)}</td>
          <td><span class="badge ${st.badge}">${st.label}</span></td>
          <td>${esc(p.fechaPrimerContacto)}</td></tr>`;
      });
    this.tbody.innerHTML = rows.join('') || '<tr><td colspan="5" class="text-center text-muted">Sin prospectos</td></tr>';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('prospectoForm');
  const tbody = document.getElementById('prospectosTbody');
  if (!form || !tbody) return;
  const repo = new ProspectoRepository();
  const list = new ProspectoListController(tbody, repo);
  new ProspectoFormController(form, repo, () => list.render()).init();

  const buscador = document.getElementById('prospectoBuscar');
  const termino = new URLSearchParams(location.search).get('q') || '';
  if (buscador) {
    buscador.value = termino;
    buscador.addEventListener('input', (e) => list.render(e.target.value));
  }
  list.render(termino);
});