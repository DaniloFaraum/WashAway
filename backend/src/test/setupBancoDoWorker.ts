// setupFiles do projeto de integração: roda no worker antes de cada arquivo de
// teste (e antes de `config/prisma.ts` ser importado), apontando o Prisma pro
// banco deste worker. VITEST_POOL_ID vai de 1 a maxWorkers.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { urlBancoDoWorker } from './testDatabaseUrl.js'

process.env.DATABASE_URL = urlBancoDoWorker(process.env.VITEST_POOL_ID ?? '1')
process.env.PUBLIC_API_BASE_URL = process.env.PUBLIC_API_BASE_URL ?? 'http://localhost:4000'
const pastaUploads = path.join(os.tmpdir(), `washaway-uploads-${process.env.VITEST_POOL_ID ?? '1'}`)
fs.mkdirSync(pastaUploads, { recursive: true })
process.env.UPLOADS_DIR = pastaUploads
