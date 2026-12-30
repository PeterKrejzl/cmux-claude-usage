// Runs the shell scripts with stand-ins for claude and cmux, under a home folder of their own.
const { test } = require("node:test")
const assert = require("node:assert/strict")
const { chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } = require("node:fs")
const { tmpdir } = require("node:os")
const { join } = require("node:path")
const { spawnSync } = require("node:child_process")
const root = join(__dirname, "..")

function world({ outputs, cmuxExit = 0 }) {
  const home = mkdtempSync(join(tmpdir(), "claude usage ")) // the space is deliberate
  const bin = join(home, "bin"); mkdirSync(bin)
  const script = (name, body) => { writeFileSync(join(bin, name), `#!/bin/bash\n${body}\n`); chmodSync(join(bin, name), 0o755); return join(bin, name) }
  const files = outputs.map((o) => join(__dirname, "fixtures", o))
  const claude = script("claude", `echo "$USER" >>"${home}/users"; n=$(wc -l <"${home}/users"); files=(${files.map((f) => `"${f}"`).join(" ")}); i=$((n-1)); [ $i -ge \${#files[@]} ] && i=$((\${#files[@]}-1)); cat "\${files[$i]}"`)
  const cmux = script("cmux", `printf '%s\\n' "$*" >>"${home}/calls"; [ "$1" = claude-usage ] && exit ${cmuxExit}; exit 0`)
  const run = (file, env = {}) => spawnSync("/bin/bash", [join(root, file)], { encoding: "utf8", env: { HOME: home, PATH: "/usr/bin:/bin", CLAUDE_BIN: claude, CMUX_BIN: cmux, RETRY_SECONDS: "0", ...env } })
  const calls = () => existsSync(join(home, "calls")) ? readFileSync(join(home, "calls"), "utf8").trim().split("\n") : []
  return { home, run, calls, users: () => readFileSync(join(home, "users"), "utf8").trim().split("\n") }
}
const sent = (call) => JSON.parse(call.replace("claude-usage set ", ""))

test("collect sends only the limits, with USER set", () => {
  const w = world({ outputs: ["team.txt"] }); const r = w.run("collector/collect.sh")
  assert.equal(r.status, 0, r.stderr)
  const reading = sent(w.calls()[0])
  assert.deepEqual(reading.windows.map((x) => [x.label, x.usedPercent]), [["5h", 12], ["Week", 34], ["Fable", 56]])
  assert.deepEqual(Object.keys(reading), ["updatedAt", "windows"])
  assert.ok(w.users().every((u) => u.length > 0))
})
test("collect tries once more, then succeeds", () => {
  const w = world({ outputs: ["cost-only.txt", "team.txt"] })
  assert.equal(w.run("collector/collect.sh").status, 0); assert.equal(w.users().length, 2); assert.equal(w.calls().length, 1)
})
test("collect sends nothing when there are no limits", () => {
  const w = world({ outputs: ["cost-only.txt"] }); const r = w.run("collector/collect.sh")
  assert.equal(r.status, 1); assert.match(r.stderr, /no plan limits/); assert.deepEqual(w.calls(), []); assert.equal(w.users().length, 2)
})
test("collect says when cmux refuses", () => {
  const r = world({ outputs: ["team.txt"], cmuxExit: 2 }).run("collector/collect.sh")
  assert.equal(r.status, 1); assert.match(r.stderr, /extension installed/)
})
test("setup installs, schedules, and its copy runs on its own; uninstall removes it", () => {
  const w = world({ outputs: ["team.txt"] }); const r = w.run("setup.sh")
  assert.equal(r.status, 0, r.stderr)
  const dir = join(w.home, ".local/share/cmux-claude-usage")
  const create = w.calls().find((c) => c.startsWith("automation create"))
  assert.match(create, /^automation create cmux-claude-usage --every 5m/)
  const command = create.split("--command ")[1]
  const before = w.calls().length
  const copy = spawnSync("/bin/bash", ["-c", command], { encoding: "utf8", env: { HOME: w.home, PATH: "/usr/bin:/bin" } })
  assert.equal(copy.status, 0, copy.stderr); assert.equal(w.calls().length, before + 1)
  assert.equal(w.run("uninstall.sh").status, 0); assert.equal(existsSync(dir), false)
})
test("setup schedules nothing when the first reading fails", () => {
  const w = world({ outputs: ["cost-only.txt"] })
  assert.equal(w.run("setup.sh").status, 1); assert.ok(!w.calls().some((c) => c.startsWith("automation")))
})
