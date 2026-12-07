import { PROGRAMAS_CEFI, MOTIVOS_NO_MATRICULA, MEDIOS_CAPTACION } from '../../core/constants.js';
import {
  PROSPECT_STATES,
  canTransition,
  requiresNoEnrollmentReason,
  requiresReactivationNote
} from '../../core/state-machine.js';
import { getActiveRole } from '../../core/roles.js';
import { showToast } from '../../utils/toast.js';
import { ProspectoRepository } from './prospecto-repository.js';
import { EstudianteRepository } from './estudiante-repository.js';
import { StateTransitionService } from './state-transition-service.js';
import { InteraccionValidator } from './interaccion-validator.js';
import { GrupoCatalog } from './matricula-catalog.js';
import { hoyLocal, fechaInputAIso } from './fecha-local.js';

const $ = (id) => document.getElementById(id);
const fmt = (iso) => new Date(iso).toLocaleString('es-CR');
const esc = (s = '') => {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
};
const motivoLabel = (id) => MOTIVOS_NO_MATRICULA.find((m) => m.id === id)?.label || id;

export class ExpedienteController {
  constructor(repo, id, estudiantes = new EstudianteRepository()) {
    this.repo = repo;
    this.id = id;
    this.estudiantes = estudiantes;
    this.prospecto = null;
  }

  init() {
    // Respeta alcance por rol: el asesor solo ve sus prospectos
    this.prospecto = this.id ? this.repo.getVisibles().find((p) => p.id === this.id) || null : null;

    if (!this.prospecto) {
      this.#mostrarSelector();
      return;
    }

    $('expedienteContenido').hidden = false;
    this.#prepararFormularioInteraccion();

    $('interaccionForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.#addInteraccion();
    });
    $('estadoNuevo').addEventListener('change', () => this.#toggleCampos());
    $('motivoSelect').addEventListener('change', () => this.#toggleCampos());
    $('estadoForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.#cambiarEstado();
    });

    this.render();
  }

  // Sin id (o sin acceso): muestra los prospectos visibles en tarjetas ordenadas y filtrables
  #mostrarSelector() {
    $('expedienteVacio').hidden = false;
    $('expedienteVacioMsg').textContent = this.id
      ? 'No se encontró el expediente o no tiene acceso a él. Seleccione otro prospecto:'
      : 'Seleccione un prospecto para consultar su seguimiento, interacciones y estados.';

    const todos = this.repo.getVisibles();
    const contadorEl = $('expedienteContador');
    const buscarInput = $('expedienteBuscar');
    const contenedor = $('expedienteSelector');

    const obtenerIniciales = (nombre = '') => {
      const partes = nombre.trim().split(/\s+/).filter(Boolean);
      if (partes.length === 0) {
        return 'PR';
      }
      if (partes.length === 1) {
        return partes[0].slice(0, 2).toUpperCase();
      }
      return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
    };

    const renderTarjetas = (termino = '') => {
      const q = termino.trim().toLowerCase();
      const filtrados = todos.filter((p) => {
        if (!q) {
          return true;
        }
        const prog = (
          PROGRAMAS_CEFI.find((x) => x.id === p.programaInteres)?.nombre ||
          p.programaInteres ||
          ''
        ).toLowerCase();
        return (
          (p.nombre || '').toLowerCase().includes(q) ||
          (p.telefono || '').toLowerCase().includes(q) ||
          prog.includes(q)
        );
      });

      if (contadorEl) {
        contadorEl.textContent = String(filtrados.length);
      }

      if (!filtrados.length) {
        contenedor.innerHTML =
          '<div class="col-12"><div class="text-center text-muted py-4 small">No se encontraron prospectos con ese criterio.</div></div>';
        return;
      }

      contenedor.innerHTML = filtrados
        .map((p) => {
          const st = PROSPECT_STATES[p.estado] || { label: p.estado, badge: 'bg-secondary' };
          const prog =
            PROGRAMAS_CEFI.find((x) => x.id === p.programaInteres)?.nombre ||
            p.programaInteres ||
            'Sin programa';
          const numInteracciones = (p.interacciones || []).length;
          const textoInter =
            numInteracciones === 1 ? '1 interacción' : `${numInteracciones} interacciones`;
          return `
            <div class="col-md-6">
              <a
                href="./expediente.html?id=${encodeURIComponent(p.id)}"
                class="cefi-exp-card"
              >
                <div class="d-flex align-items-start justify-content-between gap-2 mb-2">
                  <div class="d-flex align-items-center gap-2 min-w-0">
                    <span class="cefi-exp-avatar" aria-hidden="true">${esc(obtenerIniciales(p.nombre))}</span>
                    <div class="min-w-0">
                      <div class="fw-semibold text-dark text-truncate">${esc(p.nombre)}</div>
                      <div class="small text-muted text-truncate">${esc(prog)}</div>
                    </div>
                  </div>
                  <span class="badge ${st.badge} flex-shrink-0">${st.label}</span>
                </div>
                <div class="d-flex justify-content-between align-items-center pt-2 border-top small text-muted">
                  <span><i class="fas fa-phone me-1"></i>${esc(p.telefono || 'Sin teléfono')} · ${esc(p.medioCaptacion || 'Sin medio')}</span>
                  <span class="text-primary fw-semibold text-nowrap ms-2">${textoInter} <i class="fas fa-arrow-right ms-1"></i></span>
                </div>
              </a>
            </div>
          `;
        })
        .join('');
    };

    renderTarjetas();
    if (buscarInput) {
      buscarInput.addEventListener('input', (e) => renderTarjetas(e.target.value));
    }
  }

  // HU-01-02: fecha, medio y comentario. HU-16-01 esc. 1: llegada desde el registro con coincidencia (?nueva=1)
  #prepararFormularioInteraccion() {
    $('interaccionMedio').innerHTML = `<option value="">Seleccione…</option>${MEDIOS_CAPTACION.map(
      (m) => `<option>${m}</option>`
    ).join('')}`;
    $('interaccionFecha').value = hoyLocal();
    $('interaccionFecha').max = hoyLocal();

    const params = new URLSearchParams(location.search);
    if (params.get('nueva') === '1') {
      const medio = params.get('medio');
      if (medio && MEDIOS_CAPTACION.includes(medio)) $('interaccionMedio').value = medio;
      if ($('nuevaInteraccionBanner')) $('nuevaInteraccionBanner').hidden = false;
      $('interaccionComentario').focus();
    }
  }

  render() {
    this.prospecto = this.repo.getById(this.id);
    this.#renderCabecera();
    this.#renderResultadoMatricula();
    this.#renderInteracciones();
    this.#renderHistorial();
    this.#renderSelectorEstado();
    this.#renderMatricula();
  }

  // HU-17-05 esc. 4: estado vigente y fecha de la última transición
  #renderCabecera() {
    const p = this.prospecto;
    const st = PROSPECT_STATES[p.estado];
    const prog =
      PROGRAMAS_CEFI.find((x) => x.id === p.programaInteres)?.nombre || p.programaInteres;
    const ultima = p.historialEstados[p.historialEstados.length - 1];

    $('expNombre').textContent = p.nombre;
    $('expEstado').className = `badge ${st.badge}`;
    $('expEstado').textContent = st.label;
    $('expUltimaTransicion').textContent = ultima ? fmt(ultima.fecha) : fmt(p.creadoEn);
    $('expDatos').innerHTML = `
      <li><strong>Teléfono:</strong> ${esc(p.telefono)}</li>
      <li><strong>Programa:</strong> ${esc(prog)}</li>
      <li><strong>Medio de captación:</strong> ${esc(p.medioCaptacion)}</li>
      <li><strong>Primer contacto:</strong> ${esc(p.fechaPrimerContacto)}</li>`;
  }

  // HU-02-02 esc. 3 y 6: resultado de la matrícula (matriculado → programa, grupo y fecha; no matriculado → motivo)
  #renderResultadoMatricula() {
    const box = $('resultadoMatricula');
    if (!box) return;
    const p = this.prospecto;

    if (p.estado === 'matriculado') {
      const est = this.estudiantes.findByProspecto(p.id);
      box.className = 'alert alert-success small mb-3';
      box.innerHTML = est
        ? `<strong><i class="fas fa-check-circle me-1"></i>Matriculado</strong> · Programa: ${esc(GrupoCatalog.programaLabel(est.programaId))} · Grupo: ${esc(GrupoCatalog.grupoLabel(est.grupoId))} · Fecha de matrícula: ${esc(est.fechaMatricula)}`
        : '<strong><i class="fas fa-check-circle me-1"></i>Matriculado</strong> · No se encontró la matrícula vinculada';
      box.hidden = false;
    } else if (p.estado === 'no_matriculado' && p.motivoNoMatricula) {
      const { motivo, descripcion } = p.motivoNoMatricula;
      box.className = 'alert alert-danger small mb-3';
      box.innerHTML = `<strong><i class="fas fa-times-circle me-1"></i>No matriculado</strong> · Motivo: ${esc(motivoLabel(motivo))}${descripcion ? ` (${esc(descripcion)})` : ''}`;
      box.hidden = false;
    } else {
      box.hidden = true;
    }
  }

  // HU-01-02 esc. 3 y 4: fecha, medio y comentario; "No hay interacciones registradas"
  #renderInteracciones() {
    const items = [...this.prospecto.interacciones].sort((a, b) => b.fecha.localeCompare(a.fecha));
    $('interaccionesLista').innerHTML =
      items
        .map(
          (i) => `<li class="list-group-item">
            <div>${esc(i.comentario ?? i.nota ?? '')}</div>
            <small class="text-muted">${fmt(i.fecha)} · ${i.medio ? esc(i.medio) : 'Sin medio'} · ${esc(i.usuario)}</small></li>`
        )
        .join('') || '<li class="list-group-item text-muted">No hay interacciones registradas</li>';
  }

  // HU-17-04: lista cronológica de solo lectura (sin botones de editar ni borrar)
  #renderHistorial() {
    $('historialLista').innerHTML = this.prospecto.historialEstados
      .map((h) => {
        const nuevo = PROSPECT_STATES[h.nuevo];
        const ant = h.anterior ? PROSPECT_STATES[h.anterior].label : 'Estado inicial';
        const extra = [
          h.motivo
            ? `Motivo: ${esc(motivoLabel(h.motivo))}${h.descripcion ? ` (${esc(h.descripcion)})` : ''}`
            : '',
          h.nota ? `Nota: ${esc(h.nota)}` : '',
          h.motivoCierreAnterior
            ? `Motivo de cierre anterior: ${esc(motivoLabel(h.motivoCierreAnterior.motivo))}${h.motivoCierreAnterior.descripcion ? ` (${esc(h.motivoCierreAnterior.descripcion)})` : ''}`
            : ''
        ]
          .filter(Boolean)
          .join('<br>');
        return `<li class="list-group-item">
          <span class="text-muted">${ant}</span> → <span class="badge ${nuevo.badge}">${nuevo.label}</span>
          <div><small class="text-muted">${fmt(h.fecha)} · ${esc(h.usuario)}</small></div>
          ${extra ? `<div class="small mt-1">${extra}</div>` : ''}</li>`;
      })
      .join('');
  }

  // HU-17-01 esc. 3: solo opciones válidas según la matriz.
  // "Matriculado" no aparece: se aplica solo al registrar la matrícula oficial (botón "Iniciar matrícula").
  #renderSelectorEstado() {
    const actual = this.prospecto.estado;
    const opciones = StateTransitionService.getOptions(actual);
    const sel = $('estadoNuevo');
    sel.innerHTML = `<option value="">Seleccione…</option>${opciones
      .map(
        (s) =>
          `<option value="${s.id}">${s.label}${requiresReactivationNote(actual, s.id) ? ' (reactivar)' : ''}</option>`
      )
      .join('')}`;

    const bloqueadoPorMatricula = actual === 'matriculado';
    $('estadoForm').classList.toggle('d-none', bloqueadoPorMatricula);
    $('estadoBloqueado').classList.toggle('d-none', !bloqueadoPorMatricula);

    $('motivoSelect').innerHTML = `<option value="">Seleccione…</option>${MOTIVOS_NO_MATRICULA.map(
      (m) => `<option value="${m.id}">${m.label}</option>`
    ).join('')}`;
    this.#toggleCampos();
  }

  #toggleCampos() {
    const current = this.prospecto.estado;
    const next = $('estadoNuevo').value;
    const pideMotivo = requiresNoEnrollmentReason(next);
    const pideNota = requiresReactivationNote(current, next);
    $('motivoWrap').classList.toggle('d-none', !pideMotivo);
    $('descripcionWrap').classList.toggle(
      'd-none',
      !(pideMotivo && $('motivoSelect').value === 'otro')
    );
    $('notaWrap').classList.toggle('d-none', !pideNota);
  }

  // HU-02-02 esc. 1: solo se ofrece iniciar la matrícula si la matriz permite pasar a Matriculado
  #renderMatricula() {
    const btn = $('btnIniciarMatricula');
    if (!btn) return;
    btn.href = `/pages/matricula/registro.html?prospecto=${encodeURIComponent(this.id)}`;
    btn.hidden = !canTransition(this.prospecto.estado, 'matriculado');
  }

  #addInteraccion() {
    // Matriz de roles: solo el asesor crea interacciones
    if (getActiveRole() !== 'asesor') {
      showToast('No cuenta con autorización para registrar interacciones', 'warning');
      return;
    }

    const data = {
      fecha: $('interaccionFecha').value,
      medio: $('interaccionMedio').value,
      comentario: $('interaccionComentario').value.trim()
    };

    // HU-01-02 esc. 2
    const faltantes = InteraccionValidator.camposFaltantes(data);
    $('interaccionFecha').classList.toggle('is-invalid', faltantes.includes('fecha'));
    $('interaccionMedio').classList.toggle('is-invalid', faltantes.includes('medio'));
    $('interaccionComentario').classList.toggle('is-invalid', faltantes.includes('comentario'));
    if (faltantes.length) {
      showToast(
        `Complete los datos de la interacción: ${InteraccionValidator.etiquetas(faltantes).join(', ')}`,
        'warning'
      );
      return;
    }

    this.repo.addInteraccion(this.id, { ...data, fecha: fechaInputAIso(data.fecha) });
    $('interaccionForm').reset();
    $('interaccionFecha').value = hoyLocal();
    if ($('nuevaInteraccionBanner')) $('nuevaInteraccionBanner').hidden = true;
    showToast('Interacción registrada', 'success');
    this.render();
  }

  #cambiarEstado() {
    // Matriz de roles: solo el asesor cambia estados
    if (getActiveRole() !== 'asesor') {
      showToast('No cuenta con autorización para cambiar el estado', 'warning');
      return;
    }

    const nuevo = $('estadoNuevo').value;
    const datos = {
      motivo: $('motivoSelect').value,
      descripcion: $('descripcionTexto').value,
      nota: $('notaTexto').value
    };
    const res = StateTransitionService.validate(this.prospecto.estado, nuevo, datos);
    if (!res.ok) {
      showToast(res.message, 'warning'); // conserva el estado anterior
      return;
    }
    this.repo.changeState(this.id, nuevo, {
      motivo: datos.motivo || null,
      descripcion: datos.descripcion.trim(),
      nota: datos.nota.trim()
    });
    $('estadoForm').reset();
    showToast('Estado actualizado correctamente', 'success');
    this.render();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (!$('expedienteContenido')) return;
  const id = new URLSearchParams(location.search).get('id');
  new ExpedienteController(new ProspectoRepository(), id).init();
});
