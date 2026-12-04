import { PLATAFORMA_ROUTES } from './plataforma.routes.js'
import { normalizeRelatorioPlataforma } from './plataforma.model.js'
import { BACKEND_API_BASE_URL } from '../../../config/api.js'
import { createHttpClient } from '../../../services/httpClient.js'

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? BACKEND_API_BASE_URL

/**
 * @param {import('./plataforma.model.js').Periodo} periodo
 * @param {string | null} [data]
 * @param {string} [baseUrl]
 * @returns {Promise<import('./plataforma.model.js').RelatorioPlataforma>}
 */
export async function getRelatorioPlataforma(periodo, data, baseUrl = BASE_URL) {
  const { request } = createHttpClient(baseUrl)
  return normalizeRelatorioPlataforma(await request(PLATAFORMA_ROUTES.resumo(periodo, data)))
}
