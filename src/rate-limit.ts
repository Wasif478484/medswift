// Coarse per-IP limit for public API surfaces. Serverless instances do not share
// this map; durable per-user limits remain in the database where they already exist.
type Bucket = { count: number; resetAt: number }

export type RateLimitOptions = {
  key: string
  limit: number
  windowMs: number
}

export type RateLimitResult = {
  ok: boolean
  remaining: number
  resetAt: number
}

const buckets = new Map<string, Bucket>()
const MAX_BUCKETS = 1_000

export function clientIp(request: Request) {
  // The first forwarded address is the original client; later hops are proxies.
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim() || 'local'
  return request.headers.get('x-real-ip')?.trim() || 'local'
}

function bucketKey(request: Request, options: RateLimitOptions) {
  return `${options.key}:${clientIp(request)}`
}

function prune(now: number) {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key)
  }
}

export function checkRateLimit(
  request: Request,
  options: RateLimitOptions,
  now = Date.now(),
  store = buckets,
): RateLimitResult {
  const key = bucketKey(request, options)
  const existing = store.get(key)
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + options.windowMs
    store.set(key, { count: 1, resetAt })
    if (store.size > MAX_BUCKETS) prune(now)
    return { ok: true, remaining: options.limit - 1, resetAt }
  }

  if (existing.count >= options.limit) {
    return { ok: false, remaining: 0, resetAt: existing.resetAt }
  }

  existing.count += 1
  return { ok: true, remaining: options.limit - existing.count, resetAt: existing.resetAt }
}

export function rateLimitResponse(
  request: Request,
  options: RateLimitOptions,
  now = Date.now(),
): Response | null {
  const result = checkRateLimit(request, options, now)
  if (result.ok) return null
  return Response.json(
    {
      error: 'Too many requests. Please try again shortly.',
      retryAfter: Math.max(1, Math.ceil((result.resetAt - now) / 1000)),
    },
    { status: 429, headers: { 'Retry-After': String(Math.max(1, Math.ceil((result.resetAt - now) / 1000))) } },
  )
}
