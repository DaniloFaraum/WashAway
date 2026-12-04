import { PedidoStatus } from '@prisma/client'
import { prisma } from '../../config/prisma.js'
import type { IntervaloPeriodo } from './periodo.js'

export const STATUS_VISIVEIS_NO_PAINEL = [
  PedidoStatus.pendente,
  PedidoStatus.aceito,
  PedidoStatus.recusado,
  PedidoStatus.em_andamento,
  PedidoStatus.concluido,
] as const

export const STATUS_QUE_CONTAM_COMO_VISITA = STATUS_VISIVEIS_NO_PAINEL.filter((status) => status !== PedidoStatus.recusado)

const VISITAS_PARA_SER_RECORRENTE = 2

export type StatusNoRelatorio = (typeof STATUS_VISIVEIS_NO_PAINEL)[number]

export interface Relatorio {
  periodo: IntervaloPeriodo['periodo']
  dataInicio: string
  dataFim: string
  inicio: Date
  fim: Date
  faturamento: number
  totalPedidos: number
  pedidosPorStatus: Record<StatusNoRelatorio, number>
  clientes: number
  clientesRecorrentes: number
}

function emCentavos(valor: number): number {
  return Math.round(valor * 100) / 100
}

export async function gerarRelatorio(lavaRapidoId: string, intervalo: IntervaloPeriodo): Promise<Relatorio> {
  const atendimentoNoPeriodo = { lavaRapidoId, horario: { gte: intervalo.inicio, lt: intervalo.fim } }

  const [porStatus, clientesDoPeriodo] = await Promise.all([
    prisma.pedido.groupBy({
      by: ['status'],
      where: { ...atendimentoNoPeriodo, status: { in: [...STATUS_VISIVEIS_NO_PAINEL] } },
      _count: { _all: true },
      _sum: { precoTotal: true },
    }),
    prisma.pedido.groupBy({
      by: ['clienteId'],
      where: { ...atendimentoNoPeriodo, status: { in: STATUS_QUE_CONTAM_COMO_VISITA } },
    }),
  ])

  const clienteIds = clientesDoPeriodo.map(({ clienteId }) => clienteId)
  const visitasAteOFimDoPeriodo =
    clienteIds.length === 0
      ? []
      : await prisma.pedido.groupBy({
          by: ['clienteId'],
          where: {
            lavaRapidoId,
            clienteId: { in: clienteIds },
            horario: { lt: intervalo.fim },
            status: { in: STATUS_QUE_CONTAM_COMO_VISITA },
          },
          _count: { _all: true },
        })

  const pedidosPorStatus = Object.fromEntries(
    STATUS_VISIVEIS_NO_PAINEL.map((status) => [status, 0]),
  ) as Relatorio['pedidosPorStatus']
  for (const grupo of porStatus) pedidosPorStatus[grupo.status as StatusNoRelatorio] = grupo._count._all
  const concluidos = porStatus.find((grupo) => grupo.status === PedidoStatus.concluido)

  return {
    periodo: intervalo.periodo,
    dataInicio: intervalo.dataInicio,
    dataFim: intervalo.dataFim,
    inicio: intervalo.inicio,
    fim: intervalo.fim,
    faturamento: emCentavos(concluidos?._sum.precoTotal ?? 0),
    totalPedidos: porStatus.reduce((total, grupo) => total + grupo._count._all, 0),
    pedidosPorStatus,
    clientes: clienteIds.length,
    clientesRecorrentes: visitasAteOFimDoPeriodo.filter((cliente) => cliente._count._all >= VISITAS_PARA_SER_RECORRENTE).length,
  }
}
