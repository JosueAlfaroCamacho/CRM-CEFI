// Controlador UI — Reportería y Panel Administrativo (M10: HU-10-01 a HU-10-06)
// Responsable: Román Elizondo · Rama: feat/reporteria-panel

import Chart from 'chart.js/auto';
import { PROGRAMAS_CEFI } from '../../core/constants.js';
import { getActiveUser } from '../../core/roles.js';
import { showToast } from '../../views/feedback/toast.js';
import { registrarAuditoria } from '../../models/admin/audit-log.js';
import { PERIODOS_REPORTE, ReportesRepository } from '../../models/reportes/reportes-data.js';
import { calcularReportesConsolidados, construirCsvReporte } from '../../models/reportes/reportes-engine.js';

const $ = (id) => document.getElementById(id);

const esc = (str = '') => {
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
};

// Paleta oficial CEFI (Manual de Identidad Corporativa)
const CEFI_COLORS = {
  navy: '#0a456c',
  blue: '#0a5f9a',
  green: '#009d4f',
  lime: '#93d500',
  indigo: '#270089',
  amber: '#d4a600',
  danger: '#d93025'
};

const BASE_CHART_OPTIONS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: 'bottom',
      labels: {
        usePointStyle: true,
        padding: 16,
        font: { size: 12 }
      }
    }
  },
  scales: {
    x: {
      grid: { display: false }
    },
    y: {
      beginAtZero: true,
      ticks: { precision: 0 },
      grid: { color: 'rgba(10, 69, 108, 0.07)' }
    }
  }
};

function nombreCortoPrograma(nombre) {
  return nombre
    .replace('Técnico en ', '')
    .replace('Auxiliar en ', '')
    .replace(' y Asistente de Pacientes', '');
}

function descargarCsv(filename, contenido) {
  const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

class ReportesController {
  constructor() {
    this.repo = new ReportesRepository();
    this.tabActivo = 'captacion';
    this.datosActuales = null;
    this.charts = {};
  }

  init() {
    if (!$('repFiltroPeriodo')) {
      return;
    }

    this.#poblarFiltros();
    this.#inicializarEventos();
    this.renderTodo();
  }

  #poblarFiltros() {
    $('repFiltroPeriodo').innerHTML = PERIODOS_REPORTE.map(
      (p) => `<option value="${p.id}">${esc(p.label)}</option>`
    ).join('');
    $('repFiltroPeriodo').value = '90d';

    $('repFiltroPrograma').innerHTML = [
      '<option value="">Todos los programas</option>',
      ...PROGRAMAS_CEFI.map((p) => `<option value="${p.id}">${esc(p.nombre)}</option>`)
    ].join('');
  }

  #inicializarEventos() {
    $('repFiltroPeriodo').addEventListener('change', () => this.renderTodo());
    $('repFiltroPrograma').addEventListener('change', () => this.renderTodo());

    $('repTabs').addEventListener('shown.bs.tab', (e) => {
      const btn = e.target;
      if (btn?.dataset?.reporteTab) {
        this.tabActivo = btn.dataset.reporteTab;
      }
      // Redibujar gráficos suavemente al mostrar pestaña oculta
      Object.values(this.charts).forEach((ch) => ch?.resize());
    });

    $('repBtnExportarCsv').addEventListener('click', () => this.#exportar('csv'));
    $('repBtnImprimir').addEventListener('click', () => this.#exportar('pdf'));

    const switcher = $('roleSwitcher');
    if (switcher) {
      switcher.addEventListener('change', () => this.#actualizarPermisosExportacion());
    }
  }

  #actualizarPermisosExportacion() {
    const user = getActiveUser();
    const soloConsulta = user.role === 'administrador';
    $('repSoloConsultaBadge').classList.toggle('d-none', !soloConsulta);
  }

  renderTodo() {
    this.#actualizarPermisosExportacion();

    const periodo = $('repFiltroPeriodo').value;
    const programa = $('repFiltroPrograma').value;
    const fuentes = this.repo.obtenerFuentes();

    this.datosActuales = calcularReportesConsolidados(fuentes, { periodo, programa });
    const { filtros } = this.datosActuales;

    $('repResumenAlcance').textContent = `${filtros.periodoLabel} · ${filtros.programaLabel}`;
    $('repPrintMeta').textContent = `Período: ${filtros.periodoLabel} · ${filtros.programaLabel}`;
    $('repPrintFecha').textContent = `Generado: ${new Date().toLocaleString('es-CR')}`;

    this.#renderKpis();
    this.#renderCaptacion();
    this.#renderImas();
    this.#renderPermanencia();
    this.#renderTalleres();
  }

  #renderKpis() {
    const { captacion, imas, permanencia, talleres } = this.datosActuales;

    $('kpiConversion').textContent = captacion.conversionGlobal.texto;
    $('kpiConversionSub').textContent =
      `${captacion.totalProspectos} prospectos · ${captacion.totalMatriculas} matrículas (${captacion.totalMatDirectas} directas)`;

    $('kpiImas').textContent = `${imas.resumen.convertidas} / ${imas.resumen.entregadas}`;
    $('kpiImasSub').textContent =
      `${imas.resumen.aprobadas} aprobadas · ${imas.resumen.tasaConversion.texto} conversión`;

    $('kpiActivos').textContent = String(permanencia.resumen.activos);
    $('kpiActivosSub').textContent =
      `Deserción: ${permanencia.resumen.tasaDesercion.texto} · Reinc.: ${permanencia.resumen.tasaReincorporacion.texto}`;

    $('kpiTalleres').textContent = talleres.resumen.porcentajeGlobal.texto;
    $('kpiTalleresSub').textContent =
      `${talleres.resumen.talleresEvaluados} taller(es) con asistencia`;
  }

  #dibujarChart(key, canvasId, config) {
    if (this.charts[key]) {
      this.charts[key].destroy();
      this.charts[key] = null;
    }
    const canvas = $(canvasId);
    if (!canvas) {
      return;
    }
    this.charts[key] = new Chart(canvas, config);
  }

  // ---------- TAB 1: Captación y Matrícula (HU-10-01) ----------
  #renderCaptacion() {
    const { captacion } = this.datosActuales;
    $('repCaptacionVacio').classList.toggle('d-none', captacion.hayDatos);
    $('repCaptacionContenido').classList.toggle('d-none', !captacion.hayDatos);

    if (!captacion.hayDatos) {
      if (this.charts.captacion) {
        this.charts.captacion.destroy();
        this.charts.captacion = null;
      }
      return;
    }

    const filas = captacion.porPrograma
      .map(
        (r) => `
          <tr>
            <td class="fw-semibold text-cefi-navy">${esc(r.programaNombre)}</td>
            <td class="text-end">${r.prospectos}</td>
            <td class="text-end">${r.matriculasDeProspecto}</td>
            <td class="text-end">${r.matriculasDirectas}</td>
            <td class="text-end fw-semibold">${r.totalMatriculas}</td>
            <td class="text-end">
              <span class="badge bg-light text-dark border">${esc(r.conversion.texto)}</span>
            </td>
          </tr>`
      )
      .join('');

    const totalRow = `
      <tr class="table-light fw-bold">
        <td>Total del período</td>
        <td class="text-end">${captacion.totalProspectos}</td>
        <td class="text-end">${captacion.totalMatDeProspecto}</td>
        <td class="text-end">${captacion.totalMatDirectas}</td>
        <td class="text-end">${captacion.totalMatriculas}</td>
        <td class="text-end">${esc(captacion.conversionGlobal.texto)}</td>
      </tr>`;

    $('tbodyCaptacion').innerHTML = `${filas}${totalRow}`;

    this.#dibujarChart('captacion', 'chartCaptacion', {
      type: 'bar',
      data: {
        labels: captacion.porPrograma.map((r) => nombreCortoPrograma(r.programaNombre)),
        datasets: [
          {
            label: 'Prospectos',
            data: captacion.porPrograma.map((r) => r.prospectos),
            backgroundColor: CEFI_COLORS.blue,
            borderRadius: 5
          },
          {
            label: 'Matrículas (prospecto)',
            data: captacion.porPrograma.map((r) => r.matriculasDeProspecto),
            backgroundColor: CEFI_COLORS.green,
            borderRadius: 5
          },
          {
            label: 'Matrículas directas',
            data: captacion.porPrograma.map((r) => r.matriculasDirectas),
            backgroundColor: CEFI_COLORS.lime,
            borderRadius: 5
          }
        ]
      },
      options: BASE_CHART_OPTIONS
    });
  }

  // ---------- TAB 2: Proformas IMAS (HU-10-02) ----------
  #renderImas() {
    const { imas } = this.datosActuales;
    $('repImasVacio').classList.toggle('d-none', imas.hayDatos);
    $('repImasContenido').classList.toggle('d-none', !imas.hayDatos);

    if (!imas.hayDatos) {
      if (this.charts.imas) {
        this.charts.imas.destroy();
        this.charts.imas = null;
      }
      return;
    }

    const filas = imas.porPrograma
      .map(
        (r) => `
          <tr>
            <td class="fw-semibold text-cefi-navy">${esc(r.programaNombre)}</td>
            <td class="text-end">${r.entregadas}</td>
            <td class="text-end">${r.aprobadas}</td>
            <td class="text-end fw-semibold text-success">${r.convertidas}</td>
            <td class="text-end">
              <span class="badge bg-light text-dark border">${esc(r.tasaConversion.texto)}</span>
            </td>
          </tr>`
      )
      .join('');

    const totalRow = `
      <tr class="table-light fw-bold">
        <td>Total IMAS</td>
        <td class="text-end">${imas.resumen.entregadas}</td>
        <td class="text-end">${imas.resumen.aprobadas}</td>
        <td class="text-end text-success">${imas.resumen.convertidas}</td>
        <td class="text-end">${esc(imas.resumen.tasaConversion.texto)}</td>
      </tr>`;

    $('tbodyImas').innerHTML = `${filas}${totalRow}`;

    this.#dibujarChart('imas', 'chartImas', {
      type: 'bar',
      data: {
        labels: imas.porPrograma.map((r) => nombreCortoPrograma(r.programaNombre)),
        datasets: [
          {
            label: 'Entregadas',
            data: imas.porPrograma.map((r) => r.entregadas),
            backgroundColor: CEFI_COLORS.navy,
            borderRadius: 5
          },
          {
            label: 'Aprobadas',
            data: imas.porPrograma.map((r) => r.aprobadas),
            backgroundColor: CEFI_COLORS.indigo,
            borderRadius: 5
          },
          {
            label: 'Convertidas a matrícula',
            data: imas.porPrograma.map((r) => r.convertidas),
            backgroundColor: CEFI_COLORS.green,
            borderRadius: 5
          }
        ]
      },
      options: BASE_CHART_OPTIONS
    });
  }

  // ---------- TAB 3: Permanencia y Deserción (HU-10-03) ----------
  #renderPermanencia() {
    const { permanencia } = this.datosActuales;
    $('repPermanenciaVacio').classList.toggle('d-none', permanencia.hayDatos);
    $('repPermanenciaContenido').classList.toggle('d-none', !permanencia.hayDatos);

    if (!permanencia.hayDatos) {
      if (this.charts.permanencia) {
        this.charts.permanencia.destroy();
        this.charts.permanencia = null;
      }
      return;
    }

    const filas = permanencia.porPrograma
      .map(
        (r) => `
          <tr>
            <td class="fw-semibold text-cefi-navy">${esc(r.programaNombre)}</td>
            <td class="text-end text-success fw-semibold">${r.activos}</td>
            <td class="text-end">${r.congelados}</td>
            <td class="text-end text-danger">${r.desertados}</td>
            <td class="text-end text-primary">${r.reincorporados}</td>
            <td class="text-end">${esc(r.tasaDesercion.texto)}</td>
            <td class="text-end">${esc(r.tasaReincorporacion.texto)}</td>
          </tr>`
      )
      .join('');

    const res = permanencia.resumen;
    const totalRow = `
      <tr class="table-light fw-bold">
        <td>Total población</td>
        <td class="text-end text-success">${res.activos}</td>
        <td class="text-end">${res.congelados}</td>
        <td class="text-end text-danger">${res.desertados}</td>
        <td class="text-end text-primary">${res.reincorporados}</td>
        <td class="text-end">${esc(res.tasaDesercion.texto)}</td>
        <td class="text-end">${esc(res.tasaReincorporacion.texto)}</td>
      </tr>`;

    $('tbodyPermanencia').innerHTML = `${filas}${totalRow}`;
    $('repNotaRiesgo').textContent =
      `Actualmente hay ${res.enRiesgoPreventivo} estudiante(s) con marca preventiva de riesgo (HU-15) en este alcance; no se contabilizan como deserciones ni congelamientos (HU-10-03).`;

    this.#dibujarChart('permanencia', 'chartPermanencia', {
      type: 'bar',
      data: {
        labels: permanencia.porPrograma.map((r) => nombreCortoPrograma(r.programaNombre)),
        datasets: [
          {
            label: 'Activos',
            data: permanencia.porPrograma.map((r) => r.activos),
            backgroundColor: CEFI_COLORS.green,
            borderRadius: 5
          },
          {
            label: 'Congelados',
            data: permanencia.porPrograma.map((r) => r.congelados),
            backgroundColor: CEFI_COLORS.amber,
            borderRadius: 5
          },
          {
            label: 'Desertados',
            data: permanencia.porPrograma.map((r) => r.desertados),
            backgroundColor: CEFI_COLORS.danger,
            borderRadius: 5
          },
          {
            label: 'Reincorporados',
            data: permanencia.porPrograma.map((r) => r.reincorporados),
            backgroundColor: CEFI_COLORS.blue,
            borderRadius: 5
          }
        ]
      },
      options: BASE_CHART_OPTIONS
    });
  }

  // ---------- TAB 4: Asistencia a Talleres (HU-10-04) ----------
  #renderTalleres() {
    const { talleres } = this.datosActuales;
    $('repTalleresVacio').classList.toggle('d-none', talleres.hayDatos);
    $('repTalleresContenido').classList.toggle('d-none', !talleres.hayDatos);

    if (!talleres.hayDatos) {
      if (this.charts.talleres) {
        this.charts.talleres.destroy();
        this.charts.talleres = null;
      }
      return;
    }

    $('tbodyTalleres').innerHTML = talleres.detalle
      .map((t) => {
        const asistenciaTxt = t.sinAsistenciaRegistrada
          ? '—'
          : `${t.asistenciasPresentes} / ${t.asistenciasRegistradas}`;
        const pctBadge = t.sinAsistenciaRegistrada
          ? '<span class="badge bg-light text-muted border">No hay asistencia registrada</span>'
          : `<span class="badge bg-success bg-opacity-10 text-success">${esc(t.porcentaje.texto)}</span>`;

        return `
          <tr>
            <td class="fw-semibold text-cefi-navy">${esc(t.nombre)}</td>
            <td>${esc(t.programaNombre)}</td>
            <td>${esc(t.grupo)}</td>
            <td>${esc(t.fecha)}</td>
            <td class="text-end">${asistenciaTxt}</td>
            <td class="text-end">${pctBadge}</td>
          </tr>`;
      })
      .join('');

    this.#dibujarChart('talleres', 'chartTalleres', {
      type: 'bar',
      data: {
        labels: talleres.porPrograma.map((r) => nombreCortoPrograma(r.programaNombre)),
        datasets: [
          {
            label: 'Asistencia (%)',
            data: talleres.porPrograma.map((r) => r.porcentaje.valor ?? 0),
            backgroundColor: CEFI_COLORS.navy,
            borderRadius: 5
          }
        ]
      },
      options: {
        ...BASE_CHART_OPTIONS,
        scales: {
          x: { grid: { display: false } },
          y: {
            beginAtZero: true,
            max: 100,
            ticks: { callback: (val) => `${val}%` },
            grid: { color: 'rgba(10, 69, 108, 0.07)' }
          }
        }
      }
    });
  }

  // ---------- HU-10-06: Exportación auditada y controlada por rol ----------
  #exportar(formato) {
    const user = getActiveUser();
    if (user.role !== 'administrativo' && user.role !== 'direccion') {
      showToast('No cuenta con autorización para exportar reportes', 'warning');
      return;
    }

    const bloqueActual = this.datosActuales?.[this.tabActivo];
    if (!bloqueActual?.hayDatos) {
      showToast('No hay datos para exportar con los filtros seleccionados', 'warning');
      return;
    }

    const { filtros } = this.datosActuales;
    const { titulo, csv } = construirCsvReporte(this.tabActivo, this.datosActuales);
    const fechaArchivo = new Date().toISOString().slice(0, 10);

    registrarAuditoria(
      'Reportería',
      'exportar_reporte',
      `Exportó "${titulo}" (${formato.toUpperCase()}) · Período: ${filtros.periodoLabel} · ${filtros.programaLabel}`
    );

    if (formato === 'csv') {
      descargarCsv(`cefi-reporte-${this.tabActivo}-${fechaArchivo}.csv`, csv);
      showToast(`Reporte "${titulo}" exportado en CSV y registrado en auditoría`, 'success');
      return;
    }

    showToast('Preparando vista institucional para impresión / PDF...', 'info');
    window.print();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new ReportesController().init();
});
