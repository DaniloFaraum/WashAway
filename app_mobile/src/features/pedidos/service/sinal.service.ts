import { apiFetch, ErroRede } from '@/services/httpClient'
import { PedidoNaoEncontradoError } from './pedidos.service'
import { normalizeSinal, type SinalPedido } from './sinal.model'
import { SINAL_ROUTES } from './sinal.routes'

export class SinalRecusadoError extends Error {
  constructor(
    message: string,
    readonly codigo: string | null,
    readonly status: number,
  ) {
    super(message)
    this.name = 'SinalRecusadoError'
  }
}

const MENSAGENS: Record<string, string> = {
  SINAL_INDISPONIVEL: 'Não é possível pagar o sinal neste pedido.',
  SINAL_NAO_GERADO: 'A cobrança do sinal ainda não foi gerada.',
  SINAL_JA_PAGO: 'O sinal deste pedido já foi pago.',
  PEDIDO_NAO_ENCONTRADO: 'Pedido não encontrado.',
  DADOS_INVALIDOS: 'Não foi possível processar o pagamento. Tente de novo.',
  PROVEDOR_INDISPONIVEL: 'Pagamento indisponível no momento. Tente de novo em instantes.',
}

async function lerErro(response: Response): Promise<Error> {
  const corpo = await response.json().catch(() => ({}))
  const codigo = typeof corpo?.codigo === 'string' ? corpo.codigo : null
  if (response.status === 404) return new PedidoNaoEncontradoError()
  const mensagem =
    (codigo && MENSAGENS[codigo]) ||
    (typeof corpo?.error === 'string' && corpo.error) ||
    'Não foi possível processar o pagamento do sinal. Tente de novo.'
  return new SinalRecusadoError(mensagem, codigo, response.status)
}

async function lerSinal(response: Response): Promise<SinalPedido> {
  if (response.status === 200 || response.status === 201) return normalizeSinal(await response.json())
  if (response.status === 401) throw new Error('Sua sessão expirou. Entre de novo para pagar o sinal.')
  throw await lerErro(response)
}

export async function consultarSinal(pedidoId: string): Promise<SinalPedido> {
  const response = await apiFetch(SINAL_ROUTES.de(pedidoId))
  return lerSinal(response)
}

export async function gerarCobrancaSinal(pedidoId: string): Promise<SinalPedido> {
  const response = await apiFetch(SINAL_ROUTES.de(pedidoId), { method: 'POST', body: JSON.stringify({}) })
  return lerSinal(response)
}

export { ErroRede }
