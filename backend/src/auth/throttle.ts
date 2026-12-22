/** Límite estricto contra fuerza bruta: 10 intentos por minuto por IP (login, registro y cambio de contraseña). */
export const AUTH_LIMIT = { default: { limit: 10, ttl: 60_000 } };
