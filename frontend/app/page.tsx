import Link from "next/link"
import type { Metadata } from "next"
import { CloudRain, Shield, Wind } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { getAnnouncements, getLivePrediction, type Announcement } from "@/lib/handa-api"
import { manilaToday } from "@/lib/manila-date"

// Public page: no sign-in. It shows only what the city has published plus
// public weather warnings; staff notes, SMS drafts and publisher names stay
// on the dashboard.

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Class Suspension Status - Olongapo City | Project Handa",
  description: "Is there class today in Olongapo City? Official class suspension announcements, PAGASA warnings and storm signals.",
}

const LEVELS = [
  { key: "preSchool", label: "Pre-school" },
  { key: "elementary", label: "Elementary" },
  { key: "highSchool", label: "High School" },
  { key: "college", label: "College" },
] as const

function addDays(isoDate: string, days: number) {
  const d = new Date(`${isoDate}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

const longDate = new Intl.DateTimeFormat("en-PH", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })
const publishedTime = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Manila",
})

function headline(a: Announcement) {
  const off = LEVELS.filter((l) => a[l.key]).length
  if (off === LEVELS.length) return { text: "Walang pasok", sub: "Classes are suspended at all levels", tone: "suspended" }
  if (off > 0) return { text: "Partial suspension", sub: "Classes are suspended for some levels", tone: "partial" }
  return { text: "May pasok", sub: "Classes will push through", tone: "open" }
}

const TONE: Record<string, string> = {
  suspended: "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300",
  partial: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  open: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
}

function DayStatus({ label, date, announcement }: { label: string; date: string; announcement?: Announcement }) {
  const title = `${label} · ${longDate.format(new Date(`${date}T00:00:00Z`))}`

  if (!announcement) {
    return (
      <Card>
        <CardHeader>
          <CardDescription>{title}</CardDescription>
          <CardTitle className="text-2xl">No announcement yet</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          The city has not published a class suspension decision for this day. Check back later.
        </CardContent>
      </Card>
    )
  }

  const h = headline(announcement)
  return (
    <Card className={`border-2 ${TONE[h.tone]}`}>
      <CardHeader>
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-4xl font-bold tracking-tight">{h.text}</CardTitle>
        <p className="text-sm">{h.sub}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {LEVELS.map((l) => (
            <li key={l.key} className="rounded-md border border-border bg-background p-3 text-foreground">
              <p className="text-xs text-muted-foreground">{l.label}</p>
              <p className="font-semibold">{announcement[l.key] ? "Suspended" : "Has classes"}</p>
            </li>
          ))}
        </ul>
        <p className="whitespace-pre-line text-sm text-foreground">{announcement.postText}</p>
        <p className="text-xs text-muted-foreground">
          Official announcement · posted {publishedTime.format(new Date(announcement.publishedAt))}
        </p>
      </CardContent>
    </Card>
  )
}

export default async function PublicStatusPage() {
  const today = manilaToday()
  const tomorrow = addDays(today, 1)
  const [announcementsResult, liveResult] = await Promise.allSettled([getAnnouncements(), getLivePrediction()])

  // Newest first, so find() picks the latest decision for each day.
  const announcements = announcementsResult.status === "fulfilled" ? announcementsResult.value : []
  const todayDecision = announcements.find((a) => a.date === today)
  const tomorrowDecision = announcements.find((a) => a.date === tomorrow)
  const live = liveResult.status === "fulfilled" ? liveResult.value : null

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-4 py-10">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Shield className="size-6 text-primary" aria-hidden />
          <div>
            <h1 className="text-xl font-bold">May klase ba sa Olongapo?</h1>
            <p className="text-sm text-muted-foreground">Class suspension status for Olongapo City</p>
          </div>
        </div>
        <Link href="/login" className="shrink-0 whitespace-nowrap text-sm text-muted-foreground underline-offset-4 hover:underline">
          Staff sign in
        </Link>
      </header>

      {announcementsResult.status === "rejected" && (
        <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          Announcements could not be loaded right now. Please refresh in a moment.
        </p>
      )}

      <DayStatus label="Today" date={today} announcement={todayDecision} />
      {tomorrowDecision && <DayStatus label="Tomorrow" date={tomorrow} announcement={tomorrowDecision} />}

      {live && (
        <section className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription className="flex items-center gap-1.5">
                <CloudRain className="size-4" aria-hidden /> PAGASA rainfall warning
              </CardDescription>
              <CardTitle>{live.pagasaWarning.level ? `${live.pagasaWarning.level} warning` : "No warning"}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              {live.pagasaWarning.matchedAreasText ?? "No rainfall warning covers Olongapo right now."}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription className="flex items-center gap-1.5">
                <Wind className="size-4" aria-hidden /> Tropical cyclone wind signal
              </CardDescription>
              <CardTitle>{live.tcws.signal ? `Signal No. ${live.tcws.signal}` : "No signal"}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              {live.tcws.automaticSuspensionNote ?? live.tcws.matchedAreasText ?? "No wind signal is raised over Olongapo."}
            </CardContent>
          </Card>
          <Card className="sm:col-span-2">
            <CardHeader>
              <CardDescription>Handa AI outlook · not an official decision</CardDescription>
              <CardTitle className="flex items-center gap-2">
                {Math.round(live.probability * 100)}% chance of suspension
                <Badge variant="outline" className="capitalize">
                  {live.riskLevel} risk
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Estimated from current rain, temperature, humidity and wind. Only the city&apos;s announcement above
              decides whether classes are suspended.
            </CardContent>
          </Card>
        </section>
      )}
    </main>
  )
}
