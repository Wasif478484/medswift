export const AUTH_INTENT_COOKIE = 'medswift-auth-intent'
export const AUTH_INTENTS = ['customer', 'pharmacy', 'rider'] as const
export type AuthIntent = (typeof AUTH_INTENTS)[number]

export function isAuthIntent(value: unknown): value is AuthIntent {
  return typeof value === 'string' && (AUTH_INTENTS as readonly string[]).includes(value)
}
