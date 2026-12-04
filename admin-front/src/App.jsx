import { Routes, Route } from 'react-router-dom'
import Box from '@mui/material/Box'
import CircularProgress from '@mui/material/CircularProgress'
import AppShell from './components/layout/AppShell.jsx'
import NaoEncontrado from './components/layout/NaoEncontrado.jsx'
import Login from './login/Login.jsx'
import OnboardingContrato from './login/OnboardingContrato.jsx'
import DefinirNovaSenha from './login/DefinirNovaSenha.jsx'
import { useSessaoEmpresa } from './login/useSessaoEmpresa.js'
import PainelPedidos from './pages/painel-pedidos/PainelPedidos.jsx'
import Servicos from './pages/servicos/Servicos.jsx'
import Disponibilidade from './pages/disponibilidade/Disponibilidade.jsx'
import Veiculos from './pages/veiculos/Veiculos.jsx'
import Relatorios from './pages/relatorios/Relatorios.jsx'
import MinhaEmpresa from './pages/minha-empresa/MinhaEmpresa.jsx'
import Plataforma from './pages/plataforma/Plataforma.jsx'
import PlataformaShell from './pages/plataforma/PlataformaShell.jsx'

function App() {
  const {
    empresaLogada,
    internoLogado,
    solicitacaoPendente,
    loading,
    avisoSessao,
    trocaDeSenhaObrigatoria,
    empresaEmTrocaDeSenha,
    definirNovaSenha,
    cancelarTrocaDeSenha,
    entrar,
    entrarInterno,
    cadastrar,
    aceitarContrato,
    cancelarOnboarding,
    sair,
    reabrir,
    recarregarEmpresa,
  } = useSessaoEmpresa()

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
        <CircularProgress />
      </Box>
    )
  }

  // Entrou com a senha temporária (i17-senha-gerada): nada do painel até trocar.
  if (trocaDeSenhaObrigatoria) {
    return (
      <DefinirNovaSenha
        empresa={empresaEmTrocaDeSenha}
        onDefinir={definirNovaSenha}
        onCancelar={cancelarTrocaDeSenha}
      />
    )
  }

  if (!empresaLogada && solicitacaoPendente) {
    return (
      <OnboardingContrato
        solicitacao={solicitacaoPendente}
        onAssinar={aceitarContrato}
        onVoltar={cancelarOnboarding}
      />
    )
  }

  if (internoLogado) {
    return (
      <PlataformaShell interno={internoLogado} onSair={sair}>
        <Plataforma />
      </PlataformaShell>
    )
  }

  if (!empresaLogada) {
    return <Login onEntrar={entrar} onEntrarInterno={entrarInterno} onCadastrar={cadastrar} aviso={avisoSessao} />
  }

  return (
    <AppShell empresaLogada={empresaLogada} onSair={sair} onReabrir={reabrir}>
      <Routes>
        <Route path="/" element={<PainelPedidos />} />
        <Route path="/servicos" element={<Servicos />} />
        <Route path="/disponibilidade" element={<Disponibilidade empresaLogada={empresaLogada} onHorarioSalvo={recarregarEmpresa} />} />
        <Route path="/veiculos" element={<Veiculos />} />
        <Route path="/relatorios" element={<Relatorios />} />
        <Route path="/minha-empresa" element={<MinhaEmpresa empresaLogada={empresaLogada} />} />
        <Route path="*" element={<NaoEncontrado />} />
      </Routes>
    </AppShell>
  )
}

export default App
