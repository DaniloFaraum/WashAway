export const DEV_API_PORT = 3003
export const DEV_API_BASE_URL = `http://localhost:${DEV_API_PORT}`

// Back-end real (Express + Prisma + PostgreSQL, ver WashAway/.specs/backend.specs.md).
// Padrão: porta 4000. json-server continua como fallback manual —
// EXPO_PUBLIC_API_BASE_URL=http://localhost:3003.
export const BACKEND_API_PORT = 4000

const HOSTS_LOOPBACK = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])

/** Host do Metro (LAN), ou null se for loopback / vazio. */
export function hostDoBundler(hostUri: string | null | undefined): string | null {
  if (!hostUri) return null
  const semProtocolo = hostUri.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
  const autoridade = semProtocolo.split('/')[0] ?? ''
  let host = ''
  if (autoridade.startsWith('[')) {
    const fim = autoridade.indexOf(']')
    host = fim >= 0 ? autoridade.slice(1, fim) : ''
  } else {
    host = autoridade.split(':')[0]?.trim() ?? ''
  }
  if (!host || HOSTS_LOOPBACK.has(host)) return null
  return host
}

function hostUriDoExpo(): string | null {
  try {
    // Carregado só em runtime (Expo Go / nativo). Nos testes do Vitest o módulo
    // não existe — cai no catch e segue localhost ou a env EXPO_PUBLIC_*.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const modulo = require('expo-constants') as {
      default?: { expoConfig?: { hostUri?: string }; expoGoConfig?: { debuggerHost?: string } }
      expoConfig?: { hostUri?: string }
      expoGoConfig?: { debuggerHost?: string }
    }
    const Constants = modulo.default ?? modulo
    return Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost ?? null
  } catch {
    return null
  }
}

/**
 * URL do backend. No celular, `localhost` é o próprio aparelho — usa o IP do
 * PC que o Metro anunciou (mesmo Wi-Fi / hotspot). Env ganha de qualquer inferência.
 */
export function urlBaseDaApi(hostUri?: string | null): string {
  const env = process.env.EXPO_PUBLIC_API_BASE_URL
  if (env) return env.replace(/\/$/, '')
  const host = hostDoBundler(hostUri ?? hostUriDoExpo())
  if (host) return `http://${host}:${BACKEND_API_PORT}`
  return `http://localhost:${BACKEND_API_PORT}`
}

const ORIGEM_LOOPBACK = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(?=[/?#]|$)/i

/**
 * URL devolvida pelo backend com origem `localhost` (ex.: checkout sandbox do
 * sinal) reapontada para o backend que o app está usando. No celular,
 * `localhost` é o aparelho; no web/emulador local a URL volta intacta.
 */
export function urlAcessivelNoAparelho(url: string, base: string = urlBaseDaApi()): string {
  if (ORIGEM_LOOPBACK.test(base)) return url
  return url.replace(ORIGEM_LOOPBACK, base.replace(/\/$/, ''))
}

/** Snapshot em localhost; em runtime use `urlBaseDaApi()`. */
export const BACKEND_API_BASE_URL = `http://localhost:${BACKEND_API_PORT}`
