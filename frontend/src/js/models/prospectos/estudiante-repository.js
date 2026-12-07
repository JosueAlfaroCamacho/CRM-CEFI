import { storage } from '../../core/storage.js';
import { getActiveUser } from '../../core/roles.js';
import { ESTUDIANTES_SEED } from './estudiantes-seed.js';

const KEY = 'estudiantes';

// Criterio de "registro repetido" = número de identificación sin espacios ni guiones.
// Pendiente de validar con CEFI (HU-09-01 esc. 5).
export const normalizeIdentificacion = (v = '') => String(v).replace(/[\s-]/g, '').toLowerCase();

export class EstudianteRepository {
    getAll() {
        const guardados = storage.get(KEY); // null solo si nunca se ha guardado nada
        if (guardados === null) {
            storage.set(KEY, ESTUDIANTES_SEED);
            return [...ESTUDIANTES_SEED];
        }
        return guardados;
    }

    getById(id) {
        return this.getAll().find((e) => e.id === id) || null;
    }

    // HU-09-01 esc. 5 y HU-09-05 esc. 3 (excludeId evita compararse consigo mismo)
    findByIdentificacion(identificacion, excludeId = null) {
        const target = normalizeIdentificacion(identificacion);
        if (!target) return null;
        return (
            this.getAll().find((e) => e.id !== excludeId && normalizeIdentificacion(e.identificacion) === target) || null
        );
    }

    // HU-09-01 esc. 6
    findByProspecto(prospectoId) {
        return this.getAll().find((e) => e.prospectoId === prospectoId) || null;
    }

    // HU-09-02: filtros por programa y grupo
    filter({ programaId = '', grupoId = '' } = {}) {
        return this.getAll().filter(
            (e) => (!programaId || e.programaId === programaId) && (!grupoId || e.grupoId === grupoId)
        );
    }

    // HU-09-04: estudiantes disponibles para talleres, carnés e IMAS (solo quienes tienen matrícula).
    // Los otros módulos deben leer de aquí para ver siempre el dato actualizado.
    getDisponibles(term = '') {
        const q = term.trim().toLowerCase();
        const qId = normalizeIdentificacion(term);
        return this.getAll().filter(
            (e) => !q || e.nombre.toLowerCase().includes(q) || (qId && normalizeIdentificacion(e.identificacion).includes(qId))
        );
    }

    create(data, { prospectoId = null } = {}) {
        const user = getActiveUser();
        const now = new Date().toISOString();
        const estudiante = {
            id: `e_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            prospectoId,
            nombre: data.nombre,
            identificacion: data.identificacion,
            telefono: data.telefono,
            correo: data.correo || '',
            programaId: data.programaId,
            grupoId: data.grupoId,
            fechaMatricula: data.fechaMatricula,
            carne: { vigente: false, requiereRegenerar: false, emitidoEn: null }, // el carné lo emite HU-07
            creadoEn: now,
            creadoPor: user.name
        };
        storage.set(KEY, [...this.getAll(), estudiante]);
        return estudiante;
    }

    update(id, changes) {
        const all = this.getAll();
        const idx = all.findIndex((e) => e.id === id);
        if (idx === -1) return null;
        all[idx] = { ...all[idx], ...changes };
        storage.set(KEY, all);
        return all[idx];
    }

    linkProspecto(id, prospectoId) {
        return this.update(id, { prospectoId });
    }
}