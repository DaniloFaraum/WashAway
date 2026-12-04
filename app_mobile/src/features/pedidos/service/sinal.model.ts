import { urlAcessivelNoAparelho } from '@/config/api'
import { calcularValorSinal, PERCENTUAL_SINAL, type StatusSinal } from '../sinalLimites'

export type { StatusSinal }

export interface SinalPedido {
  pedidoId: string
  valor: number
  percentual: number
  status: StatusSinal
  metodo: 'pix' | 'checkout_pro' | null
  transacaoId: string | null
  preferenceId: string | null
  checkoutUrl: string | null
  copiaECola: string | null
  pagoEm: string | null
  estornadoEm: string | null
}

const STATUS: StatusSinal[] = ['nao_gerado', 'pendente', 'aprovado', 'falha', 'estornado']

export function normalizeSinal(raw: unknown, pedidoId = '', precoTotal = 0): SinalPedido {
  const corpo = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null
  const status = STATUS.includes(corpo?.status as StatusSinal) ? (corpo!.status as StatusSinal) : 'nao_gerado'
  const metodo = corpo?.metodo === 'pix' || corpo?.metodo === 'checkout_pro' ? corpo.metodo : null
  return {
    pedidoId: String(corpo?.pedidoId ?? pedidoId),
    valor: Number(corpo?.valor) || calcularValorSinal(precoTotal),
    percentual: Number(corpo?.percentual) || PERCENTUAL_SINAL,
    status,
    metodo,
    transacaoId: typeof corpo?.transacaoId === 'string' && corpo.transacaoId !== '' ? corpo.transacaoId : null,
    preferenceId: typeof corpo?.preferenceId === 'string' && corpo.preferenceId !== '' ? corpo.preferenceId : null,
    checkoutUrl:
      typeof corpo?.checkoutUrl === 'string' && corpo.checkoutUrl !== '' ? urlAcessivelNoAparelho(corpo.checkoutUrl) : null,
    copiaECola: typeof corpo?.copiaECola === 'string' && corpo.copiaECola !== '' ? corpo.copiaECola : null,
    pagoEm: typeof corpo?.pagoEm === 'string' && corpo.pagoEm !== '' ? corpo.pagoEm : null,
    estornadoEm: typeof corpo?.estornadoEm === 'string' && corpo.estornadoEm !== '' ? corpo.estornadoEm : null,
  }
}
