import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  FalhaProvedor,
  consultarPagamento,
  criarPreferenciaCheckout,
  estornarPagamento,
  limparStubMercadoPago,
} from './mercadopago.provedor.js'

function resposta(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('provedor Mercado Pago — stub local (token TEST-local)', () => {
  beforeEach(() => {
    vi.stubEnv('MERCADOPAGO_ACCESS_TOKEN', 'TEST-local')
    vi.stubEnv('PUBLIC_API_BASE_URL', 'http://localhost:4000')
    limparStubMercadoPago()
  })
  afterEach(() => vi.unstubAllEnvs())

  it('cria preferência com link de checkout do sandbox local, sem chamar a rede', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const pref = await criarPreferenciaCheckout('ped-1', 20, 'Lavagem')
    expect(pref.preferenceId).toMatch(/^pref-ped-1-/)
    expect(pref.checkoutUrl).toBe(
      `http://localhost:4000/webhooks/mercadopago/sandbox-checkout?preferenceId=${encodeURIComponent(pref.preferenceId)}`,
    )
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })

  it('consulta o pagamento criado: aprovado, com o pedido e o valor', async () => {
    const { preferenceId } = await criarPreferenciaCheckout('ped-2', 35.5, 'Lavagem')
    const pagamento = await consultarPagamento(`pay-${preferenceId}`)
    expect(pagamento).toEqual({
      id: `pay-${preferenceId}`,
      status: 'approved',
      externalReference: 'ped-2',
      transactionAmount: 35.5,
    })
  })

  it('pagamento desconhecido vira FalhaProvedor', async () => {
    await expect(consultarPagamento('pay-nao-existe')).rejects.toBeInstanceOf(FalhaProvedor)
  })

  it('estornar marca o pagamento como refunded e é tolerante a id desconhecido', async () => {
    const { preferenceId } = await criarPreferenciaCheckout('ped-3', 20, 'Lavagem')
    const paymentId = `pay-${preferenceId}`
    await estornarPagamento(paymentId)
    await expect(estornarPagamento('pay-desconhecido')).resolves.toBeUndefined()
  })
})

describe('provedor Mercado Pago — API real (fetch simulado)', () => {
  beforeEach(() => {
    vi.stubEnv('MERCADOPAGO_ACCESS_TOKEN', 'APP_USR-token')
    vi.stubEnv('MERCADOPAGO_API_BASE', 'https://mp.teste')
    vi.stubEnv('MERCADOPAGO_SANDBOX', 'true')
    vi.stubEnv('PUBLIC_API_BASE_URL', 'https://api.exemplo.com')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('cria a preferência com Bearer, valor, referência e notification_url; usa o link sandbox', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(resposta({ id: 'pref-9', init_point: 'https://mp/real', sandbox_init_point: 'https://mp/sandbox' }))
    const pref = await criarPreferenciaCheckout('ped-9', 42, 'x'.repeat(200))
    expect(pref).toEqual({ preferenceId: 'pref-9', checkoutUrl: 'https://mp/sandbox' })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://mp.teste/checkout/preferences')
    expect((init as RequestInit).method).toBe('POST')
    expect(((init as RequestInit).headers as Record<string, string>).Authorization).toBe('Bearer APP_USR-token')
    const corpo = JSON.parse(String((init as RequestInit).body))
    expect(corpo.external_reference).toBe('ped-9')
    expect(corpo.notification_url).toBe('https://api.exemplo.com/webhooks/mercadopago')
    expect(corpo.items[0]).toMatchObject({ quantity: 1, unit_price: 42, currency_id: 'BRL' })
    expect(corpo.items[0].title).toHaveLength(120)
  })

  it('fora do sandbox usa o init_point de produção', async () => {
    vi.stubEnv('MERCADOPAGO_SANDBOX', 'false')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      resposta({ id: 'pref-9', init_point: 'https://mp/real', sandbox_init_point: 'https://mp/sandbox' }),
    )
    expect((await criarPreferenciaCheckout('ped-9', 42, 'x')).checkoutUrl).toBe('https://mp/real')
  })

  it('erro HTTP ou resposta sem id/link na criação viram FalhaProvedor', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    fetchMock.mockResolvedValueOnce(resposta({}, 500))
    await expect(criarPreferenciaCheckout('p', 1, 't')).rejects.toBeInstanceOf(FalhaProvedor)
    fetchMock.mockResolvedValueOnce(resposta({ id: 'so-id' }))
    await expect(criarPreferenciaCheckout('p', 1, 't')).rejects.toBeInstanceOf(FalhaProvedor)
  })

  it('sem token configurado falha antes de chamar a rede', async () => {
    vi.stubEnv('MERCADOPAGO_ACCESS_TOKEN', '')
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    await expect(criarPreferenciaCheckout('p', 1, 't')).rejects.toThrow('Credenciais do Mercado Pago ausentes.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('consulta normaliza o pagamento (id vira string, valor numérico)', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(resposta({ id: 123, status: 'approved', external_reference: 'ped-1', transaction_amount: 20 }))
    expect(await consultarPagamento('123')).toEqual({
      id: '123',
      status: 'approved',
      externalReference: 'ped-1',
      transactionAmount: 20,
    })
    expect(fetchMock.mock.calls[0][0]).toBe('https://mp.teste/v1/payments/123')
  })

  it('consulta: 404 e demais erros viram FalhaProvedor com mensagens distintas', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    fetchMock.mockResolvedValueOnce(resposta({}, 404))
    await expect(consultarPagamento('1')).rejects.toThrow('Pagamento não encontrado no Mercado Pago.')
    fetchMock.mockResolvedValueOnce(resposta({}, 500))
    await expect(consultarPagamento('1')).rejects.toThrow('Não foi possível consultar o pagamento no Mercado Pago.')
  })

  it('estorno faz POST em /refunds e falha com FalhaProvedor se a API recusar', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    fetchMock.mockResolvedValueOnce(resposta({ id: 1 }, 201))
    await estornarPagamento('77')
    expect(fetchMock.mock.calls[0][0]).toBe('https://mp.teste/v1/payments/77/refunds')
    expect((fetchMock.mock.calls[0][1] as RequestInit).method).toBe('POST')
    fetchMock.mockResolvedValueOnce(resposta({}, 400))
    await expect(estornarPagamento('77')).rejects.toBeInstanceOf(FalhaProvedor)
  })
})
