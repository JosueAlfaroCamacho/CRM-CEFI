// Bitácora de auditoría con cadena de hashes (HU-19-01 a HU-19-05)
// Cada registro guarda el hash del anterior: si alguien altera o borra un registro, la cadena se rompe.
// Todas las pantallas llaman a registrarAuditoria(). Datos FICTICIOS en localStorage (IN02 §5.14).

import { storage } from '../../core/storage.js';
import { getActiveUser } from '../../core/roles.js';
import { sha256Hex } from './hash.js';

const KEY = 'auditoria';
const HEAD = 'auditoria_cabeza';
const GENESIS = '0'.repeat(64);

export function listarAuditoria() {
  return storage.get(KEY, []);
}

function calcularHash(r) {
  return sha256Hex(
    JSON.stringify([r.id, r.fecha, r.usuario, r.correo, r.modulo, r.accion, r.detalle, r.hashPrev])
  );
}

/** Si había registros de una versión anterior (sin sello), se sellan una sola vez. */
export function migrarSiEsNecesario() {
  const registros = listarAuditoria();
  if (storage.get(HEAD) || registros.length === 0) return;
  let prev = GENESIS;
  registros.forEach((r) => {
    r.hashPrev = prev;
    r.hash = calcularHash(r);
    prev = r.hash;
  });
  storage.set(KEY, registros);
  storage.set(HEAD, { total: registros.length, hash: prev });
}

function agregar(registro) {
  migrarSiEsNecesario();
  const registros = listarAuditoria();
  const cabeza = storage.get(HEAD);
  const ultimo = registros.at(-1)?.hash ?? GENESIS;
  // Si la bitácora ya estaba alterada no se actualiza la cabeza: la alteración sigue detectable
  const cabezaOk = !cabeza || (cabeza.total === registros.length && cabeza.hash === ultimo);

  const nuevo = { ...registro, hashPrev: ultimo };
  nuevo.hash = calcularHash(nuevo);
  registros.push(nuevo);
  storage.set(KEY, registros);
  if (cabezaOk) storage.set(HEAD, { total: registros.length, hash: nuevo.hash });
}

/**
 * @param {string} modulo  Ej: 'Usuarios'
 * @param {string} accion  Ej: 'crear_usuario'
 * @param {string} detalle Texto legible del cambio
 */
export function registrarAuditoria(modulo, accion, detalle) {
  const actor = getActiveUser();
  agregar({
    id: `AUD-${Date.now()}-${listarAuditoria().length + 1}`,
    fecha: new Date().toISOString(),
    usuario: actor.name,
    correo: actor.email,
    modulo,
    accion,
    detalle
  });
}

/** HU-19-03: recorre la cadena y detecta alteraciones o registros eliminados */
export function verificarIntegridad() {
  const registros = listarAuditoria();
  let prev = GENESIS;
  for (let i = 0; i < registros.length; i++) {
    const r = registros[i];
    if (!r.hash) {
      return { ok: false, posicion: i + 1, id: r.id, motivo: 'Registro sin sello de integridad.' };
    }
    if (r.hashPrev !== prev) {
      return {
        ok: false,
        posicion: i + 1,
        id: r.id,
        motivo: 'La cadena se rompió: falta un registro o se insertó uno ajeno.'
      };
    }
    if (calcularHash(r) !== r.hash) {
      return {
        ok: false,
        posicion: i + 1,
        id: r.id,
        motivo: 'El contenido del registro fue modificado.'
      };
    }
    prev = r.hash;
  }
  const cabeza = storage.get(HEAD);
  if (cabeza && (cabeza.total !== registros.length || cabeza.hash !== prev)) {
    return {
      ok: false,
      posicion: registros.length,
      id: registros.at(-1)?.id ?? '-',
      motivo: `Se esperaban ${cabeza.total} registros y hay ${registros.length}: se eliminaron registros al final.`
    };
  }
  return { ok: true, total: registros.length };
}

// ---------- Herramientas SOLO para pruebas con datos ficticios ----------

export function sembrarEjemplos() {
  const ahora = Date.now();
  const hace = (h) => new Date(ahora - h * 3600 * 1000).toISOString();
  const ejemplos = [
    [
      'Román Elizondo Calderón',
      'admin@ceficr.com',
      'Usuarios',
      'crear_usuario',
      'Se creó a Laura Vargas Mora con rol Asesor de matrícula',
      70
    ],
    [
      'Román Elizondo Calderón',
      'admin@ceficr.com',
      'Motor de Alertas',
      'cambiar_plazo',
      'R-01: plazo 48 h → 24 h',
      52
    ],
    [
      'María Fernanda Solís',
      'asesor@ceficr.com',
      'Alertas',
      'atender_alerta',
      'Alerta ALR-001 marcada como atendida',
      30
    ],
    [
      'Román Elizondo Calderón',
      'admin@ceficr.com',
      'Usuarios',
      'cambiar_rol',
      'Laura Vargas Mora: Asesor de matrícula → Personal administrativo',
      20
    ],
    [
      'José Medrano Molina',
      'direccion@ceficr.com',
      'Seguridad',
      'acceso_no_autorizado',
      'Intento de acceso a Usuarios y Roles con rol Dirección',
      8
    ],
    [
      'Román Elizondo Calderón',
      'admin@ceficr.com',
      'Usuarios',
      'deshabilitar_usuario',
      'Se deshabilitó la cuenta de Laura Vargas Mora',
      2
    ]
  ];
  ejemplos.forEach(([usuario, correo, modulo, accion, detalle, horas], i) => {
    agregar({
      id: `AUD-${ahora}-ej${i + 1}`,
      fecha: hace(horas),
      usuario,
      correo,
      modulo,
      accion,
      detalle
    });
  });
}

/** Simula que alguien edita un registro directamente en el almacenamiento (sin recalcular el sello) */
export function alterarRegistroParaPruebas() {
  const registros = listarAuditoria();
  if (registros.length === 0) return false;
  const r = registros[Math.floor(registros.length / 2)];
  r.detalle = `${r.detalle} (alterado)`;
  storage.set(KEY, registros);
  return true;
}

/** Simula que alguien borra el último registro */
export function borrarUltimoParaPruebas() {
  const registros = listarAuditoria();
  if (registros.length === 0) return false;
  registros.pop();
  storage.set(KEY, registros);
  return true;
}

export function restablecerAuditoria() {
  storage.remove(KEY);
  storage.remove(HEAD);
}
