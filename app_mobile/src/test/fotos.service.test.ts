import { afterEach, describe, expect, it, vi } from 'vitest'
import { isUriRemota, montarFormularioFoto, normalizeFotosPedido } from '../features/pedidos/service/fotos.model'
import { enviarFotoPendente, FotoRecusadaError } from '../features/pedidos/service/fotos.service'
import { mimeDaFotoPermitido, podeAdicionarFoto } from '../features/pedidos/fotosLimites'

function resposta(status: number, corpo: unknown = {}) {
  return { ok: status >= 200 && status < 300, status, json: async () => corpo } as Response
}

describe('fotos do pedido (app)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('normalizeFotosPedido aceita objetos e URLs soltas', () => {
    expect(normalizeFotosPedido([{ id: '1', url: 'http://x/a.jpg', ordem: 0, pedidoId: 'p' }])).toEqual([
      { id: '1', url: 'http://x/a.jpg', ordem: 0, pedidoId: 'p' },
    ])
    expect(normalizeFotosPedido(['http://x/a.jpg'])).toEqual([
      { id: 'http://x/a.jpg', url: 'http://x/a.jpg', ordem: 0, pedidoId: null },
    ])
    expect(normalizeFotosPedido(null)).toEqual([])
  })

  it('podeAdicionarFoto respeita o limite de 5', () => {
    expect(podeAdicionarFoto(4)).toBe(true)
    expect(podeAdicionarFoto(5)).toBe(false)
  })

  it('mimeDaFotoPermitido aceita JPEG/PNG e recusa WebP', () => {
    expect(mimeDaFotoPermitido('image/jpeg', 'a.jpg')).toBe(true)
    expect(mimeDaFotoPermitido('image/png', 'a.png')).toBe(true)
    expect(mimeDaFotoPermitido('image/webp', 'a.webp')).toBe(false)
  })

  it('montarFormularioFoto usa FormData no campo foto', async () => {
    const form = await montarFormularioFoto('file:///tmp/carro.jpg', 'image/jpeg', 'carro.jpg')
    expect(form).toBeInstanceOf(FormData)
  })

  it('isUriRemota distingue blob/http de arquivo local', () => {
    expect(isUriRemota('https://x/a.jpg')).toBe(true)
    expect(isUriRemota('blob:https://x/1')).toBe(true)
    expect(isUriRemota('file:///tmp/a.jpg')).toBe(false)
  })

  it('enviarFotoPendente: POST multipart e devolve a foto', async () => {
    const fetchMock = vi.spyOn(global, 'fetch').mockResolvedValue(
      resposta(201, { id: 'f1', url: 'http://localhost:4000/fotos/f1/arquivo', ordem: 0, pedidoId: null }),
    )
    const foto = await enviarFotoPendente('file:///tmp/carro.jpg', 'image/jpeg', 'carro.jpg')
    expect(foto).toMatchObject({ id: 'f1', url: expect.stringContaining('/fotos/f1/arquivo') })
    const [, init] = fetchMock.mock.calls[0]
    expect(init).toMatchObject({ method: 'POST' })
    expect(init?.body).toBeInstanceOf(FormData)
  })

  it('enviarFotoPendente: FORMATO_INVALIDO vira FotoRecusadaError', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValue(resposta(400, { error: 'x', codigo: 'FORMATO_INVALIDO' }))
    const erro = await enviarFotoPendente('file:///tmp/a.jpg').catch((e) => e)
    expect(erro).toBeInstanceOf(FotoRecusadaError)
    expect(erro.message).toContain('JPEG')
  })
})
