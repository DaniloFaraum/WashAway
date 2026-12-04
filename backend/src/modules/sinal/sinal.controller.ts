import type { Request, Response } from 'express'
import { webhookSecretMercadoPago, usarStubMercadoPago } from './mercadopago.config.js'
import { verificarAssinaturaWebhookMercadoPago } from './mercadopago.assinatura.js'
import { FalhaProvedor } from './mercadopago.provedor.js'
import { consultarSinal, gerarCobranca, processarNotificacaoPagamento } from './sinal.service.js'
import { erroSinal, type ErroSinal } from './sinal.validation.js'

function responderErro(res: Response, { status, error, codigo }: ErroSinal) {
  res.status(status).json({ error, codigo })
}

export async function consultar(req: Request, res: Response) {
  const resultado = await consultarSinal(req.auth!.id, req.params.id)
  if (!resultado.ok) {
    responderErro(res, resultado.erro)
    return
  }
  res.json(resultado.sinal)
}

export async function gerar(req: Request, res: Response) {
  const resultado = await gerarCobranca(req.auth!.id, req.params.id)
  if (!resultado.ok) {
    responderErro(res, resultado.erro)
    return
  }
  res.status(resultado.criado ? 201 : 200).json(resultado.sinal)
}

function idDoPagamento(req: Request): string {
  const daQuery = req.query['data.id'] ?? req.query.id
  if (daQuery !== undefined && daQuery !== '') return String(daQuery)
  const corpo = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {}
  const data = corpo.data && typeof corpo.data === 'object' ? (corpo.data as Record<string, unknown>) : {}
  return data.id !== undefined && data.id !== '' ? String(data.id) : ''
}

function tipoDaNotificacao(req: Request): string {
  const corpo = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {}
  return String(corpo.type ?? req.query.topic ?? 'payment')
}

export async function receberWebhook(req: Request, res: Response) {
  const secret = webhookSecretMercadoPago()
  const paymentId = idDoPagamento(req)
  const requestId = String(req.header('x-request-id') ?? '')
  const signature = String(req.header('x-signature') ?? '')
  if (!secret || !verificarAssinaturaWebhookMercadoPago(secret, paymentId, requestId, signature)) {
    responderErro(res, erroSinal('WEBHOOK_INVALIDO', 'Assinatura do webhook inválida.', 401))
    return
  }
  if (tipoDaNotificacao(req) !== 'payment') {
    res.status(200).json({ ok: true })
    return
  }
  if (!paymentId) {
    responderErro(res, erroSinal('DADOS_INVALIDOS', 'Notificação sem id de pagamento.'))
    return
  }
  try {
    await processarNotificacaoPagamento(paymentId)
  } catch (error) {
    if (!(error instanceof FalhaProvedor)) throw error
  }
  res.status(200).json({ ok: true })
}

export async function sandboxCheckout(req: Request, res: Response) {
  if (!usarStubMercadoPago()) {
    res.status(404).json({ error: 'Não encontrado' })
    return
  }
  const preferenceId = String(req.query.preferenceId ?? (req.body as { preferenceId?: string } | undefined)?.preferenceId ?? '')
  if (!preferenceId) {
    res.status(400).send('preferenceId ausente')
    return
  }
  if (req.method === 'POST') {
    await processarNotificacaoPagamento(`pay-${preferenceId}`)
    res.status(200).type('html').send(
      '<!doctype html><html lang="pt-BR"><body><p>Pagamento sandbox confirmado. Volte ao aplicativo; o status atualiza pela consulta ao backend.</p></body></html>',
    )
    return
  }
  res.status(200).type('html').send(`<!doctype html>
<html lang="pt-BR">
  <head><meta charset="utf-8"><title>Checkout sandbox WashAway</title></head>
  <body>
    <h1>Mercado Pago sandbox (local)</h1>
    <p>Ambiente de teste (TEST-local). Nenhum dado de cartão é coletado pelo app.</p>
    <form method="post">
      <input type="hidden" name="preferenceId" value="${preferenceId.replace(/"/g, '')}" />
      <button type="submit">Pagar sinal no sandbox</button>
    </form>
  </body>
</html>`)
}
