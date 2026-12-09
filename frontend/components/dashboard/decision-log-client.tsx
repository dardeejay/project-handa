"use client"

import { Fragment, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ChevronDown, ChevronRight, Download } from "lucide-react"
import { CopyButton } from "@/components/dashboard/copy-button"
import { PredictionExplanation } from "@/components/dashboard/prediction-explanation"
import { describeLevels } from "@/lib/announcement-text"
import type { Announcement, ModelAgreement } from "@/lib/handa-api"

const AGREEMENT: Record<ModelAgreement, { label: string; variant: "secondary" | "destructive" | "outline" }> = {
  followed: { label: "Followed system", variant: "secondary" },
  overrode: { label: "Overrode system", variant: "destructive" },
  signal_policy: { label: "Wind signal rule", variant: "outline" },
}

// published_at is stored as naive UTC by the backend.
function publishedTime(iso: string) {
  return new Date(iso.endsWith("Z") ? iso : `${iso}Z`).toLocaleString("en-PH", {
    timeZone: "Asia/Manila",
    dateStyle: "medium",
    timeStyle: "short",
  })
}

function conditionsText(d: Announcement) {
  const parts = [`3-day rain ${Math.round(d.rain3daySum ?? d.rainfall)} mm`]
  if (d.pagasaLevel) parts.push(`PAGASA ${d.pagasaLevel}`)
  if (d.tcwsSignal) parts.push(`Signal No. ${d.tcwsSignal}`)
  return parts.join(" · ")
}

function csvCell(value: string | number | boolean | null | undefined) {
  const text = value == null ? "" : String(value)
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function downloadCsv(decisions: Announcement[]) {
  const header = [
    "class_date", "decision", "system_probability", "system_risk", "agreement", "reason",
    "rain_24h_mm", "rain_3day_mm", "pagasa_warning", "wind_signal", "saved_as_label",
    "published_by", "published_at_manila", "post_text", "sms_text",
  ]
  const rows = decisions.map((d) => [
    d.date, describeLevels(d), Math.round(d.modelProbability * 100) / 100, d.modelRiskLevel,
    AGREEMENT[d.modelAgreement].label, d.notes, d.rainfall, d.rain3daySum, d.pagasaLevel, d.tcwsSignal,
    d.savedAsLabel, d.publishedBy, publishedTime(d.publishedAt), d.postText, d.smsText,
  ])
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n")
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
  const link = document.createElement("a")
  link.href = url
  link.download = `handa-decision-log-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-secondary/30 p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-foreground">{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

export default function DecisionLogClient({ decisions }: { decisions: Announcement[] }) {
  const [openId, setOpenId] = useState<number | null>(null)

  const overrides = decisions.filter((d) => d.modelAgreement === "overrode").length
  const followed = decisions.filter((d) => d.modelAgreement !== "overrode").length
  const suspensions = decisions.filter((d) => d.suspended).length

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Decisions logged" value={decisions.length} />
        <Stat label="Suspensions" value={suspensions} />
        <Stat
          label="In line with the system"
          value={decisions.length ? `${Math.round((followed / decisions.length) * 100)}%` : "–"}
          hint="Followed the model or the wind signal rule"
        />
        <Stat label="Overrides" value={overrides} hint="Each one has a recorded reason" />
      </div>

      <Card className="bg-card border-border">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="text-foreground">Decision Log</CardTitle>
            <CardDescription className="text-muted-foreground">
              Every published class decision: who made it, when, and what the system read at that moment. Entries
              can&apos;t be edited; a changed decision is logged as a new entry.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" disabled={decisions.length === 0} onClick={() => downloadCsv(decisions)}>
            <Download className="mr-2 h-4 w-4" /> Export CSV
          </Button>
        </CardHeader>
        <CardContent>
          {decisions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No decisions yet. Publish one from the Announcements page and it will appear here.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8" />
                  <TableHead>Class date</TableHead>
                  <TableHead>Decision</TableHead>
                  <TableHead>System said</TableHead>
                  <TableHead>Conditions</TableHead>
                  <TableHead>Decided by</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {decisions.map((d) => {
                  const open = openId === d.id
                  return (
                    <Fragment key={d.id}>
                      <TableRow className="cursor-pointer" onClick={() => setOpenId(open ? null : d.id)}>
                        <TableCell>
                          <button
                            type="button"
                            aria-expanded={open}
                            aria-label={open ? "Hide details" : "Show details"}
                            className="text-muted-foreground"
                          >
                            {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          </button>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{d.date}</TableCell>
                        <TableCell>
                          <Badge variant={d.suspended ? "destructive" : "secondary"}>{describeLevels(d)}</Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col items-start gap-1">
                            <span className="whitespace-nowrap text-sm">
                              {Math.round(d.modelProbability * 100)}% · {d.modelRiskLevel} risk
                            </span>
                            <Badge variant={AGREEMENT[d.modelAgreement].variant}>
                              {AGREEMENT[d.modelAgreement].label}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{conditionsText(d)}</TableCell>
                        <TableCell className="text-sm">
                          {d.publishedBy ?? "–"}
                          <span className="block text-muted-foreground">{publishedTime(d.publishedAt)}</span>
                        </TableCell>
                      </TableRow>
                      {open && (
                        <TableRow className="hover:bg-transparent">
                          <TableCell />
                          <TableCell colSpan={5} className="whitespace-normal">
                            <div className="space-y-5 py-2">
                              <div>
                                <p className="text-sm font-semibold text-foreground">Reason given</p>
                                <p className="text-sm text-muted-foreground">{d.notes ?? "No reason recorded."}</p>
                              </div>
                              <div>
                                <p className="mb-2 text-sm font-semibold text-foreground">
                                  What the system said: {d.modelRecommendation}
                                </p>
                                <PredictionExplanation factors={d.modelExplanation} />
                              </div>
                              <div>
                                <div className="mb-2 flex items-center gap-2">
                                  <p className="text-sm font-semibold text-foreground">Published text</p>
                                  <CopyButton text={d.postText} label="Post" />
                                  <CopyButton text={d.smsText} label="SMS" />
                                </div>
                                <pre className="whitespace-pre-wrap rounded-lg bg-secondary/40 p-3 text-xs text-foreground">
                                  {d.postText}
                                </pre>
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {d.savedAsLabel
                                  ? "Saved as that day's training label."
                                  : "Not saved as training data (decision was not made on the class date)."}
                              </p>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
