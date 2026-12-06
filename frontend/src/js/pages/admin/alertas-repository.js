// Repositorio de alertas de seguimiento (HU-04-01 a HU-04-06)
// Datos FICTICIOS en localStorage (IN02 §5.14). Luego se reemplaza por api-client.js.
// Las reglas de origen las administrará el Motor de Alertas (M11); aquí solo se leen.

import { storage } from '../../core/storage.js';
import { MAX_HORAS_SEGUIMIENTO } from '../../core/constants.js';
import { registrarAuditoria } from './audit-log.js';

const KEY = 'alertas';
const HORA = 3600 * 1000;

export const TIPOS = {
  prospecto_sin_contacto: { label: 'Prospecto sin contacto', icon: 'fa-user-clock' },
  proforma_por_vencer: { label: 'Proforma IMAS por vencer', icon: 'fa-file-invoice-dollar' },
  estudiante_riesgo: { label: 'Estudiante en riesgo', icon: 'fa-heart-pulse' }
};

export const PRIORIDADES = {
  alta: { label: 'Alta', badge: 'bg-danger', orden: 0 },
  media: { label: 'Media', badge: 'bg-warning text-dark', orden: 1 },
  baja: { label: 'Baja', badge: 'bg-secondary', orden: 2 }
};

// Reglas vigentes (copia de lectura; el plazo se guarda en cada alerta al generarse)
export const REGLAS = {
  'R-01': { id: 'R-01', nombre: 'Prospecto sin contacto', plazoHoras: MAX_HORAS_SEGUIMIENTO },
  'R-02': { id: 'R-02', nombre: 'Proforma IMAS próxima a vencer', plazoHoras: 120 },
  'R-03': { id: 'R-03', nombre: 'Estudiante en riesgo sin seguimiento', plazoHoras: 168 }
};

function semilla() {
  const ahora = Date.now();
  const hace = (h) => new Date(ahora - h * HORA).toISOString();
  const dentroDe = (h) => new Date(ahora + h * HORA).toISOString();
  const regla = (id) => ({ ...REGLAS[id] });

  return [
    {
      id: 'ALR-001',
      tipo: 'prospecto_sin_contacto',
      sujeto: 'Daniela Mora Rojas',
      detalle: 'Interesada en Asistente Dental · WhatsApp',
      referencia: hace(52),
      generadaEn: hace(4),
      regla: regla('R-01')
    },
    {
      id: 'ALR-002',
      tipo: 'prospecto_sin_contacto',
      sujeto: 'Andrés Castro Pérez',
      detalle: 'Interesado en Técnico en Preescolar · Llamada',
      referencia: hace(40),
      generadaEn: hace(2),
      regla: regla('R-01')
    },
    {
      id: 'ALR-003',
      tipo: 'prospecto_sin_contacto',
      sujeto: 'Karla Jiménez Solano',
      detalle: 'Interesada en Auxiliar en Veterinaria · Redes sociales',
      referencia: hace(20),
      generadaEn: hace(1),
      regla: regla('R-01')
    },
    {
      id: 'ALR-004',
      tipo: 'proforma_por_vencer',
      sujeto: 'Proforma IMAS #PF-0123 · Luis Araya',
      detalle: 'Pendiente de entregar documentos de respaldo',
      referencia: dentroDe(30),
      generadaEn: hace(6),
      regla: regla('R-02')
    },
    {
      id: 'ALR-005',
      tipo: 'proforma_por_vencer',
      sujeto: 'Proforma IMAS #PF-0131 · Sofía Quesada',
      detalle: 'En revisión; vence esta semana',
      referencia: dentroDe(96),
      generadaEn: hace(12),
      regla: regla('R-02')
    },
    {
      id: 'ALR-006',
      tipo: 'estudiante_riesgo',
      sujeto: 'Mario Vega Brenes',
      detalle: 'Inasistencias consecutivas · Red de Cuido',
      referencia: hace(200),
      nivelRiesgo: 'alto',
      generadaEn: hace(8),
      regla: regla('R-03')
    },
    {
      id: 'ALR-007',
      tipo: 'estudiante_riesgo',
      sujeto: 'Paola Rojas Chaves',
      detalle: 'Atraso en pagos · Técnico en Explotación Pecuaria',
      referencia: hace(180),
      nivelRiesgo: 'medio',
      generadaEn: hace(10),
      regla: regla('R-03')
    }
  ].map((a) => ({ ...a, estado: 'pendiente', atendidaPor: null, atendidaEn: null, nota: '' }));
}

const horasEntre = (desdeIso, hasta) => (hasta - new Date(desdeIso).getTime()) / HORA;

/** Prioridad calculada según el tipo de alerta (HU-04-01) */
export function calcularPrioridad(alerta, ahora = Date.now()) {
  if (alerta.tipo === 'prospecto_sin_contacto') {
    const ratio = horasEntre(alerta.referencia, ahora) / alerta.regla.plazoHoras;
    if (ratio >= 1) return 'alta';
    return ratio >= 0.75 ? 'media' : 'baja';
  }
  if (alerta.tipo === 'proforma_por_vencer') {
    const restantes = -horasEntre(alerta.referencia, ahora);
    if (restantes <= 48) return 'alta';
    return restantes <= 120 ? 'media' : 'baja';
  }
  if (alerta.nivelRiesgo === 'alto') return 'alta';
  return alerta.nivelRiesgo === 'medio' ? 'media' : 'baja';
}

/** Texto de situación actual de la alerta */
export function describirSituacion(alerta, ahora = Date.now()) {
  if (alerta.tipo === 'proforma_por_vencer') {
    const h = Math.round(-horasEntre(alerta.referencia, ahora));
    if (h <= 0) return 'Proforma vencida';
    return h < 48 ? `Vence en ${h} h` : `Vence en ${Math.round(h / 24)} días`;
  }
  const h = Math.round(horasEntre(alerta.referencia, ahora));
  const base = h < 72 ? `${h} h` : `${Math.round(h / 24)} días`;
  return alerta.tipo === 'prospecto_sin_contacto'
    ? `Sin contacto hace ${base} (plazo ${alerta.regla.plazoHoras} h)`
    : `Sin seguimiento hace ${base}`;
}

export class AlertasRepository {
  #cargar() {
    let datos = storage.get(KEY);
    if (!datos) {
      datos = semilla();
      storage.set(KEY, datos);
    }
    return datos;
  }

  /** Alertas con prioridad calculada, ordenadas: pendientes primero, por prioridad y antigüedad */
  listar() {
    const ahora = Date.now();
    return this.#cargar()
      .map((a) => ({ ...a, prioridad: calcularPrioridad(a, ahora) }))
      .sort((a, b) => {
        if (a.estado !== b.estado) return a.estado === 'pendiente' ? -1 : 1;
        const p = PRIORIDADES[a.prioridad].orden - PRIORIDADES[b.prioridad].orden;
        return p || new Date(a.generadaEn) - new Date(b.generadaEn);
      });
  }

  obtener(id) {
    return this.listar().find((a) => a.id === id) ?? null;
  }

  // HU-04-04: marcar atendida conservando el historial (no se borra)
  marcarAtendida(id, usuario, nota = '') {
    const datos = this.#cargar();
    const alerta = datos.find((a) => a.id === id);
    if (!alerta) return { ok: false, error: 'Alerta no encontrada.' };
    if (alerta.estado === 'atendida') return { ok: false, error: 'La alerta ya fue atendida.' };

    alerta.estado = 'atendida';
    alerta.atendidaPor = usuario;
    alerta.atendidaEn = new Date().toISOString();
    alerta.nota = nota.trim();
    storage.set(KEY, datos);
    registrarAuditoria(
      'Alertas',
      'atender_alerta',
      `Alerta ${alerta.id} (${alerta.sujeto}) marcada como atendida`
    );
    return { ok: true, alerta };
  }

  restablecer() {
    storage.set(KEY, semilla());
  }
}
