"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

// Same point the backend queries OpenWeatherMap with (OLONGAPO_COORDS in
// backend/app/weather_openweather.py).
const OLONGAPO = { lat: 14.8292, lon: 120.2828 }

const LAYERS = [
  { value: "rain", label: "Rain" },
  { value: "wind", label: "Wind" },
  { value: "clouds", label: "Clouds" },
  { value: "temp", label: "Temp" },
] as const

type Layer = (typeof LAYERS)[number]["value"]

// Windy's free embed: no API key, ECMWF forecast with its own timeline
// slider for scrubbing through the coming days.
function windyEmbedUrl(overlay: Layer) {
  const params = new URLSearchParams({
    lat: String(OLONGAPO.lat),
    lon: String(OLONGAPO.lon),
    detailLat: String(OLONGAPO.lat),
    detailLon: String(OLONGAPO.lon),
    zoom: "8",
    level: "surface",
    overlay,
    product: "ecmwf",
    calendar: "now",
    type: "map",
    location: "coordinates",
    marker: "true",
    message: "true",
    metricWind: "km/h",
    metricTemp: "°C",
    radarRange: "-1",
  })
  return `https://embed.windy.com/embed2.html?${params}`
}

export function ForecastMap() {
  const [layer, setLayer] = useState<Layer>("rain")

  return (
    <Card className="bg-card border-border">
      <CardHeader className="gap-3 sm:flex sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <CardTitle>Forecast Weather Map</CardTitle>
          <CardDescription>
            ECMWF forecast around Olongapo City via Windy. Use the timeline at the bottom of the map to
            see how conditions develop over the coming days.
          </CardDescription>
        </div>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={layer}
          onValueChange={(value) => value && setLayer(value as Layer)}
          aria-label="Map layer"
          className="shrink-0"
        >
          {LAYERS.map(({ value, label }) => (
            <ToggleGroupItem key={value} value={value} className="px-3">
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </CardHeader>
      <CardContent>
        <div className="overflow-hidden rounded-xl border border-border/70">
          <iframe
            src={windyEmbedUrl(layer)}
            title={`Windy ${layer} forecast map centered on Olongapo City`}
            loading="lazy"
            className="block h-[360px] w-full sm:h-[450px]"
          />
        </div>
      </CardContent>
    </Card>
  )
}
