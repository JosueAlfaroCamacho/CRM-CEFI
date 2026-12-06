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
            .replace(/[\u0300-\u036f]/g, '') // quita tildes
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

    static isSimilar(a, b, threshold = 0.67) {
        if (NameNormalizer.key(a) && NameNormalizer.key(a) === NameNormalizer.key(b)) return true;
        const shared = [...new Set(NameNormalizer.tokens(a))].filter((t) =>
            NameNormalizer.tokens(b).includes(t)
        ).length;
        // Mínimo 2 palabras en común para evitar falsos positivos por un solo nombre
        return shared >= 2 && NameNormalizer.similarity(a, b) >= threshold;
    }
}