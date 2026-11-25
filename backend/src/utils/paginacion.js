// src/utils/paginacion.js
// Helper para extraer parámetros de paginación de la consulta HTTP.

/**
 * Lee pagina (por defecto 1) y porPagina (por defecto 20, máximo 100) de req.query.
 * @param {import('express').Request} req
 * @returns {{ pagina: number, porPagina: number, limite: number, desplazamiento: number }}
 */
export function paginacion(req) {
  const paginaRaw = parseInt(req.query?.pagina, 10);
  const porPaginaRaw = parseInt(req.query?.porPagina, 10);

  const pagina = Number.isFinite(paginaRaw) && paginaRaw >= 1 ? paginaRaw : 1;
  let porPagina = Number.isFinite(porPaginaRaw) && porPaginaRaw >= 1 ? porPaginaRaw : 20;
  if (porPagina > 100) porPagina = 100;

  return {
    pagina,
    porPagina,
    limite: porPagina,
    desplazamiento: (pagina - 1) * porPagina
  };
}
