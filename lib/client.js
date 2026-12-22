window.__ModuleLoader__.load({ id: "dsh-plugin-pomodoro-dock", factory: (require) => {
var module = { exports: {} }; var exports = module.exports;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.js
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject,
  name: () => name
});
module.exports = __toCommonJS(index_exports);
var import_react2 = require("react");

// src/core/config.js
var DEFAULT_CONFIG = Object.freeze({
  focusMin: 25,
  breakMin: 5,
  longBreakMin: 15,
  longBreakEvery: 4,
  longBreakEnabled: true,
  soundEnabled: true,
  rounds: 0
});
var NUMERIC_RANGES = Object.freeze({
  focusMin: [1, 120],
  breakMin: [1, 60],
  longBreakMin: [5, 60],
  longBreakEvery: [2, 12],
  rounds: [0, 99]
});
var BOOLEAN_KEYS = Object.freeze(["longBreakEnabled", "soundEnabled"]);
function validateConfigPatch(patch, base = DEFAULT_CONFIG) {
  const errors = [];
  const config = { ...base };
  if (patch === null || typeof patch !== "object" || Array.isArray(patch)) {
    return { ok: false, config, errors: [{ type: "notObject" }] };
  }
  for (const [key, value] of Object.entries(patch)) {
    if (Object.hasOwn(NUMERIC_RANGES, key)) {
      const [min, max] = NUMERIC_RANGES[key];
      if (!Number.isInteger(value) || value < min || value > max) {
        errors.push({ type: "range", key, min, max });
        continue;
      }
      config[key] = value;
      continue;
    }
    if (BOOLEAN_KEYS.includes(key)) {
      if (typeof value !== "boolean") {
        errors.push({ type: "boolean", key });
        continue;
      }
      config[key] = value;
      continue;
    }
    errors.push({ type: "unknown", key });
  }
  return { ok: errors.length === 0, config, errors };
}
var focusMs = (config) => config.focusMin * 6e4;
var breakMs = (config) => config.breakMin * 6e4;
var longBreakMs = (config) => config.longBreakMin * 6e4;

// src/core/machine.js
var PHASE = Object.freeze({
  IDLE: "idle",
  FOCUS: "focusing",
  PAUSED: "paused",
  BREAK: "break",
  BREAK_PAUSED: "breakPaused"
});
var RUNNING = /* @__PURE__ */ new Set([PHASE.FOCUS, PHASE.BREAK]);
var PAUSED = /* @__PURE__ */ new Set([PHASE.PAUSED, PHASE.BREAK_PAUSED]);
var MAX_TRANSITIONS_PER_TICK = 8;
function createState(config = DEFAULT_CONFIG) {
  const duration = focusMs(config);
  return Object.freeze({
    phase: PHASE.IDLE,
    config,
    endAt: null,
    remainingMs: null,
    durationMs: duration,
    completedRounds: 0,
    breakKind: null
  });
}
function isRunning(state) {
  return RUNNING.has(state.phase);
}
function remainingOf(state, now) {
  if (RUNNING.has(state.phase)) return Math.max(0, state.endAt - now);
  if (PAUSED.has(state.phase)) return Math.max(0, state.remainingMs);
  return focusMs(state.config);
}
function elapsedOf(state, now) {
  return Math.max(0, state.durationMs - remainingOf(state, now));
}
function shouldConfirmReset(state, now) {
  return state.phase === PHASE.FOCUS && elapsedOf(state, now) >= 6e4;
}
function start(state, now) {
  if (state.phase !== PHASE.IDLE) return state;
  const duration = focusMs(state.config);
  const total = state.config.rounds;
  const completedRounds = total > 0 && state.completedRounds >= total ? 0 : state.completedRounds;
  return Object.freeze({
    ...state,
    phase: PHASE.FOCUS,
    endAt: now + duration,
    durationMs: duration,
    remainingMs: null,
    breakKind: null,
    completedRounds
  });
}
function pause(state, now) {
  if (!RUNNING.has(state.phase)) return state;
  return Object.freeze({
    ...state,
    phase: state.phase === PHASE.FOCUS ? PHASE.PAUSED : PHASE.BREAK_PAUSED,
    endAt: null,
    remainingMs: Math.max(0, state.endAt - now)
  });
}
function resume(state, now) {
  if (!PAUSED.has(state.phase)) return state;
  return Object.freeze({
    ...state,
    phase: state.phase === PHASE.PAUSED ? PHASE.FOCUS : PHASE.BREAK,
    endAt: now + state.remainingMs,
    remainingMs: null
  });
}
function reset(state) {
  const duration = focusMs(state.config);
  return Object.freeze({
    ...state,
    phase: PHASE.IDLE,
    endAt: null,
    remainingMs: null,
    durationMs: duration,
    breakKind: null
  });
}
function applyConfig(state, patch) {
  const result = validateConfigPatch(patch, state.config);
  if (!result.ok) return { state, ok: false, errors: result.errors };
  const config = result.config;
  const idle = state.phase === PHASE.IDLE;
  const changedKeys = Object.keys(config).filter((key) => config[key] !== state.config[key]);
  const resetRounds = changedKeys.some((key) => key !== "soundEnabled");
  return {
    ok: true,
    errors: [],
    state: Object.freeze({
      ...state,
      config,
      completedRounds: resetRounds ? 0 : state.completedRounds,
      durationMs: idle ? focusMs(config) : state.durationMs
    })
  };
}
function tick(state, now) {
  const completed = [];
  let next = state;
  for (let i = 0; i < MAX_TRANSITIONS_PER_TICK; i += 1) {
    if (!RUNNING.has(next.phase) || now < next.endAt) break;
    if (next.phase === PHASE.FOCUS) {
      const rounds = next.completedRounds + 1;
      const long = next.config.longBreakEnabled && rounds % next.config.longBreakEvery === 0;
      const duration = long ? longBreakMs(next.config) : breakMs(next.config);
      next = Object.freeze({
        ...next,
        phase: PHASE.BREAK,
        breakKind: long ? "long" : "short",
        completedRounds: rounds,
        durationMs: duration,
        endAt: next.endAt + duration,
        remainingMs: null
      });
      completed.push(PHASE.FOCUS);
      continue;
    }
    const breakEnd = next.endAt;
    const total = next.config.rounds;
    const hasMore = total === 0 || next.completedRounds < total;
    if (hasMore) {
      const focusDuration = focusMs(next.config);
      next = Object.freeze({
        ...next,
        phase: PHASE.FOCUS,
        breakKind: null,
        endAt: breakEnd + focusDuration,
        remainingMs: null,
        durationMs: focusDuration
      });
    } else {
      next = Object.freeze({
        ...next,
        phase: PHASE.IDLE,
        breakKind: null,
        endAt: null,
        remainingMs: null,
        durationMs: focusMs(next.config)
      });
    }
    completed.push(PHASE.BREAK);
  }
  return { state: next, completed };
}

// src/core/format.js
function formatRemaining(ms) {
  const safe = Number.isFinite(ms) && ms > 0 ? ms : 0;
  const totalSeconds = Math.ceil(safe / 1e3);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

// src/client/locale.js
var zh = Object.freeze({
  idle: "\u5F85\u5F00\u59CB",
  focusing: "\u4E13\u6CE8",
  paused: "\u5DF2\u6682\u505C",
  break: "\u4F11\u606F",
  breakPaused: "\u4F11\u606F\u5DF2\u6682\u505C",
  longBreak: "\u957F\u4F11\u606F",
  start: "\u5F00\u59CB",
  pause: "\u6682\u505C",
  resume: "\u7EE7\u7EED",
  reset: "\u91CD\u7F6E",
  settings: "\u8BBE\u7F6E",
  soundOn: "\u63D0\u793A\u97F3\u5F00",
  soundOff: "\u63D0\u793A\u97F3\u5173",
  completed: "\u5DF2\u5B8C\u6210",
  roundUnit: "\u8F6E",
  rounds: "\u8F6E\u6B21",
  confirmTitle: "\u653E\u5F03\u5F53\u524D\u756A\u8304\uFF1F",
  confirmOk: "\u653E\u5F03",
  confirmCancel: "\u7EE7\u7EED",
  focusMin: "\u4E13\u6CE8\uFF08\u5206\u949F\uFF09",
  breakMin: "\u4F11\u606F\uFF08\u5206\u949F\uFF09",
  longBreakMin: "\u957F\u4F11\u606F\uFF08\u5206\u949F\uFF09",
  longBreakEnabled: "\u542F\u7528\u957F\u4F11\u606F",
  save: "\u4FDD\u5B58",
  saved: "\u5DF2\u4FDD\u5B58\uFF0C\u4E0B\u4E00\u8F6E\u751F\u6548",
  focusDone: "\u4E13\u6CE8\u7ED3\u675F\uFF0C\u4F11\u606F\u4E00\u4E0B",
  breakDone: "\u4F11\u606F\u7ED3\u675F\uFF0C\u51C6\u5907\u4E0B\u4E00\u8F6E",
  longBreakStart: "\u957F\u4F11\u606F\u5F00\u59CB",
  longBreakDone: "\u957F\u4F11\u606F\u7ED3\u675F\uFF0C\u51C6\u5907\u4E0B\u4E00\u8F6E",
  allRoundsDone: "\u5DF2\u5B8C\u6210\u5168\u90E8\u8F6E\u6B21",
  longBreakEvery: "\u957F\u4F11\u606F\u95F4\u9694\uFF08\u8F6E\uFF09",
  soundEnabled: "\u63D0\u793A\u97F3",
  refreshNote: "\u5237\u65B0\u9875\u9762\u4F1A\u91CD\u7F6E\u8BA1\u65F6"
});
function t(key, locale = zh) {
  return locale[key] ?? key;
}
function formatConfigError(error) {
  if (error?.type === "range") return `${t(error.key)} \u9700\u4E3A ${error.min}\u2013${error.max} \u7684\u6574\u6570`;
  if (error?.type === "boolean") return `${t(error.key)} \u9700\u4E3A\u5E03\u5C14\u503C`;
  if (error?.type === "unknown") return `\u672A\u77E5\u914D\u7F6E\u9879 ${error.key}`;
  return "\u914D\u7F6E\u5FC5\u987B\u662F\u5BF9\u8C61";
}

// src/client/engine.js
var PHASE_LABEL = Object.freeze({
  [PHASE.IDLE]: "idle",
  [PHASE.FOCUS]: "focusing",
  [PHASE.PAUSED]: "paused",
  [PHASE.BREAK]: "break",
  [PHASE.BREAK_PAUSED]: "breakPaused"
});
function createEngine({ now, chime, log = () => {
} }) {
  let state = createState();
  let toast = null;
  let toastSeq = 0;
  let lastTimeText = "";
  const listeners = /* @__PURE__ */ new Set();
  function emit() {
    lastTimeText = formatRemaining(remainingOf(state, now()));
    for (const listener of listeners) listener();
  }
  function notifyComplete(completed, before) {
    const last = completed[completed.length - 1];
    const enteringBreak = last === PHASE.FOCUS;
    const breakKind = enteringBreak ? state.breakKind : before.phase === PHASE.BREAK ? before.breakKind : null;
    let text;
    if (enteringBreak) {
      text = breakKind === "long" ? t("longBreakStart") : t("focusDone");
    } else if (state.phase === PHASE.IDLE && state.config.rounds > 0 && state.completedRounds >= state.config.rounds) {
      text = t("allRoundsDone");
    } else {
      text = breakKind === "long" ? t("longBreakDone") : t("breakDone");
    }
    toast = { text, seq: ++toastSeq };
    if (state.config.soundEnabled) chime.play();
    log("complete", {
      phase: last,
      completedRounds: state.completedRounds,
      longBreak: breakKind === "long"
    });
  }
  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getState() {
      return state;
    },
    /** 视图快照：一次 now() 派生展示值，避免一次渲染里时间前后不一。 */
    getView() {
      const at = now();
      const running = isRunning(state);
      const remaining = remainingOf(state, at);
      const progress = state.durationMs > 0 ? Math.min(1, Math.max(0, (state.durationMs - remaining) / state.durationMs)) : 0;
      const phaseLabel = state.phase === PHASE.BREAK && state.breakKind === "long" ? "longBreak" : PHASE_LABEL[state.phase];
      return {
        phase: state.phase,
        phaseLabel,
        timeText: formatRemaining(remaining),
        progress,
        running,
        paused: state.phase === PHASE.PAUSED || state.phase === PHASE.BREAK_PAUSED,
        idle: state.phase === PHASE.IDLE,
        config: state.config,
        completedRounds: state.completedRounds,
        toast
      };
    },
    start() {
      const before = state.phase;
      state = start(state, now());
      if (state.phase !== before) {
        chime.unlock();
        log("start", { phase: state.phase, focusMin: state.config.focusMin });
        emit();
      }
    },
    togglePause() {
      if (isRunning(state)) {
        state = pause(state, now());
        log("pause", { phase: state.phase, remainingMs: remainingOf(state, now()) });
      } else if (state.phase === PHASE.PAUSED || state.phase === PHASE.BREAK_PAUSED) {
        state = resume(state, now());
        log("start", { phase: state.phase, resumed: true });
      }
      emit();
    },
    /** @returns 'done' 已重置；'confirm' 需要界面先确认。 */
    requestReset() {
      if (shouldConfirmReset(state, now())) return "confirm";
      this.forceReset();
      return "done";
    },
    forceReset() {
      state = reset(state);
      log("reset", { phase: state.phase, focusMin: state.config.focusMin });
      emit();
    },
    /** 合并设置；校验失败返回错误列表且不生效（FR-8）。 */
    configure(patch) {
      const result = applyConfig(state, patch);
      if (!result.ok) return result.errors.map(formatConfigError);
      state = result.state;
      emit();
      return [];
    },
    /** 由 apply() 里注册的 interval 驱动；返回是否跨过阶段。每 250ms 调用，仅秒变化才重渲染。 */
    tick() {
      const at = now();
      const before = state;
      const result = tick(state, at);
      const transition = result.completed.length > 0;
      state = result.state;
      if (transition) notifyComplete(result.completed, before);
      const text = formatRemaining(remainingOf(state, at));
      if (transition || text !== lastTimeText) {
        lastTimeText = text;
        emit();
      }
      return transition;
    },
    dismissToast() {
      toast = null;
      emit();
    },
    fail(error) {
      log("error", { message: String(error?.message ?? error) });
    }
  };
}

// src/client/audio.js
var PARTIALS = Object.freeze([
  { f: 77.6, a: 0.08, attack: 0.03, hold: 0.06, tau: 0.22 },
  { f: 219.5, a: 1, attack: 0.05, hold: 0.85, tau: 0.35 },
  { f: 292.9, a: 0.95, attack: 0.12, hold: 0.45, tau: 1 },
  { f: 329.2, a: 0.165, attack: 0.05, hold: 0.35, tau: 1.3 },
  { f: 391.6, a: 0.055, attack: 0.04, hold: 0.08, tau: 0.4 },
  { f: 440.2, a: 0.16, attack: 0.05, hold: 0.2, tau: 1.8 },
  { f: 497.4, a: 0.16, attack: 0.06, hold: 0.2, tau: 1.8 },
  { f: 586.4, a: 0.105, attack: 0.06, hold: 0.2, tau: 1 },
  { f: 660.5, a: 0.085, attack: 0.05, hold: 0.12, tau: 0.85 }
]);
var HUM = Object.freeze({ freq: 163.9, attack: 0.05, riseAt: 1.6, holdAt: 1.75, from: 0.38, to: 0.82 });
var DURATION = 1.85;
var FADE_START = 1.77;
var GAIN = 0.308;
function createChime(scope = globalThis) {
  let audio = null;
  let warned = false;
  function ensure() {
    if (audio !== null) return audio;
    const Ctor = scope.AudioContext ?? scope.webkitAudioContext;
    if (typeof Ctor !== "function") {
      if (!warned) {
        warned = true;
        console.debug("[pomodoro] \u73AF\u5883\u65E0 AudioContext\uFF0C\u63D0\u793A\u97F3\u964D\u7EA7\u4E3A\u7EAF\u89C6\u89C9\u63D0\u793A");
      }
      return null;
    }
    audio = new Ctor();
    return audio;
  }
  function unlock() {
    const ctx = ensure();
    if (ctx === null) return false;
    if (ctx.state === "suspended") ctx.resume().catch(() => {
    });
    return true;
  }
  function addPartial(ctx, dest, t0, p) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const peak = p.a * GAIN;
    const tail = Math.max(peak * Math.exp(-(DURATION - p.hold) / p.tau), 1e-4);
    osc.type = "sine";
    osc.frequency.value = p.f;
    gain.gain.setValueAtTime(1e-4, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + p.attack);
    gain.gain.setValueAtTime(peak, t0 + p.hold);
    gain.gain.exponentialRampToValueAtTime(tail, t0 + DURATION);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(t0);
    osc.stop(t0 + DURATION);
  }
  function addHum(ctx, dest, t0) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = HUM.freq;
    gain.gain.setValueAtTime(1e-4, t0);
    gain.gain.linearRampToValueAtTime(HUM.from * GAIN, t0 + HUM.attack);
    gain.gain.linearRampToValueAtTime(HUM.to * GAIN, t0 + HUM.riseAt);
    gain.gain.setValueAtTime(HUM.to * GAIN, t0 + HUM.holdAt);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(t0);
    osc.stop(t0 + DURATION);
  }
  function play() {
    if (audio === null) return false;
    try {
      const startAt = audio.currentTime + 0.01;
      const master = audio.createGain();
      master.gain.setValueAtTime(1, startAt);
      master.gain.linearRampToValueAtTime(1, startAt + FADE_START);
      master.gain.linearRampToValueAtTime(0, startAt + DURATION);
      master.connect(audio.destination);
      addHum(audio, master, startAt);
      for (const p of PARTIALS) addPartial(audio, master, startAt, p);
      return true;
    } catch {
      return false;
    }
  }
  function close() {
    if (audio === null) return;
    try {
      void audio.close();
    } catch {
    }
    audio = null;
  }
  return { unlock, play, close };
}

// src/client/ui.js
var import_react = require("react");
var import_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");
var PHASE_COLOR = Object.freeze({
  idle: "#8a8f98",
  focusing: "#e05d4b",
  paused: "#c9922c",
  break: "#3f9d7c",
  breakPaused: "#6c8f83"
});
var rowStyle = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  padding: "4px 12px",
  fontSize: "12px",
  lineHeight: "20px",
  color: "inherit",
  minWidth: 0
};
var buttonStyle = {
  fontSize: "12px",
  lineHeight: "18px",
  padding: "1px 8px",
  borderRadius: "6px",
  border: "1px solid color-mix(in srgb, currentColor 25%, transparent)",
  background: "transparent",
  color: "inherit",
  cursor: "pointer"
};
var inputStyle = {
  width: "52px",
  fontSize: "12px",
  padding: "1px 4px",
  borderRadius: "4px",
  border: "1px solid color-mix(in srgb, currentColor 25%, transparent)",
  background: "transparent",
  color: "inherit"
};
function PhaseBadge({ label, color }) {
  return (0, import_react.createElement)("span", {
    style: {
      display: "inline-flex",
      alignItems: "center",
      gap: "5px",
      whiteSpace: "nowrap",
      color,
      fontWeight: 600
    }
  }, (0, import_react.createElement)("span", {
    style: { width: "7px", height: "7px", borderRadius: "50%", background: color, display: "inline-block" }
  }), label);
}
function ProgressBar({ progress, color }) {
  return (0, import_react.createElement)("div", {
    style: { flex: "1 1 80px", height: "3px", borderRadius: "2px", background: "color-mix(in srgb, currentColor 12%, transparent)", minWidth: "40px" },
    role: "progressbar",
    "aria-valuemin": 0,
    "aria-valuemax": 100,
    "aria-valuenow": Math.round(progress * 100)
  }, (0, import_react.createElement)("div", {
    style: {
      width: `${Math.round(progress * 100)}%`,
      height: "100%",
      borderRadius: "2px",
      background: color,
      transition: "width 0.25s linear"
    }
  }));
}
function primaryLabel(view) {
  if (view.idle) return t("start");
  if (view.running) return t("pause");
  return t("resume");
}
var SETTINGS_RANGES = Object.freeze({
  focusMin: [1, 120],
  breakMin: [1, 60],
  longBreakMin: [5, 60],
  rounds: [0, 99]
});
function SettingsPanel({ draft, setDraft, errors, saved, onSave, onClose }) {
  const field = (key, labelKey) => {
    const [min, max] = SETTINGS_RANGES[key] ?? [1, 120];
    return (0, import_react.createElement)("label", {
      style: { display: "inline-flex", alignItems: "center", gap: "4px" }
    }, t(labelKey), (0, import_react.createElement)("input", {
      type: "number",
      min,
      max,
      step: 1,
      style: inputStyle,
      value: draft[key],
      onChange: (event) => setDraft({ ...draft, [key]: event.target.value })
    }));
  };
  return (0, import_react.createElement)(
    "div",
    {
      style: {
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "8px 12px",
        padding: "6px 12px 8px",
        borderTop: "1px solid color-mix(in srgb, currentColor 10%, transparent)"
      }
    },
    field("focusMin", "focusMin"),
    field("breakMin", "breakMin"),
    field("longBreakMin", "longBreakMin"),
    field("rounds", "rounds"),
    (0, import_react.createElement)(
      "label",
      { style: { display: "inline-flex", alignItems: "center", gap: "4px" } },
      (0, import_react.createElement)("input", {
        type: "checkbox",
        checked: draft.longBreakEnabled,
        onChange: (event) => setDraft({ ...draft, longBreakEnabled: event.target.checked })
      }),
      t("longBreakEnabled")
    ),
    (0, import_react.createElement)("button", { type: "button", style: buttonStyle, onClick: onSave }, t("save")),
    (0, import_react.createElement)("button", { type: "button", style: buttonStyle, onClick: onClose }, t("confirmCancel")),
    saved ? (0, import_react.createElement)("span", { style: { color: "#3f9d7c" } }, t("saved")) : null,
    errors.length > 0 ? (0, import_react.createElement)("span", { style: { color: "#e05d4b" } }, errors.join("\uFF1B")) : null,
    // FR-9 第 8 节：刷新会重置计时，只在设置面板里提示，不在 dock 常驻区提示（TC-33）。
    (0, import_react.createElement)("div", {
      style: { flexBasis: "100%", fontSize: "11px", lineHeight: "16px", opacity: 0.55 }
    }, t("refreshNote"))
  );
}
function createDock(engine) {
  return function PomodoroDock() {
    const [view, setView] = (0, import_react.useState)(() => engine.getView());
    const [settingsOpen, setSettingsOpen] = (0, import_react.useState)(false);
    const [saved, setSaved] = (0, import_react.useState)(false);
    const [errors, setErrors] = (0, import_react.useState)([]);
    const [draft, setDraft] = (0, import_react.useState)(() => ({ ...view.config }));
    const [confirmOpen, setConfirmOpen] = (0, import_react.useState)(false);
    (0, import_react.useEffect)(() => engine.subscribe(() => setView(engine.getView())), []);
    const color = PHASE_COLOR[view.phase] ?? PHASE_COLOR.idle;
    const openSettings = () => {
      setDraft({ ...engine.getState().config });
      setErrors([]);
      setSaved(false);
      setSettingsOpen(!settingsOpen);
    };
    const saveSettings = () => {
      const result = engine.configure({
        focusMin: Number(draft.focusMin),
        breakMin: Number(draft.breakMin),
        longBreakMin: Number(draft.longBreakMin),
        longBreakEnabled: draft.longBreakEnabled,
        rounds: Number(draft.rounds)
      });
      setErrors(result);
      setSaved(result.length === 0);
      if (result.length === 0) setDraft({ ...engine.getState().config });
    };
    const onReset = () => {
      if (engine.requestReset() === "confirm") setConfirmOpen(true);
    };
    const row = (0, import_react.createElement)(
      "div",
      { style: rowStyle },
      (0, import_react.createElement)(PhaseBadge, { label: t(view.phaseLabel), color }),
      (0, import_react.createElement)("span", {
        style: { fontVariantNumeric: "tabular-nums", fontFamily: "ui-monospace, monospace", fontSize: "13px", whiteSpace: "nowrap" }
      }, view.timeText),
      (0, import_react.createElement)(ProgressBar, { progress: view.progress, color }),
      (0, import_react.createElement)(
        "span",
        { style: { whiteSpace: "nowrap", opacity: 0.7 } },
        `${t("completed")} ${view.completedRounds}${view.config.rounds > 0 ? ` / ${view.config.rounds}` : ""} ${t("roundUnit")}`
      ),
      (0, import_react.createElement)("button", {
        type: "button",
        style: { ...buttonStyle, borderColor: color, color },
        onClick: () => view.idle ? engine.start() : engine.togglePause()
      }, primaryLabel(view)),
      view.idle ? null : (0, import_react.createElement)("button", { type: "button", style: buttonStyle, onClick: onReset }, t("reset")),
      (0, import_react.createElement)("button", {
        type: "button",
        style: buttonStyle,
        title: t("settings"),
        onClick: openSettings
      }, "\u2699"),
      (0, import_react.createElement)("button", {
        type: "button",
        style: buttonStyle,
        onClick: () => {
          engine.configure({ soundEnabled: !view.config.soundEnabled });
          setSaved(false);
        }
      }, view.config.soundEnabled ? t("soundOn") : t("soundOff"))
    );
    const confirmBar = confirmOpen ? (0, import_react.createElement)(
      "div",
      {
        style: { display: "flex", alignItems: "center", gap: "8px", padding: "4px 12px", borderTop: "1px solid color-mix(in srgb, currentColor 10%, transparent)" }
      },
      (0, import_react.createElement)("span", null, t("confirmTitle")),
      (0, import_react.createElement)("button", {
        type: "button",
        style: { ...buttonStyle, borderColor: "#e05d4b", color: "#e05d4b" },
        onClick: () => {
          setConfirmOpen(false);
          engine.forceReset();
        }
      }, t("confirmOk")),
      (0, import_react.createElement)("button", {
        type: "button",
        style: buttonStyle,
        onClick: () => setConfirmOpen(false)
      }, t("confirmCancel"))
    ) : null;
    const settings = settingsOpen ? (0, import_react.createElement)(SettingsPanel, {
      draft,
      setDraft,
      errors,
      saved,
      onSave: saveSettings,
      onClose: () => setSettingsOpen(false)
    }) : null;
    const toast = view.toast ? (0, import_react.createElement)(import_dsh_client_ui_primitives.Toast, { key: view.toast.seq, text: view.toast.text, onDone: () => engine.dismissToast() }) : null;
    return (0, import_react.createElement)(
      "div",
      { style: { display: "block", width: "100%", minWidth: 0 } },
      row,
      confirmBar,
      settings,
      toast
    );
  };
}

// src/client/index.js
var name = "dsh-plugin-pomodoro-dock";
var inject = ["slots", "timer"];
var SLOT = "conversation.input.dock";
var TICK_MS = 250;
function apply(ctx) {
  const chime = createChime();
  const engine = createEngine({
    now: () => Date.now(),
    chime,
    log: (event, info) => console.debug(`[pomodoro] ${event}`, info)
  });
  ctx.effect(() => {
    const stop = ctx.interval(() => {
      try {
        engine.tick();
      } catch (error) {
        engine.fail(error);
      }
    }, TICK_MS);
    return () => {
      stop();
      chime.close();
    };
  }, "pomodoro: tick loop");
  const Dock = createDock(engine);
  ctx.slots.inject(SLOT, () => ctx.slots.register({
    name: SLOT,
    id: "pomodoro-dock",
    order: 50,
    label: "\u756A\u8304\u949F"
  }, () => (0, import_react2.createElement)(Dock)));
}
return module.exports; } });
//# sourceMappingURL=client.js.map
