/**
 * Veículo de um pedido da empresa (I13: relação Pedido → Veiculo no backend).
 * @typedef {Object} Veiculo
 * @property {string} id
 * @property {string | null} marca
 * @property {string} modelo
 * @property {string} cor
 * @property {string} placa
 */

/**
 * @param {any} raw
 * @returns {Veiculo}
 */
export function normalizeVeiculo(raw) {
  return {
    id: String(raw.id),
    marca: raw.marca ?? null,
    modelo: raw.modelo ?? '',
    cor: raw.cor ?? '',
    placa: raw.placa ?? '',
  }
}

/**
 * Fotos dos pedidos da empresa que usam este veículo (I11), sem repetir id.
 * @param {{ veiculo?: { placa?: string }, fotos?: { id: string, url: string }[] }[] | null} pedidos
 * @param {{ placa: string }} veiculo
 * @returns {{ id: string, url: string }[]}
 */
export function fotosDoVeiculo(pedidos, veiculo) {
  if (!Array.isArray(pedidos)) return []
  const ids = new Set()
  const fotos = []
  for (const pedido of pedidos) {
    if (pedido.veiculo?.placa !== veiculo.placa) continue
    for (const foto of pedido.fotos ?? []) {
      if (!foto.url || ids.has(foto.id)) continue
      ids.add(foto.id)
      fotos.push(foto)
    }
  }
  return fotos
}
