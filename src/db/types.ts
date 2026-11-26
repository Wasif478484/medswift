import type { NeonHttpDatabase } from 'drizzle-orm/neon-http'
import type { PgliteDatabase } from 'drizzle-orm/pglite'
import type { schema } from './schema'

export type Db =
  | PgliteDatabase<typeof schema>
  | NeonHttpDatabase<typeof schema>
