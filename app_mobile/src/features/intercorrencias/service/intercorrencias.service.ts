import { INTERCORRENCIAS_ROUTES } from './intercorrencias.routes'
import { normalizeIntercorrencia, type Intercorrencia } from './intercorrencias.model'
import { urlBaseDaApi } from '@/config/api'

async function request(path: string, options?: RequestInit): Promise<any> {
  const response = await fetch(`${urlBaseDaApi()}${path}`, options)
  if (!response.ok) {
    throw new Error(`Falha na requisição ${path}: ${response.status}`)
  }
  return response.json()
}

export async function getIntercorrencias(lavaRapidoId: string): Promise<Intercorrencia[]> {
  const data = await request(`${INTERCORRENCIAS_ROUTES.list}?lavaRapidoId=${lavaRapidoId}`)
  return data.map(normalizeIntercorrencia)
}
