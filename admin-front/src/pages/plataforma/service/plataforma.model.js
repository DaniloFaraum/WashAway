/**
 * @typedef {import('../../relatorios/service/relatorios.model.js').Periodo} Periodo
 */

/**
 * @typedef {Object} RelatorioPlataforma
 * @property {Periodo} periodo
 * @property {string} dataInicio
 * @property {string} dataFim
 * @property {number} clientesCadastrados Contas criadas até o fim do período.
 * @property {number} clientesAtivos Com pedido no período, sem recusados e sem aguardando pagamento.
 * @property {number} empresasCadastradas Lava-rápidos criados até o fim do período.
 * @property {number} empresasAtivas Com pedido no período, sem recusados e sem aguardando pagamento.
 * @property {number} faturamento Soma dos pedidos concluídos de todas as empresas.
 */

function inteiro(valor) {
  const numero = Number(valor)
  return Number.isFinite(numero) ? Math.trunc(numero) : 0
}

/**
 * @param {any} raw
 * @returns {RelatorioPlataforma}
 */
export function normalizeRelatorioPlataforma(raw) {
  const faturamento = Number(raw?.faturamento)
  return {
    periodo: raw?.periodo,
    dataInicio: String(raw?.dataInicio ?? ''),
    dataFim: String(raw?.dataFim ?? ''),
    clientesCadastrados: inteiro(raw?.clientesCadastrados),
    clientesAtivos: inteiro(raw?.clientesAtivos),
    empresasCadastradas: inteiro(raw?.empresasCadastradas),
    empresasAtivas: inteiro(raw?.empresasAtivas),
    faturamento: Number.isFinite(faturamento) ? faturamento : 0,
  }
}
