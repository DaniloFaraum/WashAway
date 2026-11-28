export const PERCENTUAL_SINAL = 20
export const INTERVALO_CONSULTA_SINAL_MS = 2500

export type StatusSinal = 'nao_gerado' | 'pendente' | 'aprovado' | 'falha' | 'estornado'

export const ROTULO_SINAL: Record<StatusSinal, string> = {
  nao_gerado: 'Aguardando cobrança',
  pendente: 'Aguardando pagamento',
  aprovado: 'Sinal pago',
  falha: 'Pagamento não reconhecido',
  estornado: 'Sinal estornado',
}

export function calcularValorSinal(precoTotal: number): number {
  return Math.round(precoTotal * (PERCENTUAL_SINAL / 100) * 100) / 100
}
