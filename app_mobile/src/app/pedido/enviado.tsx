import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '@/constants/colors';
import { formatarDataHora } from '@/features/pedidos/dataHora';
import { pedidoStyles as base } from '@/features/pedidos/pedidoStyles';

// Fim do fluxo do pedido (I13/I12): com o sinal pago o lava-rápido vê o pedido
// como pendente; sem pagamento o pedido permanece aguardando_pagamento.
export default function PedidoEnviadoScreen() {
  const router = useRouter();
  const { nome, horario, pago } = useLocalSearchParams<{ nome?: string; horario?: string; pago?: string }>();
  const quando = horario ? formatarDataHora(horario) : '';
  const sinalPago = pago === '1';

  return (
    <SafeAreaView style={base.container}>
      <View style={[base.conteudo, { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16 }]}>
        <Ionicons name="checkmark-circle" size={72} color={colors.primary} />
        <Text style={[base.titulo, { flex: 0, textAlign: 'center' }]}>Pedido enviado</Text>
        <Text style={[base.texto, { textAlign: 'center' }]}>
          {sinalPago
            ? 'Aguardando confirmação do lava-rápido.'
            : 'Pague o sinal para o lava-rápido ver o pedido.'}
        </Text>
        {(nome || quando) && (
          <Text style={[base.detalhe, { textAlign: 'center' }]}>
            {[nome, quando].filter(Boolean).join(' · ')}
          </Text>
        )}
        <Pressable accessibilityRole="button" onPress={() => router.dismissTo('/')} style={[base.botao, { alignSelf: 'stretch' }]}>
          <Text style={base.botaoTexto}>Voltar ao início</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
