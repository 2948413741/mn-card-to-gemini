import { GEMINI_WEB_URL, PROMPT_PRESETS } from "./presets";
import type { AfterCopyAction, UserPrefs } from "./types";

const PREFS_KEY = "ctg_user_prefs_v1";
const LEGACY_ACTION_KEY = "ctg_after_copy_action";
const LEGACY_SHORTCUT_KEY = "ctg_shortcut_name";
export const DEFAULT_SHORTCUT_NAME = "打开Gemini";

export function getDefaultPrefs(): UserPrefs {
  const first = PROMPT_PRESETS[0];
  return {
    presetId: first?.id ?? "explain",
    promptText: first?.text ?? "",
    afterCopyAction: "gemini-web",
    shortcutName: DEFAULT_SHORTCUT_NAME,
    autoExcerpt: false,
    autoWriteOnPaste: true,
    includeCollapsedComments: false,
  };
}

export function normalizePrefs(
  raw: Partial<UserPrefs> | null | undefined,
  base: UserPrefs = getDefaultPrefs(),
): UserPrefs {
  if (!raw || typeof raw !== "object") return base;
  const presetId =
    typeof raw.presetId === "string" && raw.presetId.trim()
      ? raw.presetId.trim()
      : base.presetId;
  const matchedPreset = PROMPT_PRESETS.find((p) => p.id === presetId);
  const promptText =
    typeof raw.promptText === "string"
      ? raw.promptText
      : matchedPreset
        ? matchedPreset.text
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

  return {
    presetId,
    promptText,
    afterCopyAction,
    shortcutName,
    autoExcerpt,
    autoWriteOnPaste,
    includeCollapsedComments,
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
