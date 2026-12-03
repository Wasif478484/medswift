import type { NeonDatabase } from 'drizzle-orm/neon-serverless'
import type { PgliteDatabase } from 'drizzle-orm/pglite'
import type { schema } from './schema'

export type Db =
  | PgliteDatabase<typeof schema>
  | NeonDatabase<typeof schema>
