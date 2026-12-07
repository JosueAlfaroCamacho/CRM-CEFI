import { canTransition } from '../../core/state-machine.js';
import { getActiveRole } from '../../core/roles.js';
import { registrarAuditoria } from '../admin/audit-log.js';
import { EstudianteRepository, normalizeIdentificacion } from './estudiante-repository.js';
import { ProspectoRepository } from './prospecto-repository.js';
import { MatriculaValidator } from './matricula-validator.js';
import { GrupoCatalog } from './matricula-catalog.js';

const MSG_SIN_AUTORIZACION = 'No cuenta con autorización para modificar matrículas';
// Datos que figuran en el carné (HU-09-05 esc. 5)
const CAMPOS_CARNE = ['nombre', 'identificacion', 'programaId'];
const CAMPOS_AUDITADOS = [
  'nombre',
  'identificacion',
  'telefono',
  'correo',
  'programaId',
  'grupoId',
  'fechaMatricula'
];

export class MatriculaService {
  constructor(estudiantes = new EstudianteRepository(), prospectos = new ProspectoRepository()) {
    this.estudiantes = estudiantes;
    this.prospectos = prospectos;
  }

  // Matriz de roles: solo Personal administrativo tiene CRUD; Dirección y Administrador consultan
  canEdit() {
    return getActiveRole() === 'administrativo';
  }

  // HU-09-01: matrícula directa o desde prospecto
  register(data, { prospectoId = null, confirmarVinculo = false } = {}) {
    if (!this.canEdit())
      return { ok: false, code: 'sin_autorizacion', message: MSG_SIN_AUTORIZACION };

    // Esc. 3
    const faltantes = MatriculaValidator.camposFaltantes(data);
    if (faltantes.length) {
      return {
        ok: false,
        code: 'incompleto',
        campos: faltantes,
        message: `Complete los campos obligatorios: ${MatriculaValidator.etiquetas(faltantes).join(', ')}`
      };
    }

    // Esc. 4
    if (!MatriculaValidator.grupoCorrespondePrograma(data)) {
      return {
        ok: false,
        code: 'grupo_invalido',
        message: 'El grupo no pertenece al programa. Seleccione un grupo del programa'
      };
    }

    let prospecto = null;
    if (prospectoId) {
      prospecto = this.prospectos.getById(prospectoId);
      if (!prospecto)
        return {
          ok: false,
          code: 'prospecto_no_encontrado',
          message: 'No se encontró el prospecto indicado'
        };

      // Esc. 6 (HU-09-01) / esc. 3 (HU-02-02)
      const previa = this.estudiantes.findByProspecto(prospectoId);
      if (previa) {
        return {
          ok: false,
          code: 'prospecto_ya_matriculado',
          existente: previa,
          message: `El prospecto ya está matriculado. Matrícula vinculada: ${previa.nombre}, identificación ${previa.identificacion}, ${GrupoCatalog.programaLabel(previa.programaId)}, ${GrupoCatalog.grupoLabel(previa.grupoId)}`
        };
      }

      // CORRECCIÓN: el estado se valida contra la matriz ANTES de vincular o crear nada.
      // Antes, al vincular a un estudiante existente desde un prospecto "sin respuesta" o "no matriculado",
      // el sistema decía "vinculado" pero el estado del prospecto no cambiaba.
      if (prospecto.estado === 'matriculado') {
        return {
          ok: false,
          code: 'prospecto_ya_matriculado',
          message: 'El prospecto ya está matriculado'
        };
      }
      if (!canTransition(prospecto.estado, 'matriculado')) {
        return {
          ok: false,
          code: 'estado_no_permitido',
          message:
            'El estado actual del prospecto no permite pasar a Matriculado. Reactívelo primero a "En seguimiento"'
        };
      }
    }

    // Esc. 5
    const repetido = this.estudiantes.findByIdentificacion(data.identificacion);
    if (repetido) {
      if (prospecto && confirmarVinculo) {
        // El estudiante existente no puede quedar vinculado a dos prospectos distintos
        if (repetido.prospectoId && repetido.prospectoId !== prospectoId) {
          return {
            ok: false,
            code: 'estudiante_vinculado_otro_prospecto',
            message: 'El estudiante existente ya está vinculado a otro prospecto'
          };
        }
        this.estudiantes.linkProspecto(repetido.id, prospectoId);
        this.#marcarMatriculado(prospecto);
        registrarAuditoria(
          'Matrícula',
          'vincular_prospecto_matricula',
          `Prospecto ${prospecto.id} (${prospecto.nombre}) vinculado a la matrícula existente ${repetido.id}. Valor anterior: prospecto ${prospecto.estado}. Valor nuevo: matriculado`
        );
        return {
          ok: true,
          vinculado: true,
          estudiante: repetido,
          message: 'Prospecto vinculado a la matrícula existente'
        };
      }
      return {
        ok: false,
        code: 'duplicado',
        existente: repetido,
        requiereConfirmacion: Boolean(prospecto),
        message: `El estudiante ya está registrado (${repetido.nombre}, identificación ${repetido.identificacion})`
      };
    }

    const estadoPrevio = prospecto?.estado;
    const estudiante = this.estudiantes.create(data, { prospectoId });
    if (prospecto) this.#marcarMatriculado(prospecto);

    // HU-19-01 esc. 1: registro de matrículas
    registrarAuditoria(
      'Matrícula',
      'registrar_matricula',
      `Estudiante ${estudiante.id} (${estudiante.nombre}). Valor anterior: sin matrícula${estadoPrevio ? ` (prospecto ${estadoPrevio})` : ''}. Valor nuevo: ${GrupoCatalog.programaLabel(estudiante.programaId)}, ${GrupoCatalog.grupoLabel(estudiante.grupoId)}, fecha ${estudiante.fechaMatricula}`
    );
    return { ok: true, estudiante, message: 'Matrícula registrada correctamente' };
  }

  // HU-09-05
  update(id, changes) {
    if (!this.canEdit())
      return { ok: false, code: 'sin_autorizacion', message: MSG_SIN_AUTORIZACION };

    const actual = this.estudiantes.getById(id);
    if (!actual)
      return { ok: false, code: 'no_encontrado', message: 'No se encontró el estudiante' };
    const nuevo = { ...actual, ...changes };

    // Esc. 2
    const faltantes = MatriculaValidator.camposFaltantes(nuevo);
    if (faltantes.length) {
      return {
        ok: false,
        code: 'incompleto',
        campos: faltantes,
        message: `Complete los campos obligatorios: ${MatriculaValidator.etiquetas(faltantes).join(', ')}`
      };
    }
    if (!MatriculaValidator.grupoCorrespondePrograma(nuevo)) {
      return {
        ok: false,
        code: 'grupo_invalido',
        message: 'El grupo no pertenece al programa. Seleccione un grupo del programa'
      };
    }

    // Esc. 3
    if (this.estudiantes.findByIdentificacion(nuevo.identificacion, id)) {
      return {
        ok: false,
        code: 'identificacion_repetida',
        message: 'Ya existe otro estudiante con ese número de identificación'
      };
    }

    // Esc. 5 y 6: solo se invalida el carné si cambia un dato que figura en él
    const cambioCarne = CAMPOS_CARNE.some((k) =>
      k === 'identificacion'
        ? normalizeIdentificacion(actual[k]) !== normalizeIdentificacion(nuevo[k])
        : String(actual[k]).trim() !== String(nuevo[k]).trim()
    );
    const carneInvalidado = Boolean(actual.carne?.vigente) && cambioCarne;
    if (carneInvalidado) {
      // No se altera el carné ya emitido: solo se marca como no vigente y se pide regenerarlo (HU-07-01)
      nuevo.carne = { ...actual.carne, vigente: false, requiereRegenerar: true };
    }

    const estudiante = this.estudiantes.update(id, nuevo);

    // HU-19-01 esc. 1: modificación de matrículas (campo, valor anterior y nuevo)
    const cambios = CAMPOS_AUDITADOS.filter(
      (k) => String(actual[k] ?? '') !== String(nuevo[k] ?? '')
    ).map((k) => `${k}: "${actual[k] ?? ''}" → "${nuevo[k] ?? ''}"`);
    if (cambios.length) {
      registrarAuditoria(
        'Matrícula',
        'modificar_matricula',
        `Estudiante ${id} (${nuevo.nombre}). ${cambios.join('; ')}${carneInvalidado ? '. El carné quedó no vigente' : ''}`
      );
    }

    return {
      ok: true,
      estudiante,
      carneInvalidado,
      message: carneInvalidado
        ? 'Datos actualizados correctamente. El carné ya no es vigente y debe regenerarse'
        : 'Datos actualizados correctamente'
    };
  }

  #marcarMatriculado(prospecto) {
    if (prospecto.estado === 'matriculado') return;
    if (canTransition(prospecto.estado, 'matriculado')) {
      this.prospectos.changeState(prospecto.id, 'matriculado', {
        nota: 'Matrícula oficial registrada'
      });
    }
  }
}
