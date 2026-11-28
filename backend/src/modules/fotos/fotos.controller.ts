import type { Request, Response } from 'express'
import {
  adicionarFotoAoPedido,
  criarFotoPendente,
  listarFotosDoPedido,
  listarFotosPendentes,
  obterArquivoFoto,
  removerFotoDoPedido,
  removerFotoPendente,
  substituirFotoDoPedido,
} from './fotos.service.js'
import { erroFoto, FalhaFoto, type ErroFoto } from './fotos.validation.js'

function responderErro(res: Response, erro: ErroFoto) {
  res.status(erro.status).json({ error: erro.error, codigo: erro.codigo })
}

function bufferDaRequisicao(req: Request): Buffer | ErroFoto {
  const arquivo = req.file
  if (!arquivo?.buffer?.length) return erroFoto('FOTO_AUSENTE', 'Envie uma foto do veículo no campo foto.')
  return arquivo.buffer
}

export async function listarPendentes(req: Request, res: Response) {
  res.json(await listarFotosPendentes(req.auth!.id))
}

export async function criarPendente(req: Request, res: Response) {
  const buffer = bufferDaRequisicao(req)
  if (!Buffer.isBuffer(buffer)) {
    responderErro(res, buffer)
    return
  }
  const resultado = await criarFotoPendente(req.auth!.id, buffer)
  if (!resultado.ok) {
    responderErro(res, resultado.erro)
    return
  }
  res.status(201).json(resultado.valor)
}

export async function removerPendente(req: Request, res: Response) {
  const resultado = await removerFotoPendente(req.auth!.id, req.params.id)
  if (!resultado.ok) {
    responderErro(res, resultado.erro)
    return
  }
  res.status(204).end()
}

export async function listarDoPedido(req: Request, res: Response) {
  const resultado = await listarFotosDoPedido(req.auth!.id, req.params.id)
  if (!resultado.ok) {
    responderErro(res, resultado.erro)
    return
  }
  res.json(resultado.valor)
}

export async function adicionarAoPedido(req: Request, res: Response) {
  const buffer = bufferDaRequisicao(req)
  if (!Buffer.isBuffer(buffer)) {
    responderErro(res, buffer)
    return
  }
  const resultado = await adicionarFotoAoPedido(req.auth!.id, req.params.id, buffer)
  if (!resultado.ok) {
    responderErro(res, resultado.erro)
    return
  }
  res.status(201).json(resultado.valor)
}

export async function substituirNoPedido(req: Request, res: Response) {
  const buffer = bufferDaRequisicao(req)
  if (!Buffer.isBuffer(buffer)) {
    responderErro(res, buffer)
    return
  }
  const resultado = await substituirFotoDoPedido(req.auth!.id, req.params.id, req.params.fotoId, buffer)
  if (!resultado.ok) {
    responderErro(res, resultado.erro)
    return
  }
  res.json(resultado.valor)
}

export async function removerDoPedido(req: Request, res: Response) {
  const resultado = await removerFotoDoPedido(req.auth!.id, req.params.id, req.params.fotoId)
  if (!resultado.ok) {
    responderErro(res, resultado.erro)
    return
  }
  res.status(204).end()
}

export async function servirArquivo(req: Request, res: Response) {
  const resultado = await obterArquivoFoto(req.auth!, req.params.id)
  if (!resultado.ok) {
    responderErro(res, resultado.erro)
    return
  }
  if ('redirecionar' in resultado) {
    res.redirect(resultado.redirecionar)
    return
  }
  res.setHeader('Content-Type', resultado.arquivo.mime)
  res.setHeader('Cache-Control', 'private, max-age=300')
  res.send(resultado.arquivo.buffer)
}

export function tratarErroUpload(err: unknown, _req: Request, res: Response, next: (erro?: unknown) => void) {
  if (err instanceof FalhaFoto) {
    responderErro(res, { status: err.status, error: err.message, codigo: err.codigo })
    return
  }
  if (err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === 'LIMIT_FILE_SIZE') {
    responderErro(res, erroFoto('FOTO_GRANDE_DEMAIS', 'A foto pode ter no máximo 5 MB.'))
    return
  }
  if (err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === 'LIMIT_UNEXPECTED_FILE') {
    responderErro(res, erroFoto('DADOS_INVALIDOS', 'Envie a foto no campo foto.'))
    return
  }
  next(err)
}
