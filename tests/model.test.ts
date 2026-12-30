import assert from "node:assert/strict"
import { test } from "node:test"
import { ageText, checkReading, filledSegments, isStale, parseReading, rows, shortTime } from "../src/model.ts"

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
  assert.deepEqual(checkReading({ ...one(3), email: "x", windows: [{ ...one(3).windows[0], token: "x" }] }), one(3)))
test("bad readings are refused", () => {
  const w = one(3).windows[0]
  for (const bad of ["", "nope", "null", "[]", "{}", JSON.stringify({ updatedAt: NOW, windows: [] }), JSON.stringify({ updatedAt: "1", windows: [w] }),
    JSON.stringify({ updatedAt: NOW, windows: [null] }), JSON.stringify({ updatedAt: NOW, windows: [{ ...w, usedPercent: "3" }] }),
    JSON.stringify({ updatedAt: NOW, windows: [{ ...w, usedPercent: -1 }] }), JSON.stringify({ updatedAt: NOW, windows: [{ ...w, label: "x".repeat(61) }] }),
    JSON.stringify({ updatedAt: NOW, windows: [w, w] }), JSON.stringify({ updatedAt: NOW, windows: Array(7).fill(w) })])
    assert.throws(() => parseReading(bad), bad)
})
test("bar segments: any use shows, only a full limit fills it", () =>
  assert.deepEqual([0, 0.001, 0.03, 0.5, 0.96, 0.999, 1].map(filledSegments), [0, 1, 1, 10, 19, 19, 20]))
