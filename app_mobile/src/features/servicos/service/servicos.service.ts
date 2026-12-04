import { SERVICOS_ROUTES } from './servicos.routes'
import { normalizeServico, type Servico } from './servicos.model'
import { urlBaseDaApi } from '@/config/api'

async function request(path: string, options?: RequestInit): Promise<any> {
  const response = await fetch(`${urlBaseDaApi()}${path}`, options)
  if (!response.ok) {
    throw new Error(`Falha na requisição ${path}: ${response.status}`)
  }
  return response.json()
}

export async function getServicos(lavaRapidoId: string): Promise<Servico[]> {
  const data = await request(`${SERVICOS_ROUTES.list}?lavaRapidoId=${lavaRapidoId}`)
  return data.map(normalizeServico)
}
