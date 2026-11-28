import { useEffect, useState } from 'react'
import { fetchComToken } from '../services/httpClient.js'

export function urlDeFotoPrecisaToken(url) {
  if (!url) return false
  return /\/fotos\/[^/]+\/arquivo(?:\?|$)/i.test(url) || /\/uploads\//i.test(url)
}

function FotoPedidoImg({ src, alt, width, height, style }) {
  const [blobUrl, setBlobUrl] = useState(null)

  useEffect(() => {
    if (!src) {
      setBlobUrl(null)
      return undefined
    }
    if (!urlDeFotoPrecisaToken(src)) {
      setBlobUrl(src)
      return undefined
    }
    let ativo = true
    let objectUrl
    fetchComToken(src)
      .then((response) => (response.ok ? response.blob() : null))
      .then((blob) => {
        if (!blob) return
        const url = URL.createObjectURL(blob)
        if (!ativo) {
          URL.revokeObjectURL(url)
          return
        }
        objectUrl = url
        setBlobUrl(url)
      })
      .catch(() => {
        if (ativo) setBlobUrl(null)
      })
    return () => {
      ativo = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [src])

  if (!blobUrl) return null
  return <img src={blobUrl} alt={alt} width={width} height={height} style={style} />
}

export default FotoPedidoImg
