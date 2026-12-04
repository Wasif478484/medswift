import { auditLog } from './schema'
import type { Db } from './types'

export interface AuditEntry {
  actorEmail?: string | null
  actorRole?: string | null
  action: string
  entityType: string
  entityId?: string | null
  metadata?: Record<string, unknown> | null
}

export async function logAudit(db: Db, entry: AuditEntry) {
  await db.insert(auditLog).values({
    actorEmail: entry.actorEmail ?? null,
    actorRole: entry.actorRole ?? null,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId ?? null,
    metadata: entry.metadata ?? null,
  })
}
