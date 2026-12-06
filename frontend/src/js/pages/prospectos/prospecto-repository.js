import { storage } from '../../core/storage.js';
import { PROSPECT_STATES } from '../../core/state-machine.js';
import { getActiveUser } from '../../core/roles.js';
import { PROSPECTOS_SEED } from './prospectos-seed.js';
import { canTransition } from '../../core/state-machine.js';

const KEY = 'prospectos';
const KEY_DESCARTADOS = 'duplicados_descartados';
const KEY_AUDITORIA = 'auditoria'; // placeholder de HU-19-01

const pairKey = (a, b) => [a, b].sort().join('|');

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
    const prospecto = {
      id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      nombre: data.nombre,
      telefono: data.telefono,
      medioCaptacion: data.medioCaptacion,
      programaInteres: data.programaInteres,
      fechaPrimerContacto: data.fechaPrimerContacto,
      estado: Object.values(PROSPECT_STATES).find((s) => s.isInitial).id,
      asesorId: user.email,
      confirmadoPersonaDistinta,
      interacciones: [],
      historialEstados: [{ anterior: null, nuevo: 'contactado', fecha: now, usuario: user.name }],
      creadoEn: now
    };
    storage.set(KEY, [...this.getAll(), prospecto]);
    return prospecto;
  }

  // HU-16-01 esc. 1: agrega interacción al expediente existente
  addInteraccion(id, nota) {
    const user = getActiveUser();
    const all = this.getAll();
    const p = all.find((x) => x.id === id);
    if (!p) return null;
    p.interacciones.push({ nota, fecha: new Date().toISOString(), usuario: user.name });
    storage.set(KEY, all);
    return p;
  }

  // HU-17-01 / 17-02 / 17-03: cambio de estado. Solo agrega al historial, nunca edita ni borra (HU-17-04).
  changeState(id, nuevo, { motivo = null, descripcion = '', nota = '' } = {}) {
    const user = getActiveUser();
    const all = this.getAll();
    const p = all.find((x) => x.id === id);
    if (!p) throw new Error('Expediente no encontrado');
    if (!canTransition(p.estado, nuevo)) throw new Error('Transición no permitida por la matriz de estados');

    const entry = { anterior: p.estado, nuevo, fecha: new Date().toISOString(), usuario: user.name };
    if (motivo) entry.motivo = motivo;
    if (motivo === 'otro' && descripcion) entry.descripcion = descripcion;
    if (nota) entry.nota = nota;

    p.estado = nuevo;
    if (nuevo === 'no_matriculado') p.motivoNoMatricula = { motivo, descripcion };
    p.historialEstados.push(entry);

    storage.set(KEY, all);
    return p;
  }

  // HU-16-02 esc. 2: fusiona secundario dentro del principal
  merge(principalId, secundarioId) {
    const user = getActiveUser();
    const all = this.getAll();
    const principal = all.find((p) => p.id === principalId);
    const secundario = all.find((p) => p.id === secundarioId);
    if (!principal || !secundario) throw new Error('Expediente no encontrado');

    principal.interacciones = [...principal.interacciones, ...secundario.interacciones].sort(
      (x, y) => x.fecha.localeCompare(y.fecha)
    );
    principal.historialEstados = [
      ...principal.historialEstados,
      ...secundario.historialEstados
    ].sort((x, y) => x.fecha.localeCompare(y.fecha));

    storage.set(KEY, all.filter((p) => p.id !== secundarioId));
    this.#audit('consolidacion', { principalId, secundarioId, usuario: user.name });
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

  #audit(accion, detalle) {
    const log = storage.get(KEY_AUDITORIA, []);
    storage.set(KEY_AUDITORIA, [...log, { accion, detalle, fecha: new Date().toISOString() }]);
  }
}