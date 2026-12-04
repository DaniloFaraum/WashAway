import { Router } from 'express'
import { asyncHandler } from '../../middlewares/asyncHandler.js'
import { autenticar } from '../../middlewares/autenticar.js'
import { autorizar } from '../../middlewares/autorizar.js'
import { internoAtivo } from '../internos/internos.middleware.js'
import { index } from './relatoriosPlataforma.controller.js'

// Administrador da plataforma (I16): o perfil é o usuário interno com
// permissão `admin` (i17-interno-exclusao). A empresa do lava-rápido não vê
// estes números — o relatório dela continua em GET /relatorios.
export const relatoriosPlataformaRouter = Router()

relatoriosPlataformaRouter.use(autenticar('interno'), autorizar('admin'), asyncHandler(internoAtivo('admin')))
relatoriosPlataformaRouter.get('/', asyncHandler(index))
