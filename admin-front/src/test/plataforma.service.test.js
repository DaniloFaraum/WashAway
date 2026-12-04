import { createServer } from 'node:http'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { entrarInterno } from '../login/service/internos.service.js'
import { getRelatorioPlataforma } from '../pages/plataforma/service/plataforma.service.js'
import { normalizeRelatorioPlataforma } from '../pages/plataforma/service/plataforma.model.js'
import { limparSessao, setToken } from '../login/sessao.storage.js'

const RELATORIO = {
  periodo: 'mes',
  dataInicio: '2026-12-01',
  dataFim: '2026-12-31',
  inicio: '2026-12-01T03:00:00.000Z',
  fim: '2027-01-01T03:00:00.000Z',
  clientesCadastrados: 20,
  clientesAtivos: 8,
  empresasCadastradas: 6,
  empresasAtivas: 4,
  faturamento: 1930,
}

function startStubBackend() {
  const chamadas = []
  const server = createServer(async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const body = Buffer.concat(chunks).toString()
    chamadas.push({ method: req.method, url: req.url, authorization: req.headers.authorization ?? null, body })
    res.setHeader('Content-Type', 'application/json')
    const { pathname, searchParams } = new URL(req.url, 'http://stub')

    if (pathname === '/auth/interno/login') {
      const credenciais = JSON.parse(body || '{}')
      if (credenciais.senha !== 'demo1234') {
        res.writeHead(401)
        res.end(JSON.stringify({ error: 'E-mail ou senha incorretos' }))
        return
      }
      res.writeHead(200)
      res.end(
        JSON.stringify({
          token: 'token-interno',
          expiraEm: '2026-12-11T00:00:00.000Z',
          interno: {
            id: 'interno-1',
            nome: 'Equipe',
            email: 'dev@washaway.dev',
            senha: 'nao-pode-sair',
            permissoes: credenciais.email === 'sem-admin@washaway.dev' ? [] : ['admin'],
          },
        }),
      )
      return
    }

    if (pathname === '/interno/relatorios') {
      if (searchParams.get('periodo') === 'ano') {
        res.writeHead(400)
        res.end(JSON.stringify({ error: 'periodo inválido — use dia, semana, mes, trimestre' }))
        return
      }
      res.writeHead(200)
      res.end(JSON.stringify(RELATORIO))
      return
    }

    res.writeHead(404)
    res.end(JSON.stringify({ error: 'Not found' }))
  })

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      resolve({ server, baseUrl: `http://127.0.0.1:${port}`, chamadas })
    })
  })
}

describe('plataforma', () => {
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

  it('entrarInterno manda e-mail e senha e não devolve a senha', async () => {
    const sessao = await entrarInterno({ email: 'dev@washaway.dev', senha: 'demo1234' }, baseUrl)

    expect(JSON.parse(chamadas.at(-1).body)).toEqual({ email: 'dev@washaway.dev', senha: 'demo1234' })
    expect(sessao).toEqual({
      token: 'token-interno',
      interno: { id: 'interno-1', nome: 'Equipe', email: 'dev@washaway.dev', permissoes: ['admin'] },
    })
    expect(sessao.interno).not.toHaveProperty('senha')
  })

  it('entrarInterno traduz 401', async () => {
    await expect(entrarInterno({ email: 'dev@washaway.dev', senha: 'errada' }, baseUrl)).rejects.toThrow(
      'E-mail ou senha inválidos.',
    )
  })

  it('getRelatorioPlataforma manda período, data e o token, sem lavaRapidoId', async () => {
    setToken('token-interno')

    const relatorio = await getRelatorioPlataforma('mes', '2026-12-04', baseUrl)

    expect(chamadas.at(-1)).toMatchObject({
      method: 'GET',
      url: '/interno/relatorios?periodo=mes&data=2026-12-04',
      authorization: 'Bearer token-interno',
    })
    expect(relatorio).toEqual({
      periodo: 'mes',
      dataInicio: '2026-12-01',
      dataFim: '2026-12-31',
      clientesCadastrados: 20,
      clientesAtivos: 8,
      empresasCadastradas: 6,
      empresasAtivas: 4,
      faturamento: 1930,
    })
  })

  it('erro do backend vai junto em mensagemBackend', async () => {
    await expect(getRelatorioPlataforma('ano', null, baseUrl)).rejects.toMatchObject({
      status: 400,
      mensagemBackend: 'periodo inválido — use dia, semana, mes, trimestre',
    })
  })

  it('normalizeRelatorioPlataforma zera números ausentes', () => {
    expect(normalizeRelatorioPlataforma({ periodo: 'dia', dataInicio: '2026-12-04', dataFim: '2026-12-04' })).toEqual({
      periodo: 'dia',
      dataInicio: '2026-12-04',
      dataFim: '2026-12-04',
      clientesCadastrados: 0,
      clientesAtivos: 0,
      empresasCadastradas: 0,
      empresasAtivas: 0,
      faturamento: 0,
    })
  })
})
