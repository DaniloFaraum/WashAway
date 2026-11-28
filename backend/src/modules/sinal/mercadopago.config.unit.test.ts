import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  accessTokenMercadoPago,
  apiBaseMercadoPago,
  sandboxMercadoPago,
  urlNotificacaoMercadoPago,
  usarStubMercadoPago,
  webhookSecretMercadoPago,
} from './mercadopago.config.js'

afterEach(() => vi.unstubAllEnvs())

describe('config do Mercado Pago', () => {
  it('lê token e segredo do ambiente; vazio quando ausentes', () => {
    vi.stubEnv('MERCADOPAGO_ACCESS_TOKEN', '')
    vi.stubEnv('MERCADOPAGO_WEBHOOK_SECRET', '')
    expect(accessTokenMercadoPago()).toBe('')
    expect(webhookSecretMercadoPago()).toBe('')
    vi.stubEnv('MERCADOPAGO_ACCESS_TOKEN', 'APP_USR-1')
    vi.stubEnv('MERCADOPAGO_WEBHOOK_SECRET', 's3gredo')
    expect(accessTokenMercadoPago()).toBe('APP_USR-1')
    expect(webhookSecretMercadoPago()).toBe('s3gredo')
  })

  it('só o token TEST-local liga o stub local', () => {
    vi.stubEnv('MERCADOPAGO_ACCESS_TOKEN', 'TEST-local')
    expect(usarStubMercadoPago()).toBe(true)
    vi.stubEnv('MERCADOPAGO_ACCESS_TOKEN', 'TEST-123')
    expect(usarStubMercadoPago()).toBe(false)
  })

  it('sandbox é o padrão; só "false" desliga', () => {
    vi.stubEnv('MERCADOPAGO_SANDBOX', '')
    expect(sandboxMercadoPago()).toBe(true)
    vi.stubEnv('MERCADOPAGO_SANDBOX', 'true')
    expect(sandboxMercadoPago()).toBe(true)
    vi.stubEnv('MERCADOPAGO_SANDBOX', 'false')
    expect(sandboxMercadoPago()).toBe(false)
  })

  it('a base da API tem padrão e perde a barra final', () => {
    vi.stubEnv('MERCADOPAGO_API_BASE', undefined)
    expect(apiBaseMercadoPago()).toBe('https://api.mercadopago.com')
    vi.stubEnv('MERCADOPAGO_API_BASE', 'http://localhost:9999/')
    expect(apiBaseMercadoPago()).toBe('http://localhost:9999')
  })

  it('a URL de notificação usa PUBLIC_API_BASE_URL (sem barra final) ou localhost', () => {
    vi.stubEnv('PUBLIC_API_BASE_URL', undefined)
    expect(urlNotificacaoMercadoPago()).toBe('http://localhost:4000/webhooks/mercadopago')
    vi.stubEnv('PUBLIC_API_BASE_URL', 'https://api.exemplo.com/')
    expect(urlNotificacaoMercadoPago()).toBe('https://api.exemplo.com/webhooks/mercadopago')
  })
})
