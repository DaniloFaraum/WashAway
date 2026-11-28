import { Router } from 'express'
import multer from 'multer'
import { asyncHandler } from '../../middlewares/asyncHandler.js'
import { autenticar } from '../../middlewares/autenticar.js'
import {
  adicionarAoPedido,
  criarPendente,
  listarDoPedido,
  listarPendentes,
  removerDoPedido,
  removerPendente,
  servirArquivo,
  substituirNoPedido,
  tratarErroUpload,
} from './fotos.controller.js'
import { FalhaFoto, MAX_BYTES_FOTO, mimeDeclaradoAceito } from './fotos.validation.js'

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES_FOTO, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (mimeDeclaradoAceito(file.mimetype)) {
      cb(null, true)
      return
    }
    cb(new FalhaFoto(400, 'FORMATO_INVALIDO', 'Envie uma foto em JPEG ou PNG.'))
  },
})

function receberFoto() {
  return [upload.single('foto'), tratarErroUpload]
}

export const fotosPendentesRouter = Router()
fotosPendentesRouter.use(autenticar('cliente'))
fotosPendentesRouter.get('/', asyncHandler(listarPendentes))
fotosPendentesRouter.post('/', ...receberFoto(), asyncHandler(criarPendente))
fotosPendentesRouter.delete('/:id', asyncHandler(removerPendente))

export const fotosPedidoClienteRouter = Router({ mergeParams: true })
fotosPedidoClienteRouter.use(autenticar('cliente'))
fotosPedidoClienteRouter.get('/', asyncHandler(listarDoPedido))
fotosPedidoClienteRouter.post('/', ...receberFoto(), asyncHandler(adicionarAoPedido))
fotosPedidoClienteRouter.put('/:fotoId', ...receberFoto(), asyncHandler(substituirNoPedido))
fotosPedidoClienteRouter.delete('/:fotoId', asyncHandler(removerDoPedido))

export const fotosArquivoRouter = Router()
fotosArquivoRouter.get('/:id/arquivo', autenticar('cliente', 'lavaRapido'), asyncHandler(servirArquivo))
