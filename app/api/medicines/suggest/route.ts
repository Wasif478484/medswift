import { NextResponse } from 'next/server'
import { getDb } from '../../../../src/db/client'
import { suggestMedicines } from '../../../../src/db/queries'

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get('q') ?? ''
  const suggestions = await suggestMedicines(await getDb(), q)
  return NextResponse.json({ suggestions })
}
