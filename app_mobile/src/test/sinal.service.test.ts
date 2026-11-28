import { afterEach, describe, expect, it, vi } from 'vitest'
import { normalizeSinal } from '../features/pedidos/service/sinal.model'
import { consultarSinal, gerarCobrancaSinal, SinalRecusadoError } from '../features/pedidos/service/sinal.service'
import { PedidoNaoEncontradoError } from '../features/pedidos/service/pedidos.service'
import { calcularValorSinal } from '../features/pedidos/sinalLimites'

function resposta(status: number, corpo: unknown = {}) {
  return { ok: status >= 200 && status < 300, status, json: async () => corpo } as Response
}

const SINAL = {
  pedidoId: 'p1',
  valor: 20,
  percentual: 20,
  status: 'pendente',
  metodo: 'checkout_pro',
  transacaoId: 'pref-1',
  preferenceId: 'pref-1',
  checkoutUrl: 'https://sandbox.mercadopago.com/checkout/v1/redirect?pref_id=pref-1',
  copiaECola: null,
  pagoEm: null,
  estornadoEm: null,
}

describe('sinal (app, I12)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('calcularValorSinal é 20% arredondado em centavos', () => {
    expect(calcularValorSinal(100)).toBe(20)
    expect(calcularValorSinal(110.5)).toBe(22.1)
    expect(calcularValorSinal(0)).toBe(0)
  })

  it('normalizeSinal aguenta campos ausentes', () => {
    expect(normalizeSinal(undefined, 'p1', 50)).toEqual({
      pedidoId: 'p1',
      valor: 10,
      percentual: 20,
      status: 'nao_gerado',
      metodo: null,
      transacaoId: null,
      preferenceId: null,
      checkoutUrl: null,
      copiaECola: null,
      pagoEm: null,
      estornadoEm: null,
    })
  })

  it('gerarCobrancaSinal: POST /sinal e devolve o checkout', async () => {
    const fetchMock = vi.spyOn(global, 'fetch').mockResolvedValue(resposta(201, SINAL))
    const sinal = await gerarCobrancaSinal('p1')
    expect(sinal).toMatchObject({ status: 'pendente', metodo: 'checkout_pro', checkoutUrl: SINAL.checkoutUrl })
    expect(String(fetchMock.mock.calls[0][0])).toContain('/clientes/me/pedidos/p1/sinal')
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST' })
  })

  it('consultarSinal: GET /sinal', async () => {
    const fetchMock = vi.spyOn(global, 'fetch').mockResolvedValue(resposta(200, { ...SINAL, status: 'aprovado' }))
    expect(await consultarSinal('p1')).toMatchObject({ status: 'aprovado' })
    expect(fetchMock.mock.calls[0][1]).not.toMatchObject({ method: 'POST' })
  })

  it('404 vira PedidoNaoEncontradoError; 409 vira SinalRecusadoError', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValueOnce(resposta(404, { codigo: 'PEDIDO_NAO_ENCONTRADO' }))
    await expect(consultarSinal('x')).rejects.toBeInstanceOf(PedidoNaoEncontradoError)

    vi.spyOn(global, 'fetch').mockResolvedValueOnce(resposta(409, { error: 'x', codigo: 'SINAL_INDISPONIVEL' }))
    const erro = await gerarCobrancaSinal('p1').catch((e) => e)
    expect(erro).toBeInstanceOf(SinalRecusadoError)
    expect(erro.codigo).toBe('SINAL_INDISPONIVEL')
    expect(erro.message).toContain('Não é possível pagar o sinal')
  })
})
