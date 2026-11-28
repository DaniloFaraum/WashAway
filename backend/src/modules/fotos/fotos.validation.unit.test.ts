import { describe, expect, it } from 'vitest'
import { JPEG_1X1, PNG_1X1, WEBP_1X1 } from '../../test/helpers/imagens.js'
import {
  MAX_BYTES_FOTO,
  MAX_FOTOS_POR_PEDIDO,
  mimeDoBuffer,
  paraFotoPublica,
  validarArquivoFoto,
  validarFotoIds,
} from './fotos.validation.js'

describe('mimeDoBuffer', () => {
  it('reconhece JPEG, PNG e WebP pelos bytes mágicos', () => {
    expect(mimeDoBuffer(JPEG_1X1)).toBe('image/jpeg')
    expect(mimeDoBuffer(PNG_1X1)).toBe('image/png')
    expect(mimeDoBuffer(WEBP_1X1)).toBe('image/webp')
    expect(mimeDoBuffer(Buffer.from('texto'))).toBeNull()
  })
})

describe('validarArquivoFoto', () => {
  it('aceita JPEG e PNG; recusa WebP no upload', () => {
    expect(validarArquivoFoto(JPEG_1X1)).toEqual({ mime: 'image/jpeg' })
    expect(validarArquivoFoto(PNG_1X1)).toEqual({ mime: 'image/png' })
    expect(validarArquivoFoto(WEBP_1X1)).toMatchObject({ codigo: 'FORMATO_INVALIDO', status: 400 })
  })

  it('recusa formato inválido', () => {
    expect(validarArquivoFoto(Buffer.from('nao-e-foto'))).toMatchObject({ codigo: 'FORMATO_INVALIDO', status: 400 })
  })

  it('recusa foto maior que 5 MB', () => {
    expect(validarArquivoFoto(Buffer.alloc(1), MAX_BYTES_FOTO + 1)).toMatchObject({
      codigo: 'FOTO_GRANDE_DEMAIS',
      status: 400,
    })
  })

  it('recusa arquivo vazio', () => {
    expect(validarArquivoFoto(Buffer.alloc(0))).toMatchObject({ codigo: 'FOTO_AUSENTE', status: 400 })
  })
})

describe('paraFotoPublica', () => {
  it('usa a rota autenticada para arquivo local e mantém placeholder externo', () => {
    expect(paraFotoPublica({ id: 'a', url: '/uploads/x.jpg', ordem: 0, pedidoId: null }).url).toBe(
      'http://localhost:4000/fotos/a/arquivo',
    )
    expect(
      paraFotoPublica({
        id: 'b',
        url: 'http://localhost:4000/uploads/x.jpg',
        ordem: 0,
        pedidoId: null,
      }).url,
    ).toBe('http://localhost:4000/fotos/b/arquivo')
    expect(paraFotoPublica({ id: 'c', url: 'https://placehold.co/400', ordem: 0, pedidoId: null }).url).toBe(
      'https://placehold.co/400',
    )
  })
})

describe('validarFotoIds', () => {
  it('trata ausente como lista vazia', () => {
    expect(validarFotoIds(undefined)).toEqual({ fotoIds: [] })
    expect(validarFotoIds(null)).toEqual({ fotoIds: [] })
  })

  it(`recusa mais de ${MAX_FOTOS_POR_PEDIDO} fotos`, () => {
    const ids = Array.from({ length: MAX_FOTOS_POR_PEDIDO + 1 }, (_, i) => `f${i}`)
    expect(validarFotoIds(ids)).toMatchObject({ codigo: 'LIMITE_FOTOS', status: 400 })
  })
})
