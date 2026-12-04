import {
  accessTokenMercadoPago,
  apiBaseMercadoPago,
  sandboxMercadoPago,
  urlNotificacaoMercadoPago,
  usarStubMercadoPago,
} from './mercadopago.config.js'

export type PreferenciaCheckout = {
  preferenceId: string
  checkoutUrl: string
}

export type PagamentoProvedor = {
  id: string
  status: string
  externalReference: string | null
  transactionAmount: number
}

export class FalhaProvedor extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FalhaProvedor'
  }
}

type PreferenciaStub = {
  preferenceId: string
  pedidoId: string
  valor: number
  paymentId: string
  status: string
  estornado: boolean
}

const stubs = new Map<string, PreferenciaStub>()

export function limparStubMercadoPago(): void {
  stubs.clear()
}

function pedidoIdDoPagamentoStub(paymentId: string): string | null {
  return /^pay-pref-(.+)-\d+$/.exec(paymentId)?.[1] ?? null
}

async function chamarApi(caminho: string, init: RequestInit = {}): Promise<Response> {
  const token = accessTokenMercadoPago()
  if (!token) throw new FalhaProvedor('Credenciais do Mercado Pago ausentes.')
  const response = await fetch(`${apiBaseMercadoPago()}${caminho}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  })
  return response
}

export async function criarPreferenciaCheckout(pedidoId: string, valor: number, titulo: string): Promise<PreferenciaCheckout> {
  if (usarStubMercadoPago()) {
    const preferenceId = `pref-${pedidoId}-${Date.now()}`
    const paymentId = `pay-${preferenceId}`
    stubs.set(preferenceId, {
      preferenceId,
      pedidoId,
      valor,
      paymentId,
      status: 'pending',
      estornado: false,
    })
    stubs.set(paymentId, stubs.get(preferenceId)!)
    const base = urlNotificacaoMercadoPago().replace(/\/webhooks\/mercadopago$/, '')
    return {
      preferenceId,
      checkoutUrl: `${base}/webhooks/mercadopago/sandbox-checkout?preferenceId=${encodeURIComponent(preferenceId)}`,
    }
  }

  const response = await chamarApi('/checkout/preferences', {
    method: 'POST',
    body: JSON.stringify({
      items: [
        {
          title: titulo.slice(0, 120),
          quantity: 1,
          unit_price: valor,
          currency_id: 'BRL',
        },
      ],
      external_reference: pedidoId,
      notification_url: urlNotificacaoMercadoPago(),
      metadata: { pedidoId },
    }),
  })
  if (!response.ok) throw new FalhaProvedor('Não foi possível criar a cobrança no Mercado Pago.')
  const corpo = (await response.json()) as {
    id?: string
    init_point?: string
    sandbox_init_point?: string
  }
  const preferenceId = corpo.id
  const checkoutUrl = sandboxMercadoPago() ? corpo.sandbox_init_point || corpo.init_point : corpo.init_point
  if (!preferenceId || !checkoutUrl) throw new FalhaProvedor('Resposta inválida do Mercado Pago ao criar a cobrança.')
  return { preferenceId, checkoutUrl }
}

export async function consultarPagamento(paymentId: string): Promise<PagamentoProvedor> {
  if (usarStubMercadoPago()) {
    const stub = stubs.get(paymentId)
    const pedidoId = stub?.pedidoId ?? pedidoIdDoPagamentoStub(paymentId)
    if (!pedidoId) throw new FalhaProvedor('Pagamento não encontrado no sandbox local.')
    if (stub) stub.status = 'approved'
    return {
      id: stub?.paymentId ?? paymentId,
      status: 'approved',
      externalReference: pedidoId,
      transactionAmount: stub?.valor ?? 0,
    }
  }

  const response = await chamarApi(`/v1/payments/${encodeURIComponent(paymentId)}`)
  if (response.status === 404) throw new FalhaProvedor('Pagamento não encontrado no Mercado Pago.')
  if (!response.ok) throw new FalhaProvedor('Não foi possível consultar o pagamento no Mercado Pago.')
  const corpo = (await response.json()) as {
    id?: number | string
    status?: string
    external_reference?: string | null
    transaction_amount?: number
  }
  return {
    id: String(corpo.id ?? paymentId),
    status: String(corpo.status ?? ''),
    externalReference: corpo.external_reference ?? null,
    transactionAmount: Number(corpo.transaction_amount) || 0,
  }
}

export async function estornarPagamento(paymentId: string): Promise<void> {
  if (usarStubMercadoPago()) {
    const stub = stubs.get(paymentId)
    if (stub) {
      stub.estornado = true
      stub.status = 'refunded'
    }
    return
  }

  const response = await chamarApi(`/v1/payments/${encodeURIComponent(paymentId)}/refunds`, {
    method: 'POST',
    body: JSON.stringify({}),
  })
  if (!response.ok) throw new FalhaProvedor('Não foi possível estornar o sinal no Mercado Pago.')
}
