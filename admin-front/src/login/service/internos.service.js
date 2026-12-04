import { INTERNOS_ROUTES } from './internos.routes.js'
import { normalizeSessaoInterno } from './internos.model.js'
import { BACKEND_API_BASE_URL } from '../../config/api.js'

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? BACKEND_API_BASE_URL

/**
 * Login da equipe WashAway (rota pública — sem token).
 * @param {{ email: string, senha: string }} credenciais
 * @param {string} [baseUrl]
 * @returns {Promise<import('./internos.model.js').SessaoInterno>}
 */
export async function entrarInterno(credenciais, baseUrl = BASE_URL) {
  const response = await fetch(`${baseUrl}${INTERNOS_ROUTES.login}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credenciais),
  })

  if (response.status === 401) {
    throw new Error('E-mail ou senha inválidos.')
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new Error(data?.error ?? 'Não foi possível entrar.')
  }

  return normalizeSessaoInterno(await response.json())
}
