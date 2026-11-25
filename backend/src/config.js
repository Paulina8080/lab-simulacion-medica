// src/config.js
// Lee y valida las variables de entorno al arrancar.

const JWT_SECRET_EJEMPLO = 'cambia-esto-por-un-texto-largo-y-aleatorio';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET === JWT_SECRET_EJEMPLO) {
  console.warn(
    '⚠️  ADVERTENCIA: JWT_SECRET no está configurado o sigue con el valor de ejemplo. ' +
    'Cambia esta variable antes de usar en producción.'
  );
}

export const config = {
  puerto: parseInt(process.env.PORT || '3001', 10),
  dbRuta: process.env.DB_PATH || './data/reservas.db',
  jwtSecreto: process.env.JWT_SECRET || JWT_SECRET_EJEMPLO,
  jwtExpiraEn: process.env.JWT_EXPIRA_EN || '8h',
  corsOrigen: process.env.CORS_ORIGEN || 'http://localhost:5173',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleDominioPermitido: process.env.GOOGLE_DOMINIO_PERMITIDO || 'udea.edu.co',
  loginPasswordHabilitado: (process.env.LOGIN_PASSWORD_HABILITADO || 'true').toLowerCase() !== 'false'
};
