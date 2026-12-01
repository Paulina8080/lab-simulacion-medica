// src/utils/errores.js
// Clase ApiError para errores controlados de la aplicación.

export class ApiError extends Error {
  /**
   * @param {number} status  Código HTTP
   * @param {string} codigo  Código legible (ej. 'NO_ENCONTRADO')
   * @param {string} mensaje Mensaje en español para el cliente
   * @param {any[]}  detalles Lista de detalles (campos inválidos, etc.)
   */
  constructor(status, codigo, mensaje, detalles = []) {
    super(mensaje);
    this.name = 'ApiError';
    this.status = status;
    this.codigo = codigo;
    // manejarErrores y los clientes leen `mensaje`; `message` queda para el stack
    this.mensaje = mensaje;
    this.detalles = detalles;
  }

  static noAutenticado(mensaje = 'Se requiere autenticación.') {
    return new ApiError(401, 'NO_AUTENTICADO', mensaje);
  }

  static sinPermiso(mensaje = 'No tienes permiso para esta acción.') {
    return new ApiError(403, 'SIN_PERMISO', mensaje);
  }

  static cuentaNoActiva(estadoCuenta) {
    return new ApiError(
      403,
      'CUENTA_NO_ACTIVA',
      `La cuenta está en estado: ${estadoCuenta}. Contacta a la coordinación del laboratorio.`
    );
  }

  static noEncontrado(recurso = 'El recurso') {
    return new ApiError(404, 'NO_ENCONTRADO', `${recurso} no existe.`);
  }

  static conflicto(mensaje) {
    return new ApiError(409, 'CONFLICTO', mensaje);
  }

  static validacion(mensaje, detalles = []) {
    return new ApiError(400, 'VALIDACION', mensaje, detalles);
  }

  static noImplementado() {
    return new ApiError(501, 'NO_IMPLEMENTADO', 'Este módulo aún no está implementado.');
  }
}
