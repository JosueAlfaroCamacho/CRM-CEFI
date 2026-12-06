// Repositorio del Motor de Alertas (M11) y del proceso en segundo plano (M18)
// Datos FICTICIOS en localStorage (IN02 §5.14). Luego se reemplaza por api-client.js.

import { storage } from '../../core/storage.js';
import { getActiveUser } from '../../core/roles.js';
import { registrarAuditoria } from './audit-log.js';
import { MAX_HORAS_SEGUIMIENTO } from '../../core/constants.js';

const K = {
  reglas: 'motor_reglas',
  config: 'motor_config',
  ejecuciones: 'motor_ejecuciones',
  correos: 'motor_correos',
  historial: 'motor_historial'
};

const HORA = 3600 * 1000;
const MAX_INTENTOS = 3;

export const FRECUENCIAS = [
  { min: 15, label: 'Cada 15 minutos' },
  { min: 30, label: 'Cada 30 minutos' },
  { min: 60, label: 'Cada hora' },
  { min: 120, label: 'Cada 2 horas' },
  { min: 240, label: 'Cada 4 horas' },
  { min: 360, label: 'Cada 6 horas' },
  { min: 720, label: 'Cada 12 horas' },
  { min: 1440, label: 'Cada 24 horas' }
];

export const frecuenciaLabel = (min) =>
  FRECUENCIAS.find((f) => f.min === min)?.label ?? `${min} min`;

const REGLAS_DEFAULT = [
  {
    id: 'R-01',
    nombre: 'Prospecto sin contacto',
    descripcion: 'Alerta cuando un prospecto supera el plazo sin ser contactado.',
    plazoHoras: 24,
    maxHoras: MAX_HORAS_SEGUIMIENTO,
    activa: true,
    protegida: true
  },
  {
    id: 'R-02',
    nombre: 'Proforma IMAS próxima a vencer',
    descripcion: 'Alerta con esta anticipación al vencimiento de la proforma.',
    plazoHoras: 120,
    maxHoras: 720,
    activa: true,
    protegida: false
  },
  {
    id: 'R-03',
    nombre: 'Estudiante en riesgo sin seguimiento',
    descripcion: 'Alerta cuando un estudiante en riesgo supera el plazo sin seguimiento.',
    plazoHoras: 168,
    maxHoras: 720,
    activa: true,
    protegida: false
  }
];

function semillaEjecuciones() {
  const ahora = Date.now();
  const f = (h) => new Date(ahora - h * HORA).toISOString();
  const base = { origen: 'automática', reintentoDe: null, error: '' };
  return [
    {
      ...base,
      id: 'EJE-006',
      fecha: f(1),
      duracionMs: 820,
      alertasGeneradas: 2,
      estado: 'exitosa',
      intento: 1
    },
    {
      ...base,
      id: 'EJE-005',
      fecha: f(2),
      duracionMs: 790,
      alertasGeneradas: 0,
      estado: 'exitosa',
      intento: 1
    },
    {
      ...base,
      id: 'EJE-004',
      fecha: f(3),
      duracionMs: 30000,
      alertasGeneradas: 0,
      estado: 'fallida',
      intento: 1,
      error: 'Tiempo de espera agotado al evaluar reglas'
    },
    {
      ...base,
      id: 'EJE-003',
      fecha: f(4),
      duracionMs: 845,
      alertasGeneradas: 1,
      estado: 'exitosa',
      intento: 1
    },
    {
      ...base,
      id: 'EJE-002',
      fecha: f(5),
      duracionMs: 810,
      alertasGeneradas: 3,
      estado: 'exitosa',
      intento: 1
    },
    {
      ...base,
      id: 'EJE-001',
      fecha: f(6),
      duracionMs: 799,
      alertasGeneradas: 0,
      estado: 'exitosa',
      intento: 1
    }
  ];
}

function semillaCorreos() {
  const ahora = Date.now();
  const f = (h) => new Date(ahora - h * HORA).toISOString();
  return [
    {
      id: 'MAIL-001',
      destinatario: 'asesor@ceficr.com',
      asunto: 'Alerta: prospecto sin contacto (Daniela Mora)',
      estado: 'enviado',
      intentos: 1,
      fecha: f(1),
      error: ''
    },
    {
      id: 'MAIL-002',
      destinatario: 'registro@ceficr.com',
      asunto: 'Alerta: proforma IMAS por vencer (PF-0123)',
      estado: 'fallido',
      intentos: 2,
      fecha: f(3),
      error: 'Servidor de correo no disponible'
    },
    {
      id: 'MAIL-003',
      destinatario: 'asesor@ceficr.com',
      asunto: 'Alerta: estudiante en riesgo (Mario Vega)',
      estado: 'pendiente',
      intentos: 0,
      fecha: f(0.5),
      error: ''
    },
    {
      id: 'MAIL-004',
      destinatario: 'direccion@ceficr.com',
      asunto: 'Resumen diario de alertas',
      estado: 'enviado',
      intentos: 1,
      fecha: f(8),
      error: ''
    }
  ];
}

/** Peor caso de detección = plazo de la regla + intervalo entre ejecuciones (en horas) */
export const peorCaso = (plazoHoras, frecuenciaMin) => plazoHoras + frecuenciaMin / 60;

const accionAuditoria = (campo, despues) => {
  if (campo === 'Plazo (h)') return 'cambiar_plazo';
  if (campo === 'Frecuencia') return 'cambiar_frecuencia';
  return despues === 'Activa' ? 'activar_regla' : 'desactivar_regla';
};

export class MotorRepository {
  #leer(clave, semilla) {
    let datos = storage.get(clave);
    if (!datos) {
      datos = typeof semilla === 'function' ? semilla() : semilla;
      storage.set(clave, datos);
    }
    return datos;
  }

  #historial(regla, campo, antes, despues) {
    const lista = this.#leer(K.historial, []);
    lista.unshift({
      id: `CAM-${Date.now()}-${lista.length + 1}`,
      fecha: new Date().toISOString(),
      usuario: getActiveUser().name,
      regla,
      campo,
      antes: String(antes),
      despues: String(despues)
    });
    storage.set(K.historial, lista);
    registrarAuditoria(
      'Motor de Alertas',
      accionAuditoria(campo, despues),
      `${regla}: ${campo} ${antes} → ${despues}`
    );
  }

  // ---------- Reglas (HU-11-01 a HU-11-04) ----------
  listarReglas() {
    return this.#leer(K.reglas, REGLAS_DEFAULT);
  }

  obtenerConfig() {
    return this.#leer(K.config, { frecuenciaMin: 60 });
  }

  listarHistorial() {
    return this.#leer(K.historial, []);
  }

  /** HU-11-02 y HU-18-05: valida el plazo contra el límite de 48 h y la frecuencia vigente */
  validarPlazo(regla, plazoHoras, frecuenciaMin = this.obtenerConfig().frecuenciaMin) {
    if (!Number.isInteger(plazoHoras) || plazoHoras < 1) {
      return 'El plazo debe ser un número entero de horas, mayor a 0.';
    }
    if (plazoHoras > regla.maxHoras) {
      return `El plazo máximo para esta regla es ${regla.maxHoras} horas.`;
    }
    if (regla.protegida && peorCaso(plazoHoras, frecuenciaMin) > MAX_HORAS_SEGUIMIENTO) {
      return `Con una ejecución ${frecuenciaLabel(frecuenciaMin).toLowerCase()}, el peor caso (${peorCaso(plazoHoras, frecuenciaMin)} h) supera el límite de ${MAX_HORAS_SEGUIMIENTO} h.`;
    }
    return null;
  }

  /** HU-18-05: la frecuencia no puede hacer que se supere el límite de 48 h */
  validarFrecuencia(frecuenciaMin) {
    if (!FRECUENCIAS.some((f) => f.min === frecuenciaMin)) return 'Frecuencia no válida.';
    const r01 = this.listarReglas().find((r) => r.protegida);
    if (r01 && peorCaso(r01.plazoHoras, frecuenciaMin) > MAX_HORAS_SEGUIMIENTO) {
      return `Esa frecuencia es incompatible con el límite de ${MAX_HORAS_SEGUIMIENTO} h: con un plazo de ${r01.plazoHoras} h el peor caso sería ${peorCaso(r01.plazoHoras, frecuenciaMin)} h.`;
    }
    return null;
  }

  actualizarPlazo(id, plazoHoras) {
    const reglas = this.listarReglas();
    const regla = reglas.find((r) => r.id === id);
    if (!regla) return { ok: false, error: 'Regla no encontrada.' };
    const error = this.validarPlazo(regla, plazoHoras);
    if (error) return { ok: false, error };

    const antes = regla.plazoHoras;
    regla.plazoHoras = plazoHoras;
    storage.set(K.reglas, reglas);
    this.#historial(`${regla.id} · ${regla.nombre}`, 'Plazo (h)', antes, plazoHoras);
    return { ok: true, regla };
  }

  cambiarActiva(id, activa) {
    const reglas = this.listarReglas();
    const regla = reglas.find((r) => r.id === id);
    if (!regla) return { ok: false, error: 'Regla no encontrada.' };
    if (!activa && regla.protegida) {
      return {
        ok: false,
        error: `La regla de prospectos no puede desactivarse: garantiza el límite de ${MAX_HORAS_SEGUIMIENTO} h.`
      };
    }
    regla.activa = activa;
    storage.set(K.reglas, reglas);
    this.#historial(
      `${regla.id} · ${regla.nombre}`,
      'Estado',
      activa ? 'Inactiva' : 'Activa',
      activa ? 'Activa' : 'Inactiva'
    );
    return { ok: true, regla };
  }

  // ---------- Proceso en segundo plano (HU-18-01 a HU-18-05) ----------
  guardarFrecuencia(frecuenciaMin) {
    const error = this.validarFrecuencia(frecuenciaMin);
    if (error) return { ok: false, error };
    const antes = this.obtenerConfig().frecuenciaMin;
    storage.set(K.config, { frecuenciaMin });
    this.#historial(
      'Proceso en segundo plano',
      'Frecuencia',
      frecuenciaLabel(antes),
      frecuenciaLabel(frecuenciaMin)
    );
    return { ok: true };
  }

  listarEjecuciones() {
    return [...this.#leer(K.ejecuciones, semillaEjecuciones)].sort(
      (a, b) => new Date(b.fecha) - new Date(a.fecha)
    );
  }

  #nuevaEjecucion(extra) {
    const lista = this.#leer(K.ejecuciones, semillaEjecuciones);
    const activas = this.listarReglas().filter((r) => r.activa).length;
    const nueva = {
      id: `EJE-${String(lista.length + 1).padStart(3, '0')}`,
      fecha: new Date().toISOString(),
      duracionMs: 700 + Math.round(Math.random() * 300),
      alertasGeneradas: Math.min(activas, Math.floor(Math.random() * 4)),
      estado: 'exitosa',
      intento: 1,
      origen: 'manual',
      reintentoDe: null,
      error: '',
      ...extra
    };
    lista.push(nueva);
    storage.set(K.ejecuciones, lista);
    return nueva;
  }

  ejecutarAhora() {
    if (!this.listarReglas().some((r) => r.activa)) {
      return { ok: false, error: 'No hay reglas activas para evaluar.' };
    }
    return { ok: true, ejecucion: this.#nuevaEjecucion({}) };
  }

  reintentar(id) {
    const lista = this.#leer(K.ejecuciones, semillaEjecuciones);
    const original = lista.find((e) => e.id === id);
    if (!original) return { ok: false, error: 'Ejecución no encontrada.' };
    if (original.estado !== 'fallida')
      return { ok: false, error: 'Solo se reintentan ejecuciones fallidas.' };
    if (original.intento >= MAX_INTENTOS) {
      return { ok: false, error: `Se alcanzó el máximo de ${MAX_INTENTOS} intentos.` };
    }
    original.estado = 'reintentada';
    storage.set(K.ejecuciones, lista);
    return {
      ok: true,
      ejecucion: this.#nuevaEjecucion({
        origen: 'reintento',
        reintentoDe: original.id,
        intento: original.intento + 1
      })
    };
  }

  // ---------- Envíos de correo (HU-18-03) ----------
  listarCorreos() {
    return [...this.#leer(K.correos, semillaCorreos)].sort(
      (a, b) => new Date(b.fecha) - new Date(a.fecha)
    );
  }

  reenviarCorreo(id) {
    const lista = this.#leer(K.correos, semillaCorreos);
    const correo = lista.find((c) => c.id === id);
    if (!correo) return { ok: false, error: 'Envío no encontrado.' };
    if (correo.estado !== 'fallido')
      return { ok: false, error: 'Solo se reenvían envíos fallidos.' };
    correo.estado = 'enviado';
    correo.intentos += 1;
    correo.error = '';
    correo.fecha = new Date().toISOString();
    storage.set(K.correos, lista);
    return { ok: true, correo };
  }

  restablecer() {
    Object.values(K).forEach((clave) => storage.remove(clave));
  }
}
