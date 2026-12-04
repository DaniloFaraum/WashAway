import { useEffect, useState } from 'react'
import { Image, Platform, type ImageStyle, type StyleProp } from 'react-native'

import { BACKEND_API_BASE_URL } from '@/config/api'
import { apiFetch, tokenAtual } from '@/services/httpClient'

type Props = {
  uri: string | null | undefined
  style?: StyleProp<ImageStyle>
  resizeMode?: 'cover' | 'contain'
  accessibilityLabel?: string
}

function baseDaApi(): string {
  return (process.env.EXPO_PUBLIC_API_BASE_URL ?? BACKEND_API_BASE_URL).replace(/\/$/, '')
}

export function caminhoAutenticadoDaFoto(uri: string): string | null {
  if (!/\/fotos\/[^/?#]+\/arquivo/i.test(uri) && !/\/uploads\//i.test(uri)) return null
  if (uri.startsWith('/')) return uri
  const base = baseDaApi()
  if (uri.startsWith(base)) return uri.slice(base.length) || '/'
  try {
    return new URL(uri).pathname
  } catch {
    return null
  }
}

function useBlobAutenticado(path: string | null) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    if (!path) {
      setSrc(null)
      return
    }
    let cancelado = false
    let objectUrl: string | undefined
    void (async () => {
      try {
        const response = await apiFetch(path)
        if (!response.ok || cancelado) return
        const blob = await response.blob()
        objectUrl = URL.createObjectURL(blob)
        if (!cancelado) setSrc(objectUrl)
      } catch {
        if (!cancelado) setSrc(null)
      }
    })()
    return () => {
      cancelado = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [path])

  return src
}

export function FotoAutenticada({ uri, style, resizeMode = 'cover', accessibilityLabel }: Props) {
  const path = uri ? caminhoAutenticadoDaFoto(uri) : null
  const blobUri = useBlobAutenticado(path && Platform.OS === 'web' ? path : null)

  if (!uri) return null

  if (path && Platform.OS !== 'web') {
    const token = tokenAtual()
    return (
      <Image
        source={{ uri, headers: token ? { Authorization: `Bearer ${token}` } : undefined }}
        style={style}
        resizeMode={resizeMode}
        accessibilityLabel={accessibilityLabel}
      />
    )
  }

  const fonte = path ? blobUri : uri
  if (!fonte) return null
  return <Image source={{ uri: fonte }} style={style} resizeMode={resizeMode} accessibilityLabel={accessibilityLabel} />
}
