import type { NextConfig } from 'next'

const config: NextConfig = {
  // PGlite resolves its WASM with import.meta.url; Next must load it from
  // node_modules rather than bundling it to a virtual URL.
  serverExternalPackages: ['@electric-sql/pglite'],
}

export default config
