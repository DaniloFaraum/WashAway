export const PERCENTUAL_SINAL = 20

export const STATUS_SINAL = ['pendente', 'aprovado', 'falha', 'estornado'] as const

export type StatusSinalPublico = 'nao_gerado' | (typeof STATUS_SINAL)[number]
export type MetodoSinalPublico = 'pix' | 'checkout_pro'

export type CodigoErroSinal =
  | 'PEDIDO_NAO_ENCONTRADO'
  | 'SINAL_INDISPONIVEL'
  | 'SINAL_NAO_GERADO'
  | 'SINAL_JA_PAGO'
  | 'DADOS_INVALIDOS'
  | 'PROVEDOR_INDISPONIVEL'
  | 'ESTORNO_FALHOU'
  | 'WEBHOOK_INVALIDO'

export type ErroSinal = {
  status: 400 | 401 | 404 | 409 | 503
  error: string
  codigo: CodigoErroSinal
}

export type SinalPublico = {
  pedidoId: string
  valor: number
  percentual: number
  status: StatusSinalPublico
  metodo: MetodoSinalPublico | null
  transacaoId: string | null
  preferenceId: string | null
  checkoutUrl: string | null
  copiaECola: string | null
  pagoEm: Date | null
  estornadoEm: Date | null
}

export type PagamentoSinalLinha = {
  valor: number
  status: 'pendente' | 'aprovado' | 'falha' | 'estornado'
  metodo: MetodoSinalPublico
  transacaoId: string
  preferenceId?: string | null
  checkoutUrl?: string | null
  copiaECola?: string | null
  pagoEm: Date | null
  estornadoEm?: Date | null
}

export function calcularValorSinal(precoTotal: number): number {
  return Math.round(precoTotal * (PERCENTUAL_SINAL / 100) * 100) / 100
}

export function erroSinal(codigo: CodigoErroSinal, error: string, status: ErroSinal['status'] = 400): ErroSinal {
  return { status, error, codigo }
}

export function paraSinalPublico(pedidoId: string, precoTotal: number, pagamento: PagamentoSinalLinha | null): SinalPublico {
  if (!pagamento) {
    return {
      pedidoId,
      valor: calcularValorSinal(precoTotal),
      percentual: PERCENTUAL_SINAL,
      status: 'nao_gerado',
      metodo: null,
      transacaoId: null,
      preferenceId: null,
      checkoutUrl: null,
      copiaECola: null,
      pagoEm: null,
      estornadoEm: null,
    }
  }
  return {
    pedidoId,
    valor: pagamento.valor,
    percentual: PERCENTUAL_SINAL,
    status: pagamento.status,
    metodo: pagamento.metodo,
    transacaoId: pagamento.transacaoId,
    preferenceId: pagamento.preferenceId ?? null,
    checkoutUrl: pagamento.checkoutUrl || null,
    copiaECola: pagamento.copiaECola || null,
    pagoEm: pagamento.pagoEm,
    estornadoEm: pagamento.estornadoEm ?? null,
  }
}
