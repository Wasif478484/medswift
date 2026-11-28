import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'

// Next bundles import.meta.url to a virtual URL that PGlite cannot read from
// disk. Compiling the WASM ourselves keeps local development working.
export async function createEmbeddedClient(dataDir?: string) {
  const dist = join(process.cwd(), 'node_modules', '@electric-sql', 'pglite', 'dist')
  const [pgliteWasmModule, initdbWasmModule] = await Promise.all([
    WebAssembly.compile(readFileSync(join(dist, 'pglite.wasm'))),
    WebAssembly.compile(readFileSync(join(dist, 'initdb.wasm'))),
  ])
  return new PGlite({ pgliteWasmModule, initdbWasmModule, dataDir })
}
