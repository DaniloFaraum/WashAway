import { createServer } from 'node:http'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { getRelatorio } from '../pages/relatorios/service/relatorios.service.js'
import {
  dataDoPeriodoVizinho,
  descreverPeriodo,
  formatarValor,
  normalizeRelatorio,
  percentual,
} from '../pages/relatorios/service/relatorios.model.js'
import { limparSessao, setToken } from '../login/sessao.storage.js'

const RELATORIO_DO_BACKEND = {
  periodo: 'semana',
  dataInicio: '2026-11-30',
  dataFim: '2026-12-06',
  inicio: '2026-11-30T03:00:00.000Z',
  fim: '2026-12-07T03:00:00.000Z',
  faturamento: 505.4,
  totalPedidos: 11,
  pedidosPorStatus: { pendente: 1, aceito: 1, recusado: 2, em_andamento: 1, concluido: 6 },
  clientes: 5,
  clientesRecorrentes: 3,
}

function startStubBackend() {
  const chamadas = []
  const server = createServer((req, res) => {
    chamadas.push({ method: req.method, url: req.url, authorization: req.headers.authorization ?? null })
    res.setHeader('Content-Type', 'application/json')
    const { pathname, searchParams } = new URL(req.url, 'http://stub')
    if (pathname !== '/relatorios') {
      res.writeHead(404)
      res.end(JSON.stringify({ error: 'Not found' }))
      return
    }
    if (searchParams.get('periodo') === 'ano') {
      res.writeHead(400)
      res.end(JSON.stringify({ error: 'periodo inválido — use dia, semana, mes, trimestre' }))
      return
    }
    res.writeHead(200)
    res.end(JSON.stringify(RELATORIO_DO_BACKEND))
  })

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      resolve({ server, baseUrl: `http://127.0.0.1:${port}`, chamadas })
    })
  })
}

describe('relatorios.service', () => {
  let server
  let baseUrl
  let chamadas

  beforeAll(async () => {
    ;({ server, baseUrl, chamadas } = await startStubBackend())
  })

  afterAll(() => {
    server.close()
  })

  afterEach(() => {
    limparSessao()
  })

  it('getRelatorio manda período, data e o token da sessão, sem lavaRapidoId', async () => {
    setToken('token-da-empresa')

    const relatorio = await getRelatorio('semana', '2026-12-04', baseUrl)

    expect(chamadas.at(-1)).toEqual({
      method: 'GET',
      url: '/relatorios?periodo=semana&data=2026-12-04',
      authorization: 'Bearer token-da-empresa',
    })
    expect(relatorio).toEqual({
      periodo: 'semana',
      dataInicio: '2026-11-30',
      dataFim: '2026-12-06',
      faturamento: 505.4,
      totalPedidos: 11,
      pedidosPorStatus: { pendente: 1, aceito: 1, em_andamento: 1, concluido: 6, recusado: 2 },
      clientes: 5,
      clientesRecorrentes: 3,
    })
  })

  it('getRelatorio sem data não manda o parâmetro (o backend usa hoje)', async () => {
    await getRelatorio('mes', null, baseUrl)

    expect(chamadas.at(-1).url).toBe('/relatorios?periodo=mes')
  })

  it('erro do backend vai junto em mensagemBackend', async () => {
    await expect(getRelatorio('ano', null, baseUrl)).rejects.toMatchObject({
      status: 400,
      mensagemBackend: 'periodo inválido — use dia, semana, mes, trimestre',
    })
  })
})

describe('relatorios.model', () => {
  it('normalizeRelatorio zera status e números ausentes', () => {
    expect(normalizeRelatorio({ periodo: 'dia', dataInicio: '2026-12-04', dataFim: '2026-12-04', pedidosPorStatus: { concluido: 2 } })).toEqual({
      periodo: 'dia',
      dataInicio: '2026-12-04',
      dataFim: '2026-12-04',
      faturamento: 0,
      totalPedidos: 0,
      pedidosPorStatus: { pendente: 0, aceito: 0, em_andamento: 0, concluido: 2, recusado: 0 },
      clientes: 0,
      clientesRecorrentes: 0,
    })
  })

  it('descreverPeriodo mostra um dia só ou o intervalo', () => {
    expect(descreverPeriodo({ dataInicio: '2026-12-04', dataFim: '2026-12-04' })).toBe('04/12/2026')
    expect(descreverPeriodo({ dataInicio: '2026-11-30', dataFim: '2026-12-06' })).toBe('30/11/2026 a 06/12/2026')
  })

  it('dataDoPeriodoVizinho cai na véspera do início ou no dia seguinte ao fim', () => {
    const dezembro = { dataInicio: '2026-12-01', dataFim: '2026-12-31' }

    expect(dataDoPeriodoVizinho(dezembro, -1)).toBe('2026-11-30')
    expect(dataDoPeriodoVizinho(dezembro, 1)).toBe('2027-01-01')
    expect(dataDoPeriodoVizinho({ dataInicio: '2028-03-01', dataFim: '2028-03-01' }, -1)).toBe('2028-02-29')
  })

  it('formatarValor usa vírgula nos centavos e ponto no milhar', () => {
    expect(formatarValor(0)).toBe('R$ 0,00')
    expect(formatarValor(505.4)).toBe('R$ 505,40')
    expect(formatarValor(12345.5)).toBe('R$ 12.345,50')
    expect(formatarValor(1234567.891)).toBe('R$ 1.234.567,89')
  })

  it('percentual trata total zero', () => {
    expect(percentual(3, 12)).toBe(25)
    expect(percentual(0, 0)).toBe(0)
    expect(percentual(5, 0)).toBe(0)
  })
})
