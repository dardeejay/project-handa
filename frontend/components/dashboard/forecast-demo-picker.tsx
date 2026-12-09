"use client"

import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { ReplayDay } from "@/lib/handa-api"

// The wettest recorded suspension days make the clearest demos.
const OPTIONS = 12

const dateFormatter = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "UTC" })

export function ForecastDemoPicker({ days, active }: { days: ReplayDay[]; active: string | null }) {
  const router = useRouter()
  const options = [...days]
    .sort((a, b) => (b.conditions.rain3daySum ?? 0) - (a.conditions.rain3daySum ?? 0))
    .slice(0, OPTIONS)
    .sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      <Select value={active ?? ""} onValueChange={(date) => router.push(`/dashboard?demo=${date}`)}>
        <SelectTrigger className="w-64" aria-label="Replay a past storm as the forecast">
          <SelectValue placeholder="Demo: replay a past storm" />
        </SelectTrigger>
        <SelectContent>
          {options.map((d) => (
            <SelectItem key={d.date} value={d.date}>
              {dateFormatter.format(new Date(d.date))} · {Math.round(d.conditions.rain3daySum ?? 0)} mm / 3 days
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {active && (
        <Button variant="outline" size="sm" onClick={() => router.push("/dashboard")}>
          Back to live
        </Button>
      )}
    </div>
  )
}
