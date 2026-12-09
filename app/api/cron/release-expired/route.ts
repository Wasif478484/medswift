import { getDb } from '../../../../src/db/client'
import { releaseExpiredReservations } from '../../../../src/db/payments'

// Vercel cron (or an operator with CRON_SECRET) releases stock held by unpaid checkouts.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  const authorization = request.headers.get('authorization')
  const isVercelCron = request.headers.get('x-vercel-cron') === '1'
  if (secret ? authorization !== `Bearer ${secret}` && !isVercelCron : process.env.NODE_ENV === 'production') {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const released = await releaseExpiredReservations(await getDb())
  return Response.json({ released })
}
