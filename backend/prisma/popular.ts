import 'dotenv/config'
import { readdirSync } from 'node:fs'
import path from 'node:path'
import { PrismaClient, type PedidoStatus } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { criarPedidoExemplo, garantirClienteExemplo, type ClienteExemplo } from './pedidosExemplo.js'
import { FUSO_LAVA_RAPIDOS, inicioDoDiaLocal } from '../src/utils/fusoHorario.js'

// Deixa a demo "cheia" e com imagens reais (start.sh roda depois do prisma:demo).
// NUNCA apaga nada: só troca URLs de placeholder (placehold.co) por fotos de
// backend/public/demo e insere clientes/pedidos novos. Idempotente.
//
// - Lava-rápidos: `image` passa a apontar para /media/demo/lavarapidos/*.jpg.
// - Fotos dos pedidos: viram a foto do modelo do veículo (/media/demo/carros/*.jpg).
// - Mais 10 clientes (com veículos de modelos variados) e ~14 pedidos por lava-rápido,
//   nos últimos 60 dias + hoje + próximos dias (pendentes para aceitar/recusar).
// Senha dos clientes novos: "123456".

const prisma = new PrismaClient()
const BASE = (process.env.PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '')
const PASTA_PUBLIC = path.resolve(process.cwd(), 'public', 'demo')
const slug = (t: string) =>
  t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const lavas = readdirSync(path.join(PASTA_PUBLIC, 'lavarapidos')).filter((f) => f.endsWith('.jpg')).sort()
const carros = readdirSync(path.join(PASTA_PUBLIC, 'carros')).filter((f) => f.endsWith('.jpg')).sort()
const urlLava = (i: number) => `${BASE}/media/demo/lavarapidos/${lavas[i % lavas.length]}`
const urlCarro = (marca: string | null, modelo: string) => {
  const exato = carros.findIndex((f) => f === `${slug(`${marca ?? ''} ${modelo}`)}.jpg`)
  const idx = exato >= 0 ? exato : [...modelo].reduce((a, c) => a + c.charCodeAt(0), 0) % carros.length
  return `${BASE}/media/demo/carros/${carros[idx]}`
}

// PRNG determinístico (a demo sai igual em toda máquina).
let semente = 20261205
const rnd = () => ((semente = (semente * 1664525 + 1013904223) >>> 0) / 2 ** 32)
const sorteia = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)]!

const CLIENTES_NOVOS: ClienteExemplo[] = [
  { nome: 'Rafael Nunes', email: 'rafael.nunes@exemplo.com', veiculos: [{ marca: 'Volkswagen', modelo: 'T-Cross', cor: 'Cinza', placa: 'RNU1T23' }] },
  { nome: 'Camila Ferreira', email: 'camila.ferreira@exemplo.com', veiculos: [{ marca: 'Hyundai', modelo: 'HB20', cor: 'Vermelho', placa: 'CFE4H20' }, { marca: 'Honda', modelo: 'HR-V', cor: 'Vermelho', placa: 'CFE7R55' }] },
  { nome: 'Thiago Almeida', email: 'thiago.almeida@exemplo.com', veiculos: [{ marca: 'Ford', modelo: 'Ranger', cor: 'Laranja', placa: 'TAL9R10' }] },
  { nome: 'Larissa Gomes', email: 'larissa.gomes@exemplo.com', veiculos: [{ marca: 'Renault', modelo: 'Kwid', cor: 'Branco', placa: 'LGO2K45' }] },
  { nome: 'Bruno Carvalho', email: 'bruno.carvalho@exemplo.com', veiculos: [{ marca: 'Toyota', modelo: 'SW4', cor: 'Prata', placa: 'BCA5S88' }, { marca: 'Audi', modelo: 'Q3', cor: 'Cinza', placa: 'BCA3Q30' }] },
  { nome: 'Patrícia Lopes', email: 'patricia.lopes@exemplo.com', veiculos: [{ marca: 'Nissan', modelo: 'Kicks', cor: 'Preto', placa: 'PLO6K77' }] },
  { nome: 'Eduardo Martins', email: 'eduardo.martins@exemplo.com', veiculos: [{ marca: 'Fiat', modelo: 'Toro', cor: 'Vermelho', placa: 'EMA8T01' }] },
  { nome: 'Vanessa Ribeiro', email: 'vanessa.ribeiro@exemplo.com', veiculos: [{ marca: 'Renault', modelo: 'Sandero', cor: 'Prata', placa: 'VRI2S19' }] },
  { nome: 'Gustavo Pereira', email: 'gustavo.pereira@exemplo.com', veiculos: [{ marca: 'Mitsubishi', modelo: 'L200', cor: 'Grafite', placa: 'GPE4L20' }] },
  { nome: 'Fernanda Dias', email: 'fernanda.dias@exemplo.com', veiculos: [{ marca: 'BMW', modelo: '320i', cor: 'Azul', placa: 'FDI3B20' }, { marca: 'Chevrolet', modelo: 'Onix', cor: 'Branco', placa: 'FDI1O22' }] },
]

function dataLocal(diasAtras: number): string {
  const d = new Date(Date.now() - diasAtras * 86_400_000)
  return new Intl.DateTimeFormat('sv-SE', { timeZone: FUSO_LAVA_RAPIDOS }).format(d)
}
const horarioLocal = (data: string, hora: number, min: number) => new Date(inicioDoDiaLocal(data).getTime() + (hora * 60 + min) * 60_000)

async function main() {
  // 1) Imagens dos lava-rápidos (só troca placeholder/vazio; não mexe em imagem escolhida).
  const empresas = await prisma.lavaRapido.findMany({ orderBy: [{ criadoEm: 'asc' }, { name: 'asc' }] })
  let trocadas = 0
  for (const [i, e] of empresas.entries()) {
    if (!e.image || e.image.includes('placehold.co')) {
      await prisma.lavaRapido.update({ where: { id: e.id }, data: { image: urlLava(i) } })
      trocadas += 1
    }
  }
  console.log(`Imagens de lava-rápido: ${trocadas} atualizada(s) de ${empresas.length}`)

  // 2) Fotos dos pedidos antigos (placehold.co) → foto do modelo do veículo (sempre o mesmo carro por veículo; corrige mapeamentos anteriores).
  const antigas = await prisma.fotoPedido.findMany({
    where: { OR: [{ url: { contains: 'placehold.co' } }, { url: { contains: '/media/demo/carros/' } }] },
    include: { pedido: { include: { veiculo: true } } },
  })
  for (const f of antigas) {
    const v = f.pedido?.veiculo
    await prisma.fotoPedido.update({ where: { id: f.id }, data: { url: v ? urlCarro(v.marca, v.modelo) : urlCarro(null, 'x') } })
  }
  console.log(`Fotos de pedidos: ${antigas.length} atualizada(s)`)

  // 3) Clientes novos + pedidos.
  const hash = bcrypt.hashSync('123456', 10)
  const clientes: { clienteId: string; veiculos: { id: string; marca: string | null; modelo: string }[] }[] = []
  let clientesCriados = 0
  for (const c of CLIENTES_NOVOS) {
    const r = await garantirClienteExemplo(prisma, c, hash)
    if (r.clienteNovo) clientesCriados += 1
    const veiculos = await prisma.veiculo.findMany({ where: { clienteId: r.clienteId }, select: { id: true, marca: true, modelo: true } })
    clientes.push({ clienteId: r.clienteId, veiculos })
  }
  console.log(`Clientes novos: ${clientesCriados}`)

  const ids = clientes.map((c) => c.clienteId)
  const ativas = await prisma.lavaRapido.findMany({
    where: { name: { not: 'aleatoria aqui' }, servicos: { some: { ativo: true } } },
    include: { servicos: { where: { ativo: true }, select: { nome: true } } },
  })
  let pedidosCriados = 0
  for (const e of ativas) {
    if ((await prisma.pedido.count({ where: { lavaRapidoId: e.id, clienteId: { in: ids } } })) > 0) continue
    const nomes = e.servicos.map((s) => s.nome)
    const ocupados = new Set<string>()
    const plano: { dias: number; status: PedidoStatus }[] = [
      ...Array.from({ length: 10 }, () => ({ dias: 1 + Math.floor(rnd() * 59), status: (rnd() < 0.15 ? 'recusado' : 'concluido') as PedidoStatus })),
      { dias: 0, status: 'em_andamento' }, { dias: 0, status: 'aceito' },
      { dias: -1, status: 'pendente' }, { dias: -2, status: 'pendente' }, { dias: -3, status: 'aceito' },
    ]
    for (const p of plano) {
      const cli = sorteia(clientes)
      const v = sorteia(cli.veiculos)
      const hora = 8 + Math.floor(rnd() * 10)
      const min = rnd() < 0.5 ? 0 : 30
      const horario = horarioLocal(dataLocal(p.dias), hora, min)
      const chave = `${v.id}-${horario.toISOString()}`
      if (ocupados.has(chave)) continue
      ocupados.add(chave)
      const qtd = rnd() < 0.3 ? 2 : 1
      const servicos = [...new Set(Array.from({ length: qtd }, () => sorteia(nomes)))]
      const nFotos = rnd() < 0.6 ? 1 + Math.floor(rnd() * 2) : 0
      await criarPedidoExemplo(prisma, {
        lavaRapidoId: e.id, clienteId: cli.clienteId, veiculoId: v.id, servicos, horario, status: p.status,
        motivoRecusa: p.status === 'recusado' ? sorteia(['Agenda cheia nesse horário.', 'Serviço indisponível hoje.', 'Equipe em treinamento.']) : undefined,
        fotos: Array.from({ length: nFotos }, (_, i) => urlCarro(v.marca, v.modelo)),
      })
      pedidosCriados += 1
    }
  }
  console.log(`Pedidos novos: ${pedidosCriados}`)
}

main().catch((e) => { console.error(e); process.exit(1) }).finally(() => prisma.$disconnect())
