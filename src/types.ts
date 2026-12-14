export type PanelMode = "mini" | "workspace";
export type WriteFormat = "markdown" | "text";
export type AfterCopyAction = "gemini-web" | "shortcut" | "none";

export interface OpenUrlResult {
  ok: boolean;
  url?: string;
  error?: string;
}

export interface NativeAskRequest {
  noteId: string;
  seq: number;
}

export interface PendingAskResult {
  ok: boolean;
  noteId: string | null;
  seq: number;
}

export interface UserPrefs {
  presetId: string;
  promptText: string;
  afterCopyAction: AfterCopyAction;
  shortcutName: string;
  autoExcerpt: boolean;
  autoWriteOnPaste: boolean;
  includeCollapsedComments: boolean;
}

export interface NativePrefsResult {
  ok: boolean;
  prefs: Partial<UserPrefs> | null;
}

export interface CardCommentEntry {
  text: string;
  collapsed: boolean;
}

export interface CardImageSource {
  id: string;
  url: string;
  mimeType: string;
  label: string;
  source: "bridge-content" | "bridge-render";
  collapsed?: boolean;
}

export interface CardItem {
  noteid: string;
  topicid: string;
  title: string;
  preview: string;
  page: number | null;
  excerpts: string[];
  comments: string[];
  commentEntries: CardCommentEntry[];
  hashtags: string[];
  hasInk: boolean;
  images: CardImageSource[];
}

export interface StudyCardSummary {
  noteid: string;
  title: string;
  docPage: number | null;
}

export interface PromptPreset {
  id: string;
  label: string;
  text: string;
}

export interface RenderedLongImage {
  dataUrl: string;
  base64: string;
  width: number;
  height: number;
  cardCount: number;
}

export interface ClipboardWriteResult {
  ok: boolean;
  length?: number;
  bytes?: number;
  method?: string;
  fallback?: "manual-image" | "manual-text";
  reason?: string;
  error?: string;
}

export interface ClipboardReadResult {
  ok: boolean;
  text: string;
  hasText: boolean;
  hasImage?: boolean;
  error?: string;
}

export interface NativeSelectionResult {
  ok: boolean;
  topicid: string;
  noteIds: string[];
  focusedNoteId: string | null;
  focusedTitle: string;
  error?: string;
}

export interface NativeCommentResult {
  ok: boolean;
  noteid?: string;
  topicid?: string;
  method?: string;
  error?: string;
}

export interface NativeCapabilityReport {
  ok: boolean;
  appVersion: string;
  platform: string;
  pasteboard: {
    available: boolean;
    canReadText: boolean;
    canWriteImage: boolean;
  };
  undo: {
    hasUndoManager: boolean;
  };
  panelApi: {
    hasShowFloatingInMode: boolean;
  };
}

export interface RestCapabilityReport {
  ok: boolean;
  bridgeApiVersion: string;
  uiStateOk: boolean;
  batchGetOk: boolean;
  addCommentOk: boolean;
  contentMediaOk: boolean;
  renderOk: boolean;
  error?: string;
}

export interface StatusNotice {
  kind: "info" | "success" | "warning" | "error";
  text: string;
}
