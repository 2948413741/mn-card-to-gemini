import type {
  ClipboardReadResult,
  ClipboardWriteResult,
  NativeCapabilityReport,
  NativeCommentResult,
  NativePrefsResult,
  NativeSelectionResult,
  OpenUrlResult,
  PendingAskResult,
  UserPrefs,
  WriteFormat,
} from "./types";

export interface NativeBridgeClient {
  copyTextToClipboard(text: string): Promise<ClipboardWriteResult>;
  copyImageToClipboard(
    base64: string,
    mimeType?: "image/png" | "image/jpeg",
  ): Promise<ClipboardWriteResult>;
  readClipboard(): Promise<ClipboardReadResult>;
  getNativeSelection(): Promise<NativeSelectionResult>;
  appendCommentNative(params: {
    noteid: string;
    text: string;
    format: WriteFormat;
    topicid?: string;
  }): Promise<NativeCommentResult>;
  createChildNoteNative(params: {
    parentNoteId: string;
    title: string;
    text: string;
    format: WriteFormat;
    topicid?: string;
  }): Promise<NativeCommentResult>;
  openExternalUrl(url: string): Promise<OpenUrlResult>;
  loadPrefs(): Promise<NativePrefsResult>;
  savePrefs(prefs: UserPrefs): Promise<{ ok: boolean }>;
  consumePendingAsk(): Promise<PendingAskResult>;
  dockToLogo(): Promise<{ ok: boolean }>;
  finishQuickAsk(url: string | null): Promise<OpenUrlResult>;
  promotePanelVisible(): Promise<{ ok: boolean }>;
  probeCapabilities(): Promise<NativeCapabilityReport>;
  showHud(text: string, duration?: number): Promise<{ ok: boolean }>;
}

export function createBridge(): NativeBridgeClient {
  return {
    copyTextToClipboard(text) {
      return mn.call<ClipboardWriteResult>("copyTextToClipboard", { text });
    },
    copyImageToClipboard(base64, mimeType = "image/png") {
      return mn.call<ClipboardWriteResult>("copyImageToClipboard", {
        base64,
        mimeType,
      });
    },
    readClipboard() {
      return mn.call<ClipboardReadResult>("readClipboard");
    },
    getNativeSelection() {
      return mn.call<NativeSelectionResult>("getNativeSelection");
    },
    appendCommentNative(params) {
      return mn.call<NativeCommentResult>("appendCommentNative", params);
    },
    createChildNoteNative(params) {
      return mn.call<NativeCommentResult>("createChildNoteNative", params);
    },
    openExternalUrl(url) {
      return mn.call<OpenUrlResult>("openExternalUrl", { url });
    },
    loadPrefs() {
      return mn.call<NativePrefsResult>("loadPrefs");
    },
    savePrefs(prefs) {
      return mn.call<{ ok: boolean }>("savePrefs", { prefs });
    },
    consumePendingAsk() {
      return mn.call<PendingAskResult>("consumePendingAsk");
    },
    dockToLogo() {
      return mn.call<{ ok: boolean }>("dockToLogo");
    },
    finishQuickAsk(url) {
      return mn.call<OpenUrlResult>("finishQuickAsk", { url });
    },
    promotePanelVisible() {
      return mn.call<{ ok: boolean }>("promotePanelVisible");
    },
    probeCapabilities() {
      return mn.call<NativeCapabilityReport>("probeCapabilities");
    },
    showHud(text, duration = 1.4) {
      return mn.call<{ ok: boolean }>("showHud", { text, duration });
    },
  };
}
