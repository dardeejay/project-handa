"use client"

import Link from "next/link"
import { useState } from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label as FormLabel } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Check, CloudRain, Megaphone, RotateCcw } from "lucide-react"
import type { LivePredictionResponse } from "@/lib/handa-api"
import { manilaToday } from "@/lib/manila-date"
import { buildAdvisory, describeLevels, isSuspended, type Levels } from "@/lib/announcement-text"
import { CopyButton } from "@/components/dashboard/copy-button"

const LEVELS: Array<{ key: keyof Levels; label: string }> = [
  { key: "preSchool", label: "Pre-school" },
  { key: "elementary", label: "Elementary" },
  { key: "highSchool", label: "High School" },
  { key: "college", label: "College" },
]

const NO_LEVELS: Levels = { preSchool: false, elementary: false, highSchool: false, college: false }
const K12: Levels = { preSchool: true, elementary: true, highSchool: true, college: false }
const ALL_LEVELS: Levels = { preSchool: true, elementary: true, highSchool: true, college: true }


// Pre-fill the decision from what the system sees; the official can change it.
function suggestedLevels(live: LivePredictionResponse): Levels {
  if (live.tcws.signal) return K12 // DepEd Order No. 37: any signal cancels K-12
  if (live.riskLevel === "high") return ALL_LEVELS
  return NO_LEVELS
}

export default function AnnouncementsClient({
  live,
  canPublish,
}: {
  live: LivePredictionResponse
  canPublish: boolean
}) {
  const draftFor = (forDate: string, forLevels: Levels) =>
    buildAdvisory(forDate, forLevels, {
      tcwsSignal: live.tcws.signal,
      pagasaLevel: live.pagasaWarning.level,
      rainfall: live.conditionsUsed.rainfall,
      rain3daySum: live.conditionsUsed.rain3daySum,
    })

  const [initial] = useState(() => {
    const d = manilaToday()
    const l = suggestedLevels(live)
    return { date: d, levels: l, ...draftFor(d, l) }
  })
  const [date, setDate] = useState(initial.date)
  const [levels, setLevels] = useState<Levels>(initial.levels)
  const [postText, setPostText] = useState(initial.postText)
  const [smsText, setSmsText] = useState(initial.smsText)
  const [notes, setNotes] = useState("")
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [publishedId, setPublishedId] = useState<number | null>(null)

  const suspended = isSuspended(levels)

  // Changing the decision rewrites the draft; text edits made after that are kept.
  function decide(nextDate: string, nextLevels: Levels) {
    const advisory = draftFor(nextDate, nextLevels)
    setDate(nextDate)
    setLevels(nextLevels)
    setPostText(advisory.postText)
    setSmsText(advisory.smsText)
    setPublishedId(null)
  }

  async function handlePublish() {
    setPublishing(true)
    setError(null)
    try {
      const response = await fetch("/api/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          ...levels,
          postText,
          smsText,
          notes,
        }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(payload.error ?? "Failed to publish announcement.")
        return
      }
      setPublishedId(payload.id)
    } finally {
      setPublishing(false)
    }
  }

  const smsTooLong = smsText.length > 160
  // Mirrors the backend rule (announcements.model_agreement), which has the
  // final say since it re-reads the model at publish time.
  const overridesModel =
    (suspended && !live.tcws.signal && live.riskLevel === "low") ||
    (!suspended && (live.riskLevel === "high" || live.tcws.signal !== null))
  const reasonMissing = overridesModel && notes.trim() === ""
  const isToday = date === manilaToday()
  const canSubmit =
    canPublish && !publishing && postText.trim() !== "" && smsText.trim() !== "" && !smsTooLong && !reasonMissing

  return (
    <div className="space-y-6">
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-foreground">1. Decide</CardTitle>
          <CardDescription className="text-muted-foreground">
            Pre-filled from the model and the current PAGASA signal. The final decision is yours.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-start gap-2 rounded-lg bg-secondary/40 px-3 py-2">
            <CloudRain className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="text-sm text-muted-foreground">
              <p>
                Model: <strong className="text-foreground">{live.recommendation}</strong> (
                {Math.round(live.probability * 100)}% chance of suspension)
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {live.tcws.signal !== null && (
                  <Badge variant="destructive">Wind Signal No. {live.tcws.signal}</Badge>
                )}
                {live.pagasaWarning.level && (
                  <Badge variant="destructive">PAGASA {live.pagasaWarning.level} warning</Badge>
                )}
                <Badge variant="secondary">
                  3-day rain: {Math.round(live.conditionsUsed.rain3daySum ?? live.conditionsUsed.rainfall)} mm
                </Badge>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-end">
            <div>
              <FormLabel htmlFor="advisory-date">Date of classes</FormLabel>
              <Input
                id="advisory-date"
                type="date"
                value={date}
                onChange={(e) => e.target.value && decide(e.target.value, levels)}
                className="mt-2 w-44 bg-input border-border text-foreground"
              />
            </div>
            <ToggleGroup
              type="single"
              variant="outline"
              value={suspended ? "suspend" : "proceed"}
              onValueChange={(value) => {
                if (value === "suspend" && !suspended) decide(date, live.tcws.signal ? K12 : ALL_LEVELS)
                if (value === "proceed" && suspended) decide(date, NO_LEVELS)
              }}
              className="justify-start"
            >
              <ToggleGroupItem value="suspend" className="px-4">Suspend classes</ToggleGroupItem>
              <ToggleGroupItem value="proceed" className="px-4">Classes as usual</ToggleGroupItem>
            </ToggleGroup>
          </div>

          {suspended && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {LEVELS.map((level) => (
                <label
                  key={level.key}
                  className="flex items-center gap-2 rounded-lg border border-border bg-secondary/30 px-3 py-3 text-sm text-foreground"
                >
                  <Checkbox
                    checked={levels[level.key]}
                    onCheckedChange={(value) => decide(date, { ...levels, [level.key]: value === true })}
                  />
                  {level.label}
                </label>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="bg-card border-border">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="text-foreground">2. Review the advisory</CardTitle>
            <CardDescription className="text-muted-foreground">
              Bilingual post for the city&apos;s Facebook page and a short version for SMS blasts. Edit freely;
              changing the decision above rewrites the draft.
            </CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={() => decide(date, levels)}>
            <RotateCcw className="mr-2 h-4 w-4" /> Reset draft
          </Button>
        </CardHeader>
        <CardContent className="space-y-5">
          <div>
            <div className="flex items-center justify-between">
              <FormLabel htmlFor="post-text">Facebook post</FormLabel>
              <CopyButton text={postText} label="Copy post" />
            </div>
            <Textarea
              id="post-text"
              value={postText}
              onChange={(e) => setPostText(e.target.value)}
              rows={12}
              className="mt-2 bg-input border-border font-mono text-sm text-foreground"
            />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <FormLabel htmlFor="sms-text">SMS</FormLabel>
              <CopyButton text={smsText} label="Copy SMS" />
            </div>
            <Textarea
              id="sms-text"
              value={smsText}
              onChange={(e) => setSmsText(e.target.value)}
              rows={3}
              className="mt-2 bg-input border-border font-mono text-sm text-foreground"
            />
            <p className={`mt-1 text-xs ${smsTooLong ? "text-destructive" : "text-muted-foreground"}`}>
              {smsText.length}/160 characters{smsTooLong && ": shorten it to fit one SMS"}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-foreground">3. Approve and publish</CardTitle>
          <CardDescription className="text-muted-foreground">
            Records the decision in the Decision Log with your name, the time, and the system&apos;s reading at
            that moment. Then paste the text into the city&apos;s Facebook page and SMS system.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <FormLabel htmlFor="decision-notes">
              Reason for the record {overridesModel ? "(required: this goes against the system's reading)" : "(optional)"}
            </FormLabel>
            <Textarea
              id="decision-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Flooding reported in Barretto and Gordon Heights; CDRRMO advised suspension"
              rows={2}
              className={`mt-2 bg-input text-foreground ${reasonMissing ? "border-warning" : "border-border"}`}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {isToday
              ? "Because this is for today, it is also saved as today's training label (pending until an admin promotes a retrained model)."
              : "This is not for today, so it is not saved as training data. Use Record Outcome on that day."}
          </p>
          {!canPublish && (
            <p className="text-sm text-muted-foreground">Only administrators can publish advisories.</p>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
          {publishedId !== null && (
            <p className="flex items-center gap-2 text-sm text-success">
              <Check className="h-4 w-4" /> Published and logged.{" "}
              <Link href="/dashboard/decisions" className="underline">View in Decision Log</Link>. Copy the post and SMS
              above to send them out.
            </p>
          )}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button disabled={!canSubmit || publishedId !== null} className="bg-primary text-primary-foreground">
                <Megaphone className="mr-2 h-4 w-4" />
                {publishing ? "Publishing..." : "Approve and publish"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Publish this advisory?</AlertDialogTitle>
                <AlertDialogDescription>
                  {date}: {suspended ? `suspend ${describeLevels(levels).toLowerCase()}` : "classes as usual"}. This is
                  recorded in the announcement log under your account and can&apos;t be edited afterwards.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handlePublish}>Publish</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>

    </div>
  )
}
