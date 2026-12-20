import type { NextRequest } from 'next/server'
import { handlers } from '../../../../src/auth'
import { rateLimitResponse } from '../../../../src/rate-limit'

const { GET: authGet, POST: authPost } = handlers
const LIMIT = { key: 'auth', limit: 60, windowMs: 60_000 }

export async function GET(request: NextRequest) {
  const limited = rateLimitResponse(request, LIMIT)
  if (limited) return limited
  return authGet(request)
}

export async function POST(request: NextRequest) {
  const limited = rateLimitResponse(request, LIMIT)
  if (limited) return limited
  return authPost(request)
}
