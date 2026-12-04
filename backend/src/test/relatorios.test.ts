import type { PedidoStatus } from '@prisma/client'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import { createApp } from '../app.js'
import { prisma } from '../config/prisma.js'
import { comToken, tokenDeLavaRapido } from './helpers/auth.js'
import { criarClienteTeste, criarLavaRapidoTeste, criarPedidoTeste } from './helpers/factories.js'
import { limparDadosDeTeste } from './helpers/limpeza.js'

const app = createApp()

const QUARTA_FEIRA = '2026-03-18'

type PedidoExemplo = [cliente: string, horario: string, status: PedidoStatus, precoTotal: number]

const PEDIDOS_DA_EMPRESA: PedidoExemplo[] = [
  ['ana', '2026-03-18T10:00:00-03:00', 'concluido', 80],
  ['bia', '2026-03-18T15:00:00-03:00', 'concluido', 45.5],
  ['caio', '2026-03-18T16:00:00-03:00', 'pendente', 110],
  ['gil', '2026-03-18T17:00:00-03:00', 'recusado', 120],
  ['fabi', '2026-03-18T11:00:00-03:00', 'aguardando_pagamento', 999],
  ['ana', '2026-03-16T00:00:00-03:00', 'concluido', 50],
  ['bia', '2026-03-22T23:59:00-03:00', 'recusado', 350],
  ['davi', '2026-03-23T00:00:00-03:00', 'aceito', 60],
  ['caio', '2026-03-01T00:00:00-03:00', 'em_andamento', 70],
  ['davi', '2026-03-31T23:59:59-03:00', 'concluido', 99.9],
  ['ana', '2026-01-01T00:00:00-03:00', 'concluido', 30],
  ['edu', '2026-02-10T12:00:00-03:00', 'concluido', 200],
  ['edu', '2026-04-01T00:00:00-03:00', 'concluido', 500],
  ['ana', '2025-12-31T23:59:00-03:00', 'concluido', 40],
]

const ESPERADO = {
  dia: {
    periodo: 'dia',
    dataInicio: '2026-03-18',
    dataFim: '2026-03-18',
    inicio: '2026-03-18T03:00:00.000Z',
    fim: '2026-03-19T03:00:00.000Z',
    faturamento: 125.5,
    totalPedidos: 4,
    pedidosPorStatus: { pendente: 1, aceito: 0, recusado: 1, em_andamento: 0, concluido: 2 },
    clientes: 3,
    clientesRecorrentes: 2,
  },
  semana: {
    periodo: 'semana',
    dataInicio: '2026-03-16',
    dataFim: '2026-03-22',
    inicio: '2026-03-16T03:00:00.000Z',
    fim: '2026-03-23T03:00:00.000Z',
    faturamento: 175.5,
    totalPedidos: 6,
    pedidosPorStatus: { pendente: 1, aceito: 0, recusado: 2, em_andamento: 0, concluido: 3 },
    clientes: 3,
    clientesRecorrentes: 2,
  },
  mes: {
    periodo: 'mes',
    dataInicio: '2026-03-01',
    dataFim: '2026-03-31',
    inicio: '2026-03-01T03:00:00.000Z',
    fim: '2026-04-01T03:00:00.000Z',
    faturamento: 275.4,
    totalPedidos: 9,
    pedidosPorStatus: { pendente: 1, aceito: 1, recusado: 2, em_andamento: 1, concluido: 4 },
    clientes: 4,
    clientesRecorrentes: 3,
  },
  trimestre: {
    periodo: 'trimestre',
    dataInicio: '2026-01-01',
    dataFim: '2026-03-31',
    inicio: '2026-01-01T03:00:00.000Z',
    fim: '2026-04-01T03:00:00.000Z',
    faturamento: 505.4,
    totalPedidos: 11,
    pedidosPorStatus: { pendente: 1, aceito: 1, recusado: 2, em_andamento: 1, concluido: 6 },
    clientes: 5,
    clientesRecorrentes: 3,
  },
} as const

const PERIODOS = ['dia', 'semana', 'mes', 'trimestre'] as const

describe('GET /relatorios (I16)', () => {
  let lavaRapidoId: string
  let token: string
  let tokenDaOutraEmpresa: string
  let tokenSemPedidos: string

  function relatorio(query: Record<string, string>, comQualToken = token) {
    return comToken(supertest(app).get('/relatorios').query(query), comQualToken)
  }

  beforeAll(async () => {
    const lavaRapido = await criarLavaRapidoTeste()
    const outraEmpresa = await criarLavaRapidoTeste()
    lavaRapidoId = lavaRapido.id
    token = tokenDeLavaRapido(lavaRapido)
    tokenDaOutraEmpresa = tokenDeLavaRapido(outraEmpresa)
    tokenSemPedidos = tokenDeLavaRapido(await criarLavaRapidoTeste())

    const clienteIdPorNome = new Map<string, string>()
    for (const nome of new Set(PEDIDOS_DA_EMPRESA.map(([cliente]) => cliente))) {
      clienteIdPorNome.set(nome, (await criarClienteTeste({ nome })).id)
    }
    for (const [cliente, horario, status, precoTotal] of PEDIDOS_DA_EMPRESA) {
      await criarPedidoTeste(lavaRapido.id, {
        clienteId: clienteIdPorNome.get(cliente),
        horario: new Date(horario),
        status,
        precoTotal,
      })
    }

    await criarPedidoTeste(outraEmpresa.id, {
      clienteId: clienteIdPorNome.get('bia'),
      horario: new Date('2026-03-18T10:00:00-03:00'),
      status: 'concluido',
      precoTotal: 1000,
    })
  })

  afterAll(async () => {
    await limparDadosDeTeste()
    await prisma.$disconnect()
  })

  describe('filtro por período: dia, semana, mês e trimestre', () => {
    it.each(PERIODOS)('%s', async (periodo) => {
      const response = await relatorio({ periodo, data: QUARTA_FEIRA })

      expect(response.status).toBe(200)
      expect(response.body).toEqual(ESPERADO[periodo])
    })

    it('sem data, o período é o que contém hoje', async () => {
      const response = await relatorio({ periodo: 'mes' })

      expect(response.status).toBe(200)
      expect(new Date(response.body.inicio).getTime()).toBeLessThanOrEqual(Date.now())
      expect(new Date(response.body.fim).getTime()).toBeGreaterThan(Date.now())
    })

    it('período ausente ou desconhecido → 400', async () => {
      const semPeriodo = await relatorio({ data: QUARTA_FEIRA })
      const desconhecido = await relatorio({ periodo: 'ano', data: QUARTA_FEIRA })

      expect(semPeriodo.status).toBe(400)
      expect(desconhecido.status).toBe(400)
      expect(desconhecido.body).toEqual({ error: 'periodo inválido — use dia, semana, mes, trimestre' })
    })

    it('data fora do formato ou inexistente → 400', async () => {
      const foraDoFormato = await relatorio({ periodo: 'mes', data: '18/03/2026' })
      const inexistente = await relatorio({ periodo: 'mes', data: '2026-02-30' })

      expect(foraDoFormato.status).toBe(400)
      expect(inexistente.status).toBe(400)
      expect(inexistente.body).toEqual({ error: 'data inválida — use YYYY-MM-DD (ex.: 2026-12-04)' })
    })
  })

  describe('faturamento, pedidos por status, clientes e clientes que voltaram', () => {
    it('faturamento soma só os pedidos concluídos', async () => {
      const { body } = await relatorio({ periodo: 'dia', data: QUARTA_FEIRA })

      expect(body.faturamento).toBe(80 + 45.5)
    })

    it('pedido aguardando pagamento não entra em nenhum número', async () => {
      const { body } = await relatorio({ periodo: 'dia', data: QUARTA_FEIRA })

      expect(body.pedidosPorStatus).not.toHaveProperty('aguardando_pagamento')
      expect(body.totalPedidos).toBe(4)
      expect(body.clientes).toBe(3)
    })

    it('cliente só com pedido recusado no período não conta como cliente', async () => {
      const { body } = await relatorio({ periodo: 'dia', data: QUARTA_FEIRA })

      expect(body.pedidosPorStatus.recusado).toBe(1)
      expect(body.clientes).toBe(3)
    })

    it('cliente que voltou: 2 ou mais pedidos na empresa até o fim do período, mesmo fora dele', async () => {
      const marco = await relatorio({ periodo: 'trimestre', data: QUARTA_FEIRA })
      const abril = await relatorio({ periodo: 'trimestre', data: '2026-04-15' })

      expect(marco.body).toMatchObject({ clientes: 5, clientesRecorrentes: 3 })
      expect(abril.body).toMatchObject({ faturamento: 500, totalPedidos: 1, clientes: 1, clientesRecorrentes: 1 })
    })

    it('pedido à meia-noite local pertence ao dia que começa, não ao anterior', async () => {
      const domingo = await relatorio({ periodo: 'dia', data: '2026-03-22' })
      const segunda = await relatorio({ periodo: 'dia', data: '2026-03-23' })

      expect(domingo.body).toMatchObject({ totalPedidos: 1, pedidosPorStatus: { recusado: 1, aceito: 0 } })
      expect(segunda.body).toMatchObject({ totalPedidos: 1, pedidosPorStatus: { recusado: 0, aceito: 1 } })
    })

    it('período sem pedidos devolve tudo zerado', async () => {
      const { body } = await relatorio({ periodo: 'mes', data: '2025-06-15' })

      expect(body).toMatchObject({
        faturamento: 0,
        totalPedidos: 0,
        pedidosPorStatus: { pendente: 0, aceito: 0, recusado: 0, em_andamento: 0, concluido: 0 },
        clientes: 0,
        clientesRecorrentes: 0,
      })
    })
  })

  describe('cada lava-rápido só vê os próprios números', () => {
    it('a outra empresa vê só o pedido dela', async () => {
      const { body } = await relatorio({ periodo: 'trimestre', data: QUARTA_FEIRA }, tokenDaOutraEmpresa)

      expect(body).toMatchObject({
        faturamento: 1000,
        totalPedidos: 1,
        pedidosPorStatus: { pendente: 0, aceito: 0, recusado: 0, em_andamento: 0, concluido: 1 },
        clientes: 1,
        clientesRecorrentes: 0,
      })
    })

    it('empresa sem pedidos vê tudo zerado', async () => {
      const { body } = await relatorio({ periodo: 'trimestre', data: QUARTA_FEIRA }, tokenSemPedidos)

      expect(body).toMatchObject({ faturamento: 0, totalPedidos: 0, clientes: 0, clientesRecorrentes: 0 })
    })

    it('?lavaRapidoId= de outra empresa é ignorado', async () => {
      const response = await relatorio({ periodo: 'dia', data: QUARTA_FEIRA, lavaRapidoId }, tokenDaOutraEmpresa)

      expect(response.body).toMatchObject({ faturamento: 1000, totalPedidos: 1 })
    })

    it('pedido do mesmo cliente em outra empresa não o torna cliente que voltou', async () => {
      const { body } = await relatorio({ periodo: 'dia', data: QUARTA_FEIRA })

      expect(body).toMatchObject({ clientes: 3, clientesRecorrentes: 2 })
    })
  })

  describe('os números batem com os pedidos do banco', () => {
    it.each(PERIODOS)('%s: recontando pedido a pedido', async (periodo) => {
      const { body } = await relatorio({ periodo, data: QUARTA_FEIRA })
      const inicio = new Date(body.inicio).getTime()
      const fim = new Date(body.fim).getTime()

      const todos = await prisma.pedido.findMany({
        where: { lavaRapidoId },
        select: { clienteId: true, horario: true, status: true, precoTotal: true },
      })
      const visiveis = todos.filter((pedido) => pedido.status !== 'aguardando_pagamento')
      const doPeriodo = visiveis.filter((pedido) => pedido.horario.getTime() >= inicio && pedido.horario.getTime() < fim)
      const visitas = visiveis.filter((pedido) => pedido.status !== 'recusado')
      const clientesDoPeriodo = new Set(
        visitas.filter((pedido) => pedido.horario.getTime() >= inicio && pedido.horario.getTime() < fim).map((pedido) => pedido.clienteId),
      )
      const voltaram = [...clientesDoPeriodo].filter(
        (clienteId) => visitas.filter((pedido) => pedido.clienteId === clienteId && pedido.horario.getTime() < fim).length >= 2,
      )
      const centavosFaturados = doPeriodo
        .filter((pedido) => pedido.status === 'concluido')
        .reduce((total, pedido) => total + Math.round(pedido.precoTotal * 100), 0)
      const contar = (status: PedidoStatus) => doPeriodo.filter((pedido) => pedido.status === status).length

      expect(todos).toHaveLength(PEDIDOS_DA_EMPRESA.length)
      expect(Math.round(body.faturamento * 100)).toBe(centavosFaturados)
      expect(body.totalPedidos).toBe(doPeriodo.length)
      expect(body.pedidosPorStatus).toEqual({
        pendente: contar('pendente'),
        aceito: contar('aceito'),
        recusado: contar('recusado'),
        em_andamento: contar('em_andamento'),
        concluido: contar('concluido'),
      })
      expect(body.clientes).toBe(clientesDoPeriodo.size)
      expect(body.clientesRecorrentes).toBe(voltaram.length)
    })
  })
})
