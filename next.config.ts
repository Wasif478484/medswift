import type { NextConfig } from 'next'

const config: NextConfig = {
  // PGlite resolves its WASM with import.meta.url; Next must load it from
  // node_modules rather than bundling it to a virtual URL.
  serverExternalPackages: ['@electric-sql/pglite'],
  experimental: {
    serverActions: {
      // Onboarding licence uploads are capped at 10 MB; leave room for multipart overhead.
      bodySizeLimit: '12mb',
    },
  },
}

export default config
