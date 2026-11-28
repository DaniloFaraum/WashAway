import { apiFetch } from '@/services/httpClient'
import { mimeDaExtensao, nomeDaFoto } from '../fotosLimites'
import { FOTOS_ROUTES } from './fotos.routes'
import { montarFormularioFoto, normalizeFotoPedido, normalizeFotosPedido, type FotoPedido } from './fotos.model'

export class FotoRecusadaError extends Error {
  constructor(
    message: string,
    readonly codigo: string | null,
    readonly status: number,
  ) {
    super(message)
    this.name = 'FotoRecusadaError'
  }
}

const MENSAGENS: Record<string, string> = {
  FORMATO_INVALIDO: 'Envie uma foto em JPEG ou PNG.',
  FOTO_GRANDE_DEMAIS: 'A foto pode ter no máximo 5 MB.',
  LIMITE_FOTOS: 'Você já enviou o máximo de 5 fotos.',
  FOTO_AUSENTE: 'Escolha uma foto para enviar.',
  FOTO_INVALIDA: 'Uma das fotos não pôde ser vinculada ao pedido.',
  FOTO_NAO_ENCONTRADA: 'Foto não encontrada.',
  PEDIDO_NAO_ENCONTRADO: 'Pedido não encontrado.',
}

async function lerErro(response: Response): Promise<FotoRecusadaError> {
  const corpo = await response.json().catch(() => ({}))
  const codigo = typeof corpo?.codigo === 'string' ? corpo.codigo : null
  const mensagem =
    (codigo && MENSAGENS[codigo]) ||
    (typeof corpo?.error === 'string' && corpo.error) ||
    'Não foi possível enviar a foto. Tente de novo.'
  return new FotoRecusadaError(mensagem, codigo, response.status)
}

async function enviarMultipart(path: string, method: 'POST' | 'PUT', uri: string, mime?: string, nome?: string) {
  const tipo = mime || mimeDaExtensao(uri)
  const form = await montarFormularioFoto(uri, tipo, nome || nomeDaFoto(uri, tipo))
  const response = await apiFetch(path, { method, body: form })
  if (response.status === 201 || response.status === 200) return normalizeFotoPedido(await response.json())
  if (response.status === 400 || response.status === 404) throw await lerErro(response)
  if (response.status === 401) throw new Error('Sua sessão expirou. Entre de novo para enviar a foto.')
  throw new Error('Não foi possível enviar a foto agora. Tente de novo.')
}

export async function enviarFotoPendente(uri: string, mime?: string, nome?: string): Promise<FotoPedido> {
  return enviarMultipart(FOTOS_ROUTES.pendentes, 'POST', uri, mime, nome)
}

export async function listarFotosPendentes(): Promise<FotoPedido[]> {
  const response = await apiFetch(FOTOS_ROUTES.pendentes)
  if (!response.ok) throw new Error('Não foi possível carregar as fotos agora. Tente de novo.')
  return normalizeFotosPedido(await response.json())
}

export async function removerFotoPendente(id: string): Promise<void> {
  const response = await apiFetch(FOTOS_ROUTES.pendente(id), { method: 'DELETE' })
  if (response.status === 204) return
  if (response.status === 404) throw new FotoRecusadaError('Foto não encontrada.', 'FOTO_NAO_ENCONTRADA', 404)
  throw new Error('Não foi possível remover a foto agora. Tente de novo.')
}

export async function listarFotosDoPedido(pedidoId: string): Promise<FotoPedido[]> {
  const response = await apiFetch(FOTOS_ROUTES.doPedido(pedidoId))
  if (response.status === 404) throw new FotoRecusadaError('Pedido não encontrado.', 'PEDIDO_NAO_ENCONTRADO', 404)
  if (!response.ok) throw new Error('Não foi possível carregar as fotos agora. Tente de novo.')
  return normalizeFotosPedido(await response.json())
}

export async function adicionarFotoAoPedido(pedidoId: string, uri: string, mime?: string, nome?: string): Promise<FotoPedido> {
  return enviarMultipart(FOTOS_ROUTES.doPedido(pedidoId), 'POST', uri, mime, nome)
}

export async function substituirFotoDoPedido(
  pedidoId: string,
  fotoId: string,
  uri: string,
  mime?: string,
  nome?: string,
): Promise<FotoPedido> {
  return enviarMultipart(FOTOS_ROUTES.doPedidoUma(pedidoId, fotoId), 'PUT', uri, mime, nome)
}

export async function removerFotoDoPedido(pedidoId: string, fotoId: string): Promise<void> {
  const response = await apiFetch(FOTOS_ROUTES.doPedidoUma(pedidoId, fotoId), { method: 'DELETE' })
  if (response.status === 204) return
  if (response.status === 404) throw new FotoRecusadaError('Foto não encontrada.', 'FOTO_NAO_ENCONTRADA', 404)
  throw new Error('Não foi possível remover a foto agora. Tente de novo.')
}
