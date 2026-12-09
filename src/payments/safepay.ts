import { createHmac, timingSafeEqual } from 'node:crypto'

// Server-only Safepay integration. Endpoints and URL shape follow Safepay's
// Express Checkout docs; no checkout is created unless real keys are configured.
const HOSTS = {
  sandbox: 'https://sandbox.api.getsafepay.com',
  production: 'https://api.getsafepay.com',
} as const

const EMBEDDED = {
  sandbox: 'https://sandbox.api.getsafepay.com/embedded/',
  production: 'https://getsafepay.com/embedded/',
} as const

export type SafepayEnv = keyof typeof HOSTS

export class SafepayNotConfiguredError extends Error {
  constructor() {
    super('Safepay is not configured')
  }
}

export interface SafepayConfig {
  apiKey: string
  secretKey: string
  webhookSecret: string
  env: SafepayEnv
}

export function safepayConfig(): SafepayConfig | null {
  const apiKey = process.env.SAFEPAY_API_KEY?.trim()
  const secretKey = process.env.SAFEPAY_SECRET_KEY?.trim()
  const webhookSecret = process.env.SAFEPAY_WEBHOOK_SECRET?.trim()
  const env = process.env.SAFEPAY_ENV === 'production' ? 'production' : 'sandbox'
  if (!apiKey || !secretKey) return null
  return { apiKey, secretKey, webhookSecret: webhookSecret ?? '', env }
}

export function isSafepayConfigured(): boolean {
  return safepayConfig() !== null
}

async function safepayFetch(config: SafepayConfig, path: string, body: Record<string, unknown>) {
  const res = await fetch(`${HOSTS[config.env]}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-SFPY-MERCHANT-SECRET': config.secretKey,
    },
    body: JSON.stringify(body),
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`Safepay request failed (${res.status})`)
  return res.json()
}

export interface SafepayCheckout {
  tracker: string
  checkoutUrl: string
}

export async function createSafepayTracker(input: { amountPkr: number; orderId: number }): Promise<string> {
  const config = safepayConfig()
  if (!config) throw new SafepayNotConfiguredError()

  const session = await safepayFetch(config, '/order/payments/v3/', {
    merchant_api_key: config.apiKey,
    intent: 'CYBERSOURCE',
    mode: 'payment',
    entry_mode: 'raw',
    currency: 'PKR',
    amount: Math.round(input.amountPkr * 100), // PKR is charged in paisa
    metadata: { order_id: String(input.orderId) },
    include_fees: false,
  })
  const tracker: string | undefined = session?.data?.tracker?.token
  if (!tracker) throw new Error('Safepay did not return a tracker')
  return tracker
}

export async function createSafepayCheckoutUrl(input: {
  tracker: string
  redirectUrl: string
  cancelUrl: string
}): Promise<string> {
  const config = safepayConfig()
  if (!config) throw new SafepayNotConfiguredError()

  const passport = await safepayFetch(config, '/client/passport/v1/token', {})
  const tbt: string | undefined = passport?.data
  if (!tbt) throw new Error('Safepay did not return an authentication token')

  const params = new URLSearchParams({
    environment: config.env,
    tbt,
    tracker: input.tracker,
    source: 'hosted',
    redirect_url: input.redirectUrl,
    cancel_url: input.cancelUrl,
  })
  return `${EMBEDDED[config.env]}?${params.toString()}`
}

// Two server calls (payment session + passport token), then the hosted checkout URL.
export async function createSafepayCheckout(input: {
  amountPkr: number
  orderId: number
  redirectUrl: string
  cancelUrl: string
}): Promise<SafepayCheckout> {
  const tracker = await createSafepayTracker(input)
  const checkoutUrl = await createSafepayCheckoutUrl({ tracker, ...input })
  return { tracker, checkoutUrl }
}

function safeEqualHex(a: string, b: string): boolean {
  const left = Buffer.from(a, 'hex')
  const right = Buffer.from(b, 'hex')
  return left.length === right.length && left.length > 0 && timingSafeEqual(left, right)
}

// Safepay documents HMAC-SHA512 over the JSON payload; the brief asked for SHA256.
// Accept either (both keyed by the same secret) and compare in constant time.
export function verifySafepayWebhook(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature || !secret || !rawBody) return false
  let parsed: string | null = null
  try {
    parsed = JSON.stringify(JSON.parse(rawBody))
  } catch {
    return false
  }
  const payloads = parsed && parsed !== rawBody ? [rawBody, parsed] : [rawBody]
  for (const payload of payloads) {
    for (const algorithm of ['sha512', 'sha256'] as const) {
      const expected = createHmac(algorithm, secret).update(payload).digest('hex')
      if (safeEqualHex(expected, signature)) return true
    }
  }
  return false
}
