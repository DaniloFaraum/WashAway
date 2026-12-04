import { afterEach, describe, expect, it } from 'vitest'
import { BACKEND_API_PORT, hostDoBundler, urlAcessivelNoAparelho, urlBaseDaApi } from '../config/api'
import { TEST_SERVER_URL } from './setup/testServerConfig'

describe('hostDoBundler', () => {
  it('extrai o IP da LAN do hostUri do Metro', () => {
    expect(hostDoBundler('172.20.10.9:8081')).toBe('172.20.10.9')
    expect(hostDoBundler('exp://192.168.0.5:8081')).toBe('192.168.0.5')
    expect(hostDoBundler('http://10.0.0.4:8081/index.bundle')).toBe('10.0.0.4')
  })

  it('ignora loopback — no celular isso não é o PC', () => {
    expect(hostDoBundler('localhost:8081')).toBeNull()
    expect(hostDoBundler('127.0.0.1:8081')).toBeNull()
    expect(hostDoBundler('exp://127.0.0.1:8081')).toBeNull()
    expect(hostDoBundler('[::1]:8081')).toBeNull()
    expect(hostDoBundler(undefined)).toBeNull()
  })
})

describe('urlAcessivelNoAparelho', () => {
  const CHECKOUT = '/webhooks/mercadopago/sandbox-checkout?preferenceId=pref-1'

  it('no celular troca a origem localhost pelo backend que o app usa', () => {
    expect(urlAcessivelNoAparelho(`http://localhost:4000${CHECKOUT}`, 'http://172.20.10.9:4000')).toBe(
      `http://172.20.10.9:4000${CHECKOUT}`,
    )
    expect(urlAcessivelNoAparelho(`http://127.0.0.1:4000${CHECKOUT}`, 'http://172.20.10.9:4000/')).toBe(
      `http://172.20.10.9:4000${CHECKOUT}`,
    )
  })

  it('no web/emulador local a URL volta intacta', () => {
    expect(urlAcessivelNoAparelho(`http://localhost:4000${CHECKOUT}`, 'http://localhost:4000')).toBe(
      `http://localhost:4000${CHECKOUT}`,
    )
  })

  it('não mexe em URL externa (checkout real do Mercado Pago)', () => {
    const real = 'https://sandbox.mercadopago.com.br/checkout/v1/redirect?pref_id=1'
    expect(urlAcessivelNoAparelho(real, 'http://172.20.10.9:4000')).toBe(real)
    expect(urlAcessivelNoAparelho('https://localhost.exemplo.com/x', 'http://172.20.10.9:4000')).toBe(
      'https://localhost.exemplo.com/x',
    )
  })
})

describe('urlBaseDaApi', () => {
  const envAntes = process.env.EXPO_PUBLIC_API_BASE_URL

  afterEach(() => {
    process.env.EXPO_PUBLIC_API_BASE_URL = envAntes
  })

  it('EXPO_PUBLIC_API_BASE_URL ganha da inferência (testes e mock-server)', () => {
    expect(urlBaseDaApi('172.20.10.9:8081')).toBe(TEST_SERVER_URL.replace(/\/$/, ''))
  })

  it('no celular usa o IP do Metro na porta do backend', () => {
    delete process.env.EXPO_PUBLIC_API_BASE_URL
    expect(urlBaseDaApi('172.20.10.9:8081')).toBe(`http://172.20.10.9:${BACKEND_API_PORT}`)
  })

  it('web/emulador local cai em localhost', () => {
    delete process.env.EXPO_PUBLIC_API_BASE_URL
    expect(urlBaseDaApi('localhost:8081')).toBe(`http://localhost:${BACKEND_API_PORT}`)
  })
})
