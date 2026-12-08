import { notFound } from 'next/navigation'
import { MEDICINES, offersFor, sortOffers } from '../../../src/data'
import { getDb } from '../../../src/db/client'
import { getMedicineDetail } from '../../../src/db/queries'
import { MedicineDetailView } from './MedicineDetailView'

export const dynamic = 'force-dynamic'

export default async function MedicineDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  let detail =
    process.env.DATABASE_URL || !process.env.VERCEL
      ? await getMedicineDetail(await getDb(), id, 'gulshan')
      : null

  if (!detail && !process.env.DATABASE_URL && process.env.VERCEL) {
    const med = MEDICINES.find((m) => m.id === id)
    if (med) {
      const offers = sortOffers(
        offersFor(med.name, 'gulshan').filter(
          (o) => o.medicine.id === id && o.pharmacy.open && o.pharmacy.verified && o.qty > 0,
        ),
        'best',
      )
      detail = {
        medicine: {
          ...med,
          manufacturer: med.brand,
          description: null,
          storageInstructions: null,
        },
        offers,
      }
    }
  }

  if (!detail) notFound()

  return <MedicineDetailView medicine={detail.medicine} offers={detail.offers} />
}
