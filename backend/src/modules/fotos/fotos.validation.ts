export const MAX_FOTOS_POR_PEDIDO = 5
export const MAX_BYTES_FOTO = 5 * 1024 * 1024

export const MIME_PARA_EXTENSAO = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
} as const

export type MimeFoto = keyof typeof MIME_PARA_EXTENSAO
export type MimeDetectado = MimeFoto | 'image/webp'

export type CodigoErroFoto =
  | 'FORMATO_INVALIDO'
  | 'FOTO_GRANDE_DEMAIS'
  | 'LIMITE_FOTOS'
  | 'FOTO_AUSENTE'
  | 'FOTO_INVALIDA'
  | 'FOTO_NAO_ENCONTRADA'
  | 'PEDIDO_NAO_ENCONTRADO'
  | 'DADOS_INVALIDOS'

export type ErroFoto = {
  status: 400 | 404 | 409
  error: string
  codigo: CodigoErroFoto
}

export class FalhaFoto extends Error {
  readonly status: ErroFoto['status']
  readonly codigo: CodigoErroFoto

  constructor(status: ErroFoto['status'], codigo: CodigoErroFoto, message: string) {
    super(message)
    this.name = 'FalhaFoto'
    this.status = status
    this.codigo = codigo
  }
}

export function erroFoto(codigo: CodigoErroFoto, error: string, status: ErroFoto['status'] = 400): ErroFoto {
  return { status, error, codigo }
}

export function mimeDoBuffer(buffer: Buffer): MimeDetectado | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg'
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png'
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp'
  }
  return null
}

export function mimeDeclaradoAceito(mime: string): boolean {
  const normalizado = mime.toLowerCase()
  return (
    normalizado === 'application/octet-stream' ||
    normalizado === 'image/jpg' ||
    normalizado in MIME_PARA_EXTENSAO
  )
}

export function validarArquivoFoto(buffer: Buffer, tamanhoInformado?: number): ErroFoto | { mime: MimeFoto } {
  const tamanho = tamanhoInformado ?? buffer.length
  if (tamanho <= 0) return erroFoto('FOTO_AUSENTE', 'Envie uma foto do veículo.')
  if (tamanho > MAX_BYTES_FOTO) return erroFoto('FOTO_GRANDE_DEMAIS', 'A foto pode ter no máximo 5 MB.')
  const mime = mimeDoBuffer(buffer)
  if (!mime || !(mime in MIME_PARA_EXTENSAO)) {
    return erroFoto('FORMATO_INVALIDO', 'Envie uma foto em JPEG ou PNG.')
  }
  return { mime: mime as MimeFoto }
}

export function validarFotoIds(valor: unknown): ErroFoto | { fotoIds: string[] } {
  if (valor === undefined || valor === null) return { fotoIds: [] }
  if (!Array.isArray(valor)) return erroFoto('DADOS_INVALIDOS', 'Lista de fotos inválida.')
  if (valor.length > MAX_FOTOS_POR_PEDIDO) {
    return erroFoto('LIMITE_FOTOS', `Envie no máximo ${MAX_FOTOS_POR_PEDIDO} fotos.`)
  }
  if (!valor.every((id) => typeof id === 'string' && id.trim() !== '')) {
    return erroFoto('DADOS_INVALIDOS', 'Lista de fotos inválida.')
  }
  const fotoIds = valor.map((id) => id.trim())
  if (new Set(fotoIds).size !== fotoIds.length) return erroFoto('DADOS_INVALIDOS', 'Foto repetida no pedido.')
  return { fotoIds }
}

export type FotoPublica = {
  id: string
  url: string
  ordem: number
  pedidoId: string | null
}

export function basePublicaDaApi(): string {
  return (process.env.PUBLIC_API_BASE_URL ?? 'http://localhost:4000').replace(/\/$/, '')
}

export function urlDoArquivoAutenticado(fotoId: string): string {
  return `${basePublicaDaApi()}/fotos/${encodeURIComponent(fotoId)}/arquivo`
}

export function urlPublicaDaFoto(url: string): string {
  if (/^https?:\/\//i.test(url)) return url
  const base = basePublicaDaApi()
  return url.startsWith('/') ? `${base}${url}` : `${base}/${url}`
}

export function ehUrlExternaDeFoto(url: string, caminho?: string | null): boolean {
  if (caminho) return false
  if (!/^https?:\/\//i.test(url)) return false
  if (/\/uploads\//i.test(url)) return false
  if (/\/fotos\/[^/]+\/arquivo/i.test(url)) return false
  return true
}

export function paraFotoPublica(foto: {
  id: string
  url: string
  ordem: number
  pedidoId: string | null
  caminho?: string | null
}): FotoPublica {
  return {
    id: foto.id,
    url: ehUrlExternaDeFoto(foto.url, foto.caminho) ? foto.url : urlDoArquivoAutenticado(foto.id),
    ordem: foto.ordem,
    pedidoId: foto.pedidoId,
  }
}
