export const SINAL_ROUTES = {
  de: (pedidoId: string) => `/clientes/me/pedidos/${encodeURIComponent(pedidoId)}/sinal`,
}
