// HU-01-02 esc. 2: fecha, medio y comentario son obligatorios.
export const CAMPOS_INTERACCION = {
  fecha: 'Fecha',
  medio: 'Medio',
  comentario: 'Comentario'
};

export class InteraccionValidator {
  static camposFaltantes(data = {}) {
    return Object.keys(CAMPOS_INTERACCION).filter((k) => !String(data[k] ?? '').trim());
  }

  static etiquetas(claves) {
    return claves.map((k) => CAMPOS_INTERACCION[k]);
  }
}
