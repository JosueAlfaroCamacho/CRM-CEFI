// Repositorio de Smart Closer (M12 + M13)
// Responsable: Román Elizondo · Rama: feat/smart-closer
// Datos ficticios en localStorage (IN02 §5.14), integrado con ProspectoRepository y Auditoría.

import { storage } from '../../core/storage.js';
import { getActiveUser } from '../../core/roles.js';
import { PESOS_PRIORIDAD_DEFAULT } from '../../core/constants.js';
import { ProspectoRepository } from '../prospectos/prospecto-repository.js';
import { registrarAuditoria } from '../admin/audit-log.js';
import { analizarProspecto, obtenerEtiquetaObjecion } from './smart-closer-engine.js';

const KEY_STATE = 'smart_closer_state_v2';
const KEY_PRIORIDAD_CONFIG = 'prioridad_config';

// Observaciones ficticias de demostración alineadas con la Oferta Académica CEFI 2026.
// p_seed_08 y p_seed_10 se dejan sin observaciones a propósito para probar HU-12-01 esc. 2 y HU-13-01 esc. 2.
function crearEstadoInicialDemo() {
  return {
    porProspecto: {
      p_seed_02: {
        observacionDemo:
          'Consultó por el precio de la mensualidad, opciones de beca IMAS y pidió el plan de estudios.',
        textoAnalizado: '',
        objecionManual: null,
        acciones: []
      },
      p_seed_05: {
        observacionDemo:
          'Comentó que le interesa iniciar en el próximo cuatrimestre de enero, ahora está ajustado.',
        textoAnalizado: '',
        objecionManual: null,
        acciones: []
      },
      p_seed_06: {
        observacionDemo:
          'Pidió más información sobre los requisitos, modalidad presencial y talleres incluidos en Preescolar.',
        textoAnalizado: '',
        objecionManual: null,
        acciones: []
      },
      p_seed_09: {
        observacionDemo:
          'Está muy interesada pero dijo que primero debe consultarlo con su familia y su esposo.',
        textoAnalizado: '',
        objecionManual: null,
        acciones: []
      }
    }
  };
}

export class SmartCloserRepository {
  constructor() {
    this.prospectoRepo = new ProspectoRepository();
  }

  #getState() {
    const saved = storage.get(KEY_STATE);
    if (saved === null) {
      const inicial = crearEstadoInicialDemo();
      storage.set(KEY_STATE, inicial);
      return inicial;
    }
    return saved;
  }

  #saveState(state) {
    storage.set(KEY_STATE, state);
  }

  #ensureProspectoMeta(state, prospectoId) {
    if (!state.porProspecto[prospectoId]) {
      state.porProspecto[prospectoId] = {
        observacionDemo: '',
        objecionManual: null,
        textoAnalizado: '',
        borradorGuardado: '',
        tono: 'cercano',
        incluirImas: false,
        incluirPractica: false,
        incluirGanchoCierre: false,
        acciones: []
      };
    }
    if (!Array.isArray(state.porProspecto[prospectoId].acciones)) {
      state.porProspecto[prospectoId].acciones = [];
    }
    return state.porProspecto[prospectoId];
  }

  obtenerPesos() {
    const guardados = storage.get(KEY_PRIORIDAD_CONFIG);
    if (!guardados) {
      return { ...PESOS_PRIORIDAD_DEFAULT };
    }
    return {
      ...PESOS_PRIORIDAD_DEFAULT,
      ...guardados
    };
  }

  /**
   * Lista la agenda priorizada (HU-13-02):
   * 1) Activos con puntuación (de mayor a menor)
   * 2) Activos "Sin puntuación" al final (escenario 2)
   * 3) Cerrados (si el usuario activa el filtro)
   */
  listarAgenda({ incluirCerrados = false } = {}) {
    const pesosConfig = this.obtenerPesos();
    const state = this.#getState();
    const visibles = this.prospectoRepo.getVisibles();
    const ahoraMs = Date.now();

    const analizados = visibles.map((prospecto) =>
      analizarProspecto(prospecto, {
        pesosConfig,
        metaSmartCloser: state.porProspecto[prospecto.id] || null,
        ahoraMs
      })
    );

    const filtrados = incluirCerrados
      ? analizados
      : analizados.filter((item) => !item.prioridad.esCerrado);

    const grupoOrden = (item) => {
      if (item.prioridad.esCerrado) {
        return 2;
      }
      if (item.prioridad.sinPuntuacion) {
        return 1;
      }
      return 0;
    };

    return filtrados.sort((a, b) => {
      const gA = grupoOrden(a);
      const gB = grupoOrden(b);
      if (gA !== gB) {
        return gA - gB;
      }
      if (gA === 0 && b.prioridad.puntaje !== a.prioridad.puntaje) {
        return b.prioridad.puntaje - a.prioridad.puntaje;
      }
      return b.prioridad.horasSinContacto - a.prioridad.horasSinContacto;
    });
  }

  guardarObjecion(prospectoId, objecionId, textoAnalizado = '') {
    const user = getActiveUser();
    const state = this.#getState();
    const meta = this.#ensureProspectoMeta(state, prospectoId);

    meta.objecionManual = objecionId && objecionId !== 'auto' ? objecionId : null;
    if (typeof textoAnalizado === 'string') {
      meta.textoAnalizado = textoAnalizado.trim();
    }

    const prospecto = this.prospectoRepo.getById(prospectoId);
    const etiqueta =
      objecionId === 'auto' ? 'Detección automática' : obtenerEtiquetaObjecion(objecionId);

    meta.acciones.unshift({
      id: `SC-${Date.now()}`,
      tipo: 'clasificar_objecion',
      fecha: new Date().toISOString(),
      usuario: user.name,
      detalle: `Objeción actualizada a "${etiqueta}"${meta.textoAnalizado ? ' con nueva observación analizada' : ''}.`
    });

    this.#saveState(state);
    registrarAuditoria(
      'Smart Closer',
      'clasificar_objecion',
      `${prospecto?.nombre || prospectoId}: objeción establecida en ${etiqueta}`
    );
  }

  guardarPreferenciasBorrador(
    prospectoId,
    { texto, tono, incluirImas, incluirPractica, incluirGanchoCierre }
  ) {
    const state = this.#getState();
    const meta = this.#ensureProspectoMeta(state, prospectoId);
    meta.borradorGuardado = texto;
    meta.tono = tono;
    meta.incluirImas = Boolean(incluirImas);
    meta.incluirPractica = Boolean(incluirPractica);
    meta.incluirGanchoCierre = Boolean(incluirGanchoCierre);
    this.#saveState(state);
  }

  descartarBorrador(prospectoId) {
    const state = this.#getState();
    const meta = this.#ensureProspectoMeta(state, prospectoId);
    meta.borradorGuardado = '';
    this.#saveState(state);
  }

  registrarCopiaBorrador(prospectoId, objecionId) {
    const user = getActiveUser();
    const state = this.#getState();
    const meta = this.#ensureProspectoMeta(state, prospectoId);
    const prospecto = this.prospectoRepo.getById(prospectoId);
    const etiqueta = obtenerEtiquetaObjecion(objecionId);

    meta.acciones.unshift({
      id: `SC-${Date.now()}`,
      tipo: 'copiar_mensaje',
      fecha: new Date().toISOString(),
      usuario: user.name,
      detalle: `Borrador editado copiado para WhatsApp (${etiqueta}).`
    });

    this.#saveState(state);
    registrarAuditoria(
      'Smart Closer',
      'copiar_borrador',
      `${prospecto?.nombre || prospectoId}: mensaje copiado para objeción ${etiqueta}`
    );
  }

  registrarSeguimientoEnExpediente(prospectoId, nota, objecionId) {
    const user = getActiveUser();
    if (user.role !== 'asesor') {
      return {
        ok: false,
        error: 'Solo el rol Asesor de matrícula puede registrar seguimiento en el expediente.'
      };
    }

    const textoLimpio = (nota || '').trim();
    if (!textoLimpio) {
      return { ok: false, error: 'El mensaje o resumen no puede estar vacío.' };
    }

    const prospecto = this.prospectoRepo.getById(prospectoId);
    if (!prospecto) {
      return { ok: false, error: 'Prospecto no encontrado.' };
    }

    const etiqueta = obtenerEtiquetaObjecion(objecionId);
    const notaFormateada = `[Smart Closer · ${etiqueta}] ${textoLimpio}`;
    this.prospectoRepo.addInteraccion(prospectoId, notaFormateada);

    const state = this.#getState();
    const meta = this.#ensureProspectoMeta(state, prospectoId);
    meta.acciones.unshift({
      id: `SC-${Date.now()}`,
      tipo: 'registrar_seguimiento',
      fecha: new Date().toISOString(),
      usuario: user.name,
      detalle: `Interacción registrada en el expediente (${etiqueta}).`
    });
    this.#saveState(state);

    registrarAuditoria(
      'Smart Closer',
      'aplicar_recomendacion',
      `${prospecto.nombre}: seguimiento registrado en expediente (objeción: ${etiqueta})`
    );

    return { ok: true };
  }

  obtenerTotalAcciones() {
    const state = this.#getState();
    return Object.values(state.porProspecto || {}).reduce(
      (sum, item) => sum + (item.acciones?.length || 0),
      0
    );
  }

  restablecerDemo() {
    storage.remove(KEY_STATE);
    return this.#getState();
  }
}
