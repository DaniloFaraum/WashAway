import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CircularProgress from '@mui/material/CircularProgress'
import IconButton from '@mui/material/IconButton'
import LinearProgress from '@mui/material/LinearProgress'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import PageHeader from '../../components/layout/PageHeader.jsx'
import { PERIODOS, dataDoPeriodoVizinho, descreverPeriodo, formatarValor } from '../relatorios/service/relatorios.model.js'
import { useRelatorioPlataforma } from './useRelatorioPlataforma.js'

function Indicador({ titulo, valor, explicacao }) {
  return (
    <Card>
      <CardContent>
        <Typography variant="body2" color="text.secondary">
          {titulo}
        </Typography>
        <Typography variant="h4" sx={{ my: 0.5 }}>
          {valor}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {explicacao}
        </Typography>
      </CardContent>
    </Card>
  )
}

function Plataforma() {
  const [periodo, setPeriodo] = useState('mes')
  const [data, setData] = useState(null)
  const { relatorio, carregando, erro } = useRelatorioPlataforma(periodo, data)

  function trocarPeriodo(_event, novoPeriodo) {
    if (novoPeriodo) setPeriodo(novoPeriodo)
  }

  return (
    <>
      <PageHeader title="Relatórios da plataforma" />

      <Stack direction="row" spacing={2} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1, mb: 2 }}>
        <ToggleButtonGroup exclusive size="small" value={periodo} onChange={trocarPeriodo} aria-label="Período do relatório">
          {PERIODOS.map(({ valor, label }) => (
            <ToggleButton key={valor} value={valor}>
              {label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>

        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          <IconButton
            aria-label="Período anterior"
            disabled={!relatorio}
            onClick={() => setData(dataDoPeriodoVizinho(relatorio, -1))}
          >
            <ChevronLeftIcon />
          </IconButton>
          <Typography variant="subtitle1" sx={{ minWidth: 200, textAlign: 'center' }}>
            {relatorio ? descreverPeriodo(relatorio) : '—'}
          </Typography>
          <IconButton
            aria-label="Próximo período"
            disabled={!relatorio}
            onClick={() => setData(dataDoPeriodoVizinho(relatorio, 1))}
          >
            <ChevronRightIcon />
          </IconButton>
        </Stack>

        <Button onClick={() => setData(null)} disabled={data === null}>
          Hoje
        </Button>
      </Stack>

      <LinearProgress sx={{ mb: 2, visibility: carregando && relatorio ? 'visible' : 'hidden' }} />

      {erro && <Alert severity="error">Não foi possível carregar o relatório: {erro}</Alert>}

      {!relatorio && carregando && <CircularProgress />}

      {relatorio && (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 2 }}>
          <Indicador
            titulo="Clientes cadastrados"
            valor={relatorio.clientesCadastrados}
            explicacao="Contas criadas até o fim do período"
          />
          <Indicador
            titulo="Clientes ativos"
            valor={relatorio.clientesAtivos}
            explicacao="Com pedido no período, sem recusados e sem aguardando pagamento"
          />
          <Indicador
            titulo="Empresas cadastradas"
            valor={relatorio.empresasCadastradas}
            explicacao="Lava-rápidos criados até o fim do período"
          />
          <Indicador
            titulo="Empresas ativas"
            valor={relatorio.empresasAtivas}
            explicacao="Com pedido no período, sem recusados e sem aguardando pagamento"
          />
          <Indicador
            titulo="Faturamento"
            valor={formatarValor(relatorio.faturamento)}
            explicacao="Soma dos pedidos concluídos de todas as empresas"
          />
        </Box>
      )}
    </>
  )
}

export default Plataforma
