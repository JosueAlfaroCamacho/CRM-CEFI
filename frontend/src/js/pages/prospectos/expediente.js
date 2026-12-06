import { PROGRAMAS_CEFI, MOTIVOS_NO_MATRICULA } from '../../core/constants.js';
import { PROSPECT_STATES, requiresNoEnrollmentReason, requiresReactivationNote } from '../../core/state-machine.js';
import { showToast } from '../../utils/toast.js';
import { ProspectoRepository } from './prospecto-repository.js';
import { StateTransitionService } from './state-transition-service.js';

const $ = (id) => document.getElementById(id);
const fmt = (iso) => new Date(iso).toLocaleString('es-CR');
const esc = (s = '') => {
    const d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML;
};

export class ExpedienteController {
    constructor(repo, id) {
        this.repo = repo;
        this.id = id;
        this.prospecto = null;
    }

    init() {
        // Respeta alcance por rol: el asesor solo ve sus prospectos
        this.prospecto = this.id
            ? this.repo.getVisibles().find((p) => p.id === this.id) || null
            : null;

        if (!this.prospecto) {
            this.#mostrarSelector();
            return;
        }

        $('expedienteContenido').hidden = false;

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

    // Sin id (o sin acceso): muestra los prospectos visibles para elegir uno
    #mostrarSelector() {
        $('expedienteVacio').hidden = false;
        $('expedienteVacioMsg').textContent = this.id
            ? 'No se encontró el expediente o no tiene acceso a él. Seleccione otro prospecto:'
            : 'Seleccione un prospecto para ver su expediente:';

        const items = this.repo.getVisibles();
        $('expedienteSelector').innerHTML =
            items
                .map((p) => {
                    const st = PROSPECT_STATES[p.estado];
                    return `<li class="list-group-item d-flex justify-content-between align-items-center">
            <a href="/pages/prospectos/expediente.html?id=${encodeURIComponent(p.id)}">${esc(p.nombre)}</a>
            <span class="badge ${st.badge}">${st.label}</span></li>`;
                })
                .join('') || '<li class="list-group-item text-muted">No hay prospectos registrados</li>';
    }

    render() {
        this.prospecto = this.repo.getById(this.id);
        this.#renderCabecera();
        this.#renderInteracciones();
        this.#renderHistorial();
        this.#renderSelectorEstado();
        this.#renderMatricula();
    }

    // HU-17-05 esc. 4: estado vigente y fecha de la última transición
    #renderCabecera() {
        const p = this.prospecto;
        const st = PROSPECT_STATES[p.estado];
        const prog = PROGRAMAS_CEFI.find((x) => x.id === p.programaInteres)?.nombre || p.programaInteres;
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

    #renderInteracciones() {
        const items = [...this.prospecto.interacciones].reverse();
        $('interaccionesLista').innerHTML =
            items
                .map(
                    (i) => `<li class="list-group-item">
            <div>${esc(i.nota)}</div>
            <small class="text-muted">${fmt(i.fecha)} · ${esc(i.usuario)}</small></li>`
                )
                .join('') || '<li class="list-group-item text-muted">Sin interacciones registradas</li>';
    }

    // HU-17-04: lista cronológica de solo lectura (sin botones de editar ni borrar)
    #renderHistorial() {
        const motivoLabel = (id) => MOTIVOS_NO_MATRICULA.find((m) => m.id === id)?.label || id;
        $('historialLista').innerHTML = this.prospecto.historialEstados
            .map((h) => {
                const nuevo = PROSPECT_STATES[h.nuevo];
                const ant = h.anterior ? PROSPECT_STATES[h.anterior].label : 'Estado inicial';
                const extra = [
                    h.motivo ? `Motivo: ${esc(motivoLabel(h.motivo))}${h.descripcion ? ` (${esc(h.descripcion)})` : ''}` : '',
                    h.nota ? `Nota: ${esc(h.nota)}` : ''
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

    // HU-17-01 esc. 3: solo opciones válidas según la matriz
    #renderSelectorEstado() {
        const opciones = StateTransitionService.getOptions(this.prospecto.estado);
        const sel = $('estadoNuevo');
        sel.innerHTML =
            '<option value="">Seleccione…</option>' +
            opciones.map((s) => `<option value="${s.id}">${s.label}</option>`).join('');

        const sinOpciones = opciones.length === 0;
        $('estadoForm').classList.toggle('d-none', sinOpciones);
        $('estadoBloqueado').classList.toggle('d-none', !sinOpciones);

        $('motivoSelect').innerHTML =
            '<option value="">Seleccione…</option>' +
            MOTIVOS_NO_MATRICULA.map((m) => `<option value="${m.id}">${m.label}</option>`).join('');
        this.#toggleCampos();
    }

    #toggleCampos() {
        const current = this.prospecto.estado;
        const next = $('estadoNuevo').value;
        const pideMotivo = requiresNoEnrollmentReason(next);
        const pideNota = requiresReactivationNote(current, next);
        $('motivoWrap').classList.toggle('d-none', !pideMotivo);
        $('descripcionWrap').classList.toggle('d-none', !(pideMotivo && $('motivoSelect').value === 'otro'));
        $('notaWrap').classList.toggle('d-none', !pideNota);
    }

    #renderMatricula() {
        // HU-02: iniciar matrícula oficial en HU-09-01 (no aplica si ya está matriculado)
        const btn = $('btnIniciarMatricula');
        if (!btn) return;
        btn.href = `/pages/matricula/registro.html?prospecto=${encodeURIComponent(this.id)}`;
        btn.hidden = this.prospecto.estado === 'matriculado';
    }

    #addInteraccion() {
        const nota = $('interaccionNota').value.trim();
        if (!nota) {
            showToast('Escriba la nota de la interacción', 'warning');
            return;
        }
        this.repo.addInteraccion(this.id, nota);
        $('interaccionForm').reset();
        showToast('Interacción registrada', 'success');
        this.render();
    }

    #cambiarEstado() {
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