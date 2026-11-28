export interface FotoPedido {
  id: string
  url: string
  ordem: number
  pedidoId: string | null
}

export function normalizeFotoPedido(raw: unknown): FotoPedido {
  const foto = (raw ?? {}) as Record<string, unknown>
  return {
    id: String(foto.id ?? ''),
    url: String(foto.url ?? ''),
    ordem: Number(foto.ordem) || 0,
    pedidoId: typeof foto.pedidoId === 'string' && foto.pedidoId !== '' ? foto.pedidoId : null,
  }
}

export function normalizeFotosPedido(raw: unknown): FotoPedido[] {
  if (!Array.isArray(raw)) return []
  return raw.map((item) => {
    if (typeof item === 'string') return { id: item, url: item, ordem: 0, pedidoId: null }
    return normalizeFotoPedido(item)
  })
}

export function isUriRemota(uri: string): boolean {
  return /^(blob:|data:|https?:)/i.test(uri)
}

export async function montarFormularioFoto(uri: string, mime: string, nome: string): Promise<FormData> {
  const form = new FormData()
  if (isUriRemota(uri)) {
    const blob = await fetch(uri).then((resposta) => resposta.blob())
    form.append('foto', blob, nome)
  } else {
    form.append('foto', { uri, name: nome, type: mime } as unknown as Blob)
  }
  return form
}
