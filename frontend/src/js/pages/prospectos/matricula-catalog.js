import { PROGRAMAS_CEFI } from '../../core/constants.js';

// Grupos de ejemplo por programa (HU-09-01 esc. 4). Pendiente de validar con CEFI.
export const GRUPOS_CEFI = [
    { id: 'preescolar-g1', programaId: 'preescolar', nombre: 'Grupo 1 (sábados)' },
    { id: 'preescolar-g2', programaId: 'preescolar', nombre: 'Grupo 2 (nocturno)' },
    { id: 'asistente-dental-g1', programaId: 'asistente-dental', nombre: 'Grupo 1 (sábados)' },
    { id: 'asistente-dental-g2', programaId: 'asistente-dental', nombre: 'Grupo 2 (nocturno)' },
    { id: 'red-cuido-g1', programaId: 'red-cuido', nombre: 'Grupo 1 (sábados)' },
    { id: 'red-cuido-g2', programaId: 'red-cuido', nombre: 'Grupo 2 (nocturno)' },
    { id: 'veterinaria-g1', programaId: 'veterinaria', nombre: 'Grupo 1 (sábados)' },
    { id: 'veterinaria-g2', programaId: 'veterinaria', nombre: 'Grupo 2 (nocturno)' },
    { id: 'pecuaria-g1', programaId: 'pecuaria', nombre: 'Grupo 1 (sábados)' },
    { id: 'pecuaria-g2', programaId: 'pecuaria', nombre: 'Grupo 2 (nocturno)' }
];

export class GrupoCatalog {
    static byPrograma(programaId) {
        return GRUPOS_CEFI.filter((g) => g.programaId === programaId);
    }

    static getById(grupoId) {
        return GRUPOS_CEFI.find((g) => g.id === grupoId) || null;
    }

    static belongsTo(grupoId, programaId) {
        const g = GrupoCatalog.getById(grupoId);
        return Boolean(g) && g.programaId === programaId;
    }

    static grupoLabel(grupoId) {
        return GrupoCatalog.getById(grupoId)?.nombre || grupoId || '';
    }

    static programaLabel(programaId) {
        return PROGRAMAS_CEFI.find((p) => p.id === programaId)?.nombre || programaId || '';
    }
}