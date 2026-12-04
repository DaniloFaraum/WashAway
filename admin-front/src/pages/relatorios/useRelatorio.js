import { useEffect, useState } from 'react'
import { getRelatorio } from './service/relatorios.service.js'

/**
 * Busca o relatório sempre que o período ou a data de referência mudam.
 * Enquanto a nova busca não chega, `relatorio` continua sendo o anterior.
 *
 * @param {import('./service/relatorios.model.js').Periodo} periodo
 * @param {string | null} data
 * @returns {{
 *   relatorio: import('./service/relatorios.model.js').Relatorio | null,
 *   carregando: boolean,
 *   erro: string | null,
 * }}
 */
export function useRelatorio(periodo, data) {
  const consulta = `${periodo}|${data ?? ''}`
  const [resultado, setResultado] = useState({ consulta: null, relatorio: null, erro: null })

  useEffect(() => {
    let ativa = true
    getRelatorio(periodo, data)
      .then((relatorio) => {
        if (ativa) setResultado({ consulta, relatorio, erro: null })
      })
      .catch((err) => {
        if (ativa) setResultado({ consulta, relatorio: null, erro: err.mensagemBackend ?? err.message })
      })
    return () => {
      ativa = false
    }
  }, [consulta, periodo, data])

  const carregando = resultado.consulta !== consulta
  return { relatorio: resultado.relatorio, carregando, erro: carregando ? null : resultado.erro }
}
