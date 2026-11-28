import { useState } from 'react'
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native'

import { colors } from '@/constants/colors'
import { FotoAutenticada } from './FotoAutenticada'
import { MAX_FOTOS_POR_PEDIDO } from './fotosLimites'
import type { FotoDoFluxo } from './useNovoPedido'

type Props = {
  fotos: FotoDoFluxo[]
  editavel?: boolean
  enviandoChave?: string | null
  onCamera?: () => void
  onGaleria?: () => void
  onRemover?: (foto: FotoDoFluxo) => void
  onTentarDeNovo?: (foto: FotoDoFluxo) => void
}

export function GaleriaFotos({
  fotos,
  editavel = false,
  enviandoChave = null,
  onCamera,
  onGaleria,
  onRemover,
  onTentarDeNovo,
}: Props) {
  const [ampliada, setAmpliada] = useState<string | null>(null)

  return (
    <View style={styles.lista}>
      {fotos.length === 0 && !editavel ? (
        <Text style={styles.vazio}>Nenhuma foto do veículo foi enviada.</Text>
      ) : null}

      <View style={styles.grade}>
        {fotos.map((foto) => {
          const uri = foto.uri || foto.url
          const ocupado = enviandoChave === foto.chave || (!foto.id && !foto.erro)
          return (
            <View key={foto.chave} style={styles.miniaturaWrap}>
              <Pressable accessibilityRole="imagebutton" accessibilityLabel="Ampliar foto" onPress={() => uri && setAmpliada(uri)}>
                <FotoAutenticada uri={uri} style={styles.miniatura} />
              </Pressable>
              {ocupado ? (
                <View style={styles.cobertura}>
                  <ActivityIndicator color={colors.white} />
                </View>
              ) : null}
              {foto.erro ? (
                <View style={styles.coberturaErro}>
                  <Text style={styles.erroMini}>{foto.erro}</Text>
                  {onTentarDeNovo ? (
                    <Pressable accessibilityRole="button" onPress={() => onTentarDeNovo(foto)}>
                      <Text style={styles.linkClaro}>Tentar de novo</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
              {editavel && onRemover ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Remover foto"
                  onPress={() => onRemover(foto)}
                  style={styles.remover}>
                  <Text style={styles.removerTexto}>×</Text>
                </Pressable>
              ) : null}
            </View>
          )
        })}
      </View>

      {editavel && fotos.length < MAX_FOTOS_POR_PEDIDO ? (
        <View style={styles.acoes}>
          {onCamera ? (
            <Pressable accessibilityRole="button" onPress={onCamera} style={styles.botaoAcao}>
              <Text style={styles.botaoAcaoTexto}>Tirar foto</Text>
            </Pressable>
          ) : null}
          {onGaleria ? (
            <Pressable accessibilityRole="button" onPress={onGaleria} style={styles.botaoAcao}>
              <Text style={styles.botaoAcaoTexto}>Galeria</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <Modal visible={Boolean(ampliada)} transparent animationType="fade" onRequestClose={() => setAmpliada(null)}>
        <Pressable style={styles.modal} onPress={() => setAmpliada(null)} accessibilityRole="button" accessibilityLabel="Fechar foto">
          {ampliada ? <FotoAutenticada uri={ampliada} style={styles.ampliada} resizeMode="contain" /> : null}
        </Pressable>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  lista: { gap: 12 },
  vazio: { fontSize: 14, color: colors.neutralGray },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  miniaturaWrap: { width: 100, height: 100, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.photoPlaceholder },
  miniatura: { width: 100, height: 100 },
  cobertura: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coberturaErro: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(229,57,53,0.85)',
    padding: 6,
    justifyContent: 'center',
    gap: 4,
  },
  erroMini: { color: colors.white, fontSize: 11, fontWeight: '700' },
  linkClaro: { color: colors.white, fontSize: 12, fontWeight: '700', textDecorationLine: 'underline' },
  remover: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removerTexto: { color: colors.white, fontSize: 16, fontWeight: '700', lineHeight: 18 },
  acoes: { flexDirection: 'row', gap: 8 },
  botaoAcao: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  botaoAcaoTexto: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  modal: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  ampliada: { width: '100%', height: '80%' },
})
