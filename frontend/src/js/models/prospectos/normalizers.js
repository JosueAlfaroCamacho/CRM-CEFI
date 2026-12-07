// Normalización SOLO para comparar. El dato original nunca se modifica (HU-16-03 esc. 3).

export class PhoneNormalizer {
  static normalize(raw = '') {
    let digits = String(raw).replace(/\D/g, '');
    // Prefijo de país Costa Rica (+506 / 506)
    if (digits.length > 8 && digits.startsWith('506')) {
      digits = digits.slice(3);
    }
    return digits;
  }

  static equals(a, b) {
    const na = PhoneNormalizer.normalize(a);
    const nb = PhoneNormalizer.normalize(b);
    return na.length > 0 && na === nb;
  }
}

export class NameNormalizer {
  static tokens(raw = '') {
    return String(raw)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '') // quita tildes
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
  }

  // Clave independiente del orden de apellidos
  static key(raw = '') {
    return NameNormalizer.tokens(raw).sort().join(' ');
  }

  // Similitud Jaccard entre conjuntos de palabras (0 a 1)
  static similarity(a, b) {
    const ta = new Set(NameNormalizer.tokens(a));
    const tb = new Set(NameNormalizer.tokens(b));
    if (!ta.size || !tb.size) return 0;
    const shared = [...ta].filter((t) => tb.has(t)).length;
    const union = new Set([...ta, ...tb]).size;
    return shared / union;
  }

  // CORRECCIÓN: antes se usaba un umbral de 0.67, pero "Esteban Mora" vs "Esteban Mora Salas"
  // da 2/3 = 0.666… y NO se detectaba. Ahora también cuenta cuando todas las palabras del nombre
  // más corto (mínimo 2) están dentro del más largo (típico: falta el segundo apellido).
  static isSimilar(a, b, threshold = 0.66) {
    const ka = NameNormalizer.key(a);
    if (ka && ka === NameNormalizer.key(b)) return true;

    const ta = [...new Set(NameNormalizer.tokens(a))];
    const tb = [...new Set(NameNormalizer.tokens(b))];
    const shared = ta.filter((t) => tb.includes(t)).length;
    // Mínimo 2 palabras en común para evitar falsos positivos por un solo nombre
    if (shared < 2) return false;

    const [menor, mayor] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
    const contenido = menor.every((t) => mayor.includes(t));
    return contenido || NameNormalizer.similarity(a, b) >= threshold;
  }
}
