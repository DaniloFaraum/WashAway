import { PedidoStatus } from '@prisma/client'
import { prisma } from '../../config/prisma.js'
import { semCredenciaisMercadoPago, usarStubMercadoPago } from './mercadopago.config.js'
import {
  consultarPagamento,
  criarPreferenciaCheckout,
  estornarPagamento,
  FalhaProvedor,
} from './mercadopago.provedor.js'
import {
  calcularValorSinal,
  erroSinal,
  paraSinalPublico,
  type ErroSinal,
  type SinalPublico,
} from './sinal.validation.js'

const SEM_COBRANCA: PedidoStatus[] = [PedidoStatus.recusado, PedidoStatus.em_andamento, PedidoStatus.concluido]

export type ResultadoSinal = { ok: true; sinal: SinalPublico; criado: boolean } | { ok: false; erro: ErroSinal }

function pedidoDoCliente(clienteId: string, pedidoId: string) {
  return prisma.pedido.findFirst({
    where: { id: pedidoId, clienteId },
    include: { pagamentoSinal: true },
  })
}

function publico(pedido: { id: string; precoTotal: number; pagamentoSinal: Parameters<typeof paraSinalPublico>[2] }) {
  return paraSinalPublico(pedido.id, pedido.precoTotal, pedido.pagamentoSinal)
}

export async function consultarSinal(clienteId: string, pedidoId: string): Promise<ResultadoSinal> {
  const pedido = await pedidoDoCliente(clienteId, pedidoId)
  if (!pedido) return { ok: false, erro: erroSinal('PEDIDO_NAO_ENCONTRADO', 'Pedido não encontrado', 404) }
  return { ok: true, sinal: publico(pedido), criado: false }
}

export async function gerarCobranca(clienteId: string, pedidoId: string, agora: Date = new Date()): Promise<ResultadoSinal> {
  const pedido = await pedidoDoCliente(clienteId, pedidoId)
  if (!pedido) return { ok: false, erro: erroSinal('PEDIDO_NAO_ENCONTRADO', 'Pedido não encontrado', 404) }
  if (SEM_COBRANCA.includes(pedido.status)) {
    return { ok: false, erro: erroSinal('SINAL_INDISPONIVEL', 'Não é possível gerar a cobrança do sinal neste pedido.', 409) }
  }
  if (pedido.pagamentoSinal && (pedido.pagamentoSinal.status === 'pendente' || pedido.pagamentoSinal.status === 'aprovado')) {
    return { ok: true, sinal: publico(pedido), criado: false }
  }

  const valor = calcularValorSinal(pedido.precoTotal)
  if (valor === 0) {
    const data = {
      valor,
      status: 'aprovado' as const,
      metodo: 'checkout_pro' as const,
      transacaoId: `sinal-zero-${pedido.id}`,
      preferenceId: null,
      paymentId: null,
      checkoutUrl: '',
      copiaECola: null,
      pagoEm: agora,
    }
    const pagamento = pedido.pagamentoSinal
      ? await prisma.pagamentoSinal.update({ where: { id: pedido.pagamentoSinal.id }, data })
      : await prisma.pagamentoSinal.create({ data: { pedidoId: pedido.id, ...data } })
    if (pedido.status === PedidoStatus.aguardando_pagamento) {
      await prisma.pedido.update({
        where: { id: pedido.id },
        data: { status: PedidoStatus.pendente, statusAlteradoEm: agora },
      })
    }
    return { ok: true, sinal: paraSinalPublico(pedido.id, pedido.precoTotal, pagamento), criado: true }
  }

  if (semCredenciaisMercadoPago() && !usarStubMercadoPago()) {
    return {
      ok: false,
      erro: erroSinal('PROVEDOR_INDISPONIVEL', 'Pagamento do sinal indisponível: configure as credenciais do Mercado Pago.', 503),
    }
  }

  let preferencia
  try {
    preferencia = await criarPreferenciaCheckout(pedido.id, valor, 'Sinal WashAway')
  } catch (error) {
    const mensagem = error instanceof FalhaProvedor ? error.message : 'Não foi possível criar a cobrança do sinal.'
    return { ok: false, erro: erroSinal('PROVEDOR_INDISPONIVEL', mensagem, 503) }
  }

  const data = {
    valor,
    status: 'pendente' as const,
    metodo: 'checkout_pro' as const,
    transacaoId: preferencia.preferenceId,
    preferenceId: preferencia.preferenceId,
    paymentId: null,
    checkoutUrl: preferencia.checkoutUrl,
    copiaECola: null,
    pagoEm: null,
  }
  const pagamento = pedido.pagamentoSinal
    ? await prisma.pagamentoSinal.update({ where: { id: pedido.pagamentoSinal.id }, data })
    : await prisma.pagamentoSinal.create({ data: { pedidoId: pedido.id, ...data } })

  return { ok: true, sinal: paraSinalPublico(pedido.id, pedido.precoTotal, pagamento), criado: true }
}

export function buscarCobrancaPorPreferencia(preferenceId: string) {
  return prisma.pagamentoSinal.findFirst({
    where: { preferenceId },
    select: { valor: true, status: true },
  })
}

export async function processarNotificacaoPagamento(paymentId: string, agora: Date = new Date()): Promise<void> {
  const pagamentoMp = await consultarPagamento(paymentId)
  const pedidoId = pagamentoMp.externalReference
  if (!pedidoId) return

  const pedido = await prisma.pedido.findUnique({
    where: { id: pedidoId },
    include: { pagamentoSinal: true },
  })
  if (!pedido?.pagamentoSinal) return

  const statusMp = pagamentoMp.status.toLowerCase()
  if (statusMp === 'approved') {
    await prisma.$transaction(async (tx) => {
      await tx.pagamentoSinal.update({
        where: { id: pedido.pagamentoSinal!.id },
        data: {
          status: 'aprovado',
          paymentId: pagamentoMp.id,
          pagoEm: pedido.pagamentoSinal!.pagoEm ?? agora,
        },
      })
      if (pedido.status === PedidoStatus.aguardando_pagamento) {
        await tx.pedido.update({
          where: { id: pedido.id },
          data: { status: PedidoStatus.pendente, statusAlteradoEm: agora },
        })
      }
    })
    return
  }

  if (['rejected', 'cancelled', 'refunded', 'charged_back'].includes(statusMp) && pedido.pagamentoSinal.status === 'pendente') {
    await prisma.pagamentoSinal.update({
      where: { id: pedido.pagamentoSinal.id },
      data: { status: 'falha', pagoEm: null },
    })
  }
}

export async function estornarSinalDoPedido(pedidoId: string, agora: Date = new Date()): Promise<{ ok: true } | { ok: false; erro: ErroSinal }> {
  const pagamento = await prisma.pagamentoSinal.findUnique({ where: { pedidoId } })
  if (!pagamento || pagamento.status === 'estornado') return { ok: true }
  if (pagamento.status !== 'aprovado') return { ok: true }

  if (pagamento.paymentId) {
    try {
      await estornarPagamento(pagamento.paymentId)
    } catch (error) {
      const mensagem = error instanceof FalhaProvedor ? error.message : 'Não foi possível estornar o sinal.'
      return { ok: false, erro: erroSinal('ESTORNO_FALHOU', mensagem, 409) }
    }
  }

  await prisma.pagamentoSinal.update({
    where: { id: pagamento.id },
    data: { status: 'estornado', estornadoEm: agora },
  })
  return { ok: true }
}
