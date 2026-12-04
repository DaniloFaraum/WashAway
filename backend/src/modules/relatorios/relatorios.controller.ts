import type { Request, Response } from 'express'
import { intervaloDoPeriodo, validarFiltroRelatorio } from './periodo.js'
import { gerarRelatorio } from './relatorios.service.js'

export async function index(req: Request, res: Response) {
  const filtro = validarFiltroRelatorio(req.query)
  if ('erro' in filtro) {
    res.status(400).json({ error: filtro.erro })
    return
  }
  res.json(await gerarRelatorio(req.auth!.id, intervaloDoPeriodo(filtro)))
}
