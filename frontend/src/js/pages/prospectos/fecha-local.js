// Fechas en hora LOCAL del usuario (Costa Rica, UTC-6).
// new Date().toISOString() devuelve la fecha en UTC: después de las 6:00 p. m. ya marca "mañana".

export function hoyLocal() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

// Convierte el valor de un <input type="date"> (YYYY-MM-DD) a ISO para guardarlo en la bitácora.
export function fechaInputAIso(fecha) {
  if (!fecha || fecha === hoyLocal()) return new Date().toISOString();
  return new Date(`${fecha}T12:00:00`).toISOString();
}
