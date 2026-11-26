import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { neon } from '@neondatabase/serverless'
import { drizzle as drizzleNeon } from 'drizzle-orm/neon-http'
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite'
import { applyMigrations } from './migrate'
import { schema } from './schema'
import { seed } from './seed'
import type { Db } from './types'

let cached: Promise<Db> | undefined

// Local development uses a persistent embedded Postgres; production uses Neon.
export function getDb(): Promise<Db> {
  if (!cached) {
    cached = (async () => {
      const url = process.env.DATABASE_URL
      if (url) return drizzleNeon(neon(url), { schema })

      const client = new PGlite(join(process.cwd(), '.pgdata'))
      await applyMigrations(client)
      const db = drizzlePglite(client, { schema })
      await seed(db)
      return db
    })()
  }
  return cached
}
