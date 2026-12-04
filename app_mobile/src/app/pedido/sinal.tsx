import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { colors } from '@/constants/colors'
import { CabecalhoDoPasso } from '@/features/pedidos/CabecalhoDoPasso'
import { formatarDataHora } from '@/features/pedidos/dataHora'
import { GaleriaFotos } from '@/features/pedidos/GaleriaFotos'
import { pedidoStyles as base } from '@/features/pedidos/pedidoStyles'
import { buscarMeuPedido, PedidoNaoEncontradoError } from '@/features/pedidos/service/pedidos.service'
import type { PedidoCliente } from '@/features/pedidos/service/pedidos.model'
import type { FotoDoFluxo } from '@/features/pedidos/useNovoPedido'
import { consultarSinal, gerarCobrancaSinal } from '@/features/pedidos/service/sinal.service'
import type { SinalPedido } from '@/features/pedidos/service/sinal.model'
import { INTERVALO_CONSULTA_SINAL_MS, PERCENTUAL_SINAL, ROTULO_SINAL } from '@/features/pedidos/sinalLimites'
import { formatarPlaca } from '@/features/veiculos/placa'
import { formatarPreco } from '@/utils/formatarPreco'

export default function PedidoSinalScreen() {
  const router = useRouter()
  const { pedidoId, nome, horario } = useLocalSearchParams<{ pedidoId?: string; nome?: string; horario?: string }>()
  const [pedido, setPedido] = useState<PedidoCliente | null>(null)
  const [sinal, setSinal] = useState<SinalPedido | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const concluiu = useRef(false)

  function irParaEnviado(alvo?: PedidoCliente | null, pago = false) {
    if (concluiu.current) return
    concluiu.current = true
    router.replace({
      pathname: '/pedido/enviado',
      params: {
        nome: nome || alvo?.lavaRapido.nome || pedido?.lavaRapido.nome,
        horario: horario || alvo?.horario || pedido?.horario,
        pago: pago ? '1' : '0',
      },
    })
  }

  useEffect(() => {
    if (!pedidoId) {
      setErro('Pedido não encontrado.')
      setCarregando(false)
      return
    }
    let cancelado = false
    async function iniciar() {
      try {
        const atual = await buscarMeuPedido(pedidoId!)
        if (cancelado) return
        setPedido(atual)
        const sinalAtual =
          atual.sinal.status === 'nao_gerado' || atual.sinal.status === 'falha'
            ? await gerarCobrancaSinal(pedidoId!)
            : atual.sinal
        if (cancelado) return
        setSinal(sinalAtual)
        if (sinalAtual.status === 'aprovado') irParaEnviado(atual, true)
      } catch (err) {
        if (!cancelado) {
          setErro(err instanceof PedidoNaoEncontradoError ? err.message : err instanceof Error ? err.message : 'Não foi possível iniciar o pagamento do sinal.')
        }
      } finally {
        if (!cancelado) setCarregando(false)
      }
    }
    void iniciar()
    return () => {
      cancelado = true
    }
  }, [pedidoId])

  useEffect(() => {
    if (!pedidoId || sinal?.status !== 'pendente') return
    const timer = setInterval(() => {
      void consultarSinal(pedidoId)
        .then((atual) => {
          setSinal(atual)
          if (atual.status === 'aprovado') irParaEnviado(undefined, true)
        })
        .catch(() => undefined)
    }, INTERVALO_CONSULTA_SINAL_MS)
    return () => clearInterval(timer)
  }, [pedidoId, sinal?.status])

  async function abrirCheckout() {
    if (!sinal?.checkoutUrl) return
    setErro(null)
    try {
      await Linking.openURL(sinal.checkoutUrl)
    } catch {
      setErro('Não foi possível abrir o checkout do Mercado Pago.')
    }
  }

  async function novaCobranca() {
    if (!pedidoId || enviando) return
    setEnviando(true)
    setErro(null)
    try {
      setSinal(await gerarCobrancaSinal(pedidoId))
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível gerar uma nova cobrança.')
    } finally {
      setEnviando(false)
    }
  }

  const sinalExibido = sinal ?? pedido?.sinal ?? null
  const podeGerar = Boolean(pedido) && (sinalExibido?.status === 'falha' || sinalExibido?.status === 'nao_gerado')

  const fotos: FotoDoFluxo[] = (pedido?.fotos ?? []).map((foto) => ({
    chave: foto.id,
    id: foto.id,
    uri: foto.url,
    url: foto.url,
    erro: null,
  }))

  return (
    <SafeAreaView style={base.container}>
      <CabecalhoDoPasso titulo="Pagamento do sinal" passo={5} onVoltar={() => irParaEnviado()} />
      {carregando ? (
        <ActivityIndicator color={colors.primary} size="large" style={styles.carregando} />
      ) : (
        <ScrollView contentContainerStyle={base.conteudo}>
          {pedido ? (
            <>
              <View style={base.cartao}>
                <Text style={base.secaoTitulo}>Resumo do serviço</Text>
                <Text style={base.textoForte}>{pedido.lavaRapido.nome || nome}</Text>
                {pedido.lavaRapido.endereco ? <Text style={base.detalhe}>{pedido.lavaRapido.endereco}</Text> : null}
                <Text style={base.detalhe}>{formatarDataHora(pedido.horario)}</Text>
                {pedido.veiculo ? (
                  <Text style={base.detalhe}>
                    {pedido.veiculo.marca ? `${pedido.veiculo.marca} ${pedido.veiculo.modelo}` : pedido.veiculo.modelo} · {pedido.veiculo.cor} · {formatarPlaca(pedido.veiculo.placa)}
                  </Text>
                ) : null}
              </View>

              <View style={base.cartao}>
                <Text style={base.secaoTitulo}>Serviços</Text>
                {pedido.servicos.map((servico) => (
                  <View key={servico.id} style={base.linha}>
                    <Text style={[base.texto, styles.flex]}>{servico.nome}</Text>
                    <Text style={base.texto}>{formatarPreco(servico.preco)}</Text>
                  </View>
                ))}
                <View style={[base.linha, styles.total]}>
                  <Text style={base.textoForte}>Total</Text>
                  <Text style={base.textoForte}>{formatarPreco(pedido.precoTotal)}</Text>
                </View>
              </View>

              {fotos.length > 0 ? (
                <View style={base.cartao}>
                  <Text style={base.secaoTitulo}>Fotos do veículo</Text>
                  <GaleriaFotos fotos={fotos} />
                </View>
              ) : null}
            </>
          ) : null}

          <View style={base.cartao}>
            <Text style={base.secaoTitulo}>Sinal ({PERCENTUAL_SINAL}%)</Text>
            <View style={base.linha}>
              <Text style={base.textoForte}>{formatarPreco(sinalExibido?.valor ?? 0)}</Text>
              <Text
                style={[
                  base.texto,
                  sinalExibido?.status === 'aprovado' ? styles.ok : sinalExibido?.status === 'falha' ? styles.falha : undefined,
                ]}>
                {ROTULO_SINAL[sinalExibido?.status ?? 'nao_gerado']}
              </Text>
            </View>
            {sinal?.status === 'pendente' ? (
              <Text style={base.detalhe}>
                Pague no checkout sandbox do Mercado Pago. O lava-rápido só vê o pedido depois da confirmação do
                pagamento (webhook).
              </Text>
            ) : null}
            {sinal?.status === 'falha' ? (
              <Text style={base.erro}>O pagamento não foi reconhecido. Gere uma nova cobrança para tentar de novo.</Text>
            ) : null}
          </View>

          {erro ? (
            <View style={base.avisoErro} accessibilityRole="alert">
              <Text style={base.erro}>{erro}</Text>
            </View>
          ) : null}
        </ScrollView>
      )}

      {!carregando ? (
      <View style={base.rodape}>
        {sinal?.status === 'pendente' && sinal.checkoutUrl ? (
          <Pressable accessibilityRole="button" onPress={() => void abrirCheckout()} style={base.botao}>
            <Text style={base.botaoTexto}>Pagar no Mercado Pago</Text>
          </Pressable>
        ) : null}
        {podeGerar ? (
          <Pressable
            accessibilityRole="button"
            disabled={enviando}
            onPress={() => void novaCobranca()}
            style={[base.botao, enviando && base.botaoDesabilitado]}>
            {enviando ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={base.botaoTexto}>{sinalExibido?.status === 'falha' ? 'Gerar nova cobrança' : 'Tentar de novo'}</Text>
            )}
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" onPress={() => irParaEnviado()} style={[base.botao, styles.secundario]}>
          <Text style={[base.botaoTexto, { color: colors.primary }]}>Pagar depois</Text>
        </Pressable>
      </View>
      ) : null}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  carregando: { marginTop: 40 },
  flex: { flex: 1 },
  total: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8, marginTop: 4 },
  ok: { color: colors.success, fontWeight: '700' },
  falha: { color: colors.danger, fontWeight: '700' },
  secundario: { backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.primary },
})
