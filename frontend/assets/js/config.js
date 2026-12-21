/* ============================================================
   Merxys · Configuración del frontend
   La URL de la API cambia según el entorno: en el computador
   (Live Server) apunta al NestJS local; en producción se
   reemplaza API_URL_PRODUCTION por el dominio real del backend.
   ============================================================ */
'use strict';

const API_URL_PRODUCTION = 'https://merxys-api.onrender.com/api'; // API en Render (render.yaml)
const IS_LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const API_URL = IS_LOCAL ? 'http://localhost:3000/api' : API_URL_PRODUCTION;
