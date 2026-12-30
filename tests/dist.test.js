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

// A stand-in for cmux's views: keeps the children and every modifier, so a test can read and tap them.
function view(type, args) {
  const node = { type, args, mods: {} }
  return new Proxy(node, { get: (t, key) => (key in t ? t[key] : (value) => { t.mods[key] = value; return node.self }), set: (t, k, v) => { t[k] = v; return true } })
}
const make = (type) => (...args) => { const v = view(type, args); v.self = v; return v }
const now = (value) => (typeof value === "function" ? value() : value)
// Every view on screen, in order. ForEach draws its items; a function child draws what it returns.
function drawn(v) {
  v = now(v)
  if (!v) return []
  if (Array.isArray(v)) return v.flatMap(drawn)
  if (v.type === "ForEach") return now(v.args[0].items).flatMap((item) => drawn(v.args[1](() => item)))
  if (v.type === "Button") return [v, ...drawn(v.args[0])]
  return [v, ...v.args.filter(Array.isArray).flatMap(drawn)]
}
const texts = (root) => drawn(root).filter((v) => v.type === "Text").map((v) => now(v.args[0])).filter(Boolean)

function load(saved = {}) {
  const stored = []
  const views = Object.fromEntries(["Button", "VStack", "HStack", "ForEach", "Text", "Icon", "Rectangle", "Spacer"].map((name) => [name, make(name)]))
  const context = vm.createContext({
    ...views,
    Date: { now: () => NOW },
    cmux: { storage: { get: async (key) => saved[key] ?? null, set: async (key, value) => { stored.push([key, JSON.stringify(value)]) } }, timer: { every() {} }, log() {} },
    signal: (value) => [() => value, (next) => { value = next }],
  })
  vm.runInContext(readFileSync(join(__dirname, "../dist/main.js"), "utf8"), context)
  return { set: context.__cmuxAppExports.set, render: context.__cmuxAppExports.renderUsage, stored }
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
test("a click on the header folds the rows into one line, and it is remembered", async () => {
  const { set, render, stored } = load()
  await set({ reading: JSON.stringify(good) })
  const root = render()
  assert.deepEqual(texts(root), ["Claude usage", "5h", "3%", "1h"])
  const header = drawn(root).find((v) => v.type === "Button").args[1]
  await header()
  assert.deepEqual(texts(root), ["Claude usage", "3%"])
  assert.deepEqual(stored.at(-1), ["folded", "true"])
  await header()
  assert.deepEqual(texts(root), ["Claude usage", "5h", "3%", "1h"])
  assert.deepEqual(stored.at(-1), ["folded", "false"])
})
test("it starts folded when it was left folded", async () => {
  const { render } = load({ reading: good, folded: true })
  await new Promise(setImmediate)
  assert.deepEqual(texts(render()), ["Claude usage", "3%"])
})
