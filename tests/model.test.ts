import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { badReadings } from "./readings.js"
import { ageText, checkReading, filledSegments, isStale, parseReading, rows, shortTime, tooltip, VERSION } from "../src/model.ts"

const NOW = 1_800_000_000_000
const MIN = 60_000, HOUR = 60 * MIN
const one = (usedPercent: number, resetsAt: number | null = NOW + 3 * HOUR) => ({
  updatedAt: NOW, windows: [{ id: "session", label: "5h", usedPercent, resetsAt }],
})

test("a row", () =>
  assert.deepEqual(rows(one(3), NOW), [{ id: "session", label: "5h", fraction: 0.03, percent: "3%", reset: "3h", tone: "normal" }]))
test("tones change at 75 and 90", () =>
  assert.deepEqual([74, 75, 89, 90, 100].map((p) => rows(one(p), NOW)[0].tone), ["normal", "warning", "warning", "danger", "danger"]))
test("over 100% fills the bar, no more", () => assert.equal(rows(one(130), NOW)[0].fraction, 1))
test("a limit past its reset shows no old number", () => {
  const [row] = rows(one(95, NOW - 1), NOW)
  assert.equal(row.percent, "–"); assert.equal(row.fraction, 0); assert.equal(row.tone, "normal")
})
test("no reset time", () => assert.equal(rows(one(5, null), NOW)[0].reset, ""))
test("stale after 20 minutes", () => {
  assert.equal(isStale(one(1), NOW + 20 * MIN), false)
  assert.equal(isStale(one(1), NOW + 20 * MIN + 1), true)
})
test("times", () => {
  assert.deepEqual([0, 59_999, MIN, 59 * MIN, HOUR, 23 * HOUR, 24 * HOUR, 100 * HOUR].map(shortTime), ["<1m", "<1m", "1m", "59m", "1h", "23h", "1d", "4d"])
  assert.equal(ageText(one(1), NOW + 6 * MIN), "Updated 6m ago")
})
test("unknown fields are dropped", () =>
  assert.deepEqual(checkReading({ ...one(3), email: "x", windows: [{ ...one(3).windows[0], token: "x" }] }, NOW), one(3)))
test("bad readings are refused", () => {
  for (const [name, bad] of Object.entries(badReadings(NOW))) assert.throws(() => parseReading(bad, NOW), undefined, name)
})
test("unusual but real readings are kept", () => {
  const w = one(3).windows[0]
  for (const good of [{ ...one(3), updatedAt: NOW + MIN }, one(130), one(3, NOW - HOUR), { updatedAt: NOW, windows: [{ ...w, label: "Modèle été" }] }])
    assert.deepEqual(parseReading(JSON.stringify(good), NOW), good)
})
test("bar segments: any use shows, only a full limit fills it", () =>
  assert.deepEqual([0, 0.001, 0.03, 0.5, 0.96, 0.999, 1].map(filledSegments), [0, 1, 1, 10, 19, 19, 20]))
test("the tooltip shows the age and the version", () => {
  assert.equal(tooltip(one(1), NOW + 6 * MIN), `Updated 6m ago · v${VERSION}`)
  assert.equal(tooltip(null, NOW), `No reading yet · v${VERSION}`)
})
test("every place that names the version agrees", () => {
  const text = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8")
  assert.equal(JSON.parse(text("cmux-app.json")).version, VERSION)
  assert.equal(JSON.parse(text("package.json")).version, VERSION)
  assert.ok(text("dist/main.js").includes(`"${VERSION}"`), "dist/main.js needs a rebuild")
})
