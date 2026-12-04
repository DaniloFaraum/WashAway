import { PedidoStatus } from '@prisma/client'
import { prisma } from '../../config/prisma.js'
import type { IntervaloPeriodo } from './periodo.js'
import { STATUS_QUE_CONTAM_COMO_VISITA } from './relatorios.service.js'

export interface RelatorioPlataforma {
  periodo: IntervaloPeriodo['periodo']
  dataInicio: string
  dataFim: string
  inicio: Date
  fim: Date
  clientesCadastrados: number
  clientesAtivos: number
  empresasCadastradas: number
  empresasAtivas: number
  faturamento: number
}

function emCentavos(valor: number): number {
  return Math.round(valor * 100) / 100
}

// Mesma noção de visita do relatório do lava-rápido: pedido no período que não
// foi recusado e não está aguardando o pagamento do sinal. O faturamento soma
// só os concluídos — o fluxo de caixa da plataforma nesse período.
export async function gerarRelatorioPlataforma(intervalo: IntervaloPeriodo): Promise<RelatorioPlataforma> {
  const noPeriodo = { horario: { gte: intervalo.inicio, lt: intervalo.fim } }
  const visita = { ...noPeriodo, status: { in: [...STATUS_QUE_CONTAM_COMO_VISITA] } }
  const cadastradoAteOFim = { criadoEm: { lt: intervalo.fim } }

  const [clientesCadastrados, empresasCadastradas, clientesAtivos, empresasAtivas, concluidos] = await Promise.all([
    prisma.cliente.count({ where: cadastradoAteOFim }),
    prisma.lavaRapido.count({ where: cadastradoAteOFim }),
    prisma.pedido.groupBy({ by: ['clienteId'], where: visita }),
    prisma.pedido.groupBy({ by: ['lavaRapidoId'], where: visita }),
    prisma.pedido.aggregate({
      where: { ...noPeriodo, status: PedidoStatus.concluido },
      _sum: { precoTotal: true },
    }),
  ])

  return {
    periodo: intervalo.periodo,
    dataInicio: intervalo.dataInicio,
    dataFim: intervalo.dataFim,
    inicio: intervalo.inicio,
    fim: intervalo.fim,
    clientesCadastrados,
    clientesAtivos: clientesAtivos.length,
    empresasCadastradas,
    empresasAtivas: empresasAtivas.length,
    faturamento: emCentavos(concluidos._sum.precoTotal ?? 0),
  }
}
