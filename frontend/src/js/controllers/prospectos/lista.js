import { PROGRAMAS_CEFI, MEDIOS_CAPTACION } from '../../core/constants.js';
import { PROSPECT_STATES } from '../../core/state-machine.js';
import { showToast } from '../../views/feedback/toast.js';
import { ProspectoRepository } from '../../models/prospectos/prospecto-repository.js';
import { DuplicateDetector } from '../../models/prospectos/duplicate-detector.js';
import { DuplicateResolutionDialog } from '../../views/dialogs/duplicate-resolution-dialog.js';
import { PhoneNormalizer, NameNormalizer } from '../../models/prospectos/normalizers.js';
import { hoyLocal } from '../../models/prospectos/fecha-local.js';

const OBLIGATORIOS = [
  'nombre',
  'telefono',
  'medioCaptacion',
  'programaInteres',
  'fechaPrimerContacto'
];

const esc = (s = '') => {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
};

export class ProspectoFormController {
  constructor(form, repo, onChange = () => {}) {
    this.form = form;
    this.repo = repo;
    this.onChange = onChange;
  }

  init() {
    this.#fillSelects();
    this.#fechaPorDefecto();
    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.#submit();
    });
  }

  #fillSelects() {
    const prog = this.form.elements.programaInteres;
    const medio = this.form.elements.medioCaptacion;
    if (prog)
      prog.innerHTML = `<option value="">Seleccione…</option>${PROGRAMAS_CEFI.map(
        (p) => `<option value="${p.id}">${p.nombre}</option>`
      ).join('')}`;
    if (medio)
      medio.innerHTML = `<option value="">Seleccione…</option>${MEDIOS_CAPTACION.map(
        (m) => `<option>${m}</option>`
      ).join('')}`;
  }

  // Fecha en hora local (antes se usaba UTC y después de las 6 p. m. marcaba "mañana")
  #fechaPorDefecto() {
    const f = this.form.elements.fechaPrimerContacto;
    if (f && !f.value) f.value = hoyLocal();
  }

  #readData() {
    return Object.fromEntries(
      OBLIGATORIOS.map((k) => [k, (this.form.elements[k]?.value || '').trim()])
    );
  }

  async #submit() {
    const data = this.#readData();

    // HU-01-01 esc. 2
    const faltantes = OBLIGATORIOS.filter((k) => !data[k]);
    OBLIGATORIOS.forEach((k) =>
      this.form.elements[k]?.classList.toggle('is-invalid', faltantes.includes(k))
    );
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
      // HU-16-01 esc. 1: se abre el expediente existente para AGREGAR la nueva interacción (con fecha,
      // medio y comentario reales). Ya no se inserta una interacción automática sin comentario.
      const q = new URLSearchParams({ id: prospectoId, nueva: '1', medio: data.medioCaptacion });
      showToast('Se abrirá el expediente existente para agregar la interacción', 'info');
      window.location.href = `/pages/prospectos/expediente.html?${q.toString()}`;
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
    this.form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
    this.#fechaPorDefecto();
    this.onChange();
  }
}

export class ProspectoListController {
  constructor(tbody, repo, { contador = null } = {}) {
    this.tbody = tbody;
    this.repo = repo;
    this.contador = contador;
    this.criterios = { texto: '', programaId: '', estadoId: '' };
  }

  // HU-01-04 / HU-17-05 esc. 3: búsqueda por nombre o teléfono + filtros combinados (todos deben cumplirse)
  static filtrar(prospectos, { texto = '', programaId = '', estadoId = '' } = {}) {
    const qNombre = NameNormalizer.tokens(texto).join(' ');
    const qTel = PhoneNormalizer.normalize(texto);
    return prospectos.filter((p) => {
      if (programaId && p.programaInteres !== programaId) return false;
      if (estadoId && p.estado !== estadoId) return false;
      if (!texto.trim()) return true;
      const porNombre = qNombre && NameNormalizer.tokens(p.nombre).join(' ').includes(qNombre);
      const porTelefono = qTel && PhoneNormalizer.normalize(p.telefono).includes(qTel);
      return Boolean(porNombre || porTelefono);
    });
  }

  setCriterios(parcial) {
    this.criterios = { ...this.criterios, ...parcial };
    this.render();
  }

  render() {
    const todos = this.repo.getVisibles();
    const items = ProspectoListController.filtrar(todos, this.criterios);

    if (this.contador) this.contador.textContent = items.length;

    if (!todos.length) {
      // HU-01-03 esc. 2
      this.tbody.innerHTML =
        '<tr><td colspan="6" class="text-center text-muted py-4">No hay prospectos registrados</td></tr>';
      return;
    }
    if (!items.length) {
      // HU-01-04 esc. 4
      this.tbody.innerHTML =
        '<tr><td colspan="6" class="text-center text-muted py-4">No se encontraron prospectos con los criterios indicados</td></tr>';
      return;
    }

    // HU-01-03 esc. 1: nombre, contacto, programa, medio, primer contacto y estado. Esc. 3: abre el expediente.
    this.tbody.innerHTML = items
      .map((p) => {
        const st = PROSPECT_STATES[p.estado];
        const prog =
          PROGRAMAS_CEFI.find((x) => x.id === p.programaInteres)?.nombre || p.programaInteres;
        return `<tr>
          <td><a href="/pages/prospectos/expediente.html?id=${encodeURIComponent(p.id)}">${esc(p.nombre)}</a></td>
          <td>${esc(p.telefono)}</td>
          <td>${esc(prog)}</td>
          <td>${esc(p.medioCaptacion)}</td>
          <td>${esc(p.fechaPrimerContacto)}</td>
          <td><span class="badge ${st.badge}">${st.label}</span></td></tr>`;
      })
      .join('');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('prospectoForm');
  const tbody = document.getElementById('prospectosTbody');
  if (!form || !tbody) return;

  const repo = new ProspectoRepository();
  const list = new ProspectoListController(tbody, repo, {
    contador: document.getElementById('prospectosContador')
  });
  new ProspectoFormController(form, repo, () => list.render()).init();

  const buscador = document.getElementById('prospectoBuscar');
  const selPrograma = document.getElementById('filtroPrograma');
  const selEstado = document.getElementById('filtroEstado');
  const btnLimpiar = document.getElementById('btnLimpiarFiltros');

  if (selPrograma) {
    selPrograma.innerHTML = `<option value="">Todos los programas</option>${PROGRAMAS_CEFI.map(
      (p) => `<option value="${p.id}">${p.nombre}</option>`
    ).join('')}`;
    selPrograma.addEventListener('change', () =>
      list.setCriterios({ programaId: selPrograma.value })
    );
  }
  if (selEstado) {
    selEstado.innerHTML = `<option value="">Todos los estados</option>${Object.values(
      PROSPECT_STATES
    )
      .map((s) => `<option value="${s.id}">${s.label}</option>`)
      .join('')}`;
    selEstado.addEventListener('change', () => list.setCriterios({ estadoId: selEstado.value }));
  }

  const termino = new URLSearchParams(location.search).get('q') || '';
  if (buscador) {
    buscador.value = termino;
    buscador.addEventListener('input', (e) => list.setCriterios({ texto: e.target.value }));
  }
  if (btnLimpiar) {
    btnLimpiar.addEventListener('click', () => {
      if (buscador) buscador.value = '';
      if (selPrograma) selPrograma.value = '';
      if (selEstado) selEstado.value = '';
      list.setCriterios({ texto: '', programaId: '', estadoId: '' });
    });
  }

  list.setCriterios({ texto: termino });

  // Al cambiar de rol con el selector de prueba, el asesor solo ve sus prospectos: se vuelve a pintar la lista
  document
    .getElementById('roleSwitcher')
    ?.addEventListener('change', () => setTimeout(() => list.render(), 0));
});
