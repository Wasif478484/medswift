'use server'

import { revalidatePath } from 'next/cache'
import { getDb } from '../../src/db/client'
import { approveVerification, requestChanges, resolveFlag } from '../../src/db/admin'

export async function approve(id: string) {
  await approveVerification(await getDb(), id)
  revalidatePath('/admin')
}

export async function requestChangesAction(id: string) {
  await requestChanges(await getDb(), id)
  revalidatePath('/admin')
}

export async function resolveFlagAction(id: string) {
  await resolveFlag(await getDb(), id)
  revalidatePath('/admin')
}
