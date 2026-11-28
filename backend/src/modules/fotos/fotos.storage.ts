import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { MIME_PARA_EXTENSAO, type MimeFoto } from './fotos.validation.js'

export function pastaUploads(): string {
  return process.env.UPLOADS_DIR || path.resolve(process.cwd(), 'uploads')
}

export function garantirPastaUploads(): string {
  const pasta = pastaUploads()
  fs.mkdirSync(pasta, { recursive: true })
  return pasta
}

export function gravarArquivoFoto(buffer: Buffer, mime: MimeFoto): string {
  const pasta = garantirPastaUploads()
  const nome = `${randomBytes(16).toString('hex')}.${MIME_PARA_EXTENSAO[mime]}`
  fs.writeFileSync(path.join(pasta, nome), buffer)
  return nome
}

export function apagarArquivoFoto(caminho: string | null | undefined): void {
  if (!caminho) return
  const arquivo = path.join(pastaUploads(), caminho)
  if (fs.existsSync(arquivo)) fs.unlinkSync(arquivo)
}

export function caminhoPublico(arquivo: string): string {
  return `/uploads/${arquivo}`
}

export function lerArquivoFoto(nome: string): Buffer | null {
  const seguro = path.basename(nome)
  if (!seguro || seguro === '.' || seguro === '..') return null
  const base = path.resolve(pastaUploads())
  const alvo = path.resolve(base, seguro)
  if (alvo !== base && !alvo.startsWith(base + path.sep)) return null
  if (!fs.existsSync(alvo) || !fs.statSync(alvo).isFile()) return null
  return fs.readFileSync(alvo)
}
