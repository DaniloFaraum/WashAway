export function accessTokenMercadoPago(): string {
  return process.env.MERCADOPAGO_ACCESS_TOKEN ?? ''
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

export function usarStubMercadoPago(): boolean {
  return accessTokenMercadoPago() === 'TEST-local'
}

export function urlNotificacaoMercadoPago(): string {
  const base = (process.env.PUBLIC_API_BASE_URL ?? 'http://localhost:4000').replace(/\/$/, '')
  return `${base}/webhooks/mercadopago`
}
