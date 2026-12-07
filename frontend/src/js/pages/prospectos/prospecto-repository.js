import { storage } from '../../core/storage.js';
import { PROSPECT_STATES, canTransition } from '../../core/state-machine.js';
import { getActiveUser } from '../../core/roles.js';
import { registrarAuditoria } from '../admin/audit-log.js';
import { PROSPECTOS_SEED } from './prospectos-seed.js';
import { EstudianteRepository } from './estudiante-repository.js';

const KEY = 'prospectos';
const KEY_DESCARTADOS = 'duplicados_descartados';

const pairKey = (a, b) => [a, b].sort().join('|');
const nuevoId = (prefijo) => `${prefijo}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
const labelEstado = (id) => PROSPECT_STATES[id]?.label || id;

export class ProspectoRepository {
  getAll() {
    const guardados = storage.get(KEY); // null solo si nunca se ha guardado nada
    if (guardados === null) {
      storage.set(KEY, PROSPECTOS_SEED);
      return [...PROSPECTOS_SEED];
    }
    return guardados;
  }

  // Matriz de roles: el asesor solo ve sus prospectos
  getVisibles() {
    const user = getActiveUser();
    const all = this.getAll();
    return user.role === 'asesor' ? all.filter((p) => p.asesorId === user.email) : all;
  }

  getById(id) {
    return this.getAll().find((p) => p.id === id) || null;
  }

  // Guarda nombre y teléfono EXACTAMENTE como se ingresaron (HU-16-03 esc. 3)
  create(data, { confirmadoPersonaDistinta = false } = {}) {
    const user = getActiveUser();
    const now = new Date().toISOString();
    const estadoInicial = Object.values(PROSPECT_STATES).find((s) => s.isInitial).id;
    const prospecto = {
      id: nuevoId('p'),
      nombre: data.nombre,
      telefono: data.telefono,
      medioCaptacion: data.medioCaptacion,
      programaInteres: data.programaInteres,
      fechaPrimerContacto: data.fechaPrimerContacto,
      estado: estadoInicial,
      asesorId: user.email,
      confirmadoPersonaDistinta,
      interacciones: [],
      historialEstados: [{ anterior: null, nuevo: estadoInicial, fecha: now, usuario: user.name }],
      creadoEn: now
    };
    storage.set(KEY, [...this.getAll(), prospecto]);

    // HU-19-01 esc. 1: creación de prospectos
    registrarAuditoria(
      'Prospectos',
      'crear_prospecto',
      `Prospecto ${prospecto.id} (${prospecto.nombre}). Valor anterior: sin registro. Valor nuevo: estado ${labelEstado(estadoInicial)}, programa ${prospecto.programaInteres}, medio ${prospecto.medioCaptacion}${confirmadoPersonaDistinta ? ', confirmado manualmente como persona distinta' : ''}`
    );
    return prospecto;
  }

  // HU-01-02: interacción con fecha, medio y comentario.
  // Se conserva "nota" (= comentario) porque Smart Closer (HU-12) lee i.nota.
  // Acepta también un texto simple por compatibilidad con código anterior.
  addInteraccion(id, data) {
    const d = typeof data === 'string' ? { comentario: data } : data;
    const user = getActiveUser();
    const all = this.getAll();
    const p = all.find((x) => x.id === id);
    if (!p) return null;
    p.interacciones.push({
      id: nuevoId('i'),
      fecha: d.fecha || new Date().toISOString(),
      medio: d.medio || '',
      comentario: d.comentario,
      nota: d.comentario,
      usuario: user.name
    });
    storage.set(KEY, all);
    return p;
  }

  // HU-17-01 / 17-02 / 17-03: cambio de estado. Solo agrega al historial, nunca edita ni borra (HU-17-04).
  changeState(id, nuevo, { motivo = null, descripcion = '', nota = '' } = {}) {
    const user = getActiveUser();
    const all = this.getAll();
    const p = all.find((x) => x.id === id);
    if (!p) throw new Error('Expediente no encontrado');
    if (!canTransition(p.estado, nuevo))
      throw new Error('Transición no permitida por la matriz de estados');

    const anterior = p.estado;
    const entry = { anterior, nuevo, fecha: new Date().toISOString(), usuario: user.name };
    if (motivo) entry.motivo = motivo;
    if (motivo === 'otro' && descripcion) entry.descripcion = descripcion;
    if (nota) entry.nota = nota;
    // HU-17-03 esc. 1: al reactivar desde "no matriculado" se conserva el motivo de cierre anterior en la bitácora
    if (anterior === 'no_matriculado' && nuevo === 'en_seguimiento' && p.motivoNoMatricula) {
      entry.motivoCierreAnterior = { ...p.motivoNoMatricula };
    }

    p.estado = nuevo;
    if (nuevo === 'no_matriculado') p.motivoNoMatricula = { motivo, descripcion };
    p.historialEstados.push(entry);

    storage.set(KEY, all);

    // HU-19-01 esc. 1: cambios de estado
    registrarAuditoria(
      'Estados',
      'cambiar_estado',
      `Prospecto ${p.id} (${p.nombre}). Valor anterior: ${labelEstado(anterior)}. Valor nuevo: ${labelEstado(nuevo)}${motivo ? `. Motivo: ${motivo}${descripcion ? ` (${descripcion})` : ''}` : ''}${nota ? `. Nota: ${nota}` : ''}`
    );
    return p;
  }

  // HU-16-02 esc. 2: fusiona secundario dentro del principal
  merge(principalId, secundarioId) {
    const all = this.getAll();
    const principal = all.find((p) => p.id === principalId);
    const secundario = all.find((p) => p.id === secundarioId);
    if (!principal || !secundario) throw new Error('Expediente no encontrado');

    // CORRECCIÓN: si el secundario ya tenía una matrícula vinculada, el vínculo debe pasar al principal;
    // antes quedaba apuntando a un expediente que ya no existía.
    const estudiantes = new EstudianteRepository();
    const estPrincipal = estudiantes.findByProspecto(principalId);
    const estSecundario = estudiantes.findByProspecto(secundarioId);
    if (estPrincipal && estSecundario && estPrincipal.id !== estSecundario.id) {
      throw new Error(
        'Ambos expedientes tienen una matrícula vinculada distinta. No se pueden consolidar'
      );
    }

    const nInteracciones = secundario.interacciones.length;
    const nEstados = secundario.historialEstados.length;

    principal.interacciones = [...principal.interacciones, ...secundario.interacciones].sort(
      (x, y) => x.fecha.localeCompare(y.fecha)
    );
    principal.historialEstados = [
      ...principal.historialEstados,
      ...secundario.historialEstados
    ].sort((x, y) => x.fecha.localeCompare(y.fecha));
    if (secundario.estado === 'matriculado' && principal.estado !== 'matriculado') {
      principal.estado = 'matriculado';
    }

    storage.set(
      KEY,
      all.filter((p) => p.id !== secundarioId)
    );
    if (estSecundario) estudiantes.linkProspecto(estSecundario.id, principalId);

    // HU-16-02 esc. 2 / HU-19-01: la fusión queda en la bitácora de auditoría encadenada (de Kevin).
    // CORRECCIÓN: antes se escribía directo en localStorage sin hash y rompía la verificación de integridad (HU-19-03).
    registrarAuditoria(
      'Duplicados',
      'consolidar_prospectos',
      `Se consolidó el prospecto ${secundario.id} (${secundario.nombre}) en ${principal.id} (${principal.nombre}). Valor anterior: 2 expedientes. Valor nuevo: 1 expediente; se transfirieron ${nInteracciones} interacciones y ${nEstados} registros de estado`
    );
    return principal;
  }

  // HU-16-02 esc. 3: "No es duplicado"
  discardPair(idA, idB) {
    const list = storage.get(KEY_DESCARTADOS, []);
    const k = pairKey(idA, idB);
    if (!list.includes(k)) storage.set(KEY_DESCARTADOS, [...list, k]);
  }

  isDiscarded(idA, idB) {
    return storage.get(KEY_DESCARTADOS, []).includes(pairKey(idA, idB));
  }
}
