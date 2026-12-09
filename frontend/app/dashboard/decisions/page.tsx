import DecisionLogClient from "@/components/dashboard/decision-log-client"
import { getAnnouncements } from "@/lib/handa-api"

export const dynamic = "force-dynamic"

export default async function DecisionLogPage() {
  const decisions = await getAnnouncements()
  return <DecisionLogClient decisions={decisions} />
}
