import type { PedidoStatus } from '@prisma/client'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import { createApp } from '../app.js'
import { prisma } from '../config/prisma.js'
import { comToken, tokenDeCliente, tokenDeInterno, tokenDeLavaRapido } from './helpers/auth.js'
import { criarClienteTeste, criarLavaRapidoTeste, criarPedidoTeste, criarUsuarioInternoTeste } from './helpers/factories.js'
import { limparDadosDeTeste } from './helpers/limpeza.js'

const app = createApp()

const QUARTA_FEIRA = '2026-03-18'

type PedidoExemplo = {
  cliente: string
  empresa: string
  horario: string
  status: PedidoStatus
  precoTotal: number
}

const PEDIDOS: PedidoExemplo[] = [
  { cliente: 'ana', empresa: 'A', horario: '2026-03-18T10:00:00-03:00', status: 'concluido', precoTotal: 80 },
  { cliente: 'bia', empresa: 'A', horario: '2026-03-18T11:00:00-03:00', status: 'recusado', precoTotal: 50 },
  { cliente: 'edu', empresa: 'A', horario: '2026-03-18T12:00:00-03:00', status: 'aguardando_pagamento', precoTotal: 999 },
  { cliente: 'caio', empresa: 'B', horario: '2026-03-10T10:00:00-03:00', status: 'aceito', precoTotal: 60 },
  { cliente: 'ana', empresa: 'B', horario: '2026-02-01T10:00:00-03:00', status: 'concluido', precoTotal: 40 },
  { cliente: 'davi', empresa: 'C', horario: '2026-04-01T10:00:00-03:00', status: 'concluido', precoTotal: 500 },
  { cliente: 'bia', empresa: 'D', horario: '2026-03-18T15:00:00-03:00', status: 'recusado', precoTotal: 70 },
]

function centavos(valor: number): number {
  return Math.round(valor * 100)
}

describe('GET /interno/relatorios (I16, administrador da plataforma)', () => {
  let tokenAdmin: string
  let tokenEmpresaA: string
  let empresaAId: string
  const baseline: Record<'dia' | 'trimestre', { faturamento: number; clientesCadastrados: number; clientesAtivos: number; empresasCadastradas: number; empresasAtivas: number }> = {
    dia: { faturamento: 0, clientesCadastrados: 0, clientesAtivos: 0, empresasCadastradas: 0, empresasAtivas: 0 },
    trimestre: { faturamento: 0, clientesCadastrados: 0, clientesAtivos: 0, empresasCadastradas: 0, empresasAtivas: 0 },
  }

  function relatorio(query: Record<string, string>, comQualToken = tokenAdmin) {
    return comToken(supertest(app).get('/interno/relatorios').query(query), comQualToken)
  }

  beforeAll(async () => {
    const admin = await criarUsuarioInternoTeste({ permissoes: ['admin'] })
    tokenAdmin = tokenDeInterno(['admin'], admin)

    for (const periodo of ['dia', 'trimestre'] as const) {
      const antes = await relatorio({ periodo, data: QUARTA_FEIRA })
      expect(antes.status).toBe(200)
      baseline[periodo] = antes.body
    }

    const empresaA = await criarLavaRapidoTeste({ criadoEm: new Date('2026-01-10T08:00:00-03:00') })
    const empresaB = await criarLavaRapidoTeste({ criadoEm: new Date('2026-03-20T08:00:00-03:00') })
    const empresaC = await criarLavaRapidoTeste({ criadoEm: new Date('2026-04-02T08:00:00-03:00') })
    const empresaD = await criarLavaRapidoTeste({ criadoEm: new Date('2026-01-15T08:00:00-03:00') })
    empresaAId = empresaA.id
    tokenEmpresaA = tokenDeLavaRapido(empresaA)
    const empresaId = { A: empresaA.id, B: empresaB.id, C: empresaC.id, D: empresaD.id }

    const clientes = {
      ana: await criarClienteTeste({ criadoEm: new Date('2025-12-01T08:00:00-03:00') }),
      bia: await criarClienteTeste({ criadoEm: new Date('2026-03-01T08:00:00-03:00') }),
      caio: await criarClienteTeste({ criadoEm: new Date('2026-03-10T08:00:00-03:00') }),
      edu: await criarClienteTeste({ criadoEm: new Date('2026-03-18T08:00:00-03:00') }),
      davi: await criarClienteTeste({ criadoEm: new Date('2026-04-01T10:00:00-03:00') }),
    }

    for (const pedido of PEDIDOS) {
      await criarPedidoTeste(empresaId[pedido.empresa as keyof typeof empresaId], {
        clienteId: clientes[pedido.cliente as keyof typeof clientes].id,
        horario: new Date(pedido.horario),
        status: pedido.status,
        precoTotal: pedido.precoTotal,
      })
    }
  })

  afterAll(async () => {
    await limparDadosDeTeste()
    await prisma.$disconnect()
  })

  describe('filtro por período', () => {
    it('trimestre: cadastrados até o fim, ativos e faturamento só do período', async () => {
      const { status, body } = await relatorio({ periodo: 'trimestre', data: QUARTA_FEIRA })

      expect(status).toBe(200)
      expect(body).toMatchObject({
        periodo: 'trimestre',
        dataInicio: '2026-01-01',
        dataFim: '2026-03-31',
        inicio: '2026-01-01T03:00:00.000Z',
        fim: '2026-04-01T03:00:00.000Z',
      })
      expect(body.clientesCadastrados - baseline.trimestre.clientesCadastrados).toBe(4)
      expect(body.empresasCadastradas - baseline.trimestre.empresasCadastradas).toBe(3)
      expect(body.clientesAtivos - baseline.trimestre.clientesAtivos).toBe(2)
      expect(body.empresasAtivas - baseline.trimestre.empresasAtivas).toBe(2)
      expect(centavos(body.faturamento) - centavos(baseline.trimestre.faturamento)).toBe(12000)
    })

    it('dia: empresa criada depois e pedido recusado ou sem pagamento não entram como ativos', async () => {
      const { body } = await relatorio({ periodo: 'dia', data: QUARTA_FEIRA })

      expect(body).toMatchObject({ periodo: 'dia', dataInicio: QUARTA_FEIRA, dataFim: QUARTA_FEIRA })
      expect(body.clientesCadastrados - baseline.dia.clientesCadastrados).toBe(4)
      expect(body.empresasCadastradas - baseline.dia.empresasCadastradas).toBe(2)
      expect(body.clientesAtivos - baseline.dia.clientesAtivos).toBe(1)
      expect(body.empresasAtivas - baseline.dia.empresasAtivas).toBe(1)
      expect(centavos(body.faturamento) - centavos(baseline.dia.faturamento)).toBe(8000)
    })

    it('sem data, o período é o que contém hoje', async () => {
      const response = await relatorio({ periodo: 'mes' })

      expect(response.status).toBe(200)
      expect(new Date(response.body.inicio).getTime()).toBeLessThanOrEqual(Date.now())
      expect(new Date(response.body.fim).getTime()).toBeGreaterThan(Date.now())
    })

    it('período desconhecido → 400', async () => {
      const response = await relatorio({ periodo: 'ano', data: QUARTA_FEIRA })

      expect(response.status).toBe(400)
      expect(response.body).toEqual({ error: 'periodo inválido — use dia, semana, mes, trimestre' })
    })
  })

  describe('só o administrador da plataforma vê o conjunto', () => {
    it('sem token → 401; lava-rápido, cliente ou interno sem admin → 403', async () => {
      const semToken = await supertest(app).get('/interno/relatorios').query({ periodo: 'mes' })
      const lavaRapido = await relatorio({ periodo: 'dia', data: QUARTA_FEIRA }, tokenEmpresaA)
      const cliente = await relatorio({ periodo: 'dia', data: QUARTA_FEIRA }, tokenDeCliente(await criarClienteTeste()))
      const semAdmin = await criarUsuarioInternoTeste({ permissoes: [] })

      expect(semToken.status).toBe(401)
      expect(lavaRapido.status).toBe(403)
      expect(cliente.status).toBe(403)
      expect((await relatorio({ periodo: 'dia', data: QUARTA_FEIRA }, tokenDeInterno([], semAdmin))).status).toBe(403)
    })

    it('interno removido → 401', async () => {
      const removido = await criarUsuarioInternoTeste({ permissoes: ['admin'] })
      const token = tokenDeInterno(['admin'], removido)
      await prisma.usuarioInterno.delete({ where: { id: removido.id } })

      expect((await relatorio({ periodo: 'mes' }, token)).status).toBe(401)
    })

    it('?lavaRapidoId= é ignorado: o total continua o da plataforma', async () => {
      const semFiltro = await relatorio({ periodo: 'dia', data: QUARTA_FEIRA })
      const comFiltro = await relatorio({ periodo: 'dia', data: QUARTA_FEIRA, lavaRapidoId: empresaAId })

      expect(comFiltro.body).toEqual(semFiltro.body)
    })

    it('o lava-rápido continua vendo só o próprio faturamento', async () => {
      const daEmpresa = await comToken(
        supertest(app).get('/relatorios').query({ periodo: 'dia', data: QUARTA_FEIRA }),
        tokenEmpresaA,
      )

      expect(daEmpresa.status).toBe(200)
      expect(daEmpresa.body.faturamento).toBe(80)
    })
  })

  describe('os números batem com o banco', () => {
    it('trimestre: recontando cliente, empresa e pedido', async () => {
      const { body } = await relatorio({ periodo: 'trimestre', data: QUARTA_FEIRA })
      const inicio = new Date(body.inicio)
      const fim = new Date(body.fim)

      const [clientes, empresas, pedidos] = await Promise.all([
        prisma.cliente.findMany({ select: { criadoEm: true } }),
        prisma.lavaRapido.findMany({ select: { criadoEm: true } }),
        prisma.pedido.findMany({ select: { clienteId: true, lavaRapidoId: true, horario: true, status: true, precoTotal: true } }),
      ])
      const noPeriodo = pedidos.filter((pedido) => pedido.horario >= inicio && pedido.horario < fim)
      const visitas = noPeriodo.filter((pedido) => pedido.status !== 'aguardando_pagamento' && pedido.status !== 'recusado')
      const faturado = noPeriodo
        .filter((pedido) => pedido.status === 'concluido')
        .reduce((total, pedido) => total + Math.round(pedido.precoTotal * 100), 0)

      expect(body.clientesCadastrados).toBe(clientes.filter((cliente) => cliente.criadoEm < fim).length)
      expect(body.empresasCadastradas).toBe(empresas.filter((empresa) => empresa.criadoEm < fim).length)
      expect(body.clientesAtivos).toBe(new Set(visitas.map((pedido) => pedido.clienteId)).size)
      expect(body.empresasAtivas).toBe(new Set(visitas.map((pedido) => pedido.lavaRapidoId)).size)
      expect(centavos(body.faturamento)).toBe(faturado)
    })
  })
})
