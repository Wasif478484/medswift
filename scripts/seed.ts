import { getDb } from '../src/db/client'
import { seed } from '../src/db/seed'

if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PROD_SEED !== '1') {
  console.error('Refusing to seed a production database. Set ALLOW_PROD_SEED=1 only for a deliberate demo.')
  process.exit(1)
}

const db = await getDb()
await seed(db)
console.log('Database seeded.')
