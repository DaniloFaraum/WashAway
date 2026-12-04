import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import LinearProgress from '@mui/material/LinearProgress'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { PEDIDO_STATUS } from '../../painel-pedidos/service/pedidos.model.js'
import { STATUS_NO_RELATORIO, percentual } from '../service/relatorios.model.js'

function PedidosPorStatus({ pedidosPorStatus, totalPedidos }) {
  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <Typography variant="h6">Pedidos por status</Typography>
          {totalPedidos === 0 && (
            <Typography variant="body2" color="text.secondary">
              Nenhum pedido neste período.
            </Typography>
          )}
          {STATUS_NO_RELATORIO.map((status) => (
            <Stack key={status} direction="row" spacing={2} sx={{ alignItems: 'center' }}>
              <Chip
                label={PEDIDO_STATUS[status].label}
                color={PEDIDO_STATUS[status].color}
                size="small"
                sx={{ width: 130 }}
              />
              <LinearProgress
                variant="determinate"
                value={percentual(pedidosPorStatus[status], totalPedidos)}
                color={PEDIDO_STATUS[status].color}
                aria-label={`${PEDIDO_STATUS[status].label}: ${pedidosPorStatus[status]} de ${totalPedidos} pedidos`}
                sx={{ flexGrow: 1, height: 8, borderRadius: 4 }}
              />
              <Typography variant="subtitle1" sx={{ minWidth: 32, textAlign: 'right' }}>
                {pedidosPorStatus[status]}
              </Typography>
            </Stack>
          ))}
        </Stack>
      </CardContent>
    </Card>
  )
}

export default PedidosPorStatus
