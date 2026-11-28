import { createHmac, timingSafeEqual } from 'node:crypto'

export function assinarWebhookMercadoPago(secret: string, dataId: string, requestId: string, ts: string): string {
  const manifesto = `id:${dataId};request-id:${requestId};ts:${ts};`
  const hash = createHmac('sha256', secret).update(manifesto).digest('hex')
  return `ts=${ts},v1=${hash}`
}

function hashesIguais(esperadoHex: string, recebidoHex: string): boolean {
  const esperado = Buffer.from(esperadoHex, 'utf8')
  const recebido = Buffer.from(recebidoHex, 'utf8')
  if (esperado.length !== recebido.length) return false
  return timingSafeEqual(esperado, recebido)
}

export function verificarAssinaturaWebhookMercadoPago(
  secret: string,
  dataId: string,
  requestId: string,
  signatureHeader: string,
): boolean {
  if (!secret || !dataId || !requestId || !signatureHeader) return false
  const v1s: string[] = []
  let ts = ''
  for (const parte of signatureHeader.split(',')) {
    const indice = parte.trim().indexOf('=')
    if (indice < 0) continue
    const chave = parte.trim().slice(0, indice)
    const valor = parte.trim().slice(indice + 1)
    if (chave === 'ts') ts = valor
    if (chave === 'v1') v1s.push(valor)
  }
  if (!ts || v1s.length === 0) return false
  const esperado = createHmac('sha256', secret)
    .update(`id:${dataId};request-id:${requestId};ts:${ts};`)
    .digest('hex')
  return v1s.some((v1) => hashesIguais(esperado, v1))
}
