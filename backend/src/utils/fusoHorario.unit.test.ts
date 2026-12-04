import { describe, expect, it } from 'vitest'
import { inicioDoDiaLocal, partesLocais } from './fusoHorario.js'

describe('inicioDoDiaLocal (America/Sao_Paulo)', () => {
  it('devolve a meia-noite local como instante UTC', () => {
    expect(inicioDoDiaLocal('2026-12-04')).toEqual(new Date('2026-12-04T03:00:00.000Z'))
    expect(inicioDoDiaLocal('2027-01-01')).toEqual(new Date('2027-01-01T03:00:00.000Z'))
  })

  it('o instante devolvido é 00:00 daquele dia no fuso local', () => {
    expect(partesLocais(inicioDoDiaLocal('2026-03-18'))).toMatchObject({ data: '2026-03-18', hora: '00:00' })
  })

  it('respeita o horário de verão que valia na data', () => {
    expect(inicioDoDiaLocal('2018-12-01')).toEqual(new Date('2018-12-01T02:00:00.000Z'))
  })

  it('dia em que a meia-noite não existiu (início do horário de verão) começa à 01:00 local', () => {
    const inicio = inicioDoDiaLocal('2018-11-04')

    expect(inicio).toEqual(new Date('2018-11-04T03:00:00.000Z'))
    expect(partesLocais(inicio)).toMatchObject({ data: '2018-11-04', hora: '01:00' })
    expect(partesLocais(new Date(inicio.getTime() - 60_000)).data).toBe('2018-11-03')
  })

  it('dia seguinte ao fim do horário de verão começa na meia-noite que vale', () => {
    const inicio = inicioDoDiaLocal('2019-02-17')

    expect(inicio).toEqual(new Date('2019-02-17T03:00:00.000Z'))
    expect(partesLocais(new Date(inicio.getTime() - 60_000)).data).toBe('2019-02-16')
  })
})
