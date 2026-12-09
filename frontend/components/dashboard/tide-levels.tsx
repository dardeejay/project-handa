"use client"

import { useState } from "react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { Tides } from "@/lib/handa-api"

const dayHour = new Intl.DateTimeFormat("en-PH", {
  weekday: "short",
  hour: "numeric",
  hour12: true,
  timeZone: "Asia/Manila",
})
const day = new Intl.DateTimeFormat("en-PH", {
  weekday: "short",
  timeZone: "Asia/Manila",
})

const tooltipStyle = {
  backgroundColor: "oklch(0.18 0.01 260)",
  border: "1px solid oklch(0.28 0.01 260)",
  borderRadius: "8px",
  color: "oklch(0.95 0 0)",
}

export function TideLevels({ tides }: { tides: Tides }) {
  // Fixed at first render, so the "Now" line and upcoming tides stay stable.
  const [now] = useState(() => Date.now())
  const data = tides.points.map((p) => ({
    t: new Date(p.timestamp).getTime(),
    level: p.levelM,
  }))
  // Manila midnights (timestamps carry +08:00), whatever the viewer's timezone.
  const midnights = tides.points
    .filter((p) => p.timestamp.includes("T00:00"))
    .map((p) => new Date(p.timestamp).getTime())
  const upcoming = tides.extremes.filter(
    (e) => new Date(e.timestamp).getTime() >= now
  )

  return (
    <Card className="border-border bg-card">
      <CardHeader>
        <CardTitle>Tide Levels · Subic Bay</CardTitle>
        <CardDescription>
          Sea level for the next 3 days. Heavy rain at high tide drains slower,
          so low-lying areas flood sooner. Modelled by Open-Meteo, not an
          official tide table; not for navigation.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="h-[200px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--border)"
                vertical={false}
              />
              <XAxis
                dataKey="t"
                type="number"
                scale="time"
                domain={["dataMin", "dataMax"]}
                tickFormatter={(t: number) => day.format(t)}
                ticks={midnights}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              />
              <YAxis
                unit=" m"
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                width={56}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                labelFormatter={(t) => dayHour.format(Number(t))}
                formatter={(v) => [`${Number(v).toFixed(2)} m`, "Sea level"]}
              />
              <ReferenceLine
                x={now}
                stroke="var(--muted-foreground)"
                strokeDasharray="4 4"
                label={{
                  value: "Now",
                  fontSize: 11,
                  fill: "var(--muted-foreground)",
                  position: "insideTopLeft",
                }}
              />
              <Area
                type="monotone"
                dataKey="level"
                stroke="oklch(0.62 0.13 230)"
                fill="oklch(0.62 0.13 230 / 0.25)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        {upcoming.length > 0 && (
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {upcoming.slice(0, 4).map((e) => (
              <li
                key={e.timestamp}
                className="rounded-md border border-border p-3"
              >
                <p className="text-xs text-muted-foreground">
                  {e.kind === "high" ? "High tide" : "Low tide"}
                </p>
                <p className="font-semibold">{e.levelM.toFixed(2)} m</p>
                <p className="text-xs text-muted-foreground">
                  {dayHour.format(new Date(e.timestamp))}
                </p>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
