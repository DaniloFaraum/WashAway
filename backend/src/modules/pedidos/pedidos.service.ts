import { PedidoStatus, type Prisma } from '@prisma/client'
import { prisma } from '../../config/prisma.js'
import { vincularFotosAoPedido } from '../fotos/fotos.service.js'
import { paraFotoPublica } from '../fotos/fotos.validation.js'
import { duracaoDoServico } from '../servicos/servicos.service.js'
import { estornarSinalDoPedido } from '../sinal/sinal.service.js'
import { paraSinalPublico } from '../sinal/sinal.validation.js'
import { mensagemTransicaoInvalida, podeTransicionar, type ErroStatusPedido } from './pedidoStatus.js'
import { validarHorarioPedido, type DadosCriacaoPedido, type ErroPedido } from './pedidos.validation.js'

// I17: no painel o lava-rápido vem sempre do token (`req.auth.id`), nunca do navegador.
// I13: na criação o cliente vem do token de cliente (`req.auth.id`).

/** Formato de resposta de pedido (painel e app): cliente, veículo e serviços comprados. */
export const includePedido = {
  cliente: { select: { id: true, nome: true } },
  veiculo: { select: { id: true, marca: true, modelo: true, cor: true, placa: true } },
  servicos: {
    select: { id: true, servicoId: true, nome: true, preco: true, duracaoMinutos: true },
    orderBy: { ordem: 'asc' },
  },
  fotos: {
    select: { id: true, url: true, ordem: true, pedidoId: true },
    orderBy: { ordem: 'asc' },
  },
  pagamentoSinal: true,
} satisfies Prisma.PedidoInclude

type PedidoComRelacoes = Prisma.PedidoGetPayload<{ include: typeof includePedido }>

function paraPedidoPublico(pedido: PedidoComRelacoes) {
  const { pagamentoSinal, fotos, ...resto } = pedido
  return {
    ...resto,
    fotos: fotos.map(paraFotoPublica),
    sinal: paraSinalPublico(pedido.id, pedido.precoTotal, pagamentoSinal),
  }
}

export async function listPedidos(lavaRapidoId: string) {
  const pedidos = await prisma.pedido.findMany({
    where: { lavaRapidoId, status: { not: PedidoStatus.aguardando_pagamento } },
    include: includePedido,
    orderBy: { horario: 'desc' },
  })
  return pedidos.map(paraPedidoPublico)
}

export type ResultadoAtualizacaoStatus =
  | { ok: true; pedido: ReturnType<typeof paraPedidoPublico> }
  | { ok: false; erro: ErroStatusPedido }

/**
 * Muda o status do pedido da empresa (I15), seguindo `TRANSICOES`:
 * - pedido de outra empresa ou inexistente → 404;
 * - transição não permitida → 409 com mensagem clara;
 * - grava `statusAlteradoEm` e, em `recusado`, o `motivoRecusa`.
 * O `updateMany` só casa se o status ainda for o lido: dois cliques
 * concorrentes ("Aceitar" e "Recusar") não passam os dois — o segundo vira 409.
 */
export async function updatePedidoStatus(
  id: string,
  lavaRapidoId: string,
  status: PedidoStatus,
  motivo: string | null = null,
  agora: Date = new Date(),
): Promise<ResultadoAtualizacaoStatus> {
  const naoEncontrado = { status: 404, error: 'Pedido não encontrado', codigo: 'PEDIDO_NAO_ENCONTRADO' } as const
  const atual = await prisma.pedido.findFirst({
    where: { id, lavaRapidoId },
    select: { status: true, pagamentoSinal: { select: { status: true } } },
  })
  if (!atual) return { ok: false, erro: naoEncontrado }

  const transicaoInvalida = (de: PedidoStatus) =>
    ({ ok: false, erro: { status: 409, error: mensagemTransicaoInvalida(de, status), codigo: 'TRANSICAO_INVALIDA' } }) as const
  if (!podeTransicionar(atual.status, status)) return transicaoInvalida(atual.status)
  if (status === PedidoStatus.em_andamento && atual.pagamentoSinal?.status !== 'aprovado') {
    return {
      ok: false,
      erro: { status: 409, error: 'O sinal ainda não foi pago.', codigo: 'SINAL_PENDENTE' },
    }
  }
  if (status === PedidoStatus.recusado) {
    const estorno = await estornarSinalDoPedido(id, agora)
    if (!estorno.ok) {
      return {
        ok: false,
        erro: { status: 409, error: estorno.erro.error, codigo: 'ESTORNO_FALHOU' },
      }
    }
  }

  const { count } = await prisma.pedido.updateMany({
    where: { id, lavaRapidoId, status: atual.status },
    data: {
      status,
      statusAlteradoEm: agora,
      motivoRecusa: status === PedidoStatus.recusado ? motivo : null,
    },
  })
  if (count === 0) {
    // Mudou (ou sumiu) entre a leitura e a escrita.
    const depois = await prisma.pedido.findFirst({ where: { id, lavaRapidoId }, select: { status: true } })
    return depois ? transicaoInvalida(depois.status) : { ok: false, erro: naoEncontrado }
  }

  const pedido = await prisma.pedido.findUniqueOrThrow({ where: { id }, include: includePedido })
  return { ok: true, pedido: paraPedidoPublico(pedido) }
}

export type ResultadoCriacaoPedido =
  | { ok: true; pedido: ReturnType<typeof paraPedidoPublico> }
  | { ok: false; erro: ErroPedido }

/**
 * Cria o pedido do cliente (I13), numa transação:
 * - lava-rápido existe (senão 404);
 * - veículo existe e é do cliente (senão 404 — não revela veículo de outro);
 * - cada serviço existe, está ativo e é do lava-rápido (senão 400 com os ids);
 * - preço total e duração calculados AQUI a partir dos serviços (o que o app
 *   mandar de preço é ignorado), nome/preço/duração de cada serviço congelados
 *   em `PedidoServico`;
 * - `validarHorarioPedido` antes de gravar: passado e horário de funcionamento/
 *   intercorrências do dia (I20, `HORARIO_INDISPONIVEL`);
 * - status `aguardando_pagamento` até o webhook do sinal (I12).
 */
export async function criarPedido(
  clienteId: string,
  dados: DadosCriacaoPedido,
  agora: Date = new Date(),
): Promise<ResultadoCriacaoPedido> {
  try {
    return await prisma.$transaction(async (tx) => {
      const lavaRapido = await tx.lavaRapido.findUnique({ where: { id: dados.lavaRapidoId }, select: { id: true } })
      if (!lavaRapido) {
        return falha({ status: 404, error: 'Lava-rápido não encontrado', codigo: 'LAVA_RAPIDO_NAO_ENCONTRADO' })
      }

      const veiculo = await tx.veiculo.findFirst({ where: { id: dados.veiculoId, clienteId }, select: { id: true } })
      if (!veiculo) {
        return falha({ status: 404, error: 'Veículo não encontrado', codigo: 'VEICULO_NAO_ENCONTRADO' })
      }

      const encontrados = await tx.servico.findMany({
        where: { id: { in: dados.servicoIds } },
        include: { itens: { include: { item: { select: { duracaoMinutos: true } } } } },
      })
      const porId = new Map(encontrados.map((servico) => [servico.id, servico]))
      const servicoIdsInvalidos = dados.servicoIds.filter((id) => {
        const servico = porId.get(id)
        return !servico || !servico.ativo || servico.lavaRapidoId !== dados.lavaRapidoId
      })
      if (servicoIdsInvalidos.length > 0) {
        return falha({
          status: 400,
          error: 'Serviço indisponível: inexistente, inativo ou de outro lava-rápido',
          codigo: 'SERVICO_INVALIDO',
          servicoIdsInvalidos,
        })
      }

      // Na ordem em que o cliente escolheu.
      const itens = dados.servicoIds.map((id, ordem) => {
        const servico = porId.get(id)!
        return {
          servicoId: servico.id,
          nome: servico.nome,
          preco: servico.preco,
          duracaoMinutos: duracaoDoServico(servico.itens.map(({ item }) => item)),
          ordem,
        }
      })
      // Arredondado em centavos (soma de Float pode dar 85.39999…).
      const precoTotal = Math.round(itens.reduce((total, item) => total + item.preco, 0) * 100) / 100
      const duracaoMinutos = itens.reduce((total, item) => total + item.duracaoMinutos, 0)

      const erroHorario = await validarHorarioPedido(dados.lavaRapidoId, dados.horario, duracaoMinutos, agora)
      if (erroHorario) return falha(erroHorario)

      const criado = await tx.pedido.create({
        data: {
          lavaRapidoId: dados.lavaRapidoId,
          clienteId,
          veiculoId: veiculo.id,
          horario: dados.horario,
          status: PedidoStatus.aguardando_pagamento,
          precoTotal,
          duracaoMinutos,
          servicos: { create: itens },
        },
      })

      const vinculo = await vincularFotosAoPedido(tx, clienteId, criado.id, dados.fotoIds)
      if (!vinculo.ok) {
        throw Object.assign(new Error(vinculo.erro.error), {
          erroPedido: {
            status: 400 as const,
            error: vinculo.erro.error,
            codigo: vinculo.erro.codigo as ErroPedido['codigo'],
          },
        })
      }

      const pedido = await tx.pedido.findUniqueOrThrow({ where: { id: criado.id }, include: includePedido })
      return { ok: true as const, pedido: paraPedidoPublico(pedido) }
    })
  } catch (error) {
    if (error && typeof error === 'object' && 'erroPedido' in error) {
      return falha((error as { erroPedido: ErroPedido }).erroPedido)
    }
    throw error
  }
}

function falha(erro: ErroPedido): ResultadoCriacaoPedido {
  return { ok: false, erro }
}
