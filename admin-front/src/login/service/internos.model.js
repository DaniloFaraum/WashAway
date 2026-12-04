/**
 * @typedef {Object} Interno
 * @property {string} id
 * @property {string} nome
 * @property {string} email
 * @property {string[]} permissoes
 */

/**
 * @typedef {Object} SessaoInterno
 * @property {string} token
 * @property {Interno} interno
 */

/**
 * @param {any} raw
 * @returns {Interno}
 */
export function normalizeInterno(raw) {
  return {
    id: String(raw?.id ?? ''),
    nome: String(raw?.nome ?? ''),
    email: String(raw?.email ?? ''),
    permissoes: Array.isArray(raw?.permissoes) ? raw.permissoes.map(String) : [],
  }
}

/**
 * @param {any} raw
 * @returns {SessaoInterno}
 */
export function normalizeSessaoInterno(raw) {
  return {
    token: String(raw?.token ?? ''),
    interno: normalizeInterno(raw?.interno),
  }
}
