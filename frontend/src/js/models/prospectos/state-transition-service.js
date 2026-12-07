import {
  PROSPECT_STATES,
  getAllowedNextStates,
  canTransition,
  requiresNoEnrollmentReason,
  requiresReactivationNote
} from '../../core/state-machine.js';

// Valida un cambio de estado contra la matriz centralizada. No guarda nada.
export class StateTransitionService {
  // HU-17-01 esc. 3: solo los estados válidos siguientes.
  // CORRECCIÓN: "Matriculado" NO se ofrece en el selector manual. Según la Matriz de Transiciones,
  // esa transición "se aplica al registrar la matrícula oficial (HU-09-01, iniciada desde HU-02-02)".
  // Antes el asesor podía marcar a alguien como Matriculado sin que existiera la matrícula.
  static getOptions(current, { incluirMatriculado = false } = {}) {
    return getAllowedNextStates(current)
      .filter((id) => incluirMatriculado || id !== 'matriculado')
      .map((id) => PROSPECT_STATES[id]);
  }

  // origen: 'manual' (pantalla de seguimiento) | 'matricula' (HU-09-01)
  static validate(
    current,
    next,
    { motivo = '', descripcion = '', nota = '' } = {},
    { origen = 'manual' } = {}
  ) {
    // HU-17-03 esc. 3
    if (current === 'matriculado') {
      return { ok: false, message: 'La persona ya posee registro de estudiante matriculado' };
    }

    if (!next) {
      return { ok: false, message: 'Seleccione el nuevo estado' };
    }

    // HU-17-01 esc. 2 / HU-02-01 esc. 2
    if (!canTransition(current, next)) {
      const permitidos = StateTransitionService.getOptions(current)
        .map((s) => s.label)
        .join(', ');
      return {
        ok: false,
        message: `Transición de estado no permitida. Estados permitidos: ${permitidos || 'ninguno'}`
      };
    }

    if (next === 'matriculado' && origen !== 'matricula') {
      return {
        ok: false,
        message: 'La matrícula se registra con "Iniciar matrícula" (proceso oficial de matrícula)'
      };
    }

    // HU-17-02 esc. 1 y 2 / HU-02-01 esc. 4
    if (requiresNoEnrollmentReason(next)) {
      if (!motivo) return { ok: false, message: 'Debe registrar el motivo de no matrícula' };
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
