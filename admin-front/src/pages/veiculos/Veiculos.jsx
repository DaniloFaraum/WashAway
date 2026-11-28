import { useState } from 'react'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import Stack from '@mui/material/Stack'
import Alert from '@mui/material/Alert'
import CircularProgress from '@mui/material/CircularProgress'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import { getVeiculos } from './service/veiculos.service.js'
import { fotosDoVeiculo } from './service/veiculos.model.js'
import { getPedidos } from '../painel-pedidos/service/pedidos.service.js'
import { FEATURE_FLAGS } from '../../config/featureFlags.js'
import FotoPedidoImg from '../../components/FotoPedidoImg.jsx'
import PageHeader from '../../components/layout/PageHeader.jsx'
import { useFetch } from '../../hooks/useFetch.js'

function Veiculos() {
  const { data: veiculos, loading, error } = useFetch(getVeiculos)
  const { data: pedidos } = useFetch(getPedidos)
  const [fotoAmpliada, setFotoAmpliada] = useState(null)

  if (loading) {
    return <CircularProgress />
  }

  if (error) {
    return <Alert severity="error">Não foi possível carregar os veículos: {error}</Alert>
  }

  return (
    <>
      <PageHeader title="Veículos" />
      <Stack spacing={2}>
        {veiculos.map((veiculo) => {
          const fotos = fotosDoVeiculo(pedidos, veiculo)
          return (
            <Card key={veiculo.id}>
              <CardContent>
                <Typography variant="subtitle1">{[veiculo.marca, veiculo.modelo].filter(Boolean).join(' ')}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {[veiculo.cor, veiculo.placa].filter(Boolean).join(' · ')}
                </Typography>
                {FEATURE_FLAGS.fotosPedido && (
                  <Stack spacing={1} sx={{ mt: 1.5 }}>
                    <Typography variant="subtitle2">Fotos do veículo</Typography>
                    {fotos.length === 0 ? (
                      <Typography variant="body2" color="text.secondary">
                        Nenhuma foto enviada nos pedidos deste veículo.
                      </Typography>
                    ) : (
                      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
                        {fotos.map((foto) => (
                          <Button
                            key={foto.id}
                            onClick={() => setFotoAmpliada(foto)}
                            sx={{ p: 0, minWidth: 0, lineHeight: 0 }}
                            aria-label={`Ampliar foto do veículo ${veiculo.placa}`}
                          >
                            <FotoPedidoImg
                              src={foto.url}
                              alt={`Foto do veículo ${veiculo.placa}`}
                              width={120}
                              height={90}
                              style={{ objectFit: 'cover', borderRadius: 4, display: 'block' }}
                            />
                          </Button>
                        ))}
                      </Stack>
                    )}
                  </Stack>
                )}
              </CardContent>
            </Card>
          )
        })}
      </Stack>

      <Dialog open={Boolean(fotoAmpliada)} onClose={() => setFotoAmpliada(null)} maxWidth="md" fullWidth>
        <DialogTitle>Foto do veículo</DialogTitle>
        <DialogContent>
          {fotoAmpliada && (
            <FotoPedidoImg
              src={fotoAmpliada.url}
              alt="Foto ampliada do veículo"
              style={{ width: '100%', height: 'auto', borderRadius: 8, display: 'block' }}
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFotoAmpliada(null)}>Fechar</Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

export default Veiculos
