const EMPRESA_LOGADA_KEY = 'washaway:empresaLogadaId'
// Token de lava-rápido (I17) ou de usuário interno (I16), enviado como `Authorization: Bearer` pelo httpClient.
const TOKEN_KEY = 'washaway:token'
const TIPO_SESSAO_KEY = 'washaway:tipoSessao'
const INTERNO_KEY = 'washaway:interno'
const SOLICITACAO_ONBOARDING_KEY = 'washaway:solicitacaoOnboardingId'

/**
 * @returns {string | null}
 */
export function getEmpresaLogadaId() {
  return localStorage.getItem(EMPRESA_LOGADA_KEY)
}

/**
 * @param {string} id
 */
export function setEmpresaLogadaId(id) {
  localStorage.setItem(EMPRESA_LOGADA_KEY, id)
}

/**
 * @returns {string | null}
 */
export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}

/**
 * @param {string} token
 */
export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token)
}

/**
 * @returns {'interno' | null}
 */
export function getTipoSessao() {
  return localStorage.getItem(TIPO_SESSAO_KEY) === 'interno' ? 'interno' : null
}

/**
 * @returns {{ id: string, nome: string, email: string, permissoes: string[] } | null}
 */
export function getInternoSalvo() {
  const raw = localStorage.getItem(INTERNO_KEY)
  if (!raw) return null
  try {
    const interno = JSON.parse(raw)
    if (!interno?.id || !interno?.email) return null
    return {
      id: String(interno.id),
      nome: String(interno.nome ?? ''),
      email: String(interno.email),
      permissoes: Array.isArray(interno.permissoes) ? interno.permissoes.map(String) : [],
    }
  } catch {
    return null
  }
}

/**
 * Sessão do administrador da plataforma. Não convive com a empresa logada.
 * @param {string} token
 * @param {{ id: string, nome: string, email: string, permissoes: string[] }} interno
 */
export function salvarSessaoInterno(token, interno) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(TIPO_SESSAO_KEY, 'interno')
  localStorage.setItem(INTERNO_KEY, JSON.stringify(interno))
  localStorage.removeItem(EMPRESA_LOGADA_KEY)
}

/**
 * Sessão do lava-rápido. Não convive com a sessão da equipe.
 * @param {string} token
 * @param {string} empresaId
 */
export function salvarSessaoEmpresa(token, empresaId) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(EMPRESA_LOGADA_KEY, empresaId)
  localStorage.removeItem(TIPO_SESSAO_KEY)
  localStorage.removeItem(INTERNO_KEY)
}

export function limparSessao() {
  localStorage.removeItem(EMPRESA_LOGADA_KEY)
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(TIPO_SESSAO_KEY)
  localStorage.removeItem(INTERNO_KEY)
}

/**
 * @returns {string | null}
 */
export function getSolicitacaoOnboardingId() {
  return localStorage.getItem(SOLICITACAO_ONBOARDING_KEY)
}

/**
 * @param {string} id
 */
export function setSolicitacaoOnboardingId(id) {
  localStorage.setItem(SOLICITACAO_ONBOARDING_KEY, id)
}

export function limparSolicitacaoOnboarding() {
  localStorage.removeItem(SOLICITACAO_ONBOARDING_KEY)
}
