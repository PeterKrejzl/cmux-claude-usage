// The committed dist/main.js is what cmux runs, and CI cannot rebuild it. This runs it with stand-ins for
// cmux's globals, so a src/ change without a rebuild fails here.
const { test } = require("node:test")
const assert = require("node:assert/strict")
const { readFileSync } = require("node:fs")
const { join } = require("node:path")
const vm = require("node:vm")
const { badReadings } = require("./readings.js")

const NOW = 1_800_000_000_000
const good = { updatedAt: NOW, windows: [{ id: "session", label: "5h", usedPercent: 3, resetsAt: NOW + 3_600_000 }] }

function load() {
  const stored = []
  const context = vm.createContext({
    Date: { now: () => NOW },
    cmux: { storage: { get: async () => null, set: async (key, value) => { stored.push([key, JSON.stringify(value)]) } }, timer: { every() {} }, log() {} },
    signal: (value) => [() => value, (next) => { value = next }],
  })
  vm.runInContext(readFileSync(join(__dirname, "../dist/main.js"), "utf8"), context)
  return { set: context.__cmuxAppExports.set, stored }
}

test("the built command stores a good reading", async () => {
  const { set, stored } = load()
  assert.equal((await set({ reading: JSON.stringify(good) })).limits, 1)
  assert.deepEqual(stored, [["reading", JSON.stringify(good)]])
})
test("the built command refuses bad readings and stores nothing", async () => {
  const { set, stored } = load()
  for (const [name, reading] of Object.entries(badReadings(NOW))) await assert.rejects(set({ reading }), undefined, name)
  assert.deepEqual(stored, [])
})
