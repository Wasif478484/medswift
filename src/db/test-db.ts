import { drizzle } from 'drizzle-orm/pglite'
import { createEmbeddedClient } from './embedded'
import { applyMigrations } from './migrate'
import { schema } from './schema'
import { seed } from './seed'

export async function createTestDb() {
  const client = await createEmbeddedClient()
  await applyMigrations(client)
  const db = drizzle(client, { schema })
  await seed(db)
  return db
}
