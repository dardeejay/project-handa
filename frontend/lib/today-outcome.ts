import "server-only"
import { getAnnouncements, getLabels, getLivePrediction } from "@/lib/handa-api"
import { manilaToday } from "@/lib/manila-date"

// Everything the Record Outcome form needs: live conditions to save with the
// label, today's existing label (to pre-fill or correct), and the published
// decision that created it, if any.
export async function getTodayOutcome() {
  const today = manilaToday()
  const [live, labels, decisions] = await Promise.all([getLivePrediction(), getLabels(), getAnnouncements()])
  return {
    live,
    today,
    existing: labels.find((l) => l.date === today) ?? null,
    // Newest first, so this is the latest decision that wrote today's label.
    decision: decisions.find((d) => d.date === today && d.savedAsLabel) ?? null,
  }
}

export type TodayOutcome = Awaited<ReturnType<typeof getTodayOutcome>>
