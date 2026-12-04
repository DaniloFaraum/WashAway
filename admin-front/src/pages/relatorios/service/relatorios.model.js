/**
 * @typedef {'dia' | 'semana' | 'mes' | 'trimestre'} Periodo
 */

/**
 * @typedef {'pendente' | 'aceito' | 'em_andamento' | 'concluido' | 'recusado'} StatusNoRelatorio
 */

/**
 * @typedef {Object} Relatorio
 * @property {Periodo} periodo
 * @property {string} dataInicio Primeiro dia do período (YYYY-MM-DD).
 * @property {string} dataFim Último dia do período (YYYY-MM-DD).
 * @property {number} faturamento Soma dos pedidos concluídos.
 * @property {number} totalPedidos
 * @property {Record<StatusNoRelatorio, number>} pedidosPorStatus
 * @property {number} clientes Clientes com pedido não recusado no período.
 * @property {number} clientesRecorrentes Desses, quantos já têm 2 ou mais pedidos na empresa.
 */

/** @type {{ valor: Periodo, label: string }[]} */
export const PERIODOS = [
  { valor: 'dia', label: 'Dia' },
  { valor: 'semana', label: 'Semana' },
  { valor: 'mes', label: 'Mês' },
  { valor: 'trimestre', label: 'Trimestre' },
]

/** @type {StatusNoRelatorio[]} */
export const STATUS_NO_RELATORIO = ['pendente', 'aceito', 'em_andamento', 'concluido', 'recusado']

function inteiro(valor) {
  const numero = Number(valor)
  return Number.isFinite(numero) ? Math.trunc(numero) : 0
}

/**
 * @param {any} raw
 * @returns {Relatorio}
 */
export function normalizeRelatorio(raw) {
  const faturamento = Number(raw.faturamento)
  return {
    periodo: raw.periodo,
    dataInicio: String(raw.dataInicio ?? ''),
    dataFim: String(raw.dataFim ?? ''),
    faturamento: Number.isFinite(faturamento) ? faturamento : 0,
    totalPedidos: inteiro(raw.totalPedidos),
    pedidosPorStatus: Object.fromEntries(
      STATUS_NO_RELATORIO.map((status) => [status, inteiro(raw.pedidosPorStatus?.[status])]),
    ),
    clientes: inteiro(raw.clientes),
    clientesRecorrentes: inteiro(raw.clientesRecorrentes),
  }
}

/**
 * "2026-12-04" → "04/12/2026".
 * @param {string} data
 * @returns {string}
 */
export function formatarData(data) {
  const [ano, mes, dia] = data.split('-')
  return `${dia}/${mes}/${ano}`
}

/**
 * "04/12/2026" para um dia; "30/11/2026 a 06/12/2026" para os demais períodos.
 * @param {Pick<Relatorio, 'dataInicio' | 'dataFim'>} relatorio
 * @returns {string}
 */
export function descreverPeriodo({ dataInicio, dataFim }) {
  return dataInicio === dataFim ? formatarData(dataInicio) : `${formatarData(dataInicio)} a ${formatarData(dataFim)}`
}

function somarDias(data, dias) {
  const [ano, mes, dia] = data.split('-').map(Number)
  return new Date(Date.UTC(ano, mes - 1, dia + dias)).toISOString().slice(0, 10)
}

/**
 * Um dia dentro do período vizinho: a véspera do início (`-1`) ou o dia seguinte ao fim (`1`).
 * @param {Pick<Relatorio, 'dataInicio' | 'dataFim'>} relatorio
 * @param {-1 | 1} sentido
 * @returns {string}
 */
export function dataDoPeriodoVizinho({ dataInicio, dataFim }, sentido) {
  return sentido < 0 ? somarDias(dataInicio, -1) : somarDias(dataFim, 1)
}

/**
 * 12345.5 → "R$ 12.345,50".
 * @param {number} valor
 * @returns {string}
 */
export function formatarValor(valor) {
  const [inteiros, centavos] = Math.abs(valor).toFixed(2).split('.')
  const comMilhar = inteiros.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${valor < 0 ? '-' : ''}R$ ${comMilhar},${centavos}`
}

/**
 * Parte de um total em porcentagem (0 a 100); total zero → 0.
 * @param {number} parte
 * @param {number} total
 * @returns {number}
 */
export function percentual(parte, total) {
  return total > 0 ? Math.min(100, (parte / total) * 100) : 0
}
