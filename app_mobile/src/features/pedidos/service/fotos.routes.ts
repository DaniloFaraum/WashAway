export const FOTOS_ROUTES = {
  pendentes: '/clientes/me/fotos',
  pendente: (id: string) => `/clientes/me/fotos/${encodeURIComponent(id)}`,
  doPedido: (pedidoId: string) => `/clientes/me/pedidos/${encodeURIComponent(pedidoId)}/fotos`,
  doPedidoUma: (pedidoId: string, fotoId: string) =>
    `/clientes/me/pedidos/${encodeURIComponent(pedidoId)}/fotos/${encodeURIComponent(fotoId)}`,
}
