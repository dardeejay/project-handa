import { Badge } from "@/components/ui/badge"
import type { ExplanationFactor } from "@/lib/handa-api"

// Plain-language reading of ml_model.explain(): no hooks, so it renders in
// both server pages (dashboard) and client components (simulator).

const FEATURES: Record<string, { label: string; unit: string; scale?: number; note?: string }> = {
  RAIN: { label: "Rain over the last 3 days", unit: "mm" }, // all rain features, shown by the 3-day total
  TMAX: { label: "Highest temperature", unit: "°C", note: "cool, overcast days usually come with rain" },
  TMIN: { label: "Lowest temperature", unit: "°C" },
  RH: { label: "Humidity", unit: "%" },
  WIND_SPEED: { label: "Wind speed", unit: " km/h", scale: 3.6 }, // model uses m/s
}

// Below this (5 percentage points) a factor is reported as having little effect.
const NOTABLE_EFFECT = 0.05
// At or above this (15 points) a factor is named as the main reason.
const STRONG_EFFECT = 0.15

function describe(feature: string) {
  return FEATURES[feature] ?? { label: feature, unit: "" }
}

function format(feature: string, value: number) {
  const { unit, scale = 1 } = describe(feature)
  return `${Math.round(value * scale)}${unit}`
}

function effectBadge(effect: number) {
  const points = Math.round(Math.abs(effect) * 100)
  if (effect >= NOTABLE_EFFECT) return <Badge variant="destructive">Raises chance by {points} pts</Badge>
  return <Badge variant="secondary">Lowers chance by {points} pts</Badge>
}

export function explanationHeadline(factors: ExplanationFactor[]) {
  const main = factors.find((f) => f.effect >= NOTABLE_EFFECT)
  if (!main) return "Nothing stands out: these conditions look like an ordinary school day."
  const { label } = describe(main.feature)
  if (main.effect < STRONG_EFFECT) {
    return `No strong warning signs. The biggest push comes from ${label.toLowerCase()} (${format(main.feature, main.value)}).`
  }
  return `Mostly because of ${label.toLowerCase()} (${format(main.feature, main.value)}). On past suspension days it was typically about ${format(main.feature, main.suspendedTypical)}; on normal days about ${format(main.feature, main.normalTypical)}.`
}

export function PredictionExplanation({ factors }: { factors: ExplanationFactor[] }) {
  // On an ordinary day every factor has "little effect"; listing them is noise.
  const notable = factors.filter((f) => Math.abs(f.effect) >= NOTABLE_EFFECT)
  if (notable.length === 0) {
    return <p className="text-base font-medium text-foreground">{explanationHeadline(factors)}</p>
  }

  return (
    <div className="space-y-4">
      <p className="text-base font-medium text-foreground">{explanationHeadline(factors)}</p>
      <div className="space-y-3">
        {notable.map((f) => {
          const { label, note } = describe(f.feature)
          const closerToSuspension = Math.abs(f.value - f.suspendedTypical) < Math.abs(f.value - f.normalTypical)
          return (
            <div
              key={f.feature}
              className="flex flex-col gap-2 rounded-xl border border-border bg-secondary/30 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="text-sm font-medium text-foreground">
                  {label}: {format(f.feature, f.value)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Normal days ~{format(f.feature, f.normalTypical)} · Suspension days ~
                  {format(f.feature, f.suspendedTypical)} ·{" "}
                  {closerToSuspension ? "closer to past suspension days" : "closer to a normal day"}
                  {note && f.effect >= NOTABLE_EFFECT && ` (${note})`}
                </p>
              </div>
              {effectBadge(f.effect)}
            </div>
          )
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        How this is worked out: each value is swapped for a typical normal-day value and the model scores the day
        again; the change in its answer is that factor&apos;s effect. Typical values are medians from the model&apos;s
        training data. Factors are tested one at a time, so the effects don&apos;t add up exactly.
      </p>
    </div>
  )
}
