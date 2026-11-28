import { afterEach, describe, expect, it } from 'vitest'
import { getVeiculos } from '../pages/veiculos/service/veiculos.service.js'
import { fotosDoVeiculo } from '../pages/veiculos/service/veiculos.model.js'
import { limparSessao, setEmpresaLogadaId } from '../login/sessao.storage.js'

describe('veiculos.service', () => {
  afterEach(() => {
    limparSessao()
  })

  it('getVeiculos busca os veículos do json-server de teste', async () => {
    const veiculos = await getVeiculos()

    expect(veiculos).toHaveLength(2)
    expect(veiculos[0]).toMatchObject({ id: '1', marca: 'Fiat', modelo: 'Argo', cor: 'Branco', placa: 'ABC1D23' })
    expect(veiculos[1]).toMatchObject({ marca: null, modelo: 'VW Gol', cor: '' })
  })

  it('getVeiculos não manda ?lavaRapidoId= mesmo com empresa logada (o backend filtra pelo token)', async () => {
    setEmpresaLogadaId('lr-1')

    const veiculos = await getVeiculos()

    // json-server não conhece token: sem o filtro na URL, devolve todos.
    expect(veiculos).toHaveLength(2)
  })

  it('fotosDoVeiculo agrupa as fotos dos pedidos da placa e trata ausência', () => {
    const veiculo = { placa: 'ABC1D23' }
    expect(fotosDoVeiculo(null, veiculo)).toEqual([])
    expect(fotosDoVeiculo([{ veiculo, fotos: [] }], veiculo)).toEqual([])
    expect(
      fotosDoVeiculo(
        [
          { veiculo, fotos: [{ id: '1', url: 'https://x/a.jpg' }] },
          { veiculo, fotos: [{ id: '1', url: 'https://x/a.jpg' }, { id: '2', url: 'https://x/b.jpg' }] },
          { veiculo: { placa: 'OUTRA' }, fotos: [{ id: '3', url: 'https://x/c.jpg' }] },
        ],
        veiculo,
      ),
    ).toEqual([
      { id: '1', url: 'https://x/a.jpg' },
      { id: '2', url: 'https://x/b.jpg' },
    ])
  })
})
