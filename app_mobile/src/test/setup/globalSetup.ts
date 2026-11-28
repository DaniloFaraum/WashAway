import { spawn } from 'node:child_process'
import { copyFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { TEST_SERVER_PORT } from './testServerConfig'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const FIXTURE_SRC = path.resolve(__dirname, '../fixtures/lavaRapidos.db.json')
const FIXTURE_TMP = path.resolve(__dirname, '../fixtures/.tmp-lavaRapidos.db.json')
const JSON_SERVER_BIN = path.resolve(__dirname, '../../../node_modules/json-server/lib/bin.js')
const PORT = TEST_SERVER_PORT

async function waitForServer(url: string, timeoutMs = 10000): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {
      // json-server ainda subindo, tenta de novo
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(`json-server de teste não respondeu em ${url} a tempo`)
}

export default async function setup() {
  await copyFile(FIXTURE_SRC, FIXTURE_TMP)

  const child = spawn(process.execPath, [JSON_SERVER_BIN, '--port', String(PORT), FIXTURE_TMP], {
    stdio: 'ignore',
  })

  try {
    await waitForServer(`http://localhost:${PORT}/lavaRapidos`)
  } catch (err) {
    child.kill()
    throw err
  }

  return async () => {
    child.kill()
    await rm(FIXTURE_TMP, { force: true })
  }
}
