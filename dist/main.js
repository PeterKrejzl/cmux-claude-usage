// Built by cmux app pack from src/main.ts. Do not edit.
(() => {
  var __defProp = Object.defineProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, {
        get: all[name],
        enumerable: true,
        configurable: true
      });
  };
  var exports_main = {};
  __export(exports_main, {
    renderUsage: () => renderUsage,
    set: () => set
  });
  var g = globalThis;
  var cmux = g.cmux;
  var { signal, computed, effect, onCleanup, untrack } = g;
  var {
    VStack,
    HStack,
    ZStack,
    LazyVStack,
    Group,
    ForEach,
    Reorderable,
    Text,
    Icon,
    Image,
    Button,
    Menu,
    Spacer,
    Divider,
    Row,
    Badge,
    EmptyState,
    Panel,
    Toggle,
    Slider,
    TextField,
    ProgressView,
    Circle,
    Capsule,
    Rectangle,
    RoundedRectangle,
    Line,
    Particles
  } = g;
  function section(render) {
    return render;
  }
  function command(run) {
    return run;
  }
  var VERSION = "1.0.3";
  var MINUTE = 60000;
  var HOUR = 60 * MINUTE;
  var STALE_AFTER = 20 * MINUTE;
  var MAX_WINDOWS = 6;
  var MAX_PERCENT = 1000;
  var MAX_RESET_AHEAD = 60 * 24 * HOUR;
  var HIDDEN = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/;
  var isNumber = (value) => typeof value === "number" && Number.isFinite(value);
  var isText = (value) => typeof value === "string" && value.length > 0 && value.length <= 60;
  function checkReading(value, now) {
    const { updatedAt, windows } = value ?? {};
    if (!isNumber(updatedAt) || updatedAt <= 0)
      throw new Error("updatedAt must be a time in milliseconds");
    if (updatedAt > now + MINUTE)
      throw new Error("updatedAt is in the future");
    if (!Array.isArray(windows) || windows.length === 0 || windows.length > MAX_WINDOWS)
      throw new Error(`windows must hold 1 to ${MAX_WINDOWS} limits`);
    const checked = windows.map((w) => {
      if (!w || !isText(w.id) || !isText(w.label))
        throw new Error("each limit needs an id and a label");
      if (!/^[a-z0-9-]+$/.test(w.id))
        throw new Error("an id holds only a-z, 0-9 and -");
      if (HIDDEN.test(w.label))
        throw new Error("a label cannot hold hidden characters");
      if (!isNumber(w.usedPercent) || w.usedPercent < 0 || w.usedPercent > MAX_PERCENT)
        throw new Error(`usedPercent must be 0 to ${MAX_PERCENT}`);
      if (w.resetsAt !== null && (!isNumber(w.resetsAt) || w.resetsAt <= 0 || w.resetsAt > updatedAt + MAX_RESET_AHEAD))
        throw new Error("resetsAt must be null or a time at most 60 days ahead");
      return { id: w.id, label: w.label, usedPercent: w.usedPercent, resetsAt: w.resetsAt };
    });
    if (new Set(checked.map((w) => w.id)).size !== checked.length)
      throw new Error("limit ids must differ");
    return { updatedAt, windows: checked };
  }
  var parseReading = (json, now) => checkReading(JSON.parse(json), now);
  function shortTime(ms) {
    if (ms < MINUTE)
      return "<1m";
    if (ms < HOUR)
      return `${Math.floor(ms / MINUTE)}m`;
    if (ms < 24 * HOUR)
      return `${Math.floor(ms / HOUR)}h`;
    return `${Math.floor(ms / (24 * HOUR))}d`;
  }
  var isStale = (reading, now) => now - reading.updatedAt > STALE_AFTER;
  var ageText = (reading, now) => `Updated ${shortTime(now - reading.updatedAt)} ago`;
  var tooltip = (reading, now) => `${reading ? ageText(reading, now) : "No reading yet"} · v${VERSION}`;
  function rows(reading, now) {
    return reading.windows.map(({ id, label, usedPercent, resetsAt }) => {
      if (resetsAt !== null && resetsAt <= now)
        return { id, label, fraction: 0, percent: "–", reset: "", tone: "normal" };
      return {
        id,
        label,
        fraction: Math.min(1, usedPercent / 100),
        percent: `${Math.round(usedPercent)}%`,
        reset: resetsAt === null ? "" : shortTime(resetsAt - now),
        tone: usedPercent >= 90 ? "danger" : usedPercent >= 75 ? "warning" : "normal"
      };
    });
  }
  var SEGMENTS = 20;
  function filledSegments(fraction) {
    if (fraction <= 0)
      return 0;
    if (fraction >= 1)
      return SEGMENTS;
    return Math.min(SEGMENTS - 1, Math.max(1, Math.round(fraction * SEGMENTS)));
  }
  var KEY = "reading";
  var FOLDED = "folded";
  var [reading, setReading] = signal(null);
  var [now, setNow] = signal(Date.now());
  var [folded, setFolded] = signal(false);
  cmux.storage.get(KEY).then((saved) => {
    if (saved && !reading())
      setReading(checkReading(saved, Date.now()));
  }).catch((error) => cmux.log("no saved reading", String(error)));
  cmux.storage.get(FOLDED).then((saved) => setFolded(saved === true)).catch((error) => cmux.log("no saved fold", String(error)));
  var toggle = async () => {
    setFolded(!folded());
    await cmux.storage.set(FOLDED, folded());
  };
  var color = (row) => row.tone === "normal" ? "secondary" : row.tone;
  var bar = (row) => HStack({ spacing: 0 }, Array.from({ length: SEGMENTS }, (_, i) => Rectangle().fill(() => i < filledSegments(row().fraction) ? color(row()) : "separator").frame({ height: 4 }))).cornerRadius(2);
  var header = (items) => Button(HStack({ spacing: 6 }, [
    Text("Claude usage").font("caption").secondary().lineLimit(1),
    Spacer(),
    ForEach({ items: () => folded() ? items() : [], key: (row) => row.id }, (row) => Text(() => row().percent).font("caption").color(() => color(row())).lineLimit(1)),
    Icon(() => folded() ? "chevron.right" : "chevron.down").font("caption").secondary()
  ]), toggle);
  var renderUsage = section(() => {
    cmux.timer.every(30000, () => setNow(Date.now()));
    const current = () => {
      const r = reading();
      return r ? rows(r, now()) : [];
    };
    return VStack({ spacing: 4 }, [
      header(current),
      () => reading() ? null : Text("Run setup.sh to start (see README)").font("caption").secondary(),
      ForEach({ items: () => folded() ? [] : current(), key: (row) => row.id }, (row) => HStack({ spacing: 6 }, [
        Text(() => row().label).font("caption").lineLimit(1).truncation("tail").frame({ width: 40, alignment: "leading" }),
        bar(row),
        Text(() => row().percent).font("caption").color(() => color(row())).frame({ width: 32, alignment: "trailing" }),
        Text(() => row().reset).font("caption").secondary().frame({ width: 26, alignment: "trailing" })
      ]))
    ]).opacity(() => {
      const r = reading();
      return r && isStale(r, now()) ? 0.45 : 1;
    }).help(() => tooltip(reading(), now()));
  });
  var set = command(async (args) => {
    const next = parseReading(args.reading, Date.now());
    setNow(Date.now());
    setReading(next);
    await cmux.storage.set(KEY, next);
    return { limits: next.windows.length };
  });
  globalThis.__cmuxAppExports = { ...exports_main };
})();
