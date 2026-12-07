// Repositorio de usuarios (HU-14-01, HU-14-02, HU-14-03)
// Persistencia local con datos FICTICIOS (IN02 §5.14). Luego se reemplaza por api-client.js.

import { storage } from '../../core/storage.js';
import { registrarAuditoria } from './audit-log.js';

const KEY = 'usuarios';

export const ROLES = [
  { id: 'administrador', label: 'Administrador', badge: 'bg-danger' },
  { id: 'asesor', label: 'Asesor de matrícula', badge: 'bg-primary' },
  { id: 'administrativo', label: 'Personal administrativo', badge: 'bg-info' },
  { id: 'direccion', label: 'Dirección', badge: 'bg-success' }
];

export const rolLabel = (id) => ROLES.find((r) => r.id === id)?.label ?? id;
export const rolBadge = (id) => ROLES.find((r) => r.id === id)?.badge ?? 'bg-secondary';

const SEMILLA = [
  {
    id: 'USR-001',
    nombre: 'Román Elizondo Calderón',
    identificacion: '1-1111-1111',
    correo: 'admin@ceficr.com',
    rol: 'administrador',
    activo: true
  },
  {
    id: 'USR-002',
    nombre: 'María Fernanda Solís',
    identificacion: '2-2222-2222',
    correo: 'asesor@ceficr.com',
    rol: 'asesor',
    activo: true
  },
  {
    id: 'USR-003',
    nombre: 'Ángel Ramírez Díaz',
    identificacion: '3-3333-3333',
    correo: 'registro@ceficr.com',
    rol: 'administrativo',
    activo: true
  },
  {
    id: 'USR-004',
    nombre: 'José Medrano Molina',
    identificacion: '4-4444-4444',
    correo: 'direccion@ceficr.com',
    rol: 'direccion',
    activo: true
  },
  {
    id: 'USR-005',
    nombre: 'Laura Vargas Mora',
    identificacion: '5-5555-5555',
    correo: 'lvargas@ceficr.com',
    rol: 'asesor',
    activo: false
  }
];

const normId = (s = '') => s.replace(/[\s-]/g, '');
const normMail = (s = '') => s.trim().toLowerCase();

export class UsuariosRepository {
  #cargar() {
    let datos = storage.get(KEY);
    if (!datos) {
      datos = SEMILLA;
      storage.set(KEY, datos);
    }
    return datos;
  }

  #guardar(datos) {
    storage.set(KEY, datos);
  }

  listar() {
    return this.#cargar();
  }

  obtener(id) {
    return this.#cargar().find((u) => u.id === id) ?? null;
  }

  // HU-14-01: no permitir duplicados por identificación ni correo
  #duplicado({ identificacion, correo }, ignorarId = null) {
    return this.#cargar().find(
      (u) =>
        u.id !== ignorarId &&
        (normId(u.identificacion) === normId(identificacion) ||
          normMail(u.correo) === normMail(correo))
    );
  }

  crear(datos) {
    const dup = this.#duplicado(datos);
    if (dup) {
      const campo =
        normMail(dup.correo) === normMail(datos.correo) ? 'ese correo' : 'esa identificación';
      return { ok: false, error: `Ya existe un usuario con ${campo} (${dup.nombre}).` };
    }
    const lista = this.#cargar();
    const nuevo = {
      id: `USR-${String(lista.length + 1).padStart(3, '0')}`,
      nombre: datos.nombre.trim(),
      identificacion: datos.identificacion.trim(),
      correo: normMail(datos.correo),
      rol: datos.rol,
      activo: true
    };
    lista.push(nuevo);
    this.#guardar(lista);
    registrarAuditoria(
      'Usuarios',
      'crear_usuario',
      `Se creó a ${nuevo.nombre} con rol ${rolLabel(nuevo.rol)}`
    );
    return { ok: true, usuario: nuevo };
  }

  actualizar(id, datos) {
    const lista = this.#cargar();
    const idx = lista.findIndex((u) => u.id === id);
    if (idx < 0) return { ok: false, error: 'Usuario no encontrado.' };

    const dup = this.#duplicado(datos, id);
    if (dup) return { ok: false, error: `Los datos coinciden con otro usuario (${dup.nombre}).` };

    const antes = lista[idx];
    // No dejar el sistema sin administradores activos
    if (
      antes.rol === 'administrador' &&
      datos.rol !== 'administrador' &&
      antes.activo &&
      this.#adminsActivos() <= 1
    ) {
      return { ok: false, error: 'Debe existir al menos un Administrador activo.' };
    }

    lista[idx] = {
      ...antes,
      nombre: datos.nombre.trim(),
      identificacion: datos.identificacion.trim(),
      correo: normMail(datos.correo),
      rol: datos.rol
    };
    this.#guardar(lista);

    if (antes.rol !== datos.rol) {
      registrarAuditoria(
        'Usuarios',
        'cambiar_rol',
        `${antes.nombre}: ${rolLabel(antes.rol)} → ${rolLabel(datos.rol)}`
      );
    } else {
      registrarAuditoria(
        'Usuarios',
        'editar_usuario',
        `Se actualizaron los datos de ${antes.nombre}`
      );
    }
    return { ok: true, usuario: lista[idx] };
  }

  #adminsActivos() {
    return this.#cargar().filter((u) => u.rol === 'administrador' && u.activo).length;
  }

  // HU-14-03: deshabilitar/habilitar sin borrar historial
  cambiarEstado(id, activo, correoActor) {
    const lista = this.#cargar();
    const u = lista.find((x) => x.id === id);
    if (!u) return { ok: false, error: 'Usuario no encontrado.' };

    if (!activo) {
      if (normMail(u.correo) === normMail(correoActor)) {
        return { ok: false, error: 'No puedes deshabilitar tu propia cuenta.' };
      }
      if (u.rol === 'administrador' && this.#adminsActivos() <= 1) {
        return { ok: false, error: 'Debe existir al menos un Administrador activo.' };
      }
    }

    u.activo = activo;
    this.#guardar(lista);
    registrarAuditoria(
      'Usuarios',
      activo ? 'habilitar_usuario' : 'deshabilitar_usuario',
      `${activo ? 'Se habilitó' : 'Se deshabilitó'} la cuenta de ${u.nombre}`
    );
    return { ok: true, usuario: u };
  }
}
