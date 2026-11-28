import { describe, expect, it } from 'vitest'
import { assinarWebhookMercadoPago, verificarAssinaturaWebhookMercadoPago } from './mercadopago.assinatura.js'

const SEGREDO = 'segredo-webhook-teste-com-32-chars'

describe('assinatura do webhook do Mercado Pago', () => {
  const header = assinarWebhookMercadoPago(SEGREDO, 'pay-1', 'req-1', '1700000000')

  it('gera o header no formato ts=...,v1=<hex sha256>', () => {
    expect(header).toMatch(/^ts=1700000000,v1=[0-9a-f]{64}$/)
  })

  it('aceita a assinatura que ela mesma gerou', () => {
    expect(verificarAssinaturaWebhookMercadoPago(SEGREDO, 'pay-1', 'req-1', header)).toBe(true)
  })

  it('recusa segredo, id do pagamento ou request-id diferentes', () => {
    expect(verificarAssinaturaWebhookMercadoPago('outro-segredo', 'pay-1', 'req-1', header)).toBe(false)
    expect(verificarAssinaturaWebhookMercadoPago(SEGREDO, 'pay-2', 'req-1', header)).toBe(false)
    expect(verificarAssinaturaWebhookMercadoPago(SEGREDO, 'pay-1', 'req-2', header)).toBe(false)
  })

  it('recusa ts adulterado (o ts entra no manifesto assinado)', () => {
    const adulterado = header.replace('ts=1700000000', 'ts=1700000001')
    expect(verificarAssinaturaWebhookMercadoPago(SEGREDO, 'pay-1', 'req-1', adulterado)).toBe(false)
  })

  it('recusa entradas vazias ou header malformado', () => {
    expect(verificarAssinaturaWebhookMercadoPago('', 'pay-1', 'req-1', header)).toBe(false)
    expect(verificarAssinaturaWebhookMercadoPago(SEGREDO, '', 'req-1', header)).toBe(false)
    expect(verificarAssinaturaWebhookMercadoPago(SEGREDO, 'pay-1', '', header)).toBe(false)
    expect(verificarAssinaturaWebhookMercadoPago(SEGREDO, 'pay-1', 'req-1', '')).toBe(false)
    expect(verificarAssinaturaWebhookMercadoPago(SEGREDO, 'pay-1', 'req-1', 'lixo')).toBe(false)
    expect(verificarAssinaturaWebhookMercadoPago(SEGREDO, 'pay-1', 'req-1', 'ts=1700000000')).toBe(false)
    expect(verificarAssinaturaWebhookMercadoPago(SEGREDO, 'pay-1', 'req-1', 'v1=abc')).toBe(false)
  })

  it('recusa v1 de tamanho diferente sem lançar erro', () => {
    expect(verificarAssinaturaWebhookMercadoPago(SEGREDO, 'pay-1', 'req-1', 'ts=1700000000,v1=abc')).toBe(false)
  })

  it('aceita se algum dos v1 enviados for válido', () => {
    const v1 = header.split('v1=')[1]
    expect(verificarAssinaturaWebhookMercadoPago(SEGREDO, 'pay-1', 'req-1', `ts=1700000000,v1=${'0'.repeat(64)},v1=${v1}`)).toBe(true)
  })
})
