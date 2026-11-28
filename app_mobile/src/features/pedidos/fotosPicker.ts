import * as ImagePicker from 'expo-image-picker'

import { mimeDaFotoPermitido } from './fotosLimites'

export type FotoEscolhida = {
  uri: string
  mime: string
  nome: string
}

export type ResultadoPicker = { asset: FotoEscolhida } | { cancelado: true } | { erro: string }

function deAsset(asset: ImagePicker.ImagePickerAsset): ResultadoPicker {
  const mime = asset.mimeType || 'image/jpeg'
  const nome = asset.fileName || (mime.includes('png') ? 'foto.png' : 'foto.jpg')
  const escolhida = { uri: asset.uri, mime, nome }
  if (!mimeDaFotoPermitido(escolhida.mime, escolhida.nome)) {
    return { erro: 'Envie uma foto em JPEG ou PNG.' }
  }
  return { asset: escolhida }
}

export async function tirarFoto(): Promise<ResultadoPicker> {
  const permissao = await ImagePicker.requestCameraPermissionsAsync()
  if (!permissao.granted) return { erro: 'Permita o acesso à câmera para fotografar o veículo.' }
  const resultado = await ImagePicker.launchCameraAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    quality: 0.8,
    allowsEditing: false,
  })
  if (resultado.canceled || !resultado.assets[0]) return { cancelado: true }
  return deAsset(resultado.assets[0])
}

export async function escolherDaGaleria(): Promise<ResultadoPicker> {
  const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync()
  if (!permissao.granted) return { erro: 'Permita o acesso às fotos para escolher uma imagem do veículo.' }
  const resultado = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    quality: 0.8,
    allowsMultipleSelection: false,
    allowsEditing: false,
  })
  if (resultado.canceled || !resultado.assets[0]) return { cancelado: true }
  return deAsset(resultado.assets[0])
}
