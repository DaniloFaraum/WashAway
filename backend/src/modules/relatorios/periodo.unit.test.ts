import { describe, expect, it } from 'vitest'
import { intervaloDoPeriodo, somarDias, validarFiltroRelatorio } from './periodo.js'

const SEXTA_FEIRA = '2026-12-04'

describe('intervaloDoPeriodo', () => {
  it('dia: só o próprio dia, de meia-noite a meia-noite local', () => {
    expect(intervaloDoPeriodo({ periodo: 'dia', data: SEXTA_FEIRA })).toEqual({
      periodo: 'dia',
      dataInicio: '2026-12-04',
      dataFim: '2026-12-04',
      inicio: new Date('2026-12-04T03:00:00.000Z'),
      fim: new Date('2026-12-05T03:00:00.000Z'),
    })
  })

  it('semana: de segunda a domingo', () => {
    expect(intervaloDoPeriodo({ periodo: 'semana', data: SEXTA_FEIRA })).toEqual({
      periodo: 'semana',
      dataInicio: '2026-11-30',
      dataFim: '2026-12-06',
      inicio: new Date('2026-11-30T03:00:00.000Z'),
      fim: new Date('2026-12-07T03:00:00.000Z'),
    })
  })

  it('semana: segunda e domingo caem na mesma semana', () => {
    const daSegunda = intervaloDoPeriodo({ periodo: 'semana', data: '2026-11-30' })
    const doDomingo = intervaloDoPeriodo({ periodo: 'semana', data: '2026-12-06' })

    expect(daSegunda).toMatchObject({ dataInicio: '2026-11-30', dataFim: '2026-12-06' })
    expect(doDomingo).toEqual(daSegunda)
  })

  it('semana: atravessa a virada do ano', () => {
    expect(intervaloDoPeriodo({ periodo: 'semana', data: '2027-01-01' })).toMatchObject({
      dataInicio: '2026-12-28',
      dataFim: '2027-01-03',
    })
  })

  it('mês: do dia 1 ao último dia do mês', () => {
    expect(intervaloDoPeriodo({ periodo: 'mes', data: SEXTA_FEIRA })).toEqual({
      periodo: 'mes',
      dataInicio: '2026-12-01',
      dataFim: '2026-12-31',
      inicio: new Date('2026-12-01T03:00:00.000Z'),
      fim: new Date('2027-01-01T03:00:00.000Z'),
    })
  })

  it('mês: fevereiro de ano bissexto termina no dia 29', () => {
    expect(intervaloDoPeriodo({ periodo: 'mes', data: '2028-02-10' })).toMatchObject({
      dataInicio: '2028-02-01',
      dataFim: '2028-02-29',
    })
  })

  it('trimestre: trimestre civil que contém a data', () => {
    expect(intervaloDoPeriodo({ periodo: 'trimestre', data: SEXTA_FEIRA })).toEqual({
      periodo: 'trimestre',
      dataInicio: '2026-10-01',
      dataFim: '2026-12-31',
      inicio: new Date('2026-10-01T03:00:00.000Z'),
      fim: new Date('2027-01-01T03:00:00.000Z'),
    })
    expect(intervaloDoPeriodo({ periodo: 'trimestre', data: '2026-01-01' })).toMatchObject({ dataInicio: '2026-01-01', dataFim: '2026-03-31' })
    expect(intervaloDoPeriodo({ periodo: 'trimestre', data: '2026-06-30' })).toMatchObject({ dataInicio: '2026-04-01', dataFim: '2026-06-30' })
    expect(intervaloDoPeriodo({ periodo: 'trimestre', data: '2026-07-01' })).toMatchObject({ dataInicio: '2026-07-01', dataFim: '2026-09-30' })
  })
})

describe('somarDias', () => {
  it('atravessa mês e ano nos dois sentidos', () => {
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01')
    expect(somarDias('2026-03-01', -1)).toBe('2026-02-28')
    expect(somarDias('2026-12-04', -62)).toBe('2026-10-03')
  })
})

describe('validarFiltroRelatorio', () => {
  const AGORA = new Date('2026-12-05T01:30:00.000Z')

  it('aceita os quatro períodos com data', () => {
    for (const periodo of ['dia', 'semana', 'mes', 'trimestre']) {
      expect(validarFiltroRelatorio({ periodo, data: '2026-10-03' }, AGORA)).toEqual({ periodo, data: '2026-10-03' })
    }
  })

  it('sem data usa hoje no fuso dos lava-rápidos (não o dia em UTC)', () => {
    expect(validarFiltroRelatorio({ periodo: 'dia' }, AGORA)).toEqual({ periodo: 'dia', data: SEXTA_FEIRA })
  })

  it('recusa período ausente ou desconhecido', () => {
    for (const periodo of [undefined, '', 'ano', 'DIA', ['dia', 'mes']]) {
      expect(validarFiltroRelatorio({ periodo, data: '2026-12-04' }, AGORA)).toEqual({
        erro: 'periodo inválido — use dia, semana, mes, trimestre',
      })
    }
  })

  it('recusa data fora do formato ou que não existe', () => {
    for (const data of ['', '04/12/2026', '2026-12-4', '2026-02-30', '2026-13-01', '1999-12-31', '2026-12-04T10:00:00Z', ['2026-12-04']]) {
      expect(validarFiltroRelatorio({ periodo: 'mes', data }, AGORA)).toEqual({
        erro: 'data inválida — use YYYY-MM-DD (ex.: 2026-12-04)',
      })
    }
  })
})
