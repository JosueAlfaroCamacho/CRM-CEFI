// Máquina de Estados del Prospecto — Fuente única centralizada (HU-17-01 a HU-17-05)

export const PROSPECT_STATES = {
  contactado: {
    id: 'contactado',
    label: 'Contactado',
    badge: 'bg-primary',
    isActive: true,
    isInitial: true
  },
  en_seguimiento: {
    id: 'en_seguimiento',
    label: 'En seguimiento',
    badge: 'bg-info',
    isActive: true
  },
  sin_respuesta: {
    id: 'sin_respuesta',
    label: 'Sin respuesta',
    badge: 'bg-warning',
    isActive: false
  },
  matriculado: {
    id: 'matriculado',
    label: 'Matriculado',
    badge: 'bg-success',
    isActive: false
  },
  no_matriculado: {
    id: 'no_matriculado',
    label: 'No matriculado',
    badge: 'bg-danger',
    isActive: false
  }
};

// Matriz oficial de transiciones válidas (Excel Matriz de Transiciones)
export const STATE_TRANSITIONS = {
  contactado: ['en_seguimiento', 'sin_respuesta', 'matriculado', 'no_matriculado'],
  en_seguimiento: ['sin_respuesta', 'matriculado', 'no_matriculado'],
  sin_respuesta: ['en_seguimiento', 'no_matriculado'],
  matriculado: [],
  no_matriculado: ['en_seguimiento']
};

export function getAllowedNextStates(currentState) {
  return STATE_TRANSITIONS[currentState] || [];
}

export function canTransition(fromState, toState) {
  return getAllowedNextStates(fromState).includes(toState);
}

export function requiresNoEnrollmentReason(toState) {
  return toState === 'no_matriculado';
}

export function requiresReactivationNote(fromState, toState) {
  return (
    (fromState === 'sin_respuesta' || fromState === 'no_matriculado') &&
    toState === 'en_seguimiento'
  );
}
