import { Router } from 'express'
import express from 'express'
import { asyncHandler } from '../../middlewares/asyncHandler.js'
import { autenticar } from '../../middlewares/autenticar.js'
import { consultar, gerar, receberWebhook, sandboxCheckout } from './sinal.controller.js'

export const sinalClienteRouter = Router({ mergeParams: true })

sinalClienteRouter.use(autenticar('cliente'))
sinalClienteRouter.get('/', asyncHandler(consultar))
sinalClienteRouter.post('/', asyncHandler(gerar))

export const webhookMercadoPagoRouter = Router()
webhookMercadoPagoRouter.use(express.urlencoded({ extended: false }))
webhookMercadoPagoRouter.get('/sandbox-checkout', asyncHandler(sandboxCheckout))
webhookMercadoPagoRouter.post('/sandbox-checkout', asyncHandler(sandboxCheckout))
webhookMercadoPagoRouter.post('/', asyncHandler(receberWebhook))
