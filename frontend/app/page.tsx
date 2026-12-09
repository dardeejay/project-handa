import Link from "next/link"
import type { Metadata } from "next"
import {
  getAnnouncements,
  getForecast,
  getLivePrediction,
  type Announcement,
  type ForecastStep,
  type LivePredictionResponse,
} from "@/lib/handa-api"
import { manilaToday } from "@/lib/manila-date"

// Public page: no sign-in. It shows only what the city has published plus
// public weather warnings and the forecast; staff notes, SMS drafts and
// publisher names stay on the dashboard.

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Class Suspension Status - Olongapo City | Project Handa",
  description: "Is there class today in Olongapo City? Official class suspension announcements, PAGASA warnings, storm signals and the weather forecast.",
}

const LEVELS = [
  { key: "preSchool", label: "Pre-school" },
  { key: "elementary", label: "Elementary" },
  { key: "highSchool", label: "High school" },
  { key: "college", label: "College" },
] as const

type Tone = "suspended" | "partial" | "open" | "none"

// Fixed colours, not theme tokens: the band means the same thing in light and
// dark mode. Each pair passes WCAG AA for large text.
const BAND: Record<Tone, string> = {
  suspended: "bg-[#c8102e] text-white",
  partial: "bg-[#f2a900] text-[#1a1a1a]",
  open: "bg-[#0b7a4b] text-white",
  none: "bg-[#1d2733] text-white",
}

const TONE_TEXT: Record<Tone, string> = {
  suspended: "text-[#c8102e] dark:text-red-400",
  partial: "text-[#a86f00] dark:text-amber-400",
  open: "text-[#0b7a4b] dark:text-emerald-400",
  none: "text-muted-foreground",
}

function addDays(isoDate: string, days: number) {
  const d = new Date(`${isoDate}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

const longDate = new Intl.DateTimeFormat("en-PH", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })
const weekday = new Intl.DateTimeFormat("en-PH", { weekday: "long", timeZone: "UTC" })
const shortDate = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "UTC" })
const publishedTime = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Manila",
})

function status(a?: Announcement): { tone: Tone; text: string; sub: string } {
  if (!a) return { tone: "none", text: "Wala pang anunsyo", sub: "The city has not announced a class suspension decision for this day yet." }
  const off = LEVELS.filter((l) => a[l.key]).length
  if (off === LEVELS.length) return { tone: "suspended", text: "Walang pasok", sub: "Classes are suspended at all levels." }
  if (off > 0) return { tone: "partial", text: "May suspension", sub: "Classes are suspended for some levels." }
  return { tone: "open", text: "May pasok", sub: "Classes will push through." }
}

// OpenWeatherMap's main groups, worst first, in words a parent would use.
const CONDITIONS = [
  ["Thunderstorm", "Thunderstorms"],
  ["Rain", "Rain"],
  ["Drizzle", "Light rain"],
  ["Clouds", "Cloudy"],
  ["Clear", "Clear"],
] as const

type ForecastDay = { date: string; condition: string; rain: number; high: number; low: number; chance: number }

// The forecast arrives in 3-hour steps (UTC); fold them into Manila calendar
// days and keep each day's worst sky, total rain, temperature range and peak
// suspension chance.
function forecastDays(steps: ForecastStep[]): ForecastDay[] {
  const byDate = new Map<string, ForecastStep[]>()
  for (const s of steps) {
    const date = new Date(new Date(s.timestamp).getTime() + 8 * 3600_000).toISOString().slice(0, 10)
    byDate.set(date, [...(byDate.get(date) ?? []), s])
  }
  return [...byDate.entries()].slice(0, 5).map(([date, day]) => {
    const worst = CONDITIONS.find(([main]) => day.some((s) => s.weatherMain === main))
    return {
      date,
      condition: worst?.[1] ?? day[0].weatherMain,
      rain: day.reduce((sum, s) => sum + s.rainfall, 0),
      high: Math.max(...day.map((s) => s.tmax)),
      low: Math.min(...day.map((s) => s.tmin)),
      chance: Math.max(...day.map((s) => s.probability)),
    }
  })
}

function Levels({ announcement }: { announcement: Announcement }) {
  return (
    <ul className="flex flex-wrap gap-x-8 gap-y-2 text-lg">
      {LEVELS.map((l) => (
        <li key={l.key} className={announcement[l.key] ? "" : "opacity-65"}>
          <span className="font-bold">{l.label}</span> — {announcement[l.key] ? "walang pasok" : "may pasok"}
        </li>
      ))}
    </ul>
  )
}

function Section({ title, children, first }: { title: string; children: React.ReactNode; first?: boolean }) {
  return (
    <section className={`grid gap-6 sm:grid-cols-[13rem_1fr] ${first ? "" : "mt-14 border-t border-border pt-14"}`}>
      <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">{title}</h2>
      <div>{children}</div>
    </section>
  )
}

function Conditions({ live }: { live: LivePredictionResponse }) {
  const rows = [
    {
      label: "PAGASA rainfall warning",
      value: live.pagasaWarning.level
        ? `${live.pagasaWarning.level[0]}${live.pagasaWarning.level.slice(1).toLowerCase()} warning`
        : "None",
      note: live.pagasaWarning.matchedAreasText ?? "No rainfall warning covers Olongapo right now.",
    },
    {
      label: "Tropical cyclone wind signal",
      value: live.tcws.signal ? `Signal No. ${live.tcws.signal}` : "None",
      note: live.tcws.automaticSuspensionNote ?? live.tcws.matchedAreasText ?? "No wind signal is raised over Olongapo.",
    },
  ]
  return (
    <div className="space-y-8">
      {rows.map((r) => (
        <div key={r.label}>
          <p className="text-sm text-muted-foreground">{r.label}</p>
          <p className="text-3xl font-bold tracking-tight">{r.value}</p>
          <p className="mt-1 text-muted-foreground">{r.note}</p>
        </div>
      ))}
      <div>
        <p className="text-sm text-muted-foreground">Chance of suspension right now · Handa estimate</p>
        <p className="text-3xl font-bold tracking-tight">{Math.round(live.probability * 100)}%</p>
        <Meter value={live.probability} className="mt-3 max-w-sm" />
      </div>
    </div>
  )
}

function Meter({ value, className = "" }: { value: number; className?: string }) {
  return (
    <div className={`h-1.5 w-full bg-foreground/10 ${className}`} aria-hidden>
      <div className="h-full bg-foreground" style={{ width: `${Math.max(2, Math.round(value * 100))}%` }} />
    </div>
  )
}

function Outlook({ days, today }: { days: ForecastDay[]; today: string }) {
  const tomorrow = addDays(today, 1)
  return (
    <>
      <ol className="divide-y divide-border border-y border-border">
        {days.map((d) => (
          <li key={d.date} className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1 py-4 sm:grid-cols-[9rem_1fr_7rem_9rem]">
            <p className="font-bold">
              {d.date === today ? "Today" : d.date === tomorrow ? "Tomorrow" : weekday.format(new Date(`${d.date}T00:00:00Z`))}
              <span className="ml-2 text-sm font-normal text-muted-foreground sm:ml-0 sm:block">
                {shortDate.format(new Date(`${d.date}T00:00:00Z`))}
              </span>
            </p>
            <p className="text-right sm:text-left">
              {d.condition}
              <span className="text-muted-foreground"> · {d.rain < 0.1 ? "no rain" : `${d.rain.toFixed(1)} mm`}</span>
            </p>
            <p className="tabular-nums text-muted-foreground">
              {Math.round(d.high)}° / {Math.round(d.low)}°
            </p>
            <div className="text-right sm:text-left">
              <p className="tabular-nums">
                <span className="font-bold">{Math.round(d.chance * 100)}%</span>{" "}
                <span className="text-sm text-muted-foreground">suspension</span>
              </p>
              <Meter value={d.chance} className="mt-1.5 hidden sm:block" />
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm text-muted-foreground">
        Weather from OpenWeatherMap. The suspension chance is Handa&apos;s estimate from the forecast, not a decision:
        only the city&apos;s announcement decides whether classes are suspended.
      </p>
    </>
  )
}

export default async function PublicStatusPage() {
  const today = manilaToday()
  const tomorrow = addDays(today, 1)
  const [announcementsResult, liveResult, forecastResult] = await Promise.allSettled([
    getAnnouncements(),
    getLivePrediction(),
    getForecast(),
  ])

  // Newest first, so find() picks the latest decision for each day.
  const announcements = announcementsResult.status === "fulfilled" ? announcementsResult.value : []
  const todayDecision = announcements.find((a) => a.date === today)
  const tomorrowDecision = announcements.find((a) => a.date === tomorrow)
  const live = liveResult.status === "fulfilled" ? liveResult.value : null
  const days = forecastResult.status === "fulfilled" ? forecastDays(forecastResult.value.steps) : []

  const s = status(todayDecision)
  const next = tomorrowDecision && status(tomorrowDecision)

  return (
    <main className="min-h-screen bg-background text-foreground">
      <section className={`${BAND[s.tone]} px-6`}>
        <div className="mx-auto flex min-h-[60vh] max-w-4xl flex-col py-8">
          <header className="flex items-center justify-between gap-4 text-sm font-medium">
            <span className="opacity-90">Project Handa · Olongapo City</span>
            <Link href="/login" className="opacity-75 underline-offset-4 hover:underline hover:opacity-100">
              Staff sign in
            </Link>
          </header>
          <div className="mt-auto pt-16">
            <p className="text-lg font-medium opacity-90">
              May klase ba ngayon? · {longDate.format(new Date(`${today}T00:00:00Z`))}
            </p>
            <h1 className="mt-2 text-6xl leading-[0.9] font-black tracking-tighter sm:text-[8.5rem]">{s.text}</h1>
            <p className="mt-4 max-w-xl text-xl opacity-95 sm:text-2xl">{s.sub}</p>
          </div>
          {todayDecision && (
            <div className="mt-10 border-t border-current/25 pt-5">
              <Levels announcement={todayDecision} />
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-6 py-14">
        {announcementsResult.status === "rejected" && (
          <p className="mb-10 border-l-4 border-[#f2a900] py-1 pl-4">
            Announcements could not be loaded right now. Please refresh in a moment.
          </p>
        )}

        {todayDecision && (
          <Section title="Official announcement" first>
            <p className="text-lg leading-relaxed whitespace-pre-line">{todayDecision.postText}</p>
            <p className="mt-3 text-sm text-muted-foreground">
              Posted {publishedTime.format(new Date(todayDecision.publishedAt))}
            </p>
          </Section>
        )}

        {tomorrowDecision && next && (
          <Section title="Tomorrow" first={!todayDecision}>
            <p className="text-sm text-muted-foreground">{longDate.format(new Date(`${tomorrow}T00:00:00Z`))}</p>
            <p className={`text-5xl font-black tracking-tighter ${TONE_TEXT[next.tone]}`}>{next.text}</p>
            <p className="mt-2 text-lg">{next.sub}</p>
            <div className="mt-5">
              <Levels announcement={tomorrowDecision} />
            </div>
            <p className="mt-5 leading-relaxed whitespace-pre-line text-muted-foreground">{tomorrowDecision.postText}</p>
            <p className="mt-3 text-sm text-muted-foreground">
              Posted {publishedTime.format(new Date(tomorrowDecision.publishedAt))}
            </p>
          </Section>
        )}

        {live && (
          <Section title="Conditions now" first={!todayDecision && !tomorrowDecision}>
            <Conditions live={live} />
          </Section>
        )}

        {days.length > 0 && (
          <Section title="Forecast" first={!todayDecision && !tomorrowDecision && !live}>
            <Outlook days={days} today={today} />
          </Section>
        )}
      </div>
    </main>
  )
}
