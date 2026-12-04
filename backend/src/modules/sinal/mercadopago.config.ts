export const TOKEN_SANDBOX_LOCAL = 'TEST-local'

export function accessTokenMercadoPago(): string {
  return (process.env.MERCADOPAGO_ACCESS_TOKEN ?? '').trim()
}

export function webhookSecretMercadoPago(): string {
  return process.env.MERCADOPAGO_WEBHOOK_SECRET ?? ''
}

export function sandboxMercadoPago(): boolean {
  return process.env.MERCADOPAGO_SANDBOX !== 'false'
}

export function apiBaseMercadoPago(): string {
  return (process.env.MERCADOPAGO_API_BASE ?? 'https://api.mercadopago.com').replace(/\/$/, '')
}

export function semCredenciaisMercadoPago(): boolean {
  return accessTokenMercadoPago() === ''
}

export function usarStubMercadoPago(): boolean {
  if (accessTokenMercadoPago() === TOKEN_SANDBOX_LOCAL) return true
  return semCredenciaisMercadoPago() && process.env.NODE_ENV !== 'production'
}

export function urlNotificacaoMercadoPago(): string {
  const base = (process.env.PUBLIC_API_BASE_URL ?? 'http://localhost:4000').replace(/\/$/, '')
  return `${base}/webhooks/mercadopago`
}
