import { assinarWebhookMercadoPago } from '../../modules/sinal/mercadopago.assinatura.js'
import { webhookSecretMercadoPago } from '../../modules/sinal/mercadopago.config.js'

export function headersWebhookSinal(paymentId: string) {
  const ts = '1700000000'
  const requestId = 'req-teste-i12'
  return {
    'x-signature': assinarWebhookMercadoPago(webhookSecretMercadoPago(), paymentId, requestId, ts),
    'x-request-id': requestId,
  }
}
