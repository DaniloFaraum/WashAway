import type { Prisma } from '@prisma/client'
import type { Autenticacao } from '../../auth/types.js'
import { prisma } from '../../config/prisma.js'
import { apagarArquivoFoto, caminhoPublico, gravarArquivoFoto, lerArquivoFoto } from './fotos.storage.js'
import {
  ehUrlExternaDeFoto,
  erroFoto,
  MAX_FOTOS_POR_PEDIDO,
  mimeDoBuffer,
  paraFotoPublica,
  validarArquivoFoto,
  type ErroFoto,
  type FotoPublica,
} from './fotos.validation.js'

type Tx = Prisma.TransactionClient

const selectFoto = { id: true, url: true, ordem: true, pedidoId: true, caminho: true } as const

function ok<T>(valor: T): { ok: true; valor: T } {
  return { ok: true, valor }
}

function falha(erro: ErroFoto): { ok: false; erro: ErroFoto } {
  return { ok: false, erro }
}

async function contarPendentes(clienteId: string, tx: Tx | typeof prisma = prisma) {
  return tx.fotoPedido.count({ where: { clienteId, pedidoId: null } })
}

async function contarDoPedido(pedidoId: string, tx: Tx | typeof prisma = prisma) {
  return tx.fotoPedido.count({ where: { pedidoId } })
}

async function gravarFoto(
  clienteId: string,
  buffer: Buffer,
  pedidoId: string | null,
  ordem: number,
  tx: Tx | typeof prisma = prisma,
): Promise<{ ok: true; valor: FotoPublica } | { ok: false; erro: ErroFoto }> {
  const validacao = validarArquivoFoto(buffer)
  if ('codigo' in validacao) return falha(validacao)

  const caminho = gravarArquivoFoto(buffer, validacao.mime)
  try {
    const foto = await tx.fotoPedido.create({
      data: {
        clienteId,
        pedidoId,
        caminho,
        url: caminhoPublico(caminho),
        ordem,
      },
      select: selectFoto,
    })
    return ok(paraFotoPublica(foto))
  } catch (error) {
    apagarArquivoFoto(caminho)
    throw error
  }
}

export async function listarFotosPendentes(clienteId: string): Promise<FotoPublica[]> {
  const fotos = await prisma.fotoPedido.findMany({
    where: { clienteId, pedidoId: null },
    select: selectFoto,
    orderBy: [{ ordem: 'asc' }, { criadoEm: 'asc' }],
  })
  return fotos.map(paraFotoPublica)
}

export async function criarFotoPendente(
  clienteId: string,
  buffer: Buffer,
): Promise<{ ok: true; valor: FotoPublica } | { ok: false; erro: ErroFoto }> {
  const total = await contarPendentes(clienteId)
  if (total >= MAX_FOTOS_POR_PEDIDO) {
    return falha(erroFoto('LIMITE_FOTOS', `Envie no máximo ${MAX_FOTOS_POR_PEDIDO} fotos.`))
  }
  return gravarFoto(clienteId, buffer, null, total)
}

export async function removerFotoPendente(
  clienteId: string,
  id: string,
): Promise<{ ok: true } | { ok: false; erro: ErroFoto }> {
  const foto = await prisma.fotoPedido.findFirst({
    where: { id, clienteId, pedidoId: null },
    select: { id: true, caminho: true },
  })
  if (!foto) return falha(erroFoto('FOTO_NAO_ENCONTRADA', 'Foto não encontrada.', 404))
  await prisma.fotoPedido.delete({ where: { id: foto.id } })
  apagarArquivoFoto(foto.caminho)
  return { ok: true }
}

export async function listarFotosDoPedido(
  clienteId: string,
  pedidoId: string,
): Promise<{ ok: true; valor: FotoPublica[] } | { ok: false; erro: ErroFoto }> {
  const pedido = await prisma.pedido.findFirst({ where: { id: pedidoId, clienteId }, select: { id: true } })
  if (!pedido) return falha(erroFoto('PEDIDO_NAO_ENCONTRADO', 'Pedido não encontrado.', 404))
  const fotos = await prisma.fotoPedido.findMany({
    where: { pedidoId, clienteId },
    select: selectFoto,
    orderBy: [{ ordem: 'asc' }, { criadoEm: 'asc' }],
  })
  return ok(fotos.map(paraFotoPublica))
}

export async function adicionarFotoAoPedido(
  clienteId: string,
  pedidoId: string,
  buffer: Buffer,
): Promise<{ ok: true; valor: FotoPublica } | { ok: false; erro: ErroFoto }> {
  const pedido = await prisma.pedido.findFirst({ where: { id: pedidoId, clienteId }, select: { id: true } })
  if (!pedido) return falha(erroFoto('PEDIDO_NAO_ENCONTRADO', 'Pedido não encontrado.', 404))
  const total = await contarDoPedido(pedidoId)
  if (total >= MAX_FOTOS_POR_PEDIDO) {
    return falha(erroFoto('LIMITE_FOTOS', `Envie no máximo ${MAX_FOTOS_POR_PEDIDO} fotos.`))
  }
  return gravarFoto(clienteId, buffer, pedidoId, total)
}

export async function substituirFotoDoPedido(
  clienteId: string,
  pedidoId: string,
  fotoId: string,
  buffer: Buffer,
): Promise<{ ok: true; valor: FotoPublica } | { ok: false; erro: ErroFoto }> {
  const pedido = await prisma.pedido.findFirst({ where: { id: pedidoId, clienteId }, select: { id: true } })
  if (!pedido) return falha(erroFoto('PEDIDO_NAO_ENCONTRADO', 'Pedido não encontrado.', 404))

  const atual = await prisma.fotoPedido.findFirst({
    where: { id: fotoId, pedidoId, clienteId },
    select: { id: true, caminho: true, ordem: true },
  })
  if (!atual) return falha(erroFoto('FOTO_NAO_ENCONTRADA', 'Foto não encontrada.', 404))

  const validacao = validarArquivoFoto(buffer)
  if ('codigo' in validacao) return falha(validacao)

  const caminho = gravarArquivoFoto(buffer, validacao.mime)
  try {
    const foto = await prisma.fotoPedido.update({
      where: { id: atual.id },
      data: { caminho, url: caminhoPublico(caminho) },
      select: selectFoto,
    })
    apagarArquivoFoto(atual.caminho)
    return ok(paraFotoPublica(foto))
  } catch (error) {
    apagarArquivoFoto(caminho)
    throw error
  }
}

export async function removerFotoDoPedido(
  clienteId: string,
  pedidoId: string,
  fotoId: string,
): Promise<{ ok: true } | { ok: false; erro: ErroFoto }> {
  const pedido = await prisma.pedido.findFirst({ where: { id: pedidoId, clienteId }, select: { id: true } })
  if (!pedido) return falha(erroFoto('PEDIDO_NAO_ENCONTRADO', 'Pedido não encontrado.', 404))

  const foto = await prisma.fotoPedido.findFirst({
    where: { id: fotoId, pedidoId, clienteId },
    select: { id: true, caminho: true },
  })
  if (!foto) return falha(erroFoto('FOTO_NAO_ENCONTRADA', 'Foto não encontrada.', 404))
  await prisma.fotoPedido.delete({ where: { id: foto.id } })
  apagarArquivoFoto(foto.caminho)
  return { ok: true }
}

export async function vincularFotosAoPedido(
  tx: Tx,
  clienteId: string,
  pedidoId: string,
  fotoIds: string[],
): Promise<{ ok: true } | { ok: false; erro: ErroFoto }> {
  if (fotoIds.length === 0) return { ok: true }
  if (fotoIds.length > MAX_FOTOS_POR_PEDIDO) {
    return falha(erroFoto('LIMITE_FOTOS', `Envie no máximo ${MAX_FOTOS_POR_PEDIDO} fotos.`))
  }

  const encontradas = await tx.fotoPedido.findMany({
    where: { id: { in: fotoIds }, clienteId, pedidoId: null },
    select: { id: true },
  })
  if (encontradas.length !== fotoIds.length) {
    return falha(erroFoto('FOTO_INVALIDA', 'Uma ou mais fotos não foram encontradas.'))
  }

  for (const [ordem, id] of fotoIds.entries()) {
    await tx.fotoPedido.update({ where: { id }, data: { pedidoId, ordem } })
  }
  return { ok: true }
}

export type ArquivoFoto =
  | { ok: true; arquivo: { buffer: Buffer; mime: string } }
  | { ok: true; redirecionar: string }
  | { ok: false; erro: ErroFoto }

export async function obterArquivoFoto(auth: Autenticacao, fotoId: string): Promise<ArquivoFoto> {
  const foto = await prisma.fotoPedido.findUnique({
    where: { id: fotoId },
    select: {
      id: true,
      url: true,
      caminho: true,
      clienteId: true,
      pedido: { select: { lavaRapidoId: true } },
    },
  })
  if (!foto) return falha(erroFoto('FOTO_NAO_ENCONTRADA', 'Foto não encontrada.', 404))

  const dono = auth.tipo === 'cliente' && foto.clienteId === auth.id
  const empresaDoPedido = auth.tipo === 'lavaRapido' && foto.pedido?.lavaRapidoId === auth.id
  if (!dono && !empresaDoPedido) {
    return falha(erroFoto('FOTO_NAO_ENCONTRADA', 'Foto não encontrada.', 404))
  }

  if (ehUrlExternaDeFoto(foto.url, foto.caminho)) {
    return { ok: true, redirecionar: foto.url }
  }

  const nome = foto.caminho || foto.url.replace(/^.*\//, '')
  const buffer = lerArquivoFoto(nome)
  if (!buffer) return falha(erroFoto('FOTO_NAO_ENCONTRADA', 'Foto não encontrada.', 404))
  return { ok: true, arquivo: { buffer, mime: mimeDoBuffer(buffer) ?? 'application/octet-stream' } }
}
