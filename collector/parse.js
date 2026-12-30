// Turns the text of `claude -p "/usage"` into the few numbers the sidebar shows. Everything else in
// that text (skills, plugins, activity) is dropped here. Runs in macOS's own JavaScript
// (`osascript -l JavaScript parse.js`, text on standard input), so nothing has to be installed; tests load it in node.

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
const DAY = 86400000
const MAX_WINDOWS = 6 // as in src/model.ts: the extension refuses more
const MAX_TEXT = 60 // the longest id or label it takes

// The wall clock a zone shows at `epoch`, written as if it were UTC.
function wallClock(epoch, timeZone) {
  const parts = {}
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric",
  })
  for (const { type, value } of format.formatToParts(new Date(epoch))) parts[type] = Number(value)
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute)
}

// The moment a zone's clock shows `wall`. The second pass settles a guess across a clock change.
function fromWallClock(wall, timeZone) {
  let epoch = wall
  for (let pass = 0; pass < 2; pass++) epoch += wall - wallClock(epoch, timeZone)
  return epoch
}

// "Jan 3, 2027 at 10pm (Europe/Prague)", "Dec 30 at 5:10pm (…)" or "5:10pm (…)"; null when unreadable.
function parseReset(text, now) {
  const m = /^(?:([a-z]{3})[a-z]* (\d{1,2})(?:, (\d{4}))?,? (?:at )?)?(\d{1,2})(?::(\d{2}))?\s*(am|pm) \(([^)]+)\)/i.exec(text)
  if (!m) return null
  const [, monthName, day, year, hour12, minute = "0", half, zone] = m
  const hour = (Number(hour12) % 12) + (half.toLowerCase() === "pm" ? 12 : 0)
  try {
    if (!monthName) {
      const today = new Date(wallClock(now, zone))
      const at = (days) =>
        fromWallClock(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + days, hour, Number(minute)), zone)
      return at(0) > now ? at(0) : at(1)
    }
    const month = MONTHS.indexOf(monthName.toLowerCase())
    if (month < 0) return null
    const at = (y) => fromWallClock(Date.UTC(y, month, Number(day), hour, Number(minute)), zone)
    if (year) return at(Number(year))
    const thisYear = new Date(now).getUTCFullYear()
    // With no year, a date well in the past means next year's.
    return at(thisYear) < now - DAY ? at(thisYear + 1) : at(thisYear)
  } catch (error) {
    return null // a zone this Mac does not know
  }
}

// Reads the first block of limit lines only. What follows it prints names from this Mac (skills,
// servers), which must not pass for limits.
function parseUsage(text, now) {
  const windows = []
  for (const line of text.split("\n")) {
    const m = /^\s*Current (session|week)(?: \(([^)]+)\))?: (\d+(?:\.\d+)?)% used(.*)$/.exec(line)
    if (!m) {
      if (windows.length && line.trim()) break
      continue
    }
    const [, period, scope, percent, rest] = m
    const model = period === "week" && scope && scope !== "all models" ? scope : null
    const reset = /resets (.+)$/.exec(rest)
    const id = (model ? `week-${model.toLowerCase().replace(/[^a-z0-9]+/g, "-")}` : period).slice(0, MAX_TEXT)
    if (windows.some((w) => w.id === id)) continue
    windows.push({
      id,
      label: (model || (period === "session" ? "5h" : "Week")).slice(0, MAX_TEXT),
      usedPercent: Number(percent),
      resetsAt: reset ? parseReset(reset[1], now) : null,
    })
    if (windows.length === MAX_WINDOWS) break
  }
  return windows.length ? { updatedAt: now, windows } : null
}

// osascript's entry point: prints the JSON, or nothing when the text holds no limits.
function run() {
  ObjC.import("Foundation")
  const data = $.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile
  const text = ObjC.unwrap($.NSString.alloc.initWithDataEncoding(data, $.NSUTF8StringEncoding)) || ""
  const reading = parseUsage(text, Date.now())
  return reading ? JSON.stringify(reading) : ""
}

if (typeof module !== "undefined") module.exports = { parseUsage }
