import "server-only"
import { env } from "@/lib/env"

export type PredictionRequest = {
  rainfall: number
  tmax: number
  tmin: number
  rh: number
  windSpeed: number
  month: number
  rain3daySum?: number
  rain7daySum?: number
}

export type FeatureImportance = {
  feature: string
  importance: number
}

export type HeatIndex = {
  heatIndexCelsius: number
  category: "Not Hazardous" | "Caution" | "Extreme Caution" | "Danger" | "Extreme Danger"
  note: string | null
}

// One factor of ml_model.explain(): `effect` is how much this value moves
// the probability compared with a typical normal day (+ raises risk).
export type ExplanationFactor = {
  feature: string
  value: number
  normalTypical: number
  suspendedTypical: number
  effect: number
}

type RawExplanationFactor = {
  feature: string
  value: number
  normal_typical: number
  suspended_typical: number
  effect: number
}

function mapExplanation(factors: RawExplanationFactor[]): ExplanationFactor[] {
  return factors.map((f) => ({
    feature: f.feature,
    value: f.value,
    normalTypical: f.normal_typical,
    suspendedTypical: f.suspended_typical,
    effect: f.effect,
  }))
}

export type PredictionResponse = {
  probability: number
  riskLevel: "low" | "moderate" | "high"
  recommendation: string
  modelName: string
  featureImportance: FeatureImportance[]
  heatIndex: HeatIndex
  explanation: ExplanationFactor[]
}

export type PagasaWarning = {
  level: "RED" | "ORANGE" | "YELLOW" | null
  rainfallMmEstimate: number
  matchedAreasText: string | null
  bulletinTitle: string | null
  issuedAt: string | null
}

export type TcwsStatus = {
  signal: number | null
  matchedAreasText: string | null
  automaticSuspensionNote: string | null
}

export type LivePredictionResponse = PredictionResponse & {
  pagasaWarning: PagasaWarning
  tcws: TcwsStatus
  conditionsUsed: PredictionRequest
  sources: { rainfallSource: string; weatherSource: string; rainHistorySource: string }
}

export type ForecastStep = {
  timestamp: string
  tmax: number
  tmin: number
  rh: number
  windSpeed: number
  rainfall: number // this step's own 3-hour amount
  rain24h: number // trailing totals the model actually scored
  rain3daySum: number
  weatherId: number
  weatherMain: string
  probability: number
  riskLevel: "low" | "moderate" | "high"
  recommendation: string
}

export type Forecast = {
  modelName: string
  generatedAt: string
  source: string
  steps: ForecastStep[]
}

export type SuspensionRecord = {
  date: string
  rainfallLevel: string | null
  forecastRisk: string | null
  timeRisk: string | null
  suspended: boolean
  preSchool: boolean | null
  elementary: boolean | null
  highSchool: boolean | null
  college: boolean | null
}

export class HandaApiError extends Error {
  constructor(path: string, readonly status: number, body: string) {
    super(`Handa API ${path} failed: ${status} ${body}`)
    let detail: unknown
    try {
      detail = JSON.parse(body).detail
    } catch {}
    // FastAPI's HTTPException message, when it is a plain sentence.
    this.detail = typeof detail === "string" ? detail : null
  }
  readonly detail: string | null
}

async function handaFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${env.HANDA_API_URL}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
    // Live weather changes fast; never let Next.js cache these across requests.
    cache: "no-store",
    // The backend bounds its own upstream calls (~4s, fetched concurrently);
    // this only stops a hung backend from leaving the page loading forever.
    signal: init?.signal ?? AbortSignal.timeout(20_000),
  })

  if (!response.ok) {
    const body = await response.text().catch(() => "")
    throw new HandaApiError(path, response.status, body)
  }

  return response.json()
}

function mapHeatIndex(h: {
  heat_index_celsius: number
  category: HeatIndex["category"]
  note: string | null
}): HeatIndex {
  return { heatIndexCelsius: h.heat_index_celsius, category: h.category, note: h.note }
}

export async function predictSuspension(input: PredictionRequest): Promise<PredictionResponse> {
  const data = await handaFetch<{
    probability: number
    risk_level: "low" | "moderate" | "high"
    recommendation: string
    model_name: string
    feature_importance: FeatureImportance[]
    heat_index: Parameters<typeof mapHeatIndex>[0]
    explanation: RawExplanationFactor[]
  }>("/v1/predictions", {
    method: "POST",
    body: JSON.stringify({
      rainfall: input.rainfall,
      tmax: input.tmax,
      tmin: input.tmin,
      rh: input.rh,
      wind_speed: input.windSpeed,
      month: input.month,
      rain_3day_sum: input.rain3daySum,
      rain_7day_sum: input.rain7daySum,
    }),
  })

  return {
    probability: data.probability,
    riskLevel: data.risk_level,
    recommendation: data.recommendation,
    modelName: data.model_name,
    featureImportance: data.feature_importance,
    heatIndex: mapHeatIndex(data.heat_index),
    explanation: mapExplanation(data.explanation),
  }
}

export async function getLivePrediction(): Promise<LivePredictionResponse> {
  const data = await handaFetch<{
    probability: number
    risk_level: "low" | "moderate" | "high"
    recommendation: string
    model_name: string
    feature_importance: FeatureImportance[]
    heat_index: Parameters<typeof mapHeatIndex>[0]
    explanation: RawExplanationFactor[]
    pagasa_warning: {
      level: "RED" | "ORANGE" | "YELLOW" | null
      rainfall_mm_estimate: number
      matched_areas_text: string | null
      bulletin_title: string | null
      issued_at: string | null
    }
    tcws: {
      signal: number | null
      matched_areas_text: string | null
      automatic_suspension_note: string | null
    }
    conditions_used: {
      rainfall: number
      tmax: number
      tmin: number
      rh: number
      wind_speed: number
      month: number
      rain_3day_sum: number | null
      rain_7day_sum: number | null
    }
    sources: { rainfall_source: string; weather_source: string; rain_history_source: string }
  }>("/v1/predictions/live")

  return {
    probability: data.probability,
    riskLevel: data.risk_level,
    recommendation: data.recommendation,
    modelName: data.model_name,
    featureImportance: data.feature_importance,
    heatIndex: mapHeatIndex(data.heat_index),
    explanation: mapExplanation(data.explanation),
    pagasaWarning: {
      level: data.pagasa_warning.level,
      rainfallMmEstimate: data.pagasa_warning.rainfall_mm_estimate,
      matchedAreasText: data.pagasa_warning.matched_areas_text,
      bulletinTitle: data.pagasa_warning.bulletin_title,
      issuedAt: data.pagasa_warning.issued_at,
    },
    tcws: {
      signal: data.tcws.signal,
      matchedAreasText: data.tcws.matched_areas_text,
      automaticSuspensionNote: data.tcws.automatic_suspension_note,
    },
    conditionsUsed: {
      rainfall: data.conditions_used.rainfall,
      tmax: data.conditions_used.tmax,
      tmin: data.conditions_used.tmin,
      rh: data.conditions_used.rh,
      windSpeed: data.conditions_used.wind_speed,
      month: data.conditions_used.month,
      rain3daySum: data.conditions_used.rain_3day_sum ?? undefined,
      rain7daySum: data.conditions_used.rain_7day_sum ?? undefined,
    },
    sources: {
      rainfallSource: data.sources.rainfall_source,
      weatherSource: data.sources.weather_source,
      rainHistorySource: data.sources.rain_history_source,
    },
  }
}

type RawForecast = {
  model_name: string
  generated_at: string
  source: string
  steps: Array<{
    timestamp: string
    tmax: number
    tmin: number
    rh: number
    wind_speed: number
    rainfall: number
    rain_24h: number
    rain_3day_sum: number
    weather_id: number
    weather_main: string
    probability: number
    risk_level: "low" | "moderate" | "high"
    recommendation: string
  }>
}

function mapForecast(data: RawForecast): Forecast {
  return {
    modelName: data.model_name,
    generatedAt: data.generated_at,
    source: data.source,
    steps: data.steps.map((s) => ({
      timestamp: s.timestamp,
      tmax: s.tmax,
      tmin: s.tmin,
      rh: s.rh,
      windSpeed: s.wind_speed,
      rainfall: s.rainfall,
      rain24h: s.rain_24h,
      rain3daySum: s.rain_3day_sum,
      weatherId: s.weather_id,
      weatherMain: s.weather_main,
      probability: s.probability,
      riskLevel: s.risk_level,
      recommendation: s.recommendation,
    })),
  }
}

export async function getForecast(): Promise<Forecast> {
  return mapForecast(await handaFetch<RawForecast>("/v1/predictions/forecast"))
}

// Demo: the recorded weather around a past suspension day, replayed as the
// upcoming forecast from 6 PM the evening before (backend app/storm_replay.py).
export async function getStormReplayForecast(date: string): Promise<Forecast> {
  return mapForecast(await handaFetch<RawForecast>(`/v1/predictions/forecast/replay/${encodeURIComponent(date)}`))
}

export async function getSuspensionHistory(): Promise<SuspensionRecord[]> {
  const data = await handaFetch<
    Array<{
      date: string
      rainfall_level: string | null
      forecast_risk: string | null
      time_risk: string | null
      suspended: boolean
      pre_school: boolean | null
      elementary: boolean | null
      high_school: boolean | null
      college: boolean | null
    }>
  >("/v1/history/suspensions")

  return data.map((r) => ({
    date: r.date,
    rainfallLevel: r.rainfall_level,
    forecastRisk: r.forecast_risk,
    timeRisk: r.time_risk,
    suspended: r.suspended,
    preSchool: r.pre_school,
    elementary: r.elementary,
    highSchool: r.high_school,
    college: r.college,
  }))
}

export type LabelInput = {
  date: string
  preSchool: boolean
  elementary: boolean
  highSchool: boolean
  college: boolean
  rainfall: number
  tmax: number
  tmin: number
  rh: number
  windSpeed: number
  pagasaLevel?: string | null
  tcwsSignal?: number | null
  notes?: string
  createdBy?: string
}

export type Label = LabelInput & {
  id: number
  suspended: boolean
  includedInLiveModel: boolean
  createdAt: string
  heatIndexCelsius?: number | null
  heatCategory?: string | null
}

export async function submitLabel(input: LabelInput): Promise<Label> {
  const data = await handaFetch<{
    id: number
    date: string
    pre_school: boolean
    elementary: boolean
    high_school: boolean
    college: boolean
    suspended: boolean
    included_in_live_model: boolean
    created_by: string | null
    created_at: string
    weather_snapshot: { heat_index: number | null; heat_category: string | null } | null
  }>("/v1/labels", {
    method: "POST",
    body: JSON.stringify({
      date: input.date,
      pre_school: input.preSchool,
      elementary: input.elementary,
      high_school: input.highSchool,
      college: input.college,
      rainfall: input.rainfall,
      tmax: input.tmax,
      tmin: input.tmin,
      rh: input.rh,
      wind_speed: input.windSpeed,
      pagasa_level: input.pagasaLevel,
      tcws_signal: input.tcwsSignal,
      notes: input.notes,
      created_by: input.createdBy,
    }),
  })

  return {
    id: data.id,
    date: data.date,
    preSchool: data.pre_school,
    elementary: data.elementary,
    highSchool: data.high_school,
    college: data.college,
    suspended: data.suspended,
    includedInLiveModel: data.included_in_live_model,
    createdAt: data.created_at,
    rainfall: input.rainfall,
    tmax: input.tmax,
    tmin: input.tmin,
    rh: input.rh,
    windSpeed: input.windSpeed,
    heatIndexCelsius: data.weather_snapshot?.heat_index ?? null,
    heatCategory: data.weather_snapshot?.heat_category ?? null,
  }
}

export async function getLabels(): Promise<Label[]> {
  const data = await handaFetch<
    Array<{
      id: number
      date: string
      pre_school: boolean
      elementary: boolean
      high_school: boolean
      college: boolean
      suspended: boolean
      included_in_live_model: boolean
      notes: string | null
      created_by: string | null
      created_at: string
      weather_snapshot: {
        rainfall: number
        tmax: number
        tmin: number
        rh: number
        wind_speed: number
        pagasa_level: string | null
        tcws_signal: number | null
        heat_index: number | null
        heat_category: string | null
      } | null
    }>
  >("/v1/labels")

  return data.map((l) => ({
    id: l.id,
    date: l.date,
    preSchool: l.pre_school,
    elementary: l.elementary,
    highSchool: l.high_school,
    college: l.college,
    suspended: l.suspended,
    includedInLiveModel: l.included_in_live_model,
    notes: l.notes ?? undefined,
    createdBy: l.created_by ?? undefined,
    createdAt: l.created_at,
    rainfall: l.weather_snapshot?.rainfall ?? 0,
    tmax: l.weather_snapshot?.tmax ?? 0,
    tmin: l.weather_snapshot?.tmin ?? 0,
    rh: l.weather_snapshot?.rh ?? 0,
    windSpeed: l.weather_snapshot?.wind_speed ?? 0,
    pagasaLevel: l.weather_snapshot?.pagasa_level ?? null,
    tcwsSignal: l.weather_snapshot?.tcws_signal ?? null,
    heatIndexCelsius: l.weather_snapshot?.heat_index ?? null,
    heatCategory: l.weather_snapshot?.heat_category ?? null,
  }))
}

export type ModelVersion = {
  id: number
  modelName: string
  status: "staging" | "live" | "archived"
  accuracy: number
  precision: number
  recall: number
  f1: number
  nDays: number
  nSuspensions: number
  trainedAt: string
  promotedAt: string | null
  promotedBy: string | null
}

function mapModelVersion(v: {
  id: number
  model_name: string
  status: "staging" | "live" | "archived"
  accuracy: number
  precision: number
  recall: number
  f1: number
  n_days: number
  n_suspensions: number
  trained_at: string
  promoted_at: string | null
  promoted_by: string | null
}): ModelVersion {
  return {
    id: v.id,
    modelName: v.model_name,
    status: v.status,
    accuracy: v.accuracy,
    precision: v.precision,
    recall: v.recall,
    f1: v.f1,
    nDays: v.n_days,
    nSuspensions: v.n_suspensions,
    trainedAt: v.trained_at,
    promotedAt: v.promoted_at,
    promotedBy: v.promoted_by,
  }
}

export async function getModelVersions(): Promise<ModelVersion[]> {
  const data = await handaFetch<Parameters<typeof mapModelVersion>[0][]>("/v1/model/versions")
  return data.map(mapModelVersion)
}

export async function triggerStagingRetrain(): Promise<ModelVersion> {
  const data = await handaFetch<Parameters<typeof mapModelVersion>[0]>("/v1/model/retrain-staging", {
    method: "POST",
  })
  return mapModelVersion(data)
}

export async function promoteModelVersion(versionId: number, promotedBy?: string): Promise<ModelVersion> {
  const data = await handaFetch<Parameters<typeof mapModelVersion>[0]>(
    `/v1/model/promote/${versionId}`,
    { method: "POST", body: JSON.stringify({ promoted_by: promotedBy }) }
  )
  return mapModelVersion(data)
}

export type ReplayPrediction = {
  probability: number
  riskLevel: "low" | "moderate" | "high"
  recommendation: string
}

export type ReplayDay = {
  date: string
  conditions: PredictionRequest
}

export type ReplayResult = ReplayDay & {
  actuallySuspended: boolean
  liveModel: ReplayPrediction // trained on this day
  heldOut: ReplayPrediction // refit without this day
}

type RawConditions = {
  rainfall: number
  tmax: number
  tmin: number
  rh: number
  wind_speed: number
  month: number
  rain_3day_sum: number | null
  rain_7day_sum: number | null
}

type RawReplayPrediction = { probability: number; risk_level: ReplayPrediction["riskLevel"]; recommendation: string }

function mapConditions(c: RawConditions): PredictionRequest {
  return {
    rainfall: c.rainfall,
    tmax: c.tmax,
    tmin: c.tmin,
    rh: c.rh,
    windSpeed: c.wind_speed,
    month: c.month,
    rain3daySum: c.rain_3day_sum ?? undefined,
    rain7daySum: c.rain_7day_sum ?? undefined,
  }
}

function mapReplayPrediction(p: RawReplayPrediction): ReplayPrediction {
  return { probability: p.probability, riskLevel: p.risk_level, recommendation: p.recommendation }
}

export async function getReplayDays(): Promise<ReplayDay[]> {
  const data = await handaFetch<Array<{ date: string; conditions: RawConditions }>>("/v1/replay/days")
  return data.map((d) => ({ date: d.date, conditions: mapConditions(d.conditions) }))
}

export async function replayDay(date: string): Promise<ReplayResult> {
  const data = await handaFetch<{
    date: string
    conditions: RawConditions
    actually_suspended: boolean
    live_model: RawReplayPrediction
    held_out: RawReplayPrediction
  }>(`/v1/replay/${encodeURIComponent(date)}`)
  return {
    date: data.date,
    conditions: mapConditions(data.conditions),
    actuallySuspended: data.actually_suspended,
    liveModel: mapReplayPrediction(data.live_model),
    heldOut: mapReplayPrediction(data.held_out),
  }
}

// What the official decided and wrote; the backend captures the model
// reading and weather itself at publish time.
export type AnnouncementInput = {
  date: string
  preSchool: boolean
  elementary: boolean
  highSchool: boolean
  college: boolean
  postText: string
  smsText: string
  notes?: string
  publishedBy?: string
}

export type ModelAgreement = "followed" | "overrode" | "signal_policy"

export type Announcement = Omit<AnnouncementInput, "notes"> & {
  id: number
  suspended: boolean
  notes: string | null
  modelProbability: number
  modelRiskLevel: "low" | "moderate" | "high"
  modelRecommendation: string
  modelExplanation: ExplanationFactor[]
  modelAgreement: ModelAgreement
  rainfall: number
  rain3daySum: number | null
  pagasaLevel: string | null
  tcwsSignal: number | null
  savedAsLabel: boolean
  publishedAt: string
}

type RawAnnouncement = {
  id: number
  date: string
  pre_school: boolean
  elementary: boolean
  high_school: boolean
  college: boolean
  suspended: boolean
  notes: string | null
  post_text: string
  sms_text: string
  model_probability: number
  model_risk_level: Announcement["modelRiskLevel"]
  model_recommendation: string
  model_explanation: RawExplanationFactor[]
  model_agreement: ModelAgreement
  rainfall: number
  rain_3day_sum: number | null
  pagasa_level: string | null
  tcws_signal: number | null
  saved_as_label: boolean
  published_by: string | null
  published_at: string
}

function mapAnnouncement(a: RawAnnouncement): Announcement {
  return {
    id: a.id,
    date: a.date,
    preSchool: a.pre_school,
    elementary: a.elementary,
    highSchool: a.high_school,
    college: a.college,
    suspended: a.suspended,
    notes: a.notes,
    postText: a.post_text,
    smsText: a.sms_text,
    modelProbability: a.model_probability,
    modelRiskLevel: a.model_risk_level,
    modelRecommendation: a.model_recommendation,
    modelExplanation: mapExplanation(a.model_explanation),
    modelAgreement: a.model_agreement,
    rainfall: a.rainfall,
    rain3daySum: a.rain_3day_sum,
    pagasaLevel: a.pagasa_level,
    tcwsSignal: a.tcws_signal,
    savedAsLabel: a.saved_as_label,
    publishedBy: a.published_by ?? undefined,
    publishedAt: a.published_at,
  }
}

export async function getAnnouncements(): Promise<Announcement[]> {
  const data = await handaFetch<RawAnnouncement[]>("/v1/announcements")
  return data.map(mapAnnouncement)
}

export async function publishAnnouncement(input: AnnouncementInput): Promise<Announcement> {
  const data = await handaFetch<RawAnnouncement>("/v1/announcements", {
    method: "POST",
    body: JSON.stringify({
      date: input.date,
      pre_school: input.preSchool,
      elementary: input.elementary,
      high_school: input.highSchool,
      college: input.college,
      post_text: input.postText,
      sms_text: input.smsText,
      notes: input.notes,
      published_by: input.publishedBy,
    }),
  })
  return mapAnnouncement(data)
}

export type TidePoint = { timestamp: string; levelM: number }
export type TideExtreme = TidePoint & { kind: "high" | "low" }
export type Tides = { source: string; points: TidePoint[]; extremes: TideExtreme[] }

type RawTidePoint = { timestamp: string; level_m: number }

export async function getTides(): Promise<Tides> {
  const data = await handaFetch<{
    source: string
    points: RawTidePoint[]
    extremes: Array<RawTidePoint & { kind: TideExtreme["kind"] }>
  }>("/v1/tides")
  return {
    source: data.source,
    points: data.points.map((p) => ({ timestamp: p.timestamp, levelM: p.level_m })),
    extremes: data.extremes.map((e) => ({ timestamp: e.timestamp, levelM: e.level_m, kind: e.kind })),
  }
}
