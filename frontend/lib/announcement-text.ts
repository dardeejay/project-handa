// Builds the bilingual (English/Filipino) class advisory and its SMS version
// from an official's decision plus the conditions behind it. Pure and
// client-safe: the officer edits the result before it is published.

export type Levels = {
  preSchool: boolean
  elementary: boolean
  highSchool: boolean
  college: boolean
}

export type AdvisoryConditions = {
  tcwsSignal: number | null
  pagasaLevel: string | null
  rainfall: number
  rain3daySum?: number
}

const LEVEL_NAMES: Array<{ key: keyof Levels; short: string; en: string; fil: string; sms: string }> = [
  { key: "preSchool", short: "Pre-school", en: "Pre-school", fil: "Pre-school", sms: "Pre-sch" },
  { key: "elementary", short: "Elementary", en: "Elementary", fil: "Elementarya", sms: "Elem" },
  { key: "highSchool", short: "High School", en: "High School (Junior and Senior)", fil: "High School (Junior at Senior)", sms: "JHS/SHS" },
  { key: "college", short: "College", en: "College", fil: "Kolehiyo", sms: "College" },
]

const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const WEEKDAYS_FIL = ["Linggo", "Lunes", "Martes", "Miyerkules", "Huwebes", "Biyernes", "Sabado"]
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
const MONTHS_FIL = ["Enero", "Pebrero", "Marso", "Abril", "Mayo", "Hunyo", "Hulyo", "Agosto", "Setyembre", "Oktubre", "Nobyembre", "Disyembre"]

// Heavy-rain cutoff in mm/24h, PAGASA's "heavy" band (same as handa-adapter).
const HEAVY_RAIN_MM = 30

export function isSuspended(levels: Levels) {
  return Object.values(levels).some(Boolean)
}

export function describeLevels(levels: Levels) {
  if (!isSuspended(levels)) return "Classes as usual"
  const names = LEVEL_NAMES.filter((l) => levels[l.key]).map((l) => l.short)
  return names.length === LEVEL_NAMES.length ? "All levels" : names.join(", ")
}

function joinList(items: string[], and: string) {
  if (items.length <= 1) return items.join("")
  return `${items.slice(0, -1).join(", ")} ${and} ${items[items.length - 1]}`
}

function formatDates(isoDate: string) {
  const [y, m, d] = isoDate.split("-").map(Number)
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return {
    en: `${WEEKDAYS_EN[weekday]}, ${MONTHS_EN[m - 1]} ${d}, ${y}`,
    fil: `${WEEKDAYS_FIL[weekday]}, ${MONTHS_FIL[m - 1]} ${d}, ${y}`,
    sms: `${MONTHS_EN[m - 1].slice(0, 3)} ${d}`,
  }
}

function reasons(c: AdvisoryConditions) {
  const en: string[] = []
  const fil: string[] = []
  const sms: string[] = []
  if (c.tcwsSignal) {
    en.push(`Tropical Cyclone Wind Signal No. ${c.tcwsSignal} (DepEd Order No. 37, s. 2022)`)
    fil.push(`nakataas na Tropical Cyclone Wind Signal No. ${c.tcwsSignal}`)
    sms.push(`Signal No. ${c.tcwsSignal}`)
  }
  if (c.pagasaLevel) {
    en.push(`the PAGASA ${c.pagasaLevel} rainfall warning`)
    fil.push(`${c.pagasaLevel} rainfall warning ng PAGASA`)
    sms.push(`PAGASA ${c.pagasaLevel} warning`)
  }
  const accumulated = c.rain3daySum ?? c.rainfall
  if (en.length === 0 && accumulated >= HEAVY_RAIN_MM) {
    const mm = Math.round(accumulated)
    en.push(`continuous heavy rain (about ${mm} mm over the past 3 days)`)
    fil.push(`tuloy-tuloy na malakas na ulan (humigit-kumulang ${mm} mm sa nakalipas na 3 araw)`)
    sms.push("heavy rain")
  }
  if (en.length === 0) {
    en.push("inclement weather")
    fil.push("masamang panahon")
    sms.push("bad weather")
  }
  return { en: joinList(en, "and"), fil: joinList(fil, "at"), sms: sms.join(" & ") }
}

export function buildAdvisory(isoDate: string, levels: Levels, conditions: AdvisoryConditions) {
  const date = formatDates(isoDate)

  if (!isSuspended(levels)) {
    return {
      postText: [
        "📢 CLASS ADVISORY",
        date.en,
        "",
        "Classes in all levels, public and private schools, in Olongapo City will PROCEED AS SCHEDULED. Please stay alert for official updates.",
        "",
        `MAY PASOK sa lahat ng antas, pampubliko at pribadong paaralan, sa Lungsod ng Olongapo ngayong ${date.fil}. Patuloy na mag-ingat at sumubaybay sa mga opisyal na anunsyo.`,
        "",
        "#OlongapoCity",
      ].join("\n"),
      smsText: `OLONGAPO CITY: MAY PASOK ${date.sms}. Classes in all levels proceed as scheduled. Stay alert for official updates.`,
    }
  }

  const selected = LEVEL_NAMES.filter((l) => levels[l.key])
  const all = selected.length === LEVEL_NAMES.length
  const why = reasons(conditions)
  const levelsEn = all ? "ALL LEVELS" : joinList(selected.map((l) => l.en), "and")
  const levelsFil = all ? "LAHAT NG ANTAS" : joinList(selected.map((l) => l.fil), "at")
  const levelsSms = all ? "all levels" : selected.map((l) => l.sms).join(", ")
  // DepEd's signal rule covers K-12 only; colleges follow CHED or the school.
  const collegeNote = levels.college
    ? []
    : ["", "College classes: please follow your school's own announcement. / Kolehiyo: sundin ang anunsyo ng inyong paaralan."]

  return {
    postText: [
      "🚨 CLASS SUSPENSION ADVISORY",
      date.en,
      "",
      `Classes in ${levelsEn}, public and private schools, in Olongapo City are SUSPENDED due to ${why.en}.`,
      "",
      `WALANG PASOK sa ${levelsFil}, pampubliko at pribadong paaralan, sa Lungsod ng Olongapo ngayong ${date.fil} dahil sa ${why.fil}.`,
      ...collegeNote,
      "",
      "Please stay safe and wait for official updates. / Mag-ingat po ang lahat.",
      "",
      "#WalangPasok #OlongapoCity",
    ].join("\n"),
    smsText: `OLONGAPO CITY: WALANG PASOK ${date.sms} - ${levelsSms}, public & private, due to ${why.sms}. Stay safe.`,
  }
}
