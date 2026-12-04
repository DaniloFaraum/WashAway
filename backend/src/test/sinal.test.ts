import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import { createApp } from '../app.js'
import { prisma } from '../config/prisma.js'
import { limparStubMercadoPago } from '../modules/sinal/mercadopago.provedor.js'
import { comToken, tokenDeCliente, tokenDeLavaRapido } from './helpers/auth.js'
import {
  criarClienteTeste,
  criarItemServicoTeste,
  criarLavaRapidoTeste,
  criarPedidoTeste,
  criarServicoTeste,
  criarVeiculoTeste,
} from './helpers/factories.js'
import { JPEG_1X1 } from './helpers/imagens.js'
import { limparDadosDeTeste, registrarParaLimpeza } from './helpers/limpeza.js'
import { headersWebhookSinal } from './helpers/webhookSinal.js'

const app = createApp()

function daquiA(dias: number) {
  return new Date(Date.now() + dias * 24 * 60 * 60 * 1000).toISOString()
}

async function confirmarWebhook(preferenceId: string) {
  const paymentId = `pay-${preferenceId}`
  return supertest(app)
    .post('/webhooks/mercadopago')
    .set(headersWebhookSinal(paymentId))
    .send({ type: 'payment', data: { id: paymentId } })
}

describe('pagamento do sinal (I12)', () => {
  let tokenCliente: string
  let tokenOutro: string
  let tokenEmpresa: string
  let clienteId: string
  let veiculoId: string
  let lavaRapidoId: string
  let servicoId: string
  let pedidoId: string
  let pedidoRecusadoId: string
  let pedidoDoOutroId: string

  beforeAll(async () => {
    const lavaRapido = await criarLavaRapidoTeste()
    lavaRapidoId = lavaRapido.id
    tokenEmpresa = tokenDeLavaRapido(lavaRapido)
    const item = await criarItemServicoTeste()
    servicoId = (await criarServicoTeste(lavaRapidoId, { itemIds: [item.id], preco: 110.5 })).id

    const cliente = await criarClienteTeste()
    clienteId = cliente.id
    tokenCliente = tokenDeCliente(cliente)
    veiculoId = (await criarVeiculoTeste(clienteId)).id

    const outro = await criarClienteTeste()
    tokenOutro = tokenDeCliente(outro)
    const veiculoDoOutro = await criarVeiculoTeste(outro.id)

    pedidoId = (await criarPedidoTeste(lavaRapidoId, { clienteId, veiculoId, precoTotal: 110.5 })).id
    pedidoRecusadoId = (await criarPedidoTeste(lavaRapidoId, { clienteId, veiculoId, status: 'recusado' })).id
    pedidoDoOutroId = (await criarPedidoTeste(lavaRapidoId, { clienteId: outro.id, veiculoId: veiculoDoOutro.id })).id
  })

  afterAll(async () => {
    await limparDadosDeTeste()
    await prisma.$disconnect()
  })

  const rota = (id: string) => `/clientes/me/pedidos/${id}/sinal`

  it('GET sem cobrança: nao_gerado com 20% do total', async () => {
    const response = await comToken(supertest(app).get(rota(pedidoId)), tokenCliente)
    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({
      pedidoId,
      valor: 22.1,
      percentual: 20,
      status: 'nao_gerado',
      metodo: null,
      transacaoId: null,
      checkoutUrl: null,
      pagoEm: null,
    })
  })

  it('GET do pedido do cliente inclui sinal; GET do painel também', async () => {
    const meu = await comToken(supertest(app).get(`/clientes/me/pedidos/${pedidoId}`), tokenCliente)
    expect(meu.body.sinal).toMatchObject({ status: 'nao_gerado', valor: 22.1 })
    expect(meu.body.fotos).toEqual([])

    const painel = await comToken(supertest(app).get('/pedidos'), tokenEmpresa)
    expect(painel.body.find((item: { id: string }) => item.id === pedidoId).sinal).toMatchObject({
      status: 'nao_gerado',
      valor: 22.1,
    })
  })

  it('POST gera Checkout Pro; segundo POST é idempotente', async () => {
    const gerado = await comToken(supertest(app).post(rota(pedidoId)), tokenCliente)
    expect(gerado.status).toBe(201)
    expect(gerado.body).toMatchObject({
      pedidoId,
      valor: 22.1,
      percentual: 20,
      status: 'pendente',
      metodo: 'checkout_pro',
    })
    expect(gerado.body.preferenceId).toEqual(expect.any(String))
    expect(gerado.body.checkoutUrl).toContain('/webhooks/mercadopago/sandbox-checkout')
    registrarParaLimpeza('pagamentoSinal', (await prisma.pagamentoSinal.findUniqueOrThrow({ where: { pedidoId } })).id)

    const deNovo = await comToken(supertest(app).post(rota(pedidoId)), tokenCliente)
    expect(deNovo.status).toBe(200)
    expect(deNovo.body.transacaoId).toBe(gerado.body.transacaoId)
  })

  it('POST /sinal/pagar não existe; só o webhook confirma', async () => {
    expect((await comToken(supertest(app).post(`${rota(pedidoId)}/pagar`), tokenCliente).send({ resultado: 'aprovado' })).status).toBe(
      404,
    )
  })

  it('webhook sem assinatura: 401; com assinatura promove o pedido a pendente no painel', async () => {
    const criado = await comToken(supertest(app).post('/pedidos'), tokenCliente).send({
      lavaRapidoId,
      veiculoId,
      servicoIds: [servicoId],
      horario: daquiA(4),
    })
    expect(criado.status).toBe(201)
    expect(criado.body.status).toBe('aguardando_pagamento')
    registrarParaLimpeza('pedido', criado.body.id)

    const antes = await comToken(supertest(app).get('/pedidos'), tokenEmpresa)
    expect(antes.body.find((item: { id: string }) => item.id === criado.body.id)).toBeUndefined()

    const cobranca = await comToken(supertest(app).post(rota(criado.body.id)), tokenCliente)
    expect(cobranca.status).toBe(201)
    registrarParaLimpeza('pagamentoSinal', (await prisma.pagamentoSinal.findUniqueOrThrow({ where: { pedidoId: criado.body.id } })).id)

    expect((await supertest(app).post('/webhooks/mercadopago').send({ type: 'payment', data: { id: 'pay-x' } })).status).toBe(401)

    const webhook = await confirmarWebhook(cobranca.body.preferenceId)
    expect(webhook.status).toBe(200)

    const pedido = await prisma.pedido.findUniqueOrThrow({ where: { id: criado.body.id }, include: { pagamentoSinal: true } })
    expect(pedido.status).toBe('pendente')
    expect(pedido.pagamentoSinal?.status).toBe('aprovado')

    const painel = await comToken(supertest(app).get('/pedidos'), tokenEmpresa)
    expect(painel.body.find((item: { id: string }) => item.id === criado.body.id)).toMatchObject({ status: 'pendente' })
  })

  it('recusa estorna o sinal no provedor', async () => {
    const criado = await comToken(supertest(app).post('/pedidos'), tokenCliente).send({
      lavaRapidoId,
      veiculoId,
      servicoIds: [servicoId],
      horario: daquiA(5),
    })
    registrarParaLimpeza('pedido', criado.body.id)
    const cobranca = await comToken(supertest(app).post(rota(criado.body.id)), tokenCliente)
    registrarParaLimpeza('pagamentoSinal', (await prisma.pagamentoSinal.findUniqueOrThrow({ where: { pedidoId: criado.body.id } })).id)
    expect((await confirmarWebhook(cobranca.body.preferenceId)).status).toBe(200)

    const recusa = await comToken(supertest(app).patch(`/pedidos/${criado.body.id}`), tokenEmpresa).send({
      status: 'recusado',
      motivo: 'Agenda cheia',
    })
    expect(recusa.status).toBe(200)
    expect(recusa.body.status).toBe('recusado')
    expect(recusa.body.sinal.status).toBe('estornado')
    expect(recusa.body.sinal.estornadoEm).toEqual(expect.any(String))
  })

  it('PATCH aceito → em_andamento só depois do sinal aprovado', async () => {
    const pedido = await criarPedidoTeste(lavaRapidoId, { clienteId, veiculoId, status: 'aceito', precoTotal: 80 })
    const recusa = await comToken(supertest(app).patch(`/pedidos/${pedido.id}`), tokenEmpresa).send({ status: 'em_andamento' })
    expect(recusa.status).toBe(409)
    expect(recusa.body.codigo).toBe('SINAL_PENDENTE')

    const gerado = await comToken(supertest(app).post(rota(pedido.id)), tokenCliente)
    expect(gerado.status).toBe(201)
    registrarParaLimpeza('pagamentoSinal', (await prisma.pagamentoSinal.findUniqueOrThrow({ where: { pedidoId: pedido.id } })).id)

    const ainda = await comToken(supertest(app).patch(`/pedidos/${pedido.id}`), tokenEmpresa).send({ status: 'em_andamento' })
    expect(ainda.status).toBe(409)

    expect((await confirmarWebhook(gerado.body.preferenceId)).status).toBe(200)
    const inicia = await comToken(supertest(app).patch(`/pedidos/${pedido.id}`), tokenEmpresa).send({ status: 'em_andamento' })
    expect(inicia.status).toBe(200)
    expect(inicia.body.status).toBe('em_andamento')
    expect(inicia.body.sinal.status).toBe('aprovado')
  })

  it('convive com as fotos do I11: pedido com fotoIds gera sinal e devolve os dois', async () => {
    const foto = await comToken(supertest(app).post('/clientes/me/fotos'), tokenCliente).attach('foto', JPEG_1X1, {
      filename: 'carro.jpg',
      contentType: 'image/jpeg',
    })
    expect(foto.status).toBe(201)
    registrarParaLimpeza('fotoPedido', foto.body.id)

    const pedido = await comToken(supertest(app).post('/pedidos'), tokenCliente).send({
      lavaRapidoId,
      veiculoId,
      servicoIds: [servicoId],
      horario: daquiA(2),
      fotoIds: [foto.body.id],
    })
    expect(pedido.status).toBe(201)
    expect(pedido.body.status).toBe('aguardando_pagamento')
    expect(pedido.body.fotos).toHaveLength(1)
    expect(pedido.body.sinal.status).toBe('nao_gerado')
    registrarParaLimpeza('pedido', pedido.body.id)

    const gerado = await comToken(supertest(app).post(rota(pedido.body.id)), tokenCliente)
    expect(gerado.status).toBe(201)
    expect(gerado.body.valor).toBe(22.1)
    registrarParaLimpeza('pagamentoSinal', (await prisma.pagamentoSinal.findUniqueOrThrow({ where: { pedidoId: pedido.body.id } })).id)

    const detalhe = await comToken(supertest(app).get(`/clientes/me/pedidos/${pedido.body.id}`), tokenCliente)
    expect(detalhe.body.fotos).toHaveLength(1)
    expect(detalhe.body.sinal.status).toBe('pendente')
    expect(detalhe.body.sinal.checkoutUrl).toBeTruthy()

    expect((await confirmarWebhook(gerado.body.preferenceId)).status).toBe(200)
    const painel = await comToken(supertest(app).get('/pedidos'), tokenEmpresa)
    expect(painel.body.find((item: { id: string }) => item.id === pedido.body.id)).toMatchObject({
      status: 'pendente',
      fotos: expect.any(Array),
    })
    expect(painel.body.find((item: { id: string }) => item.id === pedido.body.id).fotos).toHaveLength(1)
  })

  it('pedido recusado, de outro cliente e sem token', async () => {
    expect((await comToken(supertest(app).post(rota(pedidoRecusadoId)), tokenCliente)).body.codigo).toBe('SINAL_INDISPONIVEL')
    expect((await comToken(supertest(app).get(rota(pedidoDoOutroId)), tokenCliente)).status).toBe(404)
    expect((await comToken(supertest(app).post(rota(pedidoDoOutroId)), tokenCliente)).status).toBe(404)
    expect((await supertest(app).get(rota(pedidoId))).status).toBe(401)
    expect((await comToken(supertest(app).post(rota(pedidoId)), tokenEmpresa)).status).toBe(403)
  })

  describe('sem credenciais do Mercado Pago', () => {
    const tokenAntes = process.env.MERCADOPAGO_ACCESS_TOKEN
    const ambienteAntes = process.env.NODE_ENV

    afterEach(() => {
      process.env.MERCADOPAGO_ACCESS_TOKEN = tokenAntes
      process.env.NODE_ENV = ambienteAntes
    })

    it('fora de produção usa o checkout sandbox local e o pagamento confirma o pedido', async () => {
      process.env.MERCADOPAGO_ACCESS_TOKEN = ''
      const pedido = await criarPedidoTeste(lavaRapidoId, { clienteId, veiculoId, status: 'aguardando_pagamento', precoTotal: 40 })

      const gerado = await comToken(supertest(app).post(rota(pedido.id)), tokenCliente)
      expect(gerado.status).toBe(201)
      expect(gerado.body).toMatchObject({ valor: 8, status: 'pendente', metodo: 'checkout_pro' })
      expect(gerado.body.checkoutUrl).toContain('/webhooks/mercadopago/sandbox-checkout')
      registrarParaLimpeza('pagamentoSinal', (await prisma.pagamentoSinal.findUniqueOrThrow({ where: { pedidoId: pedido.id } })).id)

      const pagina = await supertest(app).get('/webhooks/mercadopago/sandbox-checkout').query({ preferenceId: gerado.body.preferenceId })
      expect(pagina.status).toBe(200)

      const pago = await supertest(app)
        .post('/webhooks/mercadopago/sandbox-checkout')
        .type('form')
        .send({ preferenceId: gerado.body.preferenceId })
      expect(pago.status).toBe(200)

      const depois = await prisma.pedido.findUniqueOrThrow({ where: { id: pedido.id }, include: { pagamentoSinal: true } })
      expect(depois.status).toBe('pendente')
      expect(depois.pagamentoSinal?.status).toBe('aprovado')
    })

    it('em produção responde 503 PROVEDOR_INDISPONIVEL', async () => {
      process.env.MERCADOPAGO_ACCESS_TOKEN = ''
      process.env.NODE_ENV = 'production'
      const pedido = await criarPedidoTeste(lavaRapidoId, { clienteId, veiculoId, status: 'aguardando_pagamento', precoTotal: 40 })

      const gerado = await comToken(supertest(app).post(rota(pedido.id)), tokenCliente)
      expect(gerado.status).toBe(503)
      expect(gerado.body.codigo).toBe('PROVEDOR_INDISPONIVEL')
      expect(await prisma.pagamentoSinal.findUnique({ where: { pedidoId: pedido.id } })).toBeNull()
    })
  })

  it('checkout sandbox local continua pagável depois de o backend reiniciar', async () => {
    const pedido = await criarPedidoTeste(lavaRapidoId, { clienteId, veiculoId, status: 'aguardando_pagamento', precoTotal: 40 })
    const gerado = await comToken(supertest(app).post(rota(pedido.id)), tokenCliente)
    expect(gerado.status).toBe(201)
    registrarParaLimpeza('pagamentoSinal', (await prisma.pagamentoSinal.findUniqueOrThrow({ where: { pedidoId: pedido.id } })).id)

    limparStubMercadoPago()

    const pago = await supertest(app)
      .post('/webhooks/mercadopago/sandbox-checkout')
      .type('form')
      .send({ preferenceId: gerado.body.preferenceId })
    expect(pago.status).toBe(200)
    expect((await prisma.pedido.findUniqueOrThrow({ where: { id: pedido.id } })).status).toBe('pendente')
  })

  it('total zero: gera já aprovado e aparece no painel', async () => {
    const pedido = await criarPedidoTeste(lavaRapidoId, { clienteId, veiculoId, status: 'aguardando_pagamento', precoTotal: 0 })
    const gerado = await comToken(supertest(app).post(rota(pedido.id)), tokenCliente)
    expect(gerado.status).toBe(201)
    expect(gerado.body).toMatchObject({ valor: 0, status: 'aprovado' })
    expect(gerado.body.pagoEm).toEqual(expect.any(String))
    registrarParaLimpeza('pagamentoSinal', (await prisma.pagamentoSinal.findUniqueOrThrow({ where: { pedidoId: pedido.id } })).id)
    expect((await prisma.pedido.findUniqueOrThrow({ where: { id: pedido.id } })).status).toBe('pendente')
  })
})
