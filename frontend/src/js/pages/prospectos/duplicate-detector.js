import { PhoneNormalizer, NameNormalizer } from './normalizers.js';

// Regla única de coincidencia: teléfono normalizado O nombre similar.
export class DuplicateDetector {
  static compare(a, b) {
    const criterios = [];
    if (PhoneNormalizer.equals(a.telefono, b.telefono)) criterios.push('telefono');
    if (NameNormalizer.isSimilar(a.nombre, b.nombre)) criterios.push('nombre');
    return criterios;
  }

  // Registro (HU-16-01): candidatos para un prospecto que se quiere guardar
  static findMatches(candidate, prospectos) {
    return prospectos
      .map((p) => ({ prospecto: p, criterios: DuplicateDetector.compare(candidate, p) }))
      .filter((m) => m.criterios.length > 0);
  }

  // Depuración (HU-16-02): pares ya guardados, excluyendo los marcados "No es duplicado"
  static findPairs(prospectos, isDiscarded = () => false) {
    const pairs = [];
    for (let i = 0; i < prospectos.length; i += 1) {
      for (let j = i + 1; j < prospectos.length; j += 1) {
        const a = prospectos[i];
        const b = prospectos[j];
        if (isDiscarded(a.id, b.id)) continue;
        const criterios = DuplicateDetector.compare(a, b);
        if (criterios.length) pairs.push({ a, b, criterios });
      }
    }
    return pairs;
  }

  static criterioLabel(criterios) {
    const map = { telefono: 'Teléfono normalizado', nombre: 'Nombre similar' };
    return criterios.map((c) => map[c]).join(' + ');
  }
}