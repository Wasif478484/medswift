import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PGlite } from '@electric-sql/pglite'

export async function applyMigrations(client: PGlite) {
  await client.exec(`
    CREATE SCHEMA IF NOT EXISTS drizzle;
    CREATE TABLE IF NOT EXISTS drizzle.migrations (name text PRIMARY KEY);
  `)
  const folder = join(process.cwd(), 'drizzle')
  const files = readdirSync(folder).filter((name) => name.endsWith('.sql')).sort()
  for (const file of files) {
    const applied = await client.query(
      'SELECT 1 FROM drizzle.migrations WHERE name = $1',
      [file],
    )
    if (applied.rows.length) continue
    await client.exec(readFileSync(join(folder, file), 'utf8'))
    await client.query('INSERT INTO drizzle.migrations (name) VALUES ($1)', [file])
  }
}
