import {
    PROSPECT_STATES,
    getAllowedNextStates,
    canTransition,
    requiresNoEnrollmentReason,
    requiresReactivationNote
} from '../../core/state-machine.js';

// Valida un cambio de estado contra la matriz centralizada. No guarda nada.
export class StateTransitionService {
    // HU-17-01 esc. 3: solo los estados válidos siguientes
    static getOptions(current) {
        return getAllowedNextStates(current).map((id) => PROSPECT_STATES[id]);
    }

    static validate(current, next, { motivo = '', descripcion = '', nota = '' } = {}) {
        // HU-17-03 esc. 3
        if (current === 'matriculado') {
            return { ok: false, message: 'La persona ya posee registro de estudiante matriculado' };
        }

        // HU-17-01 esc. 2
        if (!canTransition(current, next)) {
            const permitidos = StateTransitionService.getOptions(current).map((s) => s.label).join(', ');
            return { ok: false, message: `Transición no permitida. Estados permitidos: ${permitidos || 'ninguno'}` };
        }

        // HU-17-02 esc. 1 y 2
        if (requiresNoEnrollmentReason(next)) {
            if (!motivo) return { ok: false, message: 'Debe seleccionar un motivo de no matrícula' };
            if (motivo === 'otro' && !descripcion.trim()) {
                return { ok: false, message: 'Debe describir el motivo "Otro"' };
            }
        }

        // HU-17-03 esc. 2
        if (requiresReactivationNote(current, next) && !nota.trim()) {
            return { ok: false, message: 'Debe ingresar una nota para reactivar al prospecto' };
        }

        return { ok: true };
    }
}