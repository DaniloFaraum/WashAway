import { inicioDoDiaLocal, partesLocais } from '../../utils/fusoHorario.js'

export const PERIODOS = ['dia', 'semana', 'mes', 'trimestre'] as const
export type Periodo = (typeof PERIODOS)[number]

export interface FiltroRelatorio {
  periodo: Periodo
  data: string
}

export interface IntervaloPeriodo {
  periodo: Periodo
  dataInicio: string
  dataFim: string
  inicio: Date
  fim: Date
}

const FORMATO_DATA = /^(\d{4})-(\d{2})-(\d{2})$/

function dataUtc(ano: number, mes: number, dia: number): Date {
  return new Date(Date.UTC(ano, mes - 1, dia))
}

function paraTexto(data: Date): string {
  return data.toISOString().slice(0, 10)
}

function isDataValida(texto: string): boolean {
  const partes = FORMATO_DATA.exec(texto)
  if (!partes) return false
  const [ano, mes, dia] = partes.slice(1).map(Number)
  return ano >= 2000 && ano <= 2100 && paraTexto(dataUtc(ano, mes, dia)) === texto
}

export function somarDias(data: string, dias: number): string {
  const [ano, mes, dia] = data.split('-').map(Number)
  return paraTexto(dataUtc(ano, mes, dia + dias))
}

export function validarFiltroRelatorio(
  query: { periodo?: unknown; data?: unknown },
  agora: Date = new Date(),
): { erro: string } | FiltroRelatorio {
  const { periodo, data } = query
  if (typeof periodo !== 'string' || !(PERIODOS as readonly string[]).includes(periodo)) {
    return { erro: `periodo inválido — use ${PERIODOS.join(', ')}` }
  }
  if (data === undefined) {
    return { periodo: periodo as Periodo, data: partesLocais(agora).data }
  }
  if (typeof data !== 'string' || !isDataValida(data)) {
    return { erro: 'data inválida — use YYYY-MM-DD (ex.: 2026-12-04)' }
  }
  return { periodo: periodo as Periodo, data }
}

export function intervaloDoPeriodo({ periodo, data }: FiltroRelatorio): IntervaloPeriodo {
  const [ano, mes, dia] = data.split('-').map(Number)
  const primeiroMesDoTrimestre = Math.floor((mes - 1) / 3) * 3 + 1
  const diasDesdeSegunda = (dataUtc(ano, mes, dia).getUTCDay() + 6) % 7

  const limites: Record<Periodo, [Date, Date]> = {
    dia: [dataUtc(ano, mes, dia), dataUtc(ano, mes, dia + 1)],
    semana: [dataUtc(ano, mes, dia - diasDesdeSegunda), dataUtc(ano, mes, dia - diasDesdeSegunda + 7)],
    mes: [dataUtc(ano, mes, 1), dataUtc(ano, mes + 1, 1)],
    trimestre: [dataUtc(ano, primeiroMesDoTrimestre, 1), dataUtc(ano, primeiroMesDoTrimestre + 3, 1)],
  }
  const [primeiroDia, diaSeguinteAoFim] = limites[periodo].map(paraTexto)

  return {
    periodo,
    dataInicio: primeiroDia,
    dataFim: somarDias(diaSeguinteAoFim, -1),
    inicio: inicioDoDiaLocal(primeiroDia),
    fim: inicioDoDiaLocal(diaSeguinteAoFim),
  }
}
