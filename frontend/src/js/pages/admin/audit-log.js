// Registro de auditoría compartido dentro de la carpeta de Kevin Salas (HU-19-01)
// Todas las pantallas de admin/alertas llaman a registrarAuditoria() para dejar rastro.
// Mientras no exista backend se guarda en localStorage con datos ficticios.

import { storage } from '../../core/storage.js';
import { getActiveUser } from '../../core/roles.js';

const KEY = 'auditoria';

export function listarAuditoria() {
  return storage.get(KEY, []);
}

/**
 * @param {string} modulo  Ej: 'Usuarios'
 * @param {string} accion  Ej: 'crear_usuario'
 * @param {string} detalle Texto legible del cambio
 */
export function registrarAuditoria(modulo, accion, detalle) {
  const actor = getActiveUser();
  const registros = listarAuditoria();
  registros.push({
    id: `AUD-${Date.now()}-${registros.length + 1}`,
    fecha: new Date().toISOString(),
    usuario: actor.name,
    correo: actor.email,
    modulo,
    accion,
    detalle
  });
  storage.set(KEY, registros);
}
