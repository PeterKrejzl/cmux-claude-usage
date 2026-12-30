// Claude usage: your plan limits in the sidebar, one line each. It reads nothing itself: the
// collector (see setup.sh) runs `cmux claude-usage set JSON` with percentages and reset times.
import { Button, cmux, command, ForEach, HStack, Icon, Rectangle, section, signal, Spacer, Text, VStack } from "cmux-extension-sdk"
import { checkReading, filledSegments, isStale, parseReading, type Reading, rows, SEGMENTS, tooltip, type UsageRow } from "./model.ts"

const KEY = "reading"
const FOLDED = "folded"
const [reading, setReading] = signal<Reading | null>(null)
const [now, setNow] = signal(Date.now())
const [folded, setFolded] = signal(false)

// The last reading, so a restart shows it at once. A newer one that came first stays.
cmux.storage
  .get(KEY)
  .then((saved) => {
    if (saved && !reading()) setReading(checkReading(saved, Date.now()))
  })
  .catch((error) => cmux.log("no saved reading", String(error)))

cmux.storage
  .get(FOLDED)
  .then((saved) => setFolded(saved === true))
  .catch((error) => cmux.log("no saved fold", String(error)))

const toggle = async () => {
  setFolded(!folded())
  await cmux.storage.set(FOLDED, folded())
}

const color = (row: UsageRow) => (row.tone === "normal" ? "secondary" : row.tone)

// cmux's ProgressView takes no colour in the sidebar, and shapes take no fractional width, so the bar
// is a row of equal segments.
const bar = (row: () => UsageRow) =>
  HStack(
    { spacing: 0 },
    Array.from({ length: SEGMENTS }, (_, i) =>
      Rectangle()
        .fill(() => (i < filledSegments(row().fraction) ? color(row()) : "separator"))
        .frame({ height: 4 })
    )
  ).cornerRadius(2)

// Our own header: cmux hides all of a section it folds, and this one keeps the percentages in view.
const header = (items: () => UsageRow[]) =>
  Button(
    HStack({ spacing: 6 }, [
      Text("Claude usage").font("caption").secondary().lineLimit(1),
      Spacer(),
      ForEach({ items: () => (folded() ? items() : []), key: (row) => row.id }, (row) =>
        Text(() => row().percent).font("caption").color(() => color(row())).lineLimit(1)
      ),
      Icon(() => (folded() ? "chevron.right" : "chevron.down")).font("caption").secondary(),
    ]),
    toggle
  )

export const renderUsage = section(() => {
  cmux.timer.every(30_000, () => setNow(Date.now()))
  const current = () => {
    const r = reading()
    return r ? rows(r, now()) : []
  }
  return VStack({ spacing: 4 }, [
    header(current),
    () => (reading() ? null : Text("Run setup.sh to start (see README)").font("caption").secondary()),
    ForEach({ items: () => (folded() ? [] : current()), key: (row) => row.id }, (row) =>
      HStack({ spacing: 6 }, [
        Text(() => row().label).font("caption").lineLimit(1).truncation("tail").frame({ width: 40, alignment: "leading" }),
        bar(row),
        Text(() => row().percent).font("caption").color(() => color(row())).frame({ width: 32, alignment: "trailing" }),
        Text(() => row().reset).font("caption").secondary().frame({ width: 26, alignment: "trailing" }),
      ])
    ),
  ])
    .opacity(() => {
      const r = reading()
      return r && isStale(r, now()) ? 0.45 : 1
    })
    .help(() => tooltip(reading(), now()))
})

/** `cmux claude-usage set JSON`. A bad reading is refused and the last good one stays. */
export const set = command(async (args: { reading: string }) => {
  const next = parseReading(args.reading, Date.now())
  setNow(Date.now())
  setReading(next)
  await cmux.storage.set(KEY, next)
  return { limits: next.windows.length }
})
