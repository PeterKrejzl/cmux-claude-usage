const { test } = require("node:test")
const assert = require("node:assert/strict")
const { readFileSync } = require("node:fs")
const { join } = require("node:path")
const { parseUsage } = require("../collector/parse.js")

const NOW = Date.parse("2026-12-30T12:36:00Z")
const fixture = (name) => readFileSync(join(__dirname, "fixtures", name), "utf8")
const reset = (text, now = NOW) => parseUsage(`Current session: 3% used · resets ${text}`, now).windows[0].resetsAt

test("reads every limit and nothing else", () => {
  assert.deepEqual(parseUsage(fixture("team.txt"), NOW), {
    updatedAt: NOW,
    windows: [
      { id: "session", label: "5h", usedPercent: 12, resetsAt: Date.parse("2026-12-30T22:10:00Z") },
      { id: "week", label: "Week", usedPercent: 34, resetsAt: Date.parse("2027-01-04T03:00:00Z") },
      { id: "week-fable", label: "Fable", usedPercent: 56, resetsAt: Date.parse("2027-01-04T03:00:00Z") },
    ],
  })
})
test("a cost summary has no limits", () => assert.equal(parseUsage(fixture("cost-only.txt"), NOW), null))
test("empty text has no limits", () => assert.equal(parseUsage("", NOW), null))
test("a limit without a reset is kept", () =>
  assert.deepEqual(parseUsage("Current session: 0% used", NOW).windows, [{ id: "session", label: "5h", usedPercent: 0, resetsAt: null }]))
test("a time alone is the next such time", () => {
  assert.equal(reset("5:10pm (Europe/Prague)"), Date.parse("2026-12-30T16:10:00Z"))
  assert.equal(reset("1am (Europe/Prague)"), Date.parse("2026-12-31T00:00:00Z"))
})
test("a date without a year crosses New Year", () => assert.equal(reset("Jan 3 at 10pm (Europe/Prague)"), Date.parse("2027-01-03T21:00:00Z")))
test("noon and midnight", () => {
  assert.equal(reset("Dec 31 at 12pm (UTC)"), Date.parse("2026-12-31T12:00:00Z"))
  assert.equal(reset("Dec 31 at 12am (UTC)"), Date.parse("2026-12-31T00:00:00Z"))
})
test("summer time and western zones", () => {
  const july = Date.parse("2027-07-01T00:00:00Z")
  assert.equal(reset("Jul 2 at 9am (Europe/Prague)", july), Date.parse("2027-07-02T07:00:00Z"))
  assert.equal(reset("Jul 2 at 9am (America/Los_Angeles)", july), Date.parse("2027-07-02T16:00:00Z"))
})
test("an unreadable reset or zone is null, the percentage stays", () => {
  assert.equal(reset("soon"), null)
  assert.equal(reset("Dec 31 at 12pm (Nowhere/City)"), null)
})
test("decimals and long model names", () => {
  const [w] = parseUsage("Current week (Some Very Long Model Name): 12.5% used", NOW).windows
  assert.equal(w.usedPercent, 12.5); assert.equal(w.label, "Some Very Long Model Name"); assert.equal(w.id, "week-some-very-long-model-name")
})
test("limit lines outside the limits block are ignored", () =>
  assert.deepEqual(parseUsage(fixture("spoofed.txt"), NOW), parseUsage(fixture("team.txt"), NOW)))
test("blank lines between limits are fine", () =>
  assert.equal(parseUsage("Current session: 1% used\n\n  \nCurrent week (all models): 2% used", NOW).windows.length, 2))
test("the first line for a limit wins", () =>
  assert.deepEqual(parseUsage("Current session: 1% used\nCurrent session: 2% used", NOW).windows.map((w) => w.usedPercent), [1]))
test("at most six limits, the most the extension takes", () =>
  assert.equal(parseUsage(Array.from({ length: 8 }, (_, i) => `Current week (M${i}): 1% used`).join("\n"), NOW).windows.length, 6))
test("ids and labels stay within the extension's 60 characters", () => {
  const [w] = parseUsage(`Current week (${"x".repeat(80)}): 1% used`, NOW).windows
  assert.equal(w.id.length, 60); assert.equal(w.label.length, 60)
})
