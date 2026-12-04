import type { Request, Response } from 'express'
import { webhookSecretMercadoPago, usarStubMercadoPago } from './mercadopago.config.js'
import { verificarAssinaturaWebhookMercadoPago } from './mercadopago.assinatura.js'
import { FalhaProvedor } from './mercadopago.provedor.js'
import { buscarCobrancaPorPreferencia, consultarSinal, gerarCobranca, processarNotificacaoPagamento } from './sinal.service.js'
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

function escaparHtml(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

function paginaSandbox(titulo: string, corpo: string): string {
  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Checkout sandbox WashAway</title>
    <style>
      body { margin: 0; padding: 24px; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; background: #eaf5ff; color: #111; }
      main { max-width: 420px; margin: 0 auto; background: #fff; border-radius: 16px; padding: 24px; border: 1px solid #dbe4ee; }
      h1 { font-size: 20px; margin: 0 0 8px; }
      p { color: #556; line-height: 1.5; margin: 8px 0; }
      .valor { font-size: 32px; font-weight: 700; color: #111; margin: 16px 0; }
      button { width: 100%; padding: 16px; border: 0; border-radius: 12px; background: #1877d9; color: #fff; font-size: 17px; font-weight: 700; }
      .ok { color: #1a8a4a; font-weight: 700; }
    </style>
  </head>
  <body><main><h1>${titulo}</h1>${corpo}</main></body>
</html>`
}

export async function sandboxCheckout(req: Request, res: Response) {
  if (!usarStubMercadoPago()) {
    res.status(404).json({ error: 'Não encontrado' })
    return
  }
  const preferenceId = String(req.query.preferenceId ?? (req.body as { preferenceId?: string } | undefined)?.preferenceId ?? '')
  const cobranca = preferenceId ? await buscarCobrancaPorPreferencia(preferenceId) : null
  const naoEncontrada = () =>
    res
      .status(404)
      .type('html')
      .send(paginaSandbox('Cobrança não encontrada', '<p>Volte ao aplicativo e gere uma nova cobrança do sinal.</p>'))
  if (!cobranca) {
    naoEncontrada()
    return
  }
  const valor = cobranca.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  if (req.method === 'POST' || cobranca.status === 'aprovado') {
    if (cobranca.status !== 'aprovado') {
      try {
        await processarNotificacaoPagamento(`pay-${preferenceId}`)
      } catch (error) {
        if (!(error instanceof FalhaProvedor)) throw error
        naoEncontrada()
        return
      }
    }
    res
      .status(200)
      .type('html')
      .send(
        paginaSandbox(
          'Pagamento confirmado',
          `<p class="valor">${valor}</p><p class="ok">Sinal pago no sandbox.</p><p>Volte ao aplicativo: o status do pedido atualiza sozinho.</p>`,
        ),
      )
    return
  }
  res
    .status(200)
    .type('html')
    .send(
      paginaSandbox(
        'Mercado Pago sandbox (local)',
        `<p>Sinal WashAway (20% do pedido)</p>
        <p class="valor">${valor}</p>
        <p>Ambiente de teste: nenhum dado de cartão é coletado e nenhuma cobrança real é feita.</p>
        <form method="post">
          <input type="hidden" name="preferenceId" value="${escaparHtml(preferenceId)}" />
          <button type="submit">Pagar sinal no sandbox</button>
        </form>`,
      ),
    )
}
