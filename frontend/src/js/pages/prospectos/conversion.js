import { PROGRAMAS_CEFI, MEDIOS_CAPTACION } from '../../core/constants.js';
import { ProspectoRepository } from './prospecto-repository.js';
import { ConversionCalculator } from './conversion-calculator.js';

const $ = (id) => document.getElementById(id);
const esc = (s = '') => {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
};

// HU-02-03: conversión de prospectos a matriculados, con filtros de programa, período y medio de captación
export class ConversionController {
  constructor(repo) {
    this.repo = repo;
  }

  init() {
    $('convPrograma').innerHTML =
      `<option value="">Todos los programas</option>${PROGRAMAS_CEFI.map(
        (p) => `<option value="${p.id}">${p.nombre}</option>`
      ).join('')}`;
    $('convMedio').innerHTML = `<option value="">Todos los medios</option>${MEDIOS_CAPTACION.map(
      (m) => `<option>${m}</option>`
    ).join('')}`;

    ['convPrograma', 'convMedio', 'convDesde', 'convHasta'].forEach((id) =>
      $(id).addEventListener('change', () => this.render())
    );
    $('btnLimpiarConversion').addEventListener('click', () => {
      ['convPrograma', 'convMedio', 'convDesde', 'convHasta'].forEach((id) => ($(id).value = ''));
      this.render();
    });
    this.render();
  }

  #criterios() {
    return {
      programaId: $('convPrograma').value,
      medio: $('convMedio').value,
      desde: $('convDesde').value,
      hasta: $('convHasta').value
    };
  }

  render() {
    const criterios = this.#criterios();
    if (criterios.desde && criterios.hasta && criterios.desde > criterios.hasta) {
      $('convMensaje').textContent = 'La fecha inicial no puede ser posterior a la fecha final';
      $('convMensaje').hidden = false;
      return;
    }

    const prospectos = this.repo.getVisibles();
    const r = ConversionCalculator.calcular(prospectos, criterios);

    $('convTotal').textContent = r.total;
    $('convMatriculados').textContent = r.matriculados;
    $('convTasa').textContent = r.tasaTexto;

    // Esc. 3: sin prospectos en el alcance
    $('convMensaje').textContent = 'No hay prospectos para los filtros seleccionados';
    $('convMensaje').hidden = !r.sinProspectos;

    // Desglose por programa (respeta medio y período; el filtro de programa no aplica aquí)
    const filas = ConversionCalculator.porPrograma(prospectos, PROGRAMAS_CEFI, {
      ...criterios,
      programaId: ''
    })
      .filter((f) => !criterios.programaId || f.programaId === criterios.programaId)
      .map(
        (f) =>
          `<tr><td>${esc(f.nombre)}</td><td class="text-end">${f.total}</td><td class="text-end">${f.matriculados}</td><td class="text-end">${esc(f.tasaTexto)}</td></tr>`
      );
    $('convTabla').innerHTML = filas.join('');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (!$('convTotal')) return;
  const ctrl = new ConversionController(new ProspectoRepository());
  ctrl.init();
  // Al cambiar de rol con el selector de prueba se recalcula (el asesor no entra a esta pantalla)
  $('roleSwitcher')?.addEventListener('change', () => setTimeout(() => ctrl.render(), 0));
});
