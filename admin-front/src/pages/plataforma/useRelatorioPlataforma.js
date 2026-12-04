import { useEffect, useState } from 'react'
import { getRelatorioPlataforma } from './service/plataforma.service.js'

/**
 * @param {import('./service/plataforma.model.js').Periodo} periodo
 * @param {string | null} data
 */
export function useRelatorioPlataforma(periodo, data) {
  const consulta = `${periodo}|${data ?? ''}`
  const [resultado, setResultado] = useState({ consulta: null, relatorio: null, erro: null })

  useEffect(() => {
    let ativa = true
    getRelatorioPlataforma(periodo, data)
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
