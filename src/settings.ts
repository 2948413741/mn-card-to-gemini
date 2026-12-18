import { GEMINI_WEB_URL, PROMPT_PRESETS } from "./presets";
import type {
  AfterCopyAction,
  ChildTitleMode,
  MiniBarButtonId,
  PromptPreset,
  ReplyMode,
  ReplyTargetMode,
  TableRenderMode,
  UserPrefs,
} from "./types";

const PREFS_KEY = "ctg_user_prefs_v1";
const LEGACY_ACTION_KEY = "ctg_after_copy_action";
const LEGACY_SHORTCUT_KEY = "ctg_shortcut_name";
export const DEFAULT_SHORTCUT_NAME = "打开Gemini";
export const DEFAULT_CHILD_TITLE = "Gemini 解析";
export const MIN_MINI_WIDTH = 156;
export const MAX_MINI_WIDTH = 400;
export const DEFAULT_MINI_WIDTH = 220;
export const ALL_MINI_BUTTONS: MiniBarButtonId[] = [
  "copy-image",
  "copy-md",
  "queue",
  "reply",
];
export const DEFAULT_MINI_BUTTONS: MiniBarButtonId[] = ["copy-image", "reply"];

export function getAllPrompts(prefs: Pick<UserPrefs, "customPrompts" | "presetOverrides">): PromptPreset[] {
  const builtins: PromptPreset[] = PROMPT_PRESETS.map((p) => ({
    id: p.id,
    label: p.label,
    text:
      Object.prototype.hasOwnProperty.call(prefs.presetOverrides, p.id)
        ? (prefs.presetOverrides[p.id] ?? p.text)
        : p.text,
    builtin: true,
  }));
  const customs: PromptPreset[] = prefs.customPrompts.map((c) => ({
    id: c.id,
    label: c.label,
    text: c.text,
    builtin: false,
  }));
  return [...builtins, ...customs];
}

export function findPromptById(
  prefs: Pick<UserPrefs, "customPrompts" | "presetOverrides">,
  id: string,
): PromptPreset | undefined {
  return getAllPrompts(prefs).find((p) => p.id === id);
}

export function clampMiniWidth(val: number): number {
  if (!Number.isFinite(val)) return DEFAULT_MINI_WIDTH;
  return Math.max(MIN_MINI_WIDTH, Math.min(MAX_MINI_WIDTH, Math.round(val)));
}

export function getDefaultPrefs(): UserPrefs {
  const first = PROMPT_PRESETS[0];
  return {
    presetId: first?.id ?? "explain",
    promptText: first?.text ?? "",
    customPrompts: [],
    presetOverrides: {},
    afterCopyAction: "gemini-web",
    shortcutName: DEFAULT_SHORTCUT_NAME,
    autoExcerpt: false,
    autoWriteOnPaste: true,
    includeCollapsedComments: false,
    replyMode: "comment",
    replyTargetMode: "last-asked",
    childTitleMode: "auto",
    childCustomTitle: DEFAULT_CHILD_TITLE,
    tableRenderMode: "html",
    miniWidth: DEFAULT_MINI_WIDTH,
    miniButtons: [...DEFAULT_MINI_BUTTONS],
    miniShowPrompt: true,
  };
}

function sanitizeCustomPrompts(raw: unknown, fallback: PromptPreset[]): PromptPreset[] {
  if (!Array.isArray(raw)) return fallback;
  const builtinIds = new Set(PROMPT_PRESETS.map((p) => p.id));
  const seen = new Set<string>();
  const out: PromptPreset[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === "string" ? rec.id.trim() : "";
    const label = typeof rec.label === "string" ? rec.label.trim() : "";
    const text = typeof rec.text === "string" ? rec.text : "";
    if (!id || !label || builtinIds.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, label: label.slice(0, 16), text, builtin: false });
  }
  return out;
}

function sanitizeOverrides(
  raw: unknown,
  fallback: Record<string, string>,
): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fallback;
  const builtinIds = new Set(PROMPT_PRESETS.map((p) => p.id));
  const out: Record<string, string> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (builtinIds.has(key) && typeof val === "string") {
      out[key] = val;
    }
  }
  return out;
}

function sanitizeMiniButtons(
  raw: unknown,
  fallback: MiniBarButtonId[],
): MiniBarButtonId[] {
  if (!Array.isArray(raw)) return fallback;
  const valid = new Set<string>(ALL_MINI_BUTTONS);
  const picked = new Set<MiniBarButtonId>();
  for (const item of raw) {
    if (typeof item === "string" && valid.has(item)) {
      picked.add(item as MiniBarButtonId);
    }
  }
  // 保持固定顺序，允许空数组（此时仅显示展开按钮与可选指令条）
  return ALL_MINI_BUTTONS.filter((id) => picked.has(id));
}

export function normalizePrefs(
  raw: Partial<UserPrefs> | null | undefined,
  base: UserPrefs = getDefaultPrefs(),
): UserPrefs {
  if (!raw || typeof raw !== "object") return base;

  const customPrompts =
    raw.customPrompts !== undefined
      ? sanitizeCustomPrompts(raw.customPrompts, base.customPrompts)
      : base.customPrompts;
  const presetOverrides =
    raw.presetOverrides !== undefined
      ? sanitizeOverrides(raw.presetOverrides, base.presetOverrides)
      : base.presetOverrides;

  const allPrompts = getAllPrompts({ customPrompts, presetOverrides });
  const rawPresetId =
    typeof raw.presetId === "string" && raw.presetId.trim()
      ? raw.presetId.trim()
      : base.presetId;
  const matchedPrompt =
    allPrompts.find((p) => p.id === rawPresetId) ?? allPrompts[0];
  const presetId = matchedPrompt?.id ?? base.presetId;

  const promptText =
    typeof raw.promptText === "string"
      ? raw.promptText
      : matchedPrompt
        ? matchedPrompt.text
        : base.promptText;

  const afterCopyAction: AfterCopyAction =
    raw.afterCopyAction === "gemini-web" ||
    raw.afterCopyAction === "shortcut" ||
    raw.afterCopyAction === "none"
      ? raw.afterCopyAction
      : base.afterCopyAction;
  const shortcutName =
    typeof raw.shortcutName === "string" ? raw.shortcutName : base.shortcutName;
  const autoExcerpt =
    typeof raw.autoExcerpt === "boolean" ? raw.autoExcerpt : base.autoExcerpt;
  const autoWriteOnPaste =
    typeof raw.autoWriteOnPaste === "boolean"
      ? raw.autoWriteOnPaste
      : base.autoWriteOnPaste;
  const includeCollapsedComments =
    typeof raw.includeCollapsedComments === "boolean"
      ? raw.includeCollapsedComments
      : base.includeCollapsedComments;
  const replyMode: ReplyMode =
    raw.replyMode === "comment" || raw.replyMode === "child-card"
      ? raw.replyMode
      : base.replyMode;
  const replyTargetMode: ReplyTargetMode =
    raw.replyTargetMode === "last-asked" || raw.replyTargetMode === "selected"
      ? raw.replyTargetMode
      : base.replyTargetMode;
  const childTitleMode: ChildTitleMode =
    raw.childTitleMode === "auto" ||
    raw.childTitleMode === "preset" ||
    raw.childTitleMode === "custom"
      ? raw.childTitleMode
      : base.childTitleMode;
  const childCustomTitle =
    typeof raw.childCustomTitle === "string"
      ? raw.childCustomTitle
      : base.childCustomTitle;
  const tableRenderMode: TableRenderMode =
    raw.tableRenderMode === "html" ||
    raw.tableRenderMode === "markdown" ||
    raw.tableRenderMode === "list"
      ? raw.tableRenderMode
      : base.tableRenderMode;
  const miniWidth =
    typeof raw.miniWidth === "number" ? clampMiniWidth(raw.miniWidth) : base.miniWidth;
  const miniButtons =
    raw.miniButtons !== undefined
      ? sanitizeMiniButtons(raw.miniButtons, base.miniButtons)
      : base.miniButtons;
  const miniShowPrompt =
    typeof raw.miniShowPrompt === "boolean"
      ? raw.miniShowPrompt
      : base.miniShowPrompt;

  return {
    presetId,
    promptText,
    customPrompts,
    presetOverrides,
    afterCopyAction,
    shortcutName,
    autoExcerpt,
    autoWriteOnPaste,
    includeCollapsedComments,
    replyMode,
    replyTargetMode,
    childTitleMode,
    childCustomTitle,
    tableRenderMode,
    miniWidth,
    miniButtons,
    miniShowPrompt,
  };
}

export function loadLocalPrefs(): UserPrefs {
  const defaults = getDefaultPrefs();
  try {
    const rawJson = localStorage.getItem(PREFS_KEY);
    if (rawJson) {
      const parsed = JSON.parse(rawJson) as Partial<UserPrefs>;
      return normalizePrefs(parsed, defaults);
    }
    const legacyAction = localStorage.getItem(LEGACY_ACTION_KEY);
    const legacyShortcut = localStorage.getItem(LEGACY_SHORTCUT_KEY);
    const legacyPartial: Partial<UserPrefs> = {};
    if (
      legacyAction === "gemini-web" ||
      legacyAction === "shortcut" ||
      legacyAction === "none"
    ) {
      legacyPartial.afterCopyAction = legacyAction;
    }
    if (legacyShortcut && legacyShortcut.trim()) {
      legacyPartial.shortcutName = legacyShortcut.trim();
    }
    return normalizePrefs(legacyPartial, defaults);
  } catch {
    return defaults;
  }
}

export function saveLocalPrefs(prefs: UserPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // 忽略 WebView 存储异常，由原生 NSUserDefaults 兜底
  }
}

const LAST_ASKED_KEY = "ctg_last_asked_noteid";

export function saveLastAskedNoteId(noteid: string | null): void {
  try {
    if (noteid && noteid.trim()) {
      localStorage.setItem(LAST_ASKED_KEY, noteid.trim());
    } else {
      localStorage.removeItem(LAST_ASKED_KEY);
    }
  } catch {
    // 忽略 WebView 存储异常
  }
}

export function loadLastAskedNoteId(): string | null {
  try {
    const val = localStorage.getItem(LAST_ASKED_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

export function buildAfterCopyUrl(
  action: AfterCopyAction,
  shortcutName: string,
): string | null {
  if (action === "gemini-web") {
    return GEMINI_WEB_URL;
  }
  if (action === "shortcut") {
    const trimmed = shortcutName.trim() || DEFAULT_SHORTCUT_NAME;
    return `shortcuts://run-shortcut?name=${encodeURIComponent(trimmed)}`;
  }
  return null;
}
