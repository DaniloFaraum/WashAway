import { useSyncExternalStore } from 'react'
import { removerFotoPendente } from '@/features/pedidos/service/fotos.service'
import type { Veiculo } from '@/features/veiculos/service/veiculos.model'

export interface FotoDoFluxo {
  chave: string
  id: string | null
  uri: string
  url: string | null
  mime?: string
  nome?: string
  erro: string | null
}

/**
 * Estado do fluxo "novo pedido" (I13/I11): Serviços → Fotos → Veículo → Data e
 * hora → Resumo. Fica em memória (store de módulo, como o carrinho de
 * `servicosSelecionados.ts`), então sobrevive à navegação entre os passos, à
 * ida ao cadastro de veículo e a um erro no envio; é perdido se o app fechar.
 *
 * Os valores de preço/duração aqui servem SÓ para exibir: o backend recalcula
 * tudo a partir dos ids (ver `montarPayloadPedido`).
 */

export interface LavaRapidoDoPedido {
  id: string
  nome: string
  endereco: string | null
}

export interface ServicoDoPedido {
  id: string
  nome: string
  preco: number
  duracaoMinutos: number
}

export interface EstadoNovoPedido {
  lavaRapido: LavaRapidoDoPedido | null
  servicos: ServicoDoPedido[]
  veiculo: Veiculo | null
  /** ISO com offset do negócio (ex.: "2026-10-20T10:00:00-03:00"). */
  horario: string | null
  /**
   * Mensagem do backend quando ele recusou `horario` (I20, `HORARIO_INDISPONIVEL`):
   * o passo "Data e hora" mostra o horário ainda escolhido, destacado com ela.
   * Some quando o cliente confirma um horário de novo nesse passo.
   */
  erroHorario: string | null
  fotos: FotoDoFluxo[]
}

const VAZIO: EstadoNovoPedido = { lavaRapido: null, servicos: [], veiculo: null, horario: null, erroHorario: null, fotos: [] }

let estado: EstadoNovoPedido = VAZIO
const ouvintes = new Set<() => void>()

function emitir(novo: EstadoNovoPedido) {
  estado = novo
  ouvintes.forEach((ouvinte) => ouvinte())
}

function descartarPendentes(fotos: FotoDoFluxo[]) {
  for (const foto of fotos) {
    if (!foto.id) continue
    void removerFotoPendente(foto.id).catch(() => undefined)
  }
}

function inscrever(ouvinte: () => void) {
  ouvintes.add(ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
  }
}

export function getNovoPedido(): EstadoNovoPedido {
  return estado
}

/**
 * Começa (ou retoma) o fluxo ao "Avançar" da tela de serviços. No mesmo
 * lava-rápido, mantém veículo e data/hora já escolhidos (o cliente voltou para
 * trocar serviços); em outro, começa do zero. `horario` pré-preenchido (I9) só
 * entra se ainda não houver um escolhido.
 */
export function iniciarNovoPedido(lavaRapido: LavaRapidoDoPedido, servicos: ServicoDoPedido[], horario?: string | null) {
  const mesmo = estado.lavaRapido?.id === lavaRapido.id
  if (!mesmo) descartarPendentes(estado.fotos)
  emitir({
    lavaRapido,
    servicos,
    veiculo: mesmo ? estado.veiculo : null,
    horario: (mesmo ? estado.horario : null) ?? horario ?? null,
    erroHorario: mesmo ? estado.erroHorario : null,
    fotos: mesmo ? estado.fotos : [],
  })
}

export function escolherVeiculo(veiculo: Veiculo) {
  emitir({ ...estado, veiculo })
}

export function escolherHorario(horario: string | null) {
  emitir({ ...estado, horario, erroHorario: null })
}

/** O backend recusou o horário escolhido (I20): mantém o horário e guarda a mensagem para o passo "Data e hora". */
export function marcarHorarioRecusado(mensagem: string) {
  emitir({ ...estado, erroHorario: mensagem })
}

export function novaChaveFoto(): string {
  return `f-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function adicionarFotoAoFluxo(foto: FotoDoFluxo) {
  emitir({ ...estado, fotos: [...estado.fotos, foto] })
}

export function atualizarFotoDoFluxo(chave: string, patch: Partial<FotoDoFluxo>) {
  emitir({
    ...estado,
    fotos: estado.fotos.map((foto) => (foto.chave === chave ? { ...foto, ...patch } : foto)),
  })
}

export function removerFotoDoFluxo(chave: string) {
  emitir({ ...estado, fotos: estado.fotos.filter((foto) => foto.chave !== chave) })
}

export function limparNovoPedido(opcoes?: { manterArquivos?: boolean }) {
  if (!opcoes?.manterArquivos) descartarPendentes(estado.fotos)
  emitir(VAZIO)
}

/** Totais só para exibir (o backend recalcula): soma de preço e duração dos serviços. */
export function totaisDoPedido(servicos: ServicoDoPedido[]) {
  return {
    precoTotal: Math.round(servicos.reduce((total, servico) => total + servico.preco, 0) * 100) / 100,
    duracaoMinutos: servicos.reduce((total, servico) => total + servico.duracaoMinutos, 0),
  }
}

export function useNovoPedido() {
  const atual = useSyncExternalStore(inscrever, getNovoPedido, getNovoPedido)
  return {
    ...atual,
    escolherVeiculo,
    escolherHorario,
    limpar: limparNovoPedido,
    adicionarFoto: adicionarFotoAoFluxo,
    atualizarFoto: atualizarFotoDoFluxo,
    removerFoto: removerFotoDoFluxo,
  }
}
