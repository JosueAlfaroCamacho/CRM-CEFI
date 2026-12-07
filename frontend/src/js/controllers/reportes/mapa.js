// Controlador UI — Analítica Geoespacial y Mapa de Calor de Costa Rica (M20: HU-20-01 a HU-20-05)
// Responsable: Román Elizondo · Rama: feat/analitica-geoespacial

import { PROGRAMAS_CEFI } from '../../core/constants.js';
import { getActiveUser } from '../../core/roles.js';
import { showToast } from '../../views/feedback/toast.js';
import {
  DISTRITOS_COSTA_RICA,
  PERIODOS_MAPA,
  GeoRepository,
  distanciaKm,
  obtenerNombrePrograma,
  procesarAnaliticaGeoespacial
} from '../../models/reportes/mapa-engine.js';

const $ = (id) => document.getElementById(id);

const esc = (str = '') => {
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
};

const CENTRO_COSTA_RICA = [9.95, -84.08];
const ZOOM_COSTA_RICA = 8;

/**
 * Construye una tabla de colores térmica (azul -> verde CEFI -> amarillo -> naranja -> rojo).
 */
function crearPaletaTermica() {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.12, '#2563eb');
  grad.addColorStop(0.38, '#009d4f');
  grad.addColorStop(0.65, '#ffe800');
  grad.addColorStop(0.84, '#f97316');
  grad.addColorStop(1.0, '#dc2626');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1, 256);
  return ctx.getImageData(0, 0, 1, 256).data;
}

/**
 * Capa personalizada de Mapa de Calor (Canvas) sobre Leaflet sin dependencias externas adicionales.
 */
function crearClaseCapaCalor(L) {
  const lut = crearPaletaTermica();

  return L.Layer.extend({
    initialize(puntos = []) {
      this._puntos = puntos;
    },

    setPuntos(puntos) {
      this._puntos = puntos;
      this._dibujar();
    },

    onAdd(map) {
      this._map = map;
      this._canvas = L.DomUtil.create('canvas', 'leaflet-layer');
      this._canvas.style.pointerEvents = 'none';
      this._canvas.style.position = 'absolute';
      this._canvas.style.zIndex = '250';
      map.getPanes().overlayPane.appendChild(this._canvas);
      map.on('moveend zoomend resize', this._dibujar, this);
      this._dibujar();
    },

    onRemove(map) {
      map.off('moveend zoomend resize', this._dibujar, this);
      if (this._canvas && this._canvas.parentNode) {
        this._canvas.parentNode.removeChild(this._canvas);
      }
      this._map = null;
    },

    _dibujar() {
      if (!this._map || !this._canvas) {
        return;
      }
      const size = this._map.getSize();
      const topLeft = this._map.containerPointToLayerPoint([0, 0]);
      L.DomUtil.setPosition(this._canvas, topLeft);
      this._canvas.width = size.x;
      this._canvas.height = size.y;

      const ctx = this._canvas.getContext('2d');
      ctx.clearRect(0, 0, size.x, size.y);

      if (!this._puntos || this._puntos.length === 0) {
        return;
      }

      const zoom = this._map.getZoom();
      const radio = Math.max(24, Math.min(54, zoom * 3.8));

      // Paso 1: acumular densidad en escala de opacidad
      this._puntos.forEach((p) => {
        const pt = this._map.latLngToContainerPoint([p.lat, p.lng]);
        if (pt.x < -radio || pt.y < -radio || pt.x > size.x + radio || pt.y > size.y + radio) {
          return;
        }
        const peso = p.peso ?? 0.55;
        const grad = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, radio);
        grad.addColorStop(0, `rgba(0, 0, 0, ${peso})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radio, 0, Math.PI * 2);
        ctx.fill();
      });

      // Paso 2: colorear según la paleta térmica
      const img = ctx.getImageData(0, 0, size.x, size.y);
      const { data } = img;
      for (let i = 0; i < data.length; i += 4) {
        const alpha = data[i + 3];
        if (alpha > 8) {
          const idx = Math.min(255, alpha) * 4;
          data[i] = lut[idx];
          data[i + 1] = lut[idx + 1];
          data[i + 2] = lut[idx + 2];
          data[i + 3] = Math.min(205, Math.round(alpha * 0.9));
        }
      }
      ctx.putImageData(img, 0, 0);
    }
  });
}

class MapaGeoespacialController {
  constructor() {
    this.repo = new GeoRepository();
    this.capaActiva = 'prospectos';
    this.modoRadio = false;
    this.centroRadio = null;
    this.radioKm = 20;
    this.datosProcesados = null;
    this.map = null;
    this.heatLayer = null;
    this.markersGroup = null;
    this.radioCircle = null;
    this.radioPin = null;
    this.ubicacionModal = null;
  }

  init() {
    if (!$('geoMapaCR')) {
      return;
    }

    this.#poblarSelectores();
    this.#inicializarMapa();
    this.#inicializarEventos();
    this.renderTodo();
  }

  #poblarSelectores() {
    $('geoFiltroPrograma').innerHTML = [
      '<option value="">Todos los programas</option>',
      ...PROGRAMAS_CEFI.map((p) => `<option value="${p.id}">${esc(p.nombre)}</option>`)
    ].join('');

    $('geoFiltroPeriodo').innerHTML = PERIODOS_MAPA.map(
      (p) => `<option value="${p.id}">${esc(p.label)}</option>`
    ).join('');
    $('geoFiltroPeriodo').value = '90d';

    $('geoDistritoSelect').innerHTML = DISTRITOS_COSTA_RICA.map(
      (d) =>
        `<option value="${d.id}">${esc(d.nombre)}, ${esc(d.canton)} (${esc(d.provincia)})</option>`
    ).join('');

    const modalEl = $('geoUbicacionModal');
    if (modalEl && window.bootstrap) {
      this.ubicacionModal = new window.bootstrap.Modal(modalEl);
    }
  }

  #inicializarMapa() {
    const { L } = window;
    if (!L) {
      $('geoMapaCR').innerHTML =
        '<div class="p-4 text-center text-muted small">No se pudo cargar la librería del mapa (requiere conexión a internet para Leaflet/OpenStreetMap).</div>';
      return;
    }

    this.map = L.map('geoMapaCR', {
      center: CENTRO_COSTA_RICA,
      zoom: ZOOM_COSTA_RICA,
      minZoom: 7,
      maxZoom: 15
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(this.map);

    const CapaCalor = crearClaseCapaCalor(L);
    this.heatLayer = new CapaCalor([]);
    this.heatLayer.addTo(this.map);

    this.markersGroup = L.layerGroup().addTo(this.map);

    this.map.on('click', (e) => {
      if (!this.modoRadio) {
        return;
      }
      this.centroRadio = { lat: e.latlng.lat, lng: e.latlng.lng };
      this.#dibujarConsultaRadio();
    });
  }

  #inicializarEventos() {
    // Capas: Prospectos vs. Matrículas
    $('geoCapasPills').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-capa]');
      if (!btn) {
        return;
      }
      this.capaActiva = btn.dataset.capa;
      $('geoCapasPills')
        .querySelectorAll('.geo-layer-btn')
        .forEach((b) => b.classList.toggle('is-active', b === btn));
      this.renderTodo();
    });

    $('geoTogglePuntos').addEventListener('change', () => this.#renderMarcadores());
    $('geoFiltroPrograma').addEventListener('change', () => this.renderTodo());
    $('geoFiltroPeriodo').addEventListener('change', () => this.renderTodo());
    $('geoFiltroPrecision').addEventListener('change', () => this.renderTodo());

    // Acciones de navegación sobre Costa Rica
    $('geoBtnCentrarCR').addEventListener('click', () => {
      this.map?.flyTo(CENTRO_COSTA_RICA, ZOOM_COSTA_RICA, { duration: 0.7 });
    });
    $('geoBtnFocoGuapiles').addEventListener('click', () => {
      this.map?.flyTo([10.23, -83.75], 11, { duration: 0.7 });
    });
    $('geoBtnFocoPuriscal').addEventListener('click', () => {
      this.map?.flyTo([9.9, -84.18], 11, { duration: 0.7 });
    });

    $('geoBtnReset').addEventListener('click', () => {
      this.repo.restablecer();
      this.renderTodo();
      showToast('Datos geoespaciales de prueba restablecidos', 'info');
    });

    // Consulta espacial por radio en km (HU-20-04)
    $('geoBtnModoRadio').addEventListener('click', () => this.#alternarModoRadio());
    $('geoBtnCerrarRadio').addEventListener('click', () => this.#desactivarModoRadio());
    $('geoRadioRange').addEventListener('input', () => {
      this.radioKm = Number($('geoRadioRange').value);
      $('geoRadioKmLabel').textContent = String(this.radioKm);
      if (this.centroRadio) {
        this.#dibujarConsultaRadio();
      }
    });

    // Clic en zona del Ranking -> vuela hacia esa zona en Costa Rica
    $('geoRankingLista').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-lat]');
      if (!btn || !this.map) {
        return;
      }
      const lat = Number(btn.dataset.lat);
      const lng = Number(btn.dataset.lng);
      this.map.flyTo([lat, lng], 11, { duration: 0.7 });
    });

    // Clic en "Asignar" desde lista Sin ubicación
    $('geoSinUbicacionLista').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-asignar-id]');
      if (!btn) {
        return;
      }
      this.#abrirModalUbicacion(btn.dataset.asignarId);
    });

    // Modal de ubicación (HU-20-01 y HU-20-05)
    $('geoBtnAbrirUbicacion').addEventListener('click', () => this.#abrirModalUbicacion());
    $('geoModoSelect').addEventListener('change', () => this.#toggleCamposModal());
    $('geoRegistroSelect').addEventListener('change', () => this.#cargarRegistroEnModal());
    $('geoUbicacionForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.#guardarUbicacionModal();
    });

    const switcher = $('roleSwitcher');
    if (switcher) {
      switcher.addEventListener('change', () => this.#renderSinUbicacion());
    }
  }

  renderTodo() {
    const registros = this.repo.getAll();
    const programa = $('geoFiltroPrograma').value;
    const periodo = $('geoFiltroPeriodo').value;
    const precision = $('geoFiltroPrecision').value;

    this.datosProcesados = procesarAnaliticaGeoespacial(registros, {
      capa: this.capaActiva,
      programa,
      periodo,
      precision
    });

    const { visiblesEnMapa, sinUbicacion, totalExactas, totalAproximadas } = this.datosProcesados;

    $('geoKpiVisibles').textContent = String(visiblesEnMapa.length);
    $('geoKpiExactas').textContent = String(totalExactas);
    $('geoKpiAprox').textContent = String(totalAproximadas);
    $('geoKpiSinUbicacion').textContent = String(sinUbicacion.length);
    $('geoTabSinCount').textContent = String(sinUbicacion.length);

    $('geoSinDatosOverlay').classList.toggle('d-none', visiblesEnMapa.length > 0);

    // Actualizar capa térmica del mapa de calor
    if (this.heatLayer) {
      const puntosCalor = visiblesEnMapa.map((r) => ({
        lat: r.lat,
        lng: r.lng,
        peso: r.matriculado ? 0.72 : 0.48
      }));
      this.heatLayer.setPuntos(puntosCalor);
    }

    this.#renderMarcadores();
    this.#renderRanking();
    this.#renderSinUbicacion();

    if (this.modoRadio && this.centroRadio) {
      this.#dibujarConsultaRadio();
    }
  }

  #renderMarcadores() {
    const { L } = window;
    if (!this.markersGroup || !L || !this.datosProcesados) {
      return;
    }
    this.markersGroup.clearLayers();
    if (!$('geoTogglePuntos').checked) {
      return;
    }

    this.datosProcesados.visiblesEnMapa.forEach((r) => {
      const esExacta = r.precision === 'exacta';
      const marker = L.circleMarker([r.lat, r.lng], {
        radius: esExacta ? 6 : 7,
        color: esExacta ? '#0a456c' : '#270089',
        weight: 2,
        dashArray: esExacta ? null : '3,3',
        fillColor: r.matriculado ? '#009d4f' : '#0a5f9a',
        fillOpacity: esExacta ? 0.88 : 0.45
      });

      const badgeEst = r.matriculado ? 'Matriculado' : 'Prospecto';
      const badgePrec = esExacta ? 'Exacta' : 'Aproximada (distrito)';
      marker.bindPopup(`
        <div class="small">
          <div class="fw-bold">${esc(r.nombre)}</div>
          <div class="text-muted">${esc(obtenerNombrePrograma(r.programa))}</div>
          <div class="mt-1"><strong>Estado:</strong> ${badgeEst}</div>
          <div><strong>Precisión:</strong> ${badgePrec}</div>
          <div><strong>Zona:</strong> ${esc(r.zonaLabel)}</div>
        </div>
      `);
      marker.addTo(this.markersGroup);
    });
  }

  #renderRanking() {
    const { rankingZonas } = this.datosProcesados;
    const cont = $('geoRankingLista');

    if (rankingZonas.length === 0) {
      cont.innerHTML =
        '<div class="p-4 text-center text-muted small">Sin zonas geolocalizadas para los filtros seleccionados.</div>';
      return;
    }

    cont.innerHTML = rankingZonas
      .map(
        (z, idx) => `
          <button
            type="button"
            class="geo-zone-item"
            data-lat="${z.lat}"
            data-lng="${z.lng}"
          >
            <div class="d-flex justify-content-between align-items-baseline gap-2 mb-1">
              <span class="fw-semibold text-cefi-navy small">
                <span class="text-muted me-1">#${idx + 1}</span>${esc(z.zona)}
              </span>
              <span class="badge bg-light text-success border">${esc(z.tasaTexto)}</span>
            </div>
            <div class="d-flex justify-content-between small text-muted mb-1">
              <span>${z.prospectos} prospecto(s)</span>
              <span>${z.matriculados} matriculado(s)</span>
            </div>
            <div class="geo-conv-bar">
              <div class="geo-conv-fill" style="width: ${z.tasaConversion ?? 0}%"></div>
            </div>
          </button>`
      )
      .join('');
  }

  #renderSinUbicacion() {
    const { sinUbicacion } = this.datosProcesados;
    const cont = $('geoSinUbicacionLista');
    const esAsesor = getActiveUser().role === 'asesor';

    if (sinUbicacion.length === 0) {
      cont.innerHTML =
        '<div class="p-4 text-center text-muted small">Todos los registros en este alcance tienen ubicación registrada.</div>';
      return;
    }

    cont.innerHTML = sinUbicacion
      .map(
        (r) => `
          <div class="p-3 border-bottom d-flex justify-content-between align-items-center gap-2">
            <div class="min-w-0">
              <div class="fw-semibold text-cefi-navy small text-truncate">${esc(r.nombre)}</div>
              <div class="small text-muted text-truncate">
                ${esc(obtenerNombrePrograma(r.programa))} · ${r.matriculado ? 'Matriculado' : 'Prospecto'}
              </div>
            </div>
            ${
              esAsesor
                ? `<button type="button" class="btn btn-outline-success btn-sm flex-shrink-0" data-asignar-id="${esc(r.id)}">Asignar</button>`
                : '<span class="badge bg-light text-muted border">Sin ubicación</span>'
            }
          </div>`
      )
      .join('');
  }

  #alternarModoRadio() {
    this.modoRadio = !this.modoRadio;
    $('geoRadioBar').classList.toggle('d-none', !this.modoRadio);
    $('geoRadioBar').classList.toggle('d-flex', this.modoRadio);
    $('geoBtnModoRadio').classList.toggle('btn-primary', this.modoRadio);
    $('geoBtnModoRadio').classList.toggle('btn-outline-primary', !this.modoRadio);

    if (this.modoRadio && !this.centroRadio) {
      // Punto inicial de referencia en Guápiles para ver resultado de inmediato
      this.centroRadio = { lat: 10.2168, lng: -83.7848 };
      this.#dibujarConsultaRadio();
      showToast(
        'Modo radio activo: haga clic en cualquier parte de Costa Rica para mover el centro',
        'info'
      );
    } else if (!this.modoRadio) {
      this.#limpiarCapasRadio();
    }
  }

  #desactivarModoRadio() {
    this.modoRadio = false;
    this.centroRadio = null;
    $('geoRadioBar').classList.add('d-none');
    $('geoRadioBar').classList.remove('d-flex');
    $('geoBtnModoRadio').classList.remove('btn-primary');
    $('geoBtnModoRadio').classList.add('btn-outline-primary');
    this.#limpiarCapasRadio();
  }

  #limpiarCapasRadio() {
    if (this.radioCircle) {
      this.radioCircle.remove();
      this.radioCircle = null;
    }
    if (this.radioPin) {
      this.radioPin.remove();
      this.radioPin = null;
    }
  }

  #dibujarConsultaRadio() {
    const { L } = window;
    if (!this.map || !L || !this.centroRadio) {
      return;
    }

    this.#limpiarCapasRadio();
    const { lat, lng } = this.centroRadio;

    this.radioCircle = L.circle([lat, lng], {
      radius: this.radioKm * 1000,
      color: '#270089',
      weight: 2,
      fillColor: '#270089',
      fillOpacity: 0.1
    }).addTo(this.map);

    this.radioPin = L.circleMarker([lat, lng], {
      radius: 5,
      color: '#ffffff',
      weight: 2,
      fillColor: '#270089',
      fillOpacity: 1
    }).addTo(this.map);

    const dentro = this.datosProcesados.visiblesEnMapa.filter(
      (r) => distanciaKm(lat, lng, r.lat, r.lng) <= this.radioKm
    );

    if (dentro.length === 0) {
      $('geoRadioResumen').innerHTML =
        `<strong>0 resultados</strong> en ${this.radioKm} km — amplíe el radio o haga clic en otra zona.`;
    } else {
      const mat = dentro.filter((r) => r.matriculado).length;
      $('geoRadioResumen').innerHTML =
        `<strong>${dentro.length} registro(s)</strong> dentro de ${this.radioKm} km (${mat} matriculado(s)). Haga clic en el mapa para mover el punto.`;
    }
  }

  #abrirModalUbicacion(registroId = null) {
    const all = this.repo.getAll();
    $('geoRegistroSelect').innerHTML = all
      .map((r) => `<option value="${esc(r.id)}">${esc(r.nombre)} (${esc(r.zonaLabel)})</option>`)
      .join('');

    if (registroId) {
      $('geoRegistroSelect').value = registroId;
    }
    $('geoFormError').classList.add('d-none');
    this.#cargarRegistroEnModal();
    if (this.ubicacionModal) {
      this.ubicacionModal.show();
    }
  }

  #cargarRegistroEnModal() {
    const id = $('geoRegistroSelect').value;
    const item = this.repo.getAll().find((r) => r.id === id);
    if (!item) {
      return;
    }
    $('geoModoSelect').value = item.precision === 'sin_ubicacion' ? 'aproximada' : item.precision;
    $('geoLatInput').value = item.lat ?? 10.2168;
    $('geoLngInput').value = item.lng ?? -83.7848;
    if (item.distritoId) {
      $('geoDistritoSelect').value = item.distritoId;
    }
    this.#toggleCamposModal();
  }

  #toggleCamposModal() {
    const modo = $('geoModoSelect').value;
    $('geoWrapExacta').classList.toggle('d-none', modo !== 'exacta');
    $('geoWrapAproximada').classList.toggle('d-none', modo !== 'aproximada');
  }

  #guardarUbicacionModal() {
    const id = $('geoRegistroSelect').value;
    const modo = $('geoModoSelect').value;
    const res = this.repo.actualizarUbicacion(id, {
      modo,
      lat: $('geoLatInput').value,
      lng: $('geoLngInput').value,
      distritoId: $('geoDistritoSelect').value
    });

    const err = $('geoFormError');
    if (!res.ok) {
      err.textContent = res.error;
      err.classList.remove('d-none');
      return;
    }

    err.classList.add('d-none');
    if (this.ubicacionModal) {
      this.ubicacionModal.hide();
    }
    this.renderTodo();
    showToast(res.mensaje, 'success');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new MapaGeoespacialController().init();
});
