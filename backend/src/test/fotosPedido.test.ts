import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import { createApp } from '../app.js'
import { prisma } from '../config/prisma.js'
import { MAX_BYTES_FOTO, MAX_FOTOS_POR_PEDIDO } from '../modules/fotos/fotos.validation.js'
import { comToken, tokenDeCliente, tokenDeInterno, tokenDeLavaRapido } from './helpers/auth.js'
import {
  criarClienteTeste,
  criarItemServicoTeste,
  criarLavaRapidoTeste,
  criarPedidoTeste,
  criarServicoTeste,
  criarVeiculoTeste,
} from './helpers/factories.js'
import { JPEG_1X1, PNG_1X1, WEBP_1X1 } from './helpers/imagens.js'
import { limparDadosDeTeste, registrarParaLimpeza } from './helpers/limpeza.js'
import { headersWebhookSinal } from './helpers/webhookSinal.js'

const app = createApp()

function daquiA(dias: number) {
  return new Date(Date.now() + dias * 24 * 60 * 60 * 1000).toISOString()
}

function enviarFoto(token: string, buffer: Buffer, nome = 'carro.jpg', tipo = 'image/jpeg') {
  return comToken(supertest(app).post('/clientes/me/fotos'), token).attach('foto', buffer, {
    filename: nome,
    contentType: tipo,
  })
}

describe('fotos do veículo no pedido (I11)', () => {
  let tokenCliente: string
  let tokenOutro: string
  let tokenEmpresa: string
  let clienteId: string
  let veiculoId: string
  let veiculoDoOutroId: string
  let lavaRapidoId: string
  let servicoId: string

  beforeAll(async () => {
    const lavaRapido = await criarLavaRapidoTeste()
    lavaRapidoId = lavaRapido.id
    tokenEmpresa = tokenDeLavaRapido(lavaRapido)
    const item = await criarItemServicoTeste()
    servicoId = (await criarServicoTeste(lavaRapidoId, { itemIds: [item.id] })).id

    const cliente = await criarClienteTeste()
    clienteId = cliente.id
    tokenCliente = tokenDeCliente(cliente)
    veiculoId = (await criarVeiculoTeste(clienteId)).id

    const outro = await criarClienteTeste()
    tokenOutro = tokenDeCliente(outro)
    veiculoDoOutroId = (await criarVeiculoTeste(outro.id)).id
  })

  afterAll(async () => {
    await prisma.pedido.deleteMany({ where: { clienteId } })
    await prisma.fotoPedido.deleteMany({ where: { clienteId } })
    await limparDadosDeTeste()
    await prisma.$disconnect()
  })

  it('POST /clientes/me/fotos envia JPEG e devolve id e url', async () => {
    const response = await enviarFoto(tokenCliente, JPEG_1X1)

    expect(response.status).toBe(201)
    expect(response.body).toMatchObject({
      id: expect.any(String),
      url: expect.stringMatching(/\/fotos\/.+\/arquivo$/),
      pedidoId: null,
    })
    registrarParaLimpeza('fotoPedido', response.body.id)

    const publico = await supertest(app).get(new URL(response.body.url).pathname)
    expect(publico.status).toBe(401)

    const arquivo = await comToken(supertest(app).get(new URL(response.body.url).pathname), tokenCliente)
    expect(arquivo.status).toBe(200)
    expect(arquivo.headers['content-type']).toMatch(/image/)

    const deOutro = await comToken(supertest(app).get(new URL(response.body.url).pathname), tokenOutro)
    expect(deOutro.status).toBe(404)

    const empresaPendente = await comToken(supertest(app).get(new URL(response.body.url).pathname), tokenEmpresa)
    expect(empresaPendente.status).toBe(404)

    const interno = await comToken(supertest(app).get(new URL(response.body.url).pathname), tokenDeInterno(['admin']))
    expect(interno.status).toBe(403)
  })

  it('aceita JPEG pelos bytes mágicos mesmo com nome e MIME de PNG', async () => {
    const response = await enviarFoto(tokenCliente, JPEG_1X1, 'carro.png', 'image/png')
    expect(response.status).toBe(201)
    registrarParaLimpeza('fotoPedido', response.body.id)
  })

  it('POST /clientes/me/fotos aceita PNG', async () => {
    const response = await enviarFoto(tokenCliente, PNG_1X1, 'carro.png', 'image/png')
    expect(response.status).toBe(201)
    expect(response.body.url).toMatch(/\/fotos\/.+\/arquivo$/)
    registrarParaLimpeza('fotoPedido', response.body.id)
  })

  it('POST /clientes/me/fotos recusa WebP', async () => {
    const response = await enviarFoto(tokenCliente, WEBP_1X1, 'carro.webp', 'image/webp')
    expect(response.status).toBe(400)
    expect(response.body).toMatchObject({ codigo: 'FORMATO_INVALIDO' })
  })

  it('recusa formato inválido', async () => {
    const response = await enviarFoto(tokenCliente, Buffer.from('nao-e-foto'), 'nota.txt', 'text/plain')
    expect(response.status).toBe(400)
    expect(response.body).toMatchObject({ codigo: 'FORMATO_INVALIDO' })
  })

  it('recusa conteúdo que não é imagem mesmo com MIME de JPEG', async () => {
    const response = await enviarFoto(tokenCliente, Buffer.from('nao-e-foto'), 'carro.jpg', 'image/jpeg')
    expect(response.status).toBe(400)
    expect(response.body).toMatchObject({ codigo: 'FORMATO_INVALIDO' })
  })

  it('recusa foto maior que 5 MB', async () => {
    const response = await enviarFoto(tokenCliente, Buffer.alloc(MAX_BYTES_FOTO + 1))
    expect(response.status).toBe(400)
    expect(response.body).toMatchObject({ codigo: 'FOTO_GRANDE_DEMAIS' })
  })

  it('GET /clientes/me/fotos lista só as pendentes do cliente', async () => {
    const lista = await comToken(supertest(app).get('/clientes/me/fotos'), tokenCliente)
    expect(lista.status).toBe(200)
    expect(lista.body.length).toBeGreaterThan(0)
    expect(lista.body.every((foto: { pedidoId: string | null }) => foto.pedidoId === null)).toBe(true)

    const doOutro = await comToken(supertest(app).get('/clientes/me/fotos'), tokenOutro)
    expect(doOutro.body).toEqual([])
  })

  it('DELETE /clientes/me/fotos/:id remove a pendente; foto de outro cliente é 404', async () => {
    const criada = await enviarFoto(tokenCliente, JPEG_1X1)
    const deOutro = await comToken(supertest(app).delete(`/clientes/me/fotos/${criada.body.id}`), tokenOutro)
    expect(deOutro.status).toBe(404)

    const ok = await comToken(supertest(app).delete(`/clientes/me/fotos/${criada.body.id}`), tokenCliente)
    expect(ok.status).toBe(204)
  })

  it(`recusa a ${MAX_FOTOS_POR_PEDIDO + 1}ª foto pendente`, async () => {
    const atuais = await comToken(supertest(app).get('/clientes/me/fotos'), tokenCliente)
    const faltam = MAX_FOTOS_POR_PEDIDO - atuais.body.length
    const ids: string[] = []
    for (let i = 0; i < faltam; i += 1) {
      const criada = await enviarFoto(tokenCliente, JPEG_1X1)
      expect(criada.status).toBe(201)
      ids.push(criada.body.id)
      registrarParaLimpeza('fotoPedido', criada.body.id)
    }
    const extra = await enviarFoto(tokenCliente, JPEG_1X1)
    expect(extra.status).toBe(400)
    expect(extra.body).toMatchObject({ codigo: 'LIMITE_FOTOS' })
    for (const id of ids) {
      await comToken(supertest(app).delete(`/clientes/me/fotos/${id}`), tokenCliente)
    }
  })

  it('sem token: 401; token de lava-rápido: 403', async () => {
    expect((await supertest(app).post('/clientes/me/fotos')).status).toBe(401)
    expect((await comToken(supertest(app).get('/clientes/me/fotos'), tokenEmpresa)).status).toBe(403)
  })

  it('POST /pedidos vincula fotoIds ao pedido do veículo', async () => {
    const foto = await enviarFoto(tokenCliente, JPEG_1X1)
    expect(foto.status).toBe(201)

    const pedido = await comToken(supertest(app).post('/pedidos'), tokenCliente).send({
      lavaRapidoId,
      veiculoId,
      servicoIds: [servicoId],
      horario: daquiA(2),
      fotoIds: [foto.body.id],
    })
    expect(pedido.status).toBe(201)
    expect(pedido.body.status).toBe('aguardando_pagamento')
    expect(pedido.body.fotos).toEqual([
      expect.objectContaining({ id: foto.body.id, url: expect.stringMatching(/\/fotos\/.+\/arquivo$/), ordem: 0 }),
    ])
    registrarParaLimpeza('pedido', pedido.body.id)

    const aindaNao = await comToken(supertest(app).get('/pedidos'), tokenEmpresa)
    expect(aindaNao.body.find((item: { id: string }) => item.id === pedido.body.id)).toBeUndefined()

    const cobranca = await comToken(supertest(app).post(`/clientes/me/pedidos/${pedido.body.id}/sinal`), tokenCliente)
    expect(cobranca.status).toBe(201)
    registrarParaLimpeza('pagamentoSinal', (await prisma.pagamentoSinal.findUniqueOrThrow({ where: { pedidoId: pedido.body.id } })).id)
    const paymentId = `pay-${cobranca.body.preferenceId}`
    expect(
      (
        await supertest(app)
          .post('/webhooks/mercadopago')
          .set(headersWebhookSinal(paymentId))
          .send({ type: 'payment', data: { id: paymentId } })
      ).status,
    ).toBe(200)

    const noPainel = await comToken(supertest(app).get('/pedidos'), tokenEmpresa)
    const visto = noPainel.body.find((item: { id: string }) => item.id === pedido.body.id)
    expect(visto.fotos[0].id).toBe(foto.body.id)
    expect(visto.veiculo.id).toBe(veiculoId)

    const doCliente = await comToken(supertest(app).get(`/clientes/me/pedidos/${pedido.body.id}`), tokenCliente)
    expect(doCliente.body.fotos).toHaveLength(1)

    const caminho = new URL(foto.body.url).pathname
    expect((await comToken(supertest(app).get(caminho), tokenEmpresa)).status).toBe(200)
    expect((await comToken(supertest(app).get(caminho), tokenCliente)).status).toBe(200)
    expect((await comToken(supertest(app).get(caminho), tokenOutro)).status).toBe(404)

    const outraEmpresa = await criarLavaRapidoTeste()
    expect((await comToken(supertest(app).get(caminho), tokenDeLavaRapido(outraEmpresa))).status).toBe(404)
  })

  it('POST /pedidos recusa fotoIds de outro cliente', async () => {
    const foto = await enviarFoto(tokenCliente, JPEG_1X1)
    const response = await comToken(supertest(app).post('/pedidos'), tokenOutro).send({
      lavaRapidoId,
      veiculoId: veiculoDoOutroId,
      servicoIds: [servicoId],
      horario: daquiA(3),
      fotoIds: [foto.body.id],
    })
    expect(response.status).toBe(400)
    expect(response.body).toMatchObject({ codigo: 'FOTO_INVALIDA' })
    expect(await prisma.pedido.findMany({ where: { veiculoId: veiculoDoOutroId } })).toEqual([])
    await comToken(supertest(app).delete(`/clientes/me/fotos/${foto.body.id}`), tokenCliente)
  })

  it('lista, adiciona, substitui e remove fotos de um pedido existente', async () => {
    const pedido = await criarPedidoTeste(lavaRapidoId, { clienteId, veiculoId })
    const listaVazia = await comToken(supertest(app).get(`/clientes/me/pedidos/${pedido.id}/fotos`), tokenCliente)
    expect(listaVazia.status).toBe(200)
    expect(listaVazia.body).toEqual([])

    const adicionada = await comToken(supertest(app).post(`/clientes/me/pedidos/${pedido.id}/fotos`), tokenCliente).attach(
      'foto',
      JPEG_1X1,
      { filename: 'antes.jpg', contentType: 'image/jpeg' },
    )
    expect(adicionada.status).toBe(201)
    expect(adicionada.body.pedidoId).toBe(pedido.id)

    const substituida = await comToken(
      supertest(app).put(`/clientes/me/pedidos/${pedido.id}/fotos/${adicionada.body.id}`),
      tokenCliente,
    ).attach('foto', PNG_1X1, { filename: 'nova.png', contentType: 'image/png' })
    expect(substituida.status).toBe(200)
    expect(substituida.body.id).toBe(adicionada.body.id)
    expect(substituida.body.url).toMatch(/\/fotos\/.+\/arquivo$/)

    const deOutro = await comToken(supertest(app).get(`/clientes/me/pedidos/${pedido.id}/fotos`), tokenOutro)
    expect(deOutro.status).toBe(404)

    const removida = await comToken(
      supertest(app).delete(`/clientes/me/pedidos/${pedido.id}/fotos/${adicionada.body.id}`),
      tokenCliente,
    )
    expect(removida.status).toBe(204)
    const depois = await comToken(supertest(app).get(`/clientes/me/pedidos/${pedido.id}/fotos`), tokenCliente)
    expect(depois.body).toEqual([])
  })

  it('recusa a sexta foto num pedido', async () => {
    const pedido = await criarPedidoTeste(lavaRapidoId, { clienteId, veiculoId })
    for (let i = 0; i < MAX_FOTOS_POR_PEDIDO; i += 1) {
      const adicionada = await comToken(
        supertest(app).post(`/clientes/me/pedidos/${pedido.id}/fotos`),
        tokenCliente,
      ).attach('foto', JPEG_1X1, { filename: 'carro.jpg', contentType: 'image/jpeg' })
      expect(adicionada.status).toBe(201)
    }
    const extra = await comToken(supertest(app).post(`/clientes/me/pedidos/${pedido.id}/fotos`), tokenCliente).attach(
      'foto',
      JPEG_1X1,
      { filename: 'carro.jpg', contentType: 'image/jpeg' },
    )
    expect(extra.status).toBe(400)
    expect(extra.body).toMatchObject({ codigo: 'LIMITE_FOTOS' })
  })

  it('GET /uploads não serve o arquivo em público', async () => {
    const response = await enviarFoto(tokenCliente, JPEG_1X1)
    registrarParaLimpeza('fotoPedido', response.body.id)
    const gravada = await prisma.fotoPedido.findUniqueOrThrow({ where: { id: response.body.id } })
    expect(gravada.caminho).toBeTruthy()
    expect((await supertest(app).get(`/uploads/${gravada.caminho}`)).status).toBe(404)
  })
})
