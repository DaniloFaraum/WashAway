import { describe, expect, it } from 'vitest'
import { urlDeFotoPrecisaToken } from '../components/FotoPedidoImg.jsx'

describe('urlDeFotoPrecisaToken', () => {
  it('exige token só para arquivos da API', () => {
    expect(urlDeFotoPrecisaToken('http://localhost:4000/fotos/abc/arquivo')).toBe(true)
    expect(urlDeFotoPrecisaToken('http://localhost:4000/uploads/a.jpg')).toBe(true)
    expect(urlDeFotoPrecisaToken('https://placehold.co/400x300?text=Antes')).toBe(false)
  })
})
