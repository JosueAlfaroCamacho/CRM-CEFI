import { storage } from '../../core/storage.js';
import { RESPUESTAS_FORM_SEED } from './estudiantes-seed.js';
import { MatriculaService } from './matricula-service.js';

const KEY_RESPUESTAS = 'matricula_form_respuestas';
const KEY_PROCESADAS = 'matricula_form_procesadas';

// HU-09-03: simula la incorporación desde Google Forms/Sheets con respuestas ficticias.
// El mecanismo real (migración periódica o formulario propio) queda sujeto a validación con CEFI.
export class FormularioMatriculaImporter {
    constructor(service = new MatriculaService()) {
        this.service = service;
    }

    getRespuestas() {
        const guardadas = storage.get(KEY_RESPUESTAS);
        if (guardadas === null) {
            storage.set(KEY_RESPUESTAS, RESPUESTAS_FORM_SEED);
            return [...RESPUESTAS_FORM_SEED];
        }
        return guardadas;
    }

    getPendientes() {
        const procesadas = storage.get(KEY_PROCESADAS, []);
        return this.getRespuestas().filter((r) => !procesadas.includes(r.respuestaId));
    }

    // Devuelve { ok, vacio?, incorporadas, rechazadas[], omitidas, message }
    ejecutar() {
        if (!this.service.canEdit()) {
            return { ok: false, message: 'No cuenta con autorización para modificar matrículas' };
        }

        const pendientes = this.getPendientes();
        if (!pendientes.length) {
            return { ok: true, vacio: true, incorporadas: 0, rechazadas: [], omitidas: 0, message: 'No hay respuestas nuevas para incorporar' };
        }

        let incorporadas = 0;
        let omitidas = 0;
        const rechazadas = [];

        pendientes.forEach((r) => {
            const res = this.service.register(r.datos); // mismas validaciones y criterio de duplicados que HU-09-01
            if (res.ok) incorporadas += 1;
            else if (res.code === 'duplicado') omitidas += 1; // esc. 3
            else rechazadas.push({ respuestaId: r.respuestaId, nombre: r.datos.nombre || '(sin nombre)', motivo: res.message }); // esc. 2
        });

        // Todas las respuestas quedan procesadas para no incorporarlas dos veces
        storage.set(KEY_PROCESADAS, [...storage.get(KEY_PROCESADAS, []), ...pendientes.map((r) => r.respuestaId)]);

        return {
            ok: true,
            incorporadas,
            rechazadas,
            omitidas,
            message: `Incorporadas: ${incorporadas}. Rechazadas: ${rechazadas.length}. Omitidas por ya existir: ${omitidas}`
        };
    }
}