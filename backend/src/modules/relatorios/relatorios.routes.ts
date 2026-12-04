import { Router } from 'express'
import { asyncHandler } from '../../middlewares/asyncHandler.js'
import { autenticar } from '../../middlewares/autenticar.js'
import { index } from './relatorios.controller.js'

export const relatoriosRouter = Router()

relatoriosRouter.get('/', autenticar('lavaRapido'), asyncHandler(index))
