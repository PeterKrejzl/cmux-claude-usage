// What the section shows, worked out from a reading and the time. No cmux here, so node can test it.

export type UsageWindow = { id: string; label: string; usedPercent: number; resetsAt: number | null }
export type Reading = { updatedAt: number; windows: UsageWindow[] }
export type Tone = "normal" | "warning" | "danger"
export type UsageRow = { id: string; label: string; fraction: number; percent: string; reset: string; tone: Tone }

/** The release this is, for the tooltip. A test keeps it equal to the manifest. */
export const VERSION = "1.0.2"

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const STALE_AFTER = 20 * MINUTE
const MAX_WINDOWS = 6
const MAX_PERCENT = 1000 // a little over 100 is real
const MAX_RESET_AHEAD = 60 * 24 * HOUR // the longest real limit is a week
// Control, zero-width and text-direction characters: they could disguise a label.
const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value)
const isText = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= 60

/** A checked copy holding only the known fields; throws when `value` is not a believable reading at `now`. */
export function checkReading(value: unknown, now: number): Reading {
  const { updatedAt, windows } = (value ?? {}) as Partial<Reading>
  if (!isNumber(updatedAt) || updatedAt <= 0) throw new Error("updatedAt must be a time in milliseconds")
  // A reading dated ahead would never dim. A minute covers rounding.
  if (updatedAt > now + MINUTE) throw new Error("updatedAt is in the future")
  if (!Array.isArray(windows) || windows.length === 0 || windows.length > MAX_WINDOWS)
    throw new Error(`windows must hold 1 to ${MAX_WINDOWS} limits`)
  const checked = windows.map((w: Partial<UsageWindow> | null) => {
    if (!w || !isText(w.id) || !isText(w.label)) throw new Error("each limit needs an id and a label")
    if (!/^[a-z0-9-]+$/.test(w.id)) throw new Error("an id holds only a-z, 0-9 and -")
    if (HIDDEN.test(w.label)) throw new Error("a label cannot hold hidden characters")
    if (!isNumber(w.usedPercent) || w.usedPercent < 0 || w.usedPercent > MAX_PERCENT)
      throw new Error(`usedPercent must be 0 to ${MAX_PERCENT}`)
    if (w.resetsAt !== null && (!isNumber(w.resetsAt) || w.resetsAt <= 0 || w.resetsAt > updatedAt + MAX_RESET_AHEAD))
      throw new Error("resetsAt must be null or a time at most 60 days ahead")
    return { id: w.id, label: w.label, usedPercent: w.usedPercent, resetsAt: w.resetsAt }
  })
  if (new Set(checked.map((w) => w.id)).size !== checked.length) throw new Error("limit ids must differ")
  return { updatedAt, windows: checked }
}

export const parseReading = (json: string, now: number): Reading => checkReading(JSON.parse(json), now)

/** "<1m", "12m", "3h", "4d": whole units, rounded down. */
export function shortTime(ms: number): string {
  if (ms < MINUTE) return "<1m"
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)}m`
  if (ms < 24 * HOUR) return `${Math.floor(ms / HOUR)}h`
  return `${Math.floor(ms / (24 * HOUR))}d`
}

export const isStale = (reading: Reading, now: number): boolean => now - reading.updatedAt > STALE_AFTER

export const ageText = (reading: Reading, now: number): string => `Updated ${shortTime(now - reading.updatedAt)} ago`

export const tooltip = (reading: Reading | null, now: number): string =>
  `${reading ? ageText(reading, now) : "No reading yet"} · v${VERSION}`

export function rows(reading: Reading, now: number): UsageRow[] {
  return reading.windows.map(({ id, label, usedPercent, resetsAt }) => {
    // The limit has started over since this reading, so its number is no longer true.
    if (resetsAt !== null && resetsAt <= now) return { id, label, fraction: 0, percent: "–", reset: "", tone: "normal" }
    return {
      id,
      label,
      fraction: Math.min(1, usedPercent / 100),
      percent: `${Math.round(usedPercent)}%`,
      reset: resetsAt === null ? "" : shortTime(resetsAt - now),
      tone: usedPercent >= 90 ? "danger" : usedPercent >= 75 ? "warning" : "normal",
    }
  })
}

export const SEGMENTS = 20

/** How many of the bar's segments to fill: at least one for any use, all of them only at 100%. */
export function filledSegments(fraction: number): number {
  if (fraction <= 0) return 0
  if (fraction >= 1) return SEGMENTS
  return Math.min(SEGMENTS - 1, Math.max(1, Math.round(fraction * SEGMENTS)))
}
