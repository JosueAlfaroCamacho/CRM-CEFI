// Motor de Analítica Geoespacial de Costa Rica (M20: HU-20-01 a HU-20-05)
// Responsable: Román Elizondo · Rama: feat/analitica-geoespacial
// Validación territorial de Costa Rica, cálculo Haversine (km) y ranking de conversión unificado.

import { PROGRAMAS_CEFI } from '../../core/constants.js';
import { storage } from '../../core/storage.js';
import { getActiveUser } from '../../core/roles.js';
import { registrarAuditoria } from '../admin/audit-log.js';

const KEY_GEO = 'geoespacial_registros_v1';
const DIA_MS = 24 * 60 * 60 * 1000;

function haceDias(n) {
  return new Date(Date.now() - n * DIA_MS).toISOString().slice(0, 10);
}

// Catálogo oficial de distritos / zonas de Costa Rica con centroides reales
export const DISTRITOS_COSTA_RICA = [
  {
    id: 'guapiles',
    nombre: 'Guápiles',
    canton: 'Pococí',
    provincia: 'Limón',
    lat: 10.2168,
    lng: -83.7848
  },
  {
    id: 'cariari',
    nombre: 'Cariari',
    canton: 'Pococí',
    provincia: 'Limón',
    lat: 10.3586,
    lng: -83.7438
  },
  { id: 'rita', nombre: 'Rita', canton: 'Pococí', provincia: 'Limón', lat: 10.2981, lng: -83.7909 },
  {
    id: 'roxana',
    nombre: 'Roxana',
    canton: 'Pococí',
    provincia: 'Limón',
    lat: 10.2647,
    lng: -83.7518
  },
  {
    id: 'jimenez',
    nombre: 'Jiménez',
    canton: 'Pococí',
    provincia: 'Limón',
    lat: 10.2054,
    lng: -83.7336
  },
  {
    id: 'guacimo',
    nombre: 'Guácimo',
    canton: 'Guácimo',
    provincia: 'Limón',
    lat: 10.2131,
    lng: -83.6852
  },
  {
    id: 'siquirres',
    nombre: 'Siquirres',
    canton: 'Siquirres',
    provincia: 'Limón',
    lat: 10.0975,
    lng: -83.5066
  },
  {
    id: 'limon',
    nombre: 'Limón Centro',
    canton: 'Limón',
    provincia: 'Limón',
    lat: 9.9907,
    lng: -83.0359
  },
  {
    id: 'puriscal',
    nombre: 'Santiago',
    canton: 'Puriscal',
    provincia: 'San José',
    lat: 9.8477,
    lng: -84.3143
  },
  {
    id: 'san-jose',
    nombre: 'San José Centro',
    canton: 'San José',
    provincia: 'San José',
    lat: 9.9326,
    lng: -84.0796
  },
  {
    id: 'desamparados',
    nombre: 'Desamparados',
    canton: 'Desamparados',
    provincia: 'San José',
    lat: 9.8981,
    lng: -84.0637
  },
  {
    id: 'heredia',
    nombre: 'Heredia Centro',
    canton: 'Heredia',
    provincia: 'Heredia',
    lat: 9.9981,
    lng: -84.1198
  },
  {
    id: 'sarapiqui',
    nombre: 'Puerto Viejo',
    canton: 'Sarapiquí',
    provincia: 'Heredia',
    lat: 10.4597,
    lng: -84.0067
  },
  {
    id: 'alajuela',
    nombre: 'Alajuela Centro',
    canton: 'Alajuela',
    provincia: 'Alajuela',
    lat: 10.0162,
    lng: -84.2116
  },
  {
    id: 'san-carlos',
    nombre: 'Quesada',
    canton: 'San Carlos',
    provincia: 'Alajuela',
    lat: 10.3238,
    lng: -84.4271
  },
  {
    id: 'cartago',
    nombre: 'Cartago Centro',
    canton: 'Cartago',
    provincia: 'Cartago',
    lat: 9.8644,
    lng: -83.9194
  },
  {
    id: 'turrialba',
    nombre: 'Turrialba',
    canton: 'Turrialba',
    provincia: 'Cartago',
    lat: 9.9047,
    lng: -83.6835
  },
  {
    id: 'liberia',
    nombre: 'Liberia',
    canton: 'Liberia',
    provincia: 'Guanacaste',
    lat: 10.6346,
    lng: -85.4407
  },
  {
    id: 'puntarenas',
    nombre: 'Puntarenas',
    canton: 'Puntarenas',
    provincia: 'Puntarenas',
    lat: 9.9763,
    lng: -84.8384
  },
  {
    id: 'perez-zeledon',
    nombre: 'San Isidro de El General',
    canton: 'Pérez Zeledón',
    provincia: 'San José',
    lat: 9.3769,
    lng: -83.7026
  }
];

export const PERIODOS_MAPA = [
  { id: '30d', label: 'Últimos 30 días', dias: 30 },
  { id: '90d', label: 'Últimos 90 días', dias: 90 },
  { id: '365d', label: 'Últimos 12 meses', dias: 365 },
  { id: 'todo', label: 'Todo el histórico', dias: null },
  { id: 'vacio', label: 'Período sin registros (prueba)', dias: 0 }
];

// Polígono simplificado del territorio continental de Costa Rica (HU-20-01 / HU-20-05)
const POLIGONO_COSTA_RICA = [
  [11.22, -85.68],
  [11.08, -85.0],
  [10.94, -83.7],
  [10.0, -83.0],
  [9.57, -82.55],
  [8.95, -82.75],
  [8.03, -82.88],
  [8.35, -83.55],
  [9.35, -84.25],
  [9.55, -85.15],
  [10.1, -85.85],
  [10.95, -85.95]
];

/**
 * Valida mediante ray-casting si un punto (lat, lng) pertenece al territorio autorizado de Costa Rica.
 */
export function estaDentroDeCostaRica(lat, lng) {
  const y = Number(lat);
  const x = Number(lng);
  if (!Number.isFinite(y) || !Number.isFinite(x)) {
    return false;
  }
  let inside = false;
  for (
    let i = 0, j = POLIGONO_COSTA_RICA.length - 1;
    i < POLIGONO_COSTA_RICA.length;
    j = i, i += 1
  ) {
    const yi = POLIGONO_COSTA_RICA[i][0];
    const xi = POLIGONO_COSTA_RICA[i][1];
    const yj = POLIGONO_COSTA_RICA[j][0];
    const xj = POLIGONO_COSTA_RICA[j][1];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Distancia geoespacial real en kilómetros (fórmula de Haversine — HU-20-04).
 */
export function distanciaKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

export function obtenerNombrePrograma(id) {
  return PROGRAMAS_CEFI.find((p) => p.id === id)?.nombre || id || 'Sin programa';
}

export function obtenerDistrito(id) {
  return DISTRITOS_COSTA_RICA.find((d) => d.id === id) || null;
}

export function distritoMasCercano(lat, lng) {
  let mejor = DISTRITOS_COSTA_RICA[0];
  let minD = Infinity;
  DISTRITOS_COSTA_RICA.forEach((d) => {
    const dist = distanciaKm(lat, lng, d.lat, d.lng);
    if (dist < minD) {
      minD = dist;
      mejor = d;
    }
  });
  return mejor;
}

// Datos ficticios distribuidos por todo Costa Rica (con focos reales en Guápiles/Pococí, Puriscal y GAM)
function crearSemillaGeoespacial() {
  const reg = (id, nombre, programa, matriculado, diasAtras, precision, distritoId, lat, lng) => {
    const dist = obtenerDistrito(distritoId);
    const fecha = haceDias(diasAtras);
    return {
      id,
      nombre,
      programa,
      matriculado,
      fechaCaptacion: fecha,
      fechaMatricula: matriculado ? haceDias(Math.max(1, diasAtras - 3)) : null,
      precision, // 'exacta' | 'aproximada' | 'sin_ubicacion'
      distritoId: precision === 'sin_ubicacion' ? null : distritoId,
      zonaLabel:
        precision === 'sin_ubicacion' || !dist
          ? 'Sin ubicación'
          : `${dist.nombre}, ${dist.provincia}`,
      lat: precision === 'sin_ubicacion' ? null : (lat ?? dist?.lat ?? null),
      lng: precision === 'sin_ubicacion' ? null : (lng ?? dist?.lng ?? null)
    };
  };

  return [
    // Foco 1: Guápiles / Pococí / Limón (sede CEFI)
    reg(
      'GEO-01',
      'Andrea Rodríguez Mora',
      'preescolar',
      true,
      6,
      'exacta',
      'guapiles',
      10.2194,
      -83.7875
    ),
    reg(
      'GEO-02',
      'Luis Carlos Vargas Jiménez',
      'asistente-dental',
      true,
      8,
      'exacta',
      'guapiles',
      10.2139,
      -83.7812
    ),
    reg(
      'GEO-03',
      'Mariana Alfaro Chaves',
      'preescolar',
      false,
      5,
      'exacta',
      'guapiles',
      10.2241,
      -83.7902
    ),
    reg('GEO-04', 'Esteban Mora Salas', 'asistente-dental', true, 12, 'aproximada', 'guapiles'),
    reg(
      'GEO-05',
      'Sofía Herrera Monge',
      'red-cuido',
      false,
      9,
      'exacta',
      'guapiles',
      10.2112,
      -83.7764
    ),
    reg(
      'GEO-06',
      'Kevin Alvarado Soto',
      'veterinaria',
      true,
      15,
      'exacta',
      'cariari',
      10.3621,
      -83.7412
    ),
    reg('GEO-07', 'Paula Jiménez Rojas', 'preescolar', true, 11, 'aproximada', 'cariari'),
    reg(
      'GEO-08',
      'Diego Fernández Cruz',
      'pecuaria',
      false,
      18,
      'exacta',
      'cariari',
      10.3518,
      -83.7495
    ),
    reg('GEO-09', 'Camila Solís Brenes', 'red-cuido', true, 14, 'aproximada', 'rita'),
    reg('GEO-10', 'Fabián Quesada Mena', 'pecuaria', false, 20, 'aproximada', 'roxana'),
    reg(
      'GEO-11',
      'Valeria Núñez Campos',
      'veterinaria',
      true,
      7,
      'exacta',
      'jimenez',
      10.2072,
      -83.7361
    ),
    reg(
      'GEO-12',
      'Andrés Castro Pérez',
      'asistente-dental',
      true,
      16,
      'exacta',
      'guacimo',
      10.2155,
      -83.6819
    ),
    reg('GEO-13', 'Lucía Morales Vega', 'preescolar', false, 22, 'aproximada', 'guacimo'),
    reg(
      'GEO-14',
      'Natalia Ramírez León',
      'red-cuido',
      true,
      19,
      'exacta',
      'siquirres',
      10.1004,
      -83.5089
    ),
    reg('GEO-15', 'Jorge Arias Navarro', 'pecuaria', false, 26, 'aproximada', 'siquirres'),
    reg('GEO-16', 'Mónica Chacón Salas', 'asistente-dental', false, 35, 'aproximada', 'limon'),

    // Foco 2: Puriscal y GAM (origen histórico CEFI)
    reg(
      'GEO-17',
      'Gabriela Cordero Ureña',
      'preescolar',
      true,
      10,
      'exacta',
      'puriscal',
      9.8492,
      -84.3168
    ),
    reg(
      'GEO-18',
      'Randall Segura Gómez',
      'veterinaria',
      true,
      13,
      'exacta',
      'puriscal',
      9.8441,
      -84.3102
    ),
    reg('GEO-19', 'Melissa Rojas Fonseca', 'asistente-dental', false, 17, 'aproximada', 'puriscal'),
    reg(
      'GEO-20',
      'Cristian Oviedo Quirós',
      'pecuaria',
      false,
      44,
      'exacta',
      'puriscal',
      9.8524,
      -84.3191
    ),
    reg(
      'GEO-21',
      'Daniela Castro Pérez',
      'veterinaria',
      true,
      9,
      'exacta',
      'san-jose',
      9.9351,
      -84.0825
    ),
    reg(
      'GEO-22',
      'Sebastián Mora Campos',
      'asistente-dental',
      true,
      12,
      'exacta',
      'san-jose',
      9.9298,
      -84.0741
    ),
    reg('GEO-23', 'Elena Vargas Araya', 'red-cuido', false, 15, 'aproximada', 'san-jose'),
    reg(
      'GEO-24',
      'Josué Mata Córdoba',
      'asistente-dental',
      false,
      21,
      'exacta',
      'desamparados',
      9.8995,
      -84.0612
    ),
    reg(
      'GEO-25',
      'Carolina Picado Blanco',
      'preescolar',
      true,
      18,
      'exacta',
      'heredia',
      10.0012,
      -84.1174
    ),
    reg('GEO-26', 'Bryan Solano Aguilar', 'veterinaria', false, 27, 'aproximada', 'heredia'),
    reg('GEO-27', 'Tatiana Murillo Salas', 'red-cuido', true, 24, 'aproximada', 'sarapiqui'),
    reg(
      'GEO-28',
      'Marco Vinicio Arce',
      'asistente-dental',
      true,
      14,
      'exacta',
      'alajuela',
      10.0185,
      -84.2139
    ),
    reg('GEO-29', 'Rebeca Chaves Madrigal', 'preescolar', false, 31, 'aproximada', 'alajuela'),
    reg(
      'GEO-30',
      'Alejandro Porras Ruiz',
      'pecuaria',
      true,
      48,
      'exacta',
      'san-carlos',
      10.3264,
      -84.4295
    ),
    reg(
      'GEO-31',
      'Stephanie Calvo Brenes',
      'asistente-dental',
      true,
      16,
      'exacta',
      'cartago',
      9.8669,
      -83.9221
    ),
    reg('GEO-32', 'Erick Valverde Mora', 'red-cuido', false, 28, 'aproximada', 'cartago'),
    reg('GEO-33', 'Priscila Guzmán Ortiz', 'veterinaria', true, 38, 'aproximada', 'turrialba'),

    // Otras regiones de Costa Rica
    reg('GEO-34', 'Carlos Eduardo Vega', 'pecuaria', true, 52, 'aproximada', 'liberia'),
    reg('GEO-35', 'Yendry Salas Espinoza', 'red-cuido', false, 25, 'aproximada', 'puntarenas'),
    reg(
      'GEO-36',
      'Fabiola Elizondo Badilla',
      'preescolar',
      true,
      62,
      'aproximada',
      'perez-zeledon'
    ),

    // HU-20-01 esc. 3: Sin ubicación (excluidos del mapa y contabilizados aparte)
    reg('GEO-37', 'José Pablo Araya Solano', 'pecuaria', false, 11, 'sin_ubicacion', null),
    reg('GEO-38', 'Karla Sofía Quesada Brenes', 'red-cuido', false, 8, 'sin_ubicacion', null),
    reg('GEO-39', 'Sharon Méndez Fallas', 'preescolar', true, 19, 'sin_ubicacion', null)
  ];
}

function enPeriodo(fechaIso, periodoId, ahoraMs = Date.now()) {
  if (periodoId === 'vacio') {
    return false;
  }
  const per = PERIODOS_MAPA.find((p) => p.id === periodoId);
  if (!per || per.dias === null) {
    return true;
  }
  if (!fechaIso) {
    return false;
  }
  const ms = new Date(`${String(fechaIso).slice(0, 10)}T12:00:00Z`).getTime();
  return Number.isFinite(ms) && ms >= ahoraMs - per.dias * DIA_MS;
}

export class GeoRepository {
  getAll() {
    const saved = storage.get(KEY_GEO);
    if (!Array.isArray(saved) || saved.length === 0) {
      const seed = crearSemillaGeoespacial();
      storage.set(KEY_GEO, seed);
      return seed;
    }
    return saved;
  }

  /**
   * Actualiza, refina o retira la ubicación de un registro (HU-20-01 y HU-20-05).
   */
  actualizarUbicacion(id, { modo, lat = null, lng = null, distritoId = null }) {
    const user = getActiveUser();
    if (user.role !== 'asesor') {
      return {
        ok: false,
        error: 'Solo el rol Asesor de matrícula puede registrar o editar ubicaciones (HU-20-01).'
      };
    }

    const all = this.getAll();
    const item = all.find((r) => r.id === id);
    if (!item) {
      return { ok: false, error: 'Registro no encontrado.' };
    }

    const previo = item.precision;

    if (modo === 'sin_ubicacion') {
      item.precision = 'sin_ubicacion';
      item.distritoId = null;
      item.zonaLabel = 'Sin ubicación';
      item.lat = null;
      item.lng = null;
      storage.set(KEY_GEO, all);
      registrarAuditoria(
        'Analítica Geoespacial',
        'retirar_ubicacion',
        `${item.nombre}: ubicación retirada (${previo} → sin_ubicacion)`
      );
      return {
        ok: true,
        item,
        mensaje: 'Ubicación retirada. Registro marcado como "Sin ubicación".'
      };
    }

    if (modo === 'aproximada') {
      const dist = obtenerDistrito(distritoId);
      if (!dist) {
        return { ok: false, error: 'Seleccione un distrito oficial del catálogo de Costa Rica.' };
      }
      item.precision = 'aproximada';
      item.distritoId = dist.id;
      item.zonaLabel = `${dist.nombre}, ${dist.provincia}`;
      item.lat = dist.lat;
      item.lng = dist.lng;
      storage.set(KEY_GEO, all);
      registrarAuditoria(
        'Analítica Geoespacial',
        'actualizar_ubicacion',
        `${item.nombre}: ubicación aproximada asignada en ${item.zonaLabel}`
      );
      return { ok: true, item, mensaje: `Ubicación aproximada guardada (${item.zonaLabel}).` };
    }

    // Modo exacta: validar polígono territorial de Costa Rica (HU-20-05 esc. 3)
    const latNum = Number(lat);
    const lngNum = Number(lng);
    if (!estaDentroDeCostaRica(latNum, lngNum)) {
      return {
        ok: false,
        error:
          'Las coordenadas están fuera del territorio autorizado de Costa Rica. Seleccione un punto dentro del país.'
      };
    }

    const cercano = distritoMasCercano(latNum, lngNum);
    item.precision = 'exacta';
    item.distritoId = cercano.id;
    item.zonaLabel = `${cercano.nombre}, ${cercano.provincia}`;
    item.lat = Number(latNum.toFixed(5));
    item.lng = Number(lngNum.toFixed(5));
    storage.set(KEY_GEO, all);

    registrarAuditoria(
      'Analítica Geoespacial',
      previo === 'aproximada' ? 'refinar_ubicacion' : 'actualizar_ubicacion',
      `${item.nombre}: ubicación exacta validada (${item.lat}, ${item.lng} · ${item.zonaLabel})`
    );
    return {
      ok: true,
      item,
      mensaje:
        previo === 'aproximada'
          ? `Ubicación refinada de Aproximada a Exacta (${item.zonaLabel}).`
          : `Ubicación exacta guardada (${item.zonaLabel}).`
    };
  }

  restablecer() {
    storage.remove(KEY_GEO);
    return this.getAll();
  }
}

/**
 * Filtra los registros según HU-20-02 y HU-20-03 y calcula el ranking territorial unificado (HU-20-04).
 */
export function procesarAnaliticaGeoespacial(
  registros,
  { capa = 'prospectos', programa = '', periodo = '90d', precision = '', ahoraMs = Date.now() } = {}
) {
  const filtradosBase = (registros || []).filter((r) => {
    if (programa && r.programa !== programa) {
      return false;
    }
    const fechaRef = capa === 'matriculas' ? r.fechaMatricula : r.fechaCaptacion;
    if (capa === 'matriculas' && !r.matriculado) {
      return false;
    }
    if (!enPeriodo(fechaRef, periodo, ahoraMs)) {
      return false;
    }
    return true;
  });

  // Contabilizar aparte "Sin ubicación" (HU-20-01 esc. 3 y HU-20-02 esc. 1)
  const sinUbicacion = filtradosBase.filter((r) => r.precision === 'sin_ubicacion');
  const geolocalizadosTodos = filtradosBase.filter(
    (r) => r.precision !== 'sin_ubicacion' && Number.isFinite(r.lat) && Number.isFinite(r.lng)
  );

  const visiblesEnMapa = precision
    ? geolocalizadosTodos.filter((r) => r.precision === precision)
    : geolocalizadosTodos;

  // Ranking por zona con fórmula oficial de HU-02-03 y HU-10: matriculados / prospectos * 100
  const mapaZonas = new Map();
  // Para el ranking usamos siempre los geolocalizados del alcance de programa/período/precisión
  const baseRanking = (registros || []).filter((r) => {
    if (r.precision === 'sin_ubicacion' || !Number.isFinite(r.lat)) {
      return false;
    }
    if (programa && r.programa !== programa) {
      return false;
    }
    if (precision && r.precision !== precision) {
      return false;
    }
    return enPeriodo(r.fechaCaptacion, periodo, ahoraMs);
  });

  baseRanking.forEach((r) => {
    const key = r.distritoId || r.zonaLabel;
    if (!mapaZonas.has(key)) {
      const d = obtenerDistrito(r.distritoId);
      mapaZonas.set(key, {
        distritoId: r.distritoId,
        zona: r.zonaLabel,
        lat: d ? d.lat : r.lat,
        lng: d ? d.lng : r.lng,
        prospectos: 0,
        matriculados: 0
      });
    }
    const z = mapaZonas.get(key);
    z.prospectos += 1;
    if (r.matriculado) {
      z.matriculados += 1;
    }
  });

  const rankingZonas = [...mapaZonas.values()]
    .map((z) => {
      const tasa =
        z.prospectos > 0 ? Number(((z.matriculados / z.prospectos) * 100).toFixed(1)) : null;
      return {
        ...z,
        tasaConversion: tasa,
        tasaTexto: tasa === null ? 'No aplicable' : `${tasa}%`
      };
    })
    .sort((a, b) => b.prospectos - a.prospectos || b.matriculados - a.matriculados);

  const totalExactas = visiblesEnMapa.filter((r) => r.precision === 'exacta').length;
  const totalAproximadas = visiblesEnMapa.filter((r) => r.precision === 'aproximada').length;

  return {
    visiblesEnMapa,
    sinUbicacion,
    totalExactas,
    totalAproximadas,
    rankingZonas
  };
}
