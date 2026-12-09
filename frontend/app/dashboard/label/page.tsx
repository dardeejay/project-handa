import LabelClient from "@/components/dashboard/label-client"
import { getTodayOutcome } from "@/lib/today-outcome"

export const dynamic = "force-dynamic"

export default async function LabelPage() {
  return <LabelClient outcome={await getTodayOutcome()} />
}
