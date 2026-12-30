// Readings the extension must refuse, shared by the tests of src/model.ts and of the built dist/main.js.
const DAY = 86_400_000

function badReadings(now) {
  const w = { id: "session", label: "5h", usedPercent: 3, resetsAt: now + 3_600_000 }
  const reading = (window, updatedAt = now) => JSON.stringify({ updatedAt, windows: [{ ...w, ...window }] })
  return {
    "empty text": "",
    "not JSON": "nope",
    "null": "null",
    "a list": "[]",
    "no fields": "{}",
    "no limits": JSON.stringify({ updatedAt: now, windows: [] }),
    "a null limit": JSON.stringify({ updatedAt: now, windows: [null] }),
    "the same limit twice": JSON.stringify({ updatedAt: now, windows: [w, w] }),
    "seven limits": JSON.stringify({ updatedAt: now, windows: Array.from({ length: 7 }, (_, i) => ({ ...w, id: `week-${i}` })) }),
    "updatedAt as text": reading({}, "1"),
    "updatedAt in the future": reading({}, now + 61_000),
    "usedPercent as text": reading({ usedPercent: "3" }),
    "usedPercent below 0": reading({ usedPercent: -1 }),
    "usedPercent over 1000": reading({ usedPercent: 1001 }),
    "resetsAt 0": reading({ resetsAt: 0 }),
    "resetsAt 61 days ahead": reading({ resetsAt: now + 61 * DAY }),
    "an id with a capital": reading({ id: "Session" }),
    "an id with a space": reading({ id: "week fable" }),
    "a label too long": reading({ label: "x".repeat(61) }),
    "a label with a line break": reading({ label: "5h\n" }),
    "a label with a direction override": reading({ label: "5h\u202e" }),
  }
}

module.exports = { badReadings }
