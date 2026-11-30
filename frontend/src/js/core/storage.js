// Utilidad de persistencia local (localStorage) para pruebas con datos ficticios (IN02 §5.14)
// Permite que cada módulo funcione sin backend y luego migre a api-client.js

const PREFIX = 'cefi_crm_';

export const storage = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },

  set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },

  remove(key) {
    localStorage.removeItem(PREFIX + key);
  }
};
