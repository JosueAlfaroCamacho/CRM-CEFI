import { GrupoCatalog } from './matricula-catalog.js';

export const CAMPOS_OBLIGATORIOS = {
    nombre: 'Nombre completo',
    identificacion: 'Número de identificación',
    telefono: 'Teléfono',
    programaId: 'Programa',
    grupoId: 'Grupo',
    fechaMatricula: 'Fecha de matrícula'
};

// Validaciones puras (sin acceso a datos). Las comparten registro, importación y edición.
export class MatriculaValidator {
    // HU-09-01 esc. 3 / HU-09-05 esc. 2: devuelve las claves faltantes
    static camposFaltantes(data = {}) {
        return Object.keys(CAMPOS_OBLIGATORIOS).filter((k) => !String(data[k] ?? '').trim());
    }

    static etiquetas(claves) {
        return claves.map((k) => CAMPOS_OBLIGATORIOS[k]);
    }

    // HU-09-01 esc. 4
    static grupoCorrespondePrograma(data = {}) {
        return GrupoCatalog.belongsTo(data.grupoId, data.programaId);
    }
}