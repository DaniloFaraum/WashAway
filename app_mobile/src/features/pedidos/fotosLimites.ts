export const MAX_FOTOS_POR_PEDIDO = 5
export const MAX_BYTES_FOTO = 5 * 1024 * 1024

export const MIME_FOTO_PERMITIDOS = ['image/jpeg', 'image/png'] as const

export type MimeFoto = (typeof MIME_FOTO_PERMITIDOS)[number]

export function mimeDaExtensao(nome: string): MimeFoto {
  const ext = nome.split('.').pop()?.toLowerCase()
  if (ext === 'png') return 'image/png'
  return 'image/jpeg'
}

export function nomeDaFoto(uri: string, mime: string): string {
  const ext = mime === 'image/png' ? 'png' : 'jpg'
  const base = uri.split('/').pop()?.split('?')[0] || `foto.${ext}`
  return base.includes('.') ? base : `${base}.${ext}`
}

export function mimeDaFotoPermitido(mime: string, nome?: string): boolean {
  const tipo = (mime || '').toLowerCase()
  if (tipo === 'image/jpeg' || tipo === 'image/jpg' || tipo === 'image/png') return true
  if (!tipo || tipo === 'application/octet-stream') {
    const ext = nome?.split('.').pop()?.toLowerCase()
    return ext === 'jpg' || ext === 'jpeg' || ext === 'png'
  }
  return false
}

export function podeAdicionarFoto(quantidade: number): boolean {
  return quantidade < MAX_FOTOS_POR_PEDIDO
}
