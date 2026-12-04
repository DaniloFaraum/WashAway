import 'dotenv/config'
import { createApp } from './app.js'
import { garantirConfiguracaoDoToken } from './auth/token.js'
import { semCredenciaisMercadoPago, usarStubMercadoPago } from './modules/sinal/mercadopago.config.js'

// Sem JWT_SECRET o servidor não sobe (o token de acesso depende dele).
garantirConfiguracaoDoToken()

const PORT = Number(process.env.PORT ?? 4000)

createApp().listen(PORT, () => {
  console.log(`backend rodando em http://localhost:${PORT}`)
  if (semCredenciaisMercadoPago()) {
    console.warn(
      usarStubMercadoPago()
        ? 'MERCADOPAGO_ACCESS_TOKEN ausente: o sinal usa o checkout sandbox local (ilustrativo, sem Mercado Pago).'
        : 'MERCADOPAGO_ACCESS_TOKEN ausente em produção: o pagamento do sinal responde 503.',
    )
  }
})
