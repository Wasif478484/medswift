// Shared demo identity constants. Safe to import from both server and client code.
export const DEMO_EMAILS = {
  customer: 'customer@demo.medswift.test',
  pharmacy: 'pharmacy@medswift.local',
  rider: 'rider@medswift.local',
  admin: 'admin@medswift.local',
} as const

export const isDemoMode = () => process.env.DEMO_MODE === '1'
