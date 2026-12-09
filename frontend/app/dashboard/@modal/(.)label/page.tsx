import LabelModal from "@/components/dashboard/label-modal"
import { getTodayOutcome } from "@/lib/today-outcome"

export const dynamic = "force-dynamic"

export default async function LabelModalPage() {
  return <LabelModal outcome={await getTodayOutcome()} />
}
