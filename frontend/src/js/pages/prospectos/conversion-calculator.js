// HU-02-03: conversión de prospectos a matriculados.
// Fórmula oficial (misma que HU-10-01): matriculados de la población / prospectos de la población × 100.
// Período = fecha de primer contacto. Numerador y denominador usan SIEMPRE el mismo alcance (esc. 2).

export class ConversionCalculator {
  // criterios: { programaId, medio, desde, hasta }  (fechas 'YYYY-MM-DD', vacías = sin límite)
  static filtrar(prospectos, { programaId = '', medio = '', desde = '', hasta = '' } = {}) {
    return prospectos.filter(
      (p) =>
        (!programaId || p.programaInteres === programaId) &&
        (!medio || p.medioCaptacion === medio) &&
        (!desde || p.fechaPrimerContacto >= desde) &&
        (!hasta || p.fechaPrimerContacto <= hasta)
    );
  }

  static formatear(tasa) {
    return tasa === null ? 'No aplicable' : `${Number(tasa.toFixed(1))}%`;
  }

  static calcular(prospectos, criterios = {}) {
    const poblacion = ConversionCalculator.filtrar(prospectos, criterios);
    const total = poblacion.length;
    const matriculados = poblacion.filter((p) => p.estado === 'matriculado').length;

    // Esc. 3: sin prospectos → no se divide entre cero
    const tasa = total === 0 ? null : (matriculados / total) * 100;
    return {
      total,
      matriculados,
      tasa,
      tasaTexto: ConversionCalculator.formatear(tasa),
      sinProspectos: total === 0
    };
  }

  // Desglose por programa dentro del resto de filtros (medio y período)
  static porPrograma(prospectos, programas, criterios = {}) {
    return programas.map((pr) => ({
      programaId: pr.id,
      nombre: pr.nombre,
      ...ConversionCalculator.calcular(prospectos, { ...criterios, programaId: pr.id })
    }));
  }
}
