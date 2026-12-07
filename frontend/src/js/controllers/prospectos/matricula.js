import { PROGRAMAS_CEFI } from '../../core/constants.js';
import { showToast } from '../../views/feedback/toast.js';
import { confirmDialog } from '../../views/dialogs/confirm-dialog.js';
import { EstudianteRepository } from '../../models/prospectos/estudiante-repository.js';
import { MatriculaService } from '../../models/prospectos/matricula-service.js';
import { FormularioMatriculaImporter } from '../../models/prospectos/formulario-matricula-importer.js';
import { GrupoCatalog } from '../../models/prospectos/matricula-catalog.js';
import { hoyLocal } from '../../models/prospectos/fecha-local.js';

const $ = (id) => document.getElementById(id);
const esc = (s = '') => {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
};
const CAMPOS = [
  'nombre',
  'identificacion',
  'telefono',
  'correo',
  'programaId',
  'grupoId',
  'fechaMatricula'
];

function fillProgramas(select, placeholder = 'Seleccione…', selected = '') {
  select.innerHTML = `<option value="">${placeholder}</option>${PROGRAMAS_CEFI.map(
    (p) => `<option value="${p.id}" ${p.id === selected ? 'selected' : ''}>${p.nombre}</option>`
  ).join('')}`;
}

function fillGrupos(select, programaId, placeholder = 'Seleccione…', selected = '') {
  const grupos = programaId ? GrupoCatalog.byPrograma(programaId) : [];
  select.innerHTML = `<option value="">${placeholder}</option>${grupos
    .map(
      (g) => `<option value="${g.id}" ${g.id === selected ? 'selected' : ''}>${g.nombre}</option>`
    )
    .join('')}`;
}

function readForm(form) {
  return Object.fromEntries(CAMPOS.map((k) => [k, (form.elements[k]?.value || '').trim()]));
}

function markInvalid(form, campos = []) {
  CAMPOS.forEach((k) => form.elements[k]?.classList.toggle('is-invalid', campos.includes(k)));
}

// HU-09-01: registro de matrícula (directa o desde prospecto)
export class MatriculaFormController {
  constructor(form, service, prospectoId, onChange = () => {}) {
    this.form = form;
    this.service = service;
    this.prospectoId = prospectoId;
    this.onChange = onChange;
  }

  init() {
    const { programaId, grupoId, fechaMatricula } = this.form.elements;
    fillProgramas(programaId);
    fillGrupos(grupoId, '');
    programaId.addEventListener('change', () => fillGrupos(grupoId, programaId.value));
    fechaMatricula.value = hoyLocal();

    if (this.prospectoId) this.#prefill();

    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.#submit();
    });
  }

  // HU-09-01 esc. 2: la matrícula se inicia desde un prospecto (HU-02-02)
  #prefill() {
    const p = this.service.prospectos.getById(this.prospectoId);
    if (!p) {
      showToast('No se encontró el prospecto indicado', 'warning');
      this.prospectoId = null;
      return;
    }
    const { nombre, telefono, programaId, grupoId } = this.form.elements;
    nombre.value = p.nombre;
    telefono.value = p.telefono;
    programaId.value = p.programaInteres;
    fillGrupos(grupoId, programaId.value);

    const banner = $('prospectoBanner');
    if (banner) {
      banner.hidden = false;
      $('prospectoBannerTexto').textContent =
        `Matrícula iniciada desde el prospecto ${p.nombre}. Complete los datos que faltan.`;
    }
  }

  async #submit() {
    const data = readForm(this.form);
    const origenProspecto = this.prospectoId;
    let res = this.service.register(data, { prospectoId: this.prospectoId });

    // HU-09-01 esc. 5: vincular el prospecto al registro existente tras la confirmación
    if (res.code === 'duplicado' && res.requiereConfirmacion) {
      const ok = await confirmDialog({
        title: 'Estudiante ya registrado',
        message: `${esc(res.message)}. ¿Desea vincular este prospecto a la matrícula existente?`,
        confirmText: 'Vincular',
        cancelText: 'Cancelar'
      });
      if (!ok) return;
      res = this.service.register(data, { prospectoId: this.prospectoId, confirmarVinculo: true });
    }

    markInvalid(this.form, res.campos || []);
    if (!res.ok) {
      showToast(res.message, 'warning'); // no se registra nada
      return;
    }

    showToast(res.message, 'success');
    this.#mostrarResultado(res, origenProspecto);
    this.#limpiar();
    this.onChange();
  }

  // HU-02-02 esc. 1: al registrar la matrícula se muestran programa, grupo y fecha
  #mostrarResultado(res, origenProspecto) {
    const box = $('matriculaResultado');
    if (!box || !res.estudiante) return;
    const e = res.estudiante;
    const volver = origenProspecto
      ? ` <a href="/pages/prospectos/expediente.html?id=${encodeURIComponent(origenProspecto)}" class="alert-link">Volver al expediente del prospecto</a>`
      : '';
    box.innerHTML = `<strong>${esc(res.message)}.</strong> ${esc(e.nombre)} · Programa: ${esc(GrupoCatalog.programaLabel(e.programaId))} · Grupo: ${esc(GrupoCatalog.grupoLabel(e.grupoId))} · Fecha: ${esc(e.fechaMatricula)}.${volver}`;
    box.hidden = false;
  }

  #limpiar() {
    this.form.reset();
    markInvalid(this.form, []);
    fillGrupos(this.form.elements.grupoId, '');
    this.form.elements.fechaMatricula.value = hoyLocal();
    if (this.prospectoId) {
      this.prospectoId = null;
      if ($('prospectoBanner')) $('prospectoBanner').hidden = true;
      history.replaceState(null, '', location.pathname); // evita volver a usar el mismo prospecto
    }
  }
}

// HU-09-02: consulta por programa y grupo
export class EstudianteListController {
  constructor({ tbody, selPrograma, selGrupo }, repo, service, onEdit = () => {}) {
    this.tbody = tbody;
    this.selPrograma = selPrograma;
    this.selGrupo = selGrupo;
    this.repo = repo;
    this.service = service;
    this.onEdit = onEdit;
  }

  init() {
    fillProgramas(this.selPrograma, 'Todos los programas');
    fillGrupos(this.selGrupo, '', 'Todos los grupos');
    this.selPrograma.addEventListener('change', () => {
      fillGrupos(this.selGrupo, this.selPrograma.value, 'Todos los grupos');
      this.render();
    });
    this.selGrupo.addEventListener('change', () => this.render());
    this.tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-edit]');
      if (btn) this.onEdit(btn.dataset.edit);
    });
    this.render();
  }

  #carneBadge(e) {
    if (e.carne?.vigente) return '<span class="badge bg-success">Vigente</span>';
    if (e.carne?.requiereRegenerar)
      return '<span class="badge bg-warning text-dark">No vigente · regenerar</span>';
    return '<span class="badge bg-secondary">Sin emitir</span>';
  }

  render() {
    const programaId = this.selPrograma.value;
    const grupoId = this.selGrupo.value;
    const canEdit = this.service.canEdit();
    const colspan = canEdit ? 8 : 7;

    const items = this.repo
      .filter({ programaId, grupoId })
      .sort(
        (a, b) =>
          a.programaId.localeCompare(b.programaId) ||
          a.grupoId.localeCompare(b.grupoId) ||
          a.nombre.localeCompare(b.nombre)
      );

    // Esc. 3
    if (!items.length) {
      this.tbody.innerHTML = `<tr><td colspan="${colspan}" class="text-center text-muted py-4">No hay estudiantes matriculados para el programa y grupo seleccionados</td></tr>`;
      return;
    }

    // Esc. 2: solo programa → organizados por grupo
    const conEncabezados = programaId && !grupoId;
    let ultimoGrupo = null;
    const filas = [];
    items.forEach((e) => {
      if (conEncabezados && e.grupoId !== ultimoGrupo) {
        ultimoGrupo = e.grupoId;
        filas.push(
          `<tr class="table-light"><td colspan="${colspan}" class="fw-semibold">${esc(GrupoCatalog.programaLabel(e.programaId))} · ${esc(GrupoCatalog.grupoLabel(e.grupoId))}</td></tr>`
        );
      }
      filas.push(`<tr>
        <td>${esc(e.nombre)}</td>
        <td>${esc(e.identificacion)}</td>
        <td>${esc(e.telefono)}</td>
        <td>${esc(GrupoCatalog.programaLabel(e.programaId))}</td>
        <td>${esc(GrupoCatalog.grupoLabel(e.grupoId))}</td>
        <td>${esc(e.fechaMatricula)}</td>
        <td>${this.#carneBadge(e)}</td>
        ${canEdit ? `<td><button type="button" class="btn btn-outline-primary btn-sm" data-edit="${esc(e.id)}"><i class="fas fa-pen"></i></button></td>` : ''}
      </tr>`);
    });
    this.tbody.innerHTML = filas.join('');
  }
}

// HU-09-05: edición de datos del estudiante
export class EstudianteEditController {
  constructor(modalEl, form, repo, service, onSaved = () => {}) {
    this.modalEl = modalEl;
    this.form = form;
    this.repo = repo;
    this.service = service;
    this.onSaved = onSaved;
    this.id = null;
  }

  init() {
    this.modal = new window.bootstrap.Modal(this.modalEl);
    const { programaId, grupoId } = this.form.elements;
    fillProgramas(programaId);
    programaId.addEventListener('change', () => fillGrupos(grupoId, programaId.value));
    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.#save();
    });
  }

  open(id) {
    const est = this.repo.getById(id);
    if (!est) return;
    this.id = id;
    const f = this.form.elements;
    f.nombre.value = est.nombre;
    f.identificacion.value = est.identificacion;
    f.telefono.value = est.telefono;
    f.correo.value = est.correo || '';
    fillProgramas(f.programaId, 'Seleccione…', est.programaId);
    fillGrupos(f.grupoId, est.programaId, 'Seleccione…', est.grupoId);
    f.fechaMatricula.value = est.fechaMatricula;
    markInvalid(this.form, []);
    this.modal.show();
  }

  #save() {
    const res = this.service.update(this.id, readForm(this.form));
    markInvalid(this.form, res.campos || []);
    if (!res.ok) {
      showToast(res.message, 'warning'); // no se guarda nada
      return;
    }
    this.modal.hide();
    showToast(res.message, res.carneInvalidado ? 'warning' : 'success');
    this.onSaved();
  }
}

// HU-09-03: incorporación desde el formulario de matrícula de CEFI
export class ImportController {
  constructor(btn, pendientesEl, resultEl, importer, onChange = () => {}) {
    this.btn = btn;
    this.pendientesEl = pendientesEl;
    this.resultEl = resultEl;
    this.importer = importer;
    this.onChange = onChange;
  }

  init() {
    this.#actualizarPendientes();
    this.btn.addEventListener('click', () => this.#ejecutar());
  }

  #actualizarPendientes() {
    this.pendientesEl.textContent = this.importer.getPendientes().length;
  }

  #ejecutar() {
    const res = this.importer.ejecutar();
    if (!res.ok) {
      showToast(res.message, 'warning');
      return;
    }

    if (res.vacio) {
      this.resultEl.innerHTML = `<div class="alert alert-info small mb-0">${esc(res.message)}</div>`;
    } else {
      const rechazadas = res.rechazadas
        .map((r) => `<li>${esc(r.nombre)}: ${esc(r.motivo)}</li>`)
        .join('');
      this.resultEl.innerHTML = `
        <div class="alert alert-success small mb-0">
          <div><strong>Incorporadas:</strong> ${res.incorporadas}</div>
          <div><strong>Omitidas (ya registradas):</strong> ${res.omitidas}</div>
          <div><strong>Rechazadas:</strong> ${res.rechazadas.length}</div>
          ${rechazadas ? `<ul class="mb-0 mt-2">${rechazadas}</ul>` : ''}
        </div>`;
      if (res.incorporadas > 0) this.onChange();
    }
    this.#actualizarPendientes();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (!$('matriculaForm')) return;

  const repo = new EstudianteRepository();
  const service = new MatriculaService(repo);
  const prospectoId = new URLSearchParams(location.search).get('prospecto');

  const edit = new EstudianteEditController($('editarModal'), $('editarForm'), repo, service, () =>
    list.render()
  );
  edit.init();

  const list = new EstudianteListController(
    { tbody: $('estudiantesTbody'), selPrograma: $('filtroPrograma'), selGrupo: $('filtroGrupo') },
    repo,
    service,
    (id) => edit.open(id)
  );
  list.init();

  new MatriculaFormController($('matriculaForm'), service, prospectoId, () => list.render()).init();
  // Al cambiar de rol con el selector de prueba se vuelve a pintar la tabla (botón de editar según el rol)
  $('roleSwitcher')?.addEventListener('change', () => setTimeout(() => list.render(), 0));

  new ImportController(
    $('btnImportar'),
    $('importPendientes'),
    $('importResultado'),
    new FormularioMatriculaImporter(service),
    () => list.render()
  ).init();
});
