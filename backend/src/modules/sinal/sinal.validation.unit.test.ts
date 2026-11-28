import { describe, expect, it } from 'vitest'
import { assinarWebhookMercadoPago, verificarAssinaturaWebhookMercadoPago } from './mercadopago.assinatura.js'
import { calcularValorSinal, paraSinalPublico, PERCENTUAL_SINAL } from './sinal.validation.js'

describe('calcularValorSinal', () => {
  it('é 20% do total, arredondado em centavos', () => {
    expect(PERCENTUAL_SINAL).toBe(20)
    expect(calcularValorSinal(100)).toBe(20)
    expect(calcularValorSinal(110.5)).toBe(22.1)
    expect(calcularValorSinal(0)).toBe(0)
  })
})

describe('paraSinalPublico', () => {
  it('sem pagamento: nao_gerado com valor calculado', () => {
    expect(paraSinalPublico('p1', 200, null)).toMatchObject({
      pedidoId: 'p1',
      valor: 40,
      status: 'nao_gerado',
      metodo: null,
      transacaoId: null,
      checkoutUrl: null,
    })
  })

  it('com pagamento: devolve checkout autenticado do provedor', () => {
    expect(
      paraSinalPublico('p1', 200, {
        valor: 40,
        status: 'pendente',
        metodo: 'checkout_pro',
        transacaoId: 'pref-1',
        preferenceId: 'pref-1',
        checkoutUrl: 'https://sandbox.mercadopago.com/checkout/v1/redirect?pref_id=pref-1',
        copiaECola: null,
        pagoEm: null,
      }),
    ).toMatchObject({
      status: 'pendente',
      metodo: 'checkout_pro',
      transacaoId: 'pref-1',
      checkoutUrl: 'https://sandbox.mercadopago.com/checkout/v1/redirect?pref_id=pref-1',
    })
  })
})

describe('assinatura do webhook Mercado Pago', () => {
  it('aceita manifesto válido e recusa adulteração', () => {
    const secret = 'segredo-webhook'
    const header = assinarWebhookMercadoPago(secret, 'pay-1', 'req-1', '1700000000')
    expect(verificarAssinaturaWebhookMercadoPago(secret, 'pay-1', 'req-1', header)).toBe(true)
    expect(verificarAssinaturaWebhookMercadoPago(secret, 'pay-2', 'req-1', header)).toBe(false)
    expect(verificarAssinaturaWebhookMercadoPago('outro', 'pay-1', 'req-1', header)).toBe(false)
    expect(verificarAssinaturaWebhookMercadoPago(secret, 'pay-1', 'req-1', `${header},v1=deadbeef`)).toBe(true)
  })
})
