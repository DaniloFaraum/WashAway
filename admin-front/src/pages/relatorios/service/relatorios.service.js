import { RELATORIOS_ROUTES } from './relatorios.routes.js'
import { normalizeRelatorio } from './relatorios.model.js'
import { BACKEND_API_BASE_URL } from '../../../config/api.js'
import { createHttpClient } from '../../../services/httpClient.js'

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? BACKEND_API_BASE_URL

/**
 * @param {import('./relatorios.model.js').Periodo} periodo
 * @param {string | null} [data] Dia de referência (YYYY-MM-DD); sem ele o backend usa hoje.
 * @param {string} [baseUrl] usado nos testes para apontar a um backend de teste isolado
 * @returns {Promise<import('./relatorios.model.js').Relatorio>}
 */
export async function getRelatorio(periodo, data, baseUrl = BASE_URL) {
  const { request } = createHttpClient(baseUrl)
  return normalizeRelatorio(await request(RELATORIOS_ROUTES.resumo(periodo, data)))
}
