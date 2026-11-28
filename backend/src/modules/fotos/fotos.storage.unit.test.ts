import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apagarArquivoFoto, caminhoPublico, gravarArquivoFoto, lerArquivoFoto, pastaUploads } from './fotos.storage.js'

let pasta: string

beforeEach(() => {
  pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'washaway-uploads-'))
  vi.stubEnv('UPLOADS_DIR', pasta)
})
afterEach(() => {
  vi.unstubAllEnvs()
  fs.rmSync(pasta, { recursive: true, force: true })
})

describe('storage local de fotos', () => {
  it('usa UPLOADS_DIR e cai em ./uploads quando não definido', () => {
    expect(pastaUploads()).toBe(pasta)
    vi.stubEnv('UPLOADS_DIR', '')
    expect(pastaUploads()).toBe(path.resolve(process.cwd(), 'uploads'))
  })

  it('grava com nome aleatório e extensão do MIME, e lê de volta o mesmo conteúdo', () => {
    const conteudo = Buffer.from([1, 2, 3, 4])
    const nome = gravarArquivoFoto(conteudo, 'image/png')
    expect(nome).toMatch(/^[0-9a-f]{32}\.png$/)
    expect(lerArquivoFoto(nome)?.equals(conteudo)).toBe(true)
    expect(gravarArquivoFoto(conteudo, 'image/png')).not.toBe(nome)
  })

  it('cria a pasta de uploads se ela não existir', () => {
    const subpasta = path.join(pasta, 'nova', 'pasta')
    vi.stubEnv('UPLOADS_DIR', subpasta)
    gravarArquivoFoto(Buffer.from('x'), 'image/jpeg')
    expect(fs.existsSync(subpasta)).toBe(true)
  })

  it('apagar remove o arquivo e ignora vazio ou inexistente', () => {
    const nome = gravarArquivoFoto(Buffer.from('x'), 'image/jpeg')
    apagarArquivoFoto(nome)
    expect(lerArquivoFoto(nome)).toBeNull()
    expect(() => apagarArquivoFoto(nome)).not.toThrow()
    expect(() => apagarArquivoFoto(null)).not.toThrow()
    expect(() => apagarArquivoFoto('')).not.toThrow()
  })

  it('lerArquivoFoto não sai da pasta de uploads (path traversal)', () => {
    fs.writeFileSync(path.join(path.dirname(pasta), 'segredo-fora.txt'), 'segredo')
    expect(lerArquivoFoto('../segredo-fora.txt')).toBeNull()
    expect(lerArquivoFoto('..')).toBeNull()
    expect(lerArquivoFoto('')).toBeNull()
    fs.rmSync(path.join(path.dirname(pasta), 'segredo-fora.txt'))
  })

  it('lerArquivoFoto devolve null para diretório e para arquivo inexistente', () => {
    fs.mkdirSync(path.join(pasta, 'subdir'))
    expect(lerArquivoFoto('subdir')).toBeNull()
    expect(lerArquivoFoto('nao-existe.png')).toBeNull()
  })

  it('caminhoPublico prefixa /uploads/', () => {
    expect(caminhoPublico('abc.png')).toBe('/uploads/abc.png')
  })
})
