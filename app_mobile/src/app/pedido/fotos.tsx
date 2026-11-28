import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { CabecalhoDoPasso, PedidoSemServicos } from '@/features/pedidos/CabecalhoDoPasso'
import { MAX_FOTOS_POR_PEDIDO } from '@/features/pedidos/fotosLimites'
import { escolherDaGaleria, tirarFoto } from '@/features/pedidos/fotosPicker'
import { GaleriaFotos } from '@/features/pedidos/GaleriaFotos'
import { pedidoStyles as base } from '@/features/pedidos/pedidoStyles'
import { enviarFotoPendente, removerFotoPendente } from '@/features/pedidos/service/fotos.service'
import {
  adicionarFotoAoFluxo,
  atualizarFotoDoFluxo,
  novaChaveFoto,
  removerFotoDoFluxo,
  useNovoPedido,
  type FotoDoFluxo,
} from '@/features/pedidos/useNovoPedido'

export default function PedidoFotosScreen() {
  const router = useRouter()
  const { lavaRapido, servicos, fotos } = useNovoPedido()
  const [aviso, setAviso] = useState<string | null>(null)

  if (!lavaRapido || servicos.length === 0) {
    return (
      <SafeAreaView style={base.container}>
        <CabecalhoDoPasso titulo="Fotos" />
        <PedidoSemServicos />
      </SafeAreaView>
    )
  }

  async function enviar(chave: string, uri: string, mime: string, nome: string) {
    setAviso(null)
    try {
      const foto = await enviarFotoPendente(uri, mime, nome)
      atualizarFotoDoFluxo(chave, { id: foto.id, url: foto.url, erro: null })
    } catch (err) {
      const mensagem = err instanceof Error ? err.message : 'Não foi possível enviar a foto. Tente de novo.'
      atualizarFotoDoFluxo(chave, { erro: mensagem })
    }
  }

  async function escolher(origem: 'camera' | 'galeria') {
    if (fotos.length >= MAX_FOTOS_POR_PEDIDO) {
      setAviso(`Envie no máximo ${MAX_FOTOS_POR_PEDIDO} fotos.`)
      return
    }
    const resultado = origem === 'camera' ? await tirarFoto() : await escolherDaGaleria()
    if ('erro' in resultado) {
      setAviso(resultado.erro)
      return
    }
    if ('cancelado' in resultado) return
    const chave = novaChaveFoto()
    adicionarFotoAoFluxo({
      chave,
      id: null,
      uri: resultado.asset.uri,
      url: null,
      mime: resultado.asset.mime,
      nome: resultado.asset.nome,
      erro: null,
    })
    await enviar(chave, resultado.asset.uri, resultado.asset.mime, resultado.asset.nome)
  }

  async function remover(foto: FotoDoFluxo) {
    setAviso(null)
    if (foto.id) {
      try {
        await removerFotoPendente(foto.id)
      } catch (err) {
        setAviso(err instanceof Error ? err.message : 'Não foi possível remover a foto.')
        return
      }
    }
    removerFotoDoFluxo(foto.chave)
  }

  async function tentarDeNovo(foto: FotoDoFluxo) {
    atualizarFotoDoFluxo(foto.chave, { erro: null, id: null })
    await enviar(foto.chave, foto.uri, foto.mime || 'image/jpeg', foto.nome || 'foto.jpg')
  }

  const enviando = fotos.some((foto) => !foto.id && !foto.erro)
  const temErro = fotos.some((foto) => Boolean(foto.erro))

  return (
    <SafeAreaView style={base.container}>
      <CabecalhoDoPasso titulo="Fotos do veículo" passo={1} />
      <ScrollView contentContainerStyle={base.conteudo}>
        <Text style={base.detalhe}>
          Mostre o estado atual de limpeza do veículo. Até {MAX_FOTOS_POR_PEDIDO} fotos, JPEG ou PNG. Pode seguir sem
          nenhuma.
        </Text>
        <View style={base.cartao}>
          <GaleriaFotos
            fotos={fotos}
            editavel
            onCamera={() => void escolher('camera')}
            onGaleria={() => void escolher('galeria')}
            onRemover={(foto) => void remover(foto)}
            onTentarDeNovo={(foto) => void tentarDeNovo(foto)}
          />
        </View>
        {temErro ? (
          <Text style={base.detalhe}>
            Uma foto falhou. Você pode tentar de novo ou continuar sem ela — o pedido segue com as que já foram
            enviadas.
          </Text>
        ) : null}
        {aviso ? (
          <View style={base.avisoErro} accessibilityRole="alert">
            <Text style={base.erro}>{aviso}</Text>
          </View>
        ) : null}
      </ScrollView>
      <View style={base.rodape}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: enviando }}
          disabled={enviando}
          onPress={() => router.push('/pedido/veiculo')}
          style={[base.botao, enviando && base.botaoDesabilitado]}>
          <Text style={base.botaoTexto}>Continuar</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  )
}
