import type { NativeBridgeClient } from "./bridge";
import { parseBatchGetItem } from "./cardParser";
import type {
  BatchGetResponse,
  CapabilitiesResponse,
  CommentPostResponse,
  ContextPayload,
  StudyTreeResponse,
  UiStatePayload,
} from "./mnApiTypes";
import type {
  CardItem,
  RestCapabilityReport,
  StudyCardSummary,
  WriteFormat,
} from "./types";

function extractNoteId(entry: unknown): string | null {
  if (typeof entry === "string" && entry.trim()) {
    return entry.trim();
  }
  if (entry && typeof entry === "object") {
    const obj = entry as Record<string, unknown>;
    const candidate = obj.noteid ?? obj.noteId ?? obj.id;
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }
  return null;
}

export interface ActiveSelectionResult {
  topicid: string | null;
  noteIds: string[];
  focusedNoteId: string | null;
  isLive: boolean;
}

export async function getActiveSelection(
  bridge?: NativeBridgeClient,
  options?: { strictLive?: boolean },
): Promise<ActiveSelectionResult> {
  const strictLive = Boolean(options?.strictLive);
  const ids: string[] = [];
  const seen = new Set<string>();
  const add = (val: unknown) => {
    const id = extractNoteId(val);
    if (id && !seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  };

  let topicid: string | null = null;
  let focusedNoteId: string | null = null;
  let isLive = false;

  if (bridge && __MN_NATIVE_BRIDGE__) {
    try {
      const nativeSel = await bridge.getNativeSelection();
      if (nativeSel.ok) {
        if (nativeSel.topicid) topicid = nativeSel.topicid;
        const acceptNative = !strictLive || nativeSel.isLive !== false;
        if (acceptNative && nativeSel.noteIds.length > 0) {
          isLive = nativeSel.isLive !== false;
          nativeSel.noteIds.forEach(add);
          if (nativeSel.focusedNoteId) {
            focusedNoteId = nativeSel.focusedNoteId;
            add(nativeSel.focusedNoteId);
          }
        }
      }
    } catch {
      // 原生读取失败时退回 REST 接口
    }
  }

  const [ui, ctx] = await Promise.all([
    mn.api<UiStatePayload>("/ui-state"),
    mn.api<ContextPayload>("/context"),
  ]);

  if (!topicid) {
    const state = ui.error ? undefined : ui.state;
    topicid =
      (typeof state?.topicid === "string" && state.topicid) ||
      (!ctx.error && ctx.studySet?.topicid ? ctx.studySet.topicid : null);
  }

  if (ids.length === 0) {
    const state = ui.error ? undefined : ui.state;
    if (Array.isArray(state?.mapsellst)) state.mapsellst.forEach(add);
    if (!ctx.error && Array.isArray(ctx.selectedNotes)) ctx.selectedNotes.forEach(add);
    if (!strictLive || ids.length === 0) {
      const restFocus =
        extractNoteId(state?.focusnoteid) ??
        (!ctx.error ? extractNoteId(ctx.focusedNote) : null);
      if (restFocus) {
        add(restFocus);
        focusedNoteId = focusedNoteId ?? restFocus;
      }
    }
    if (ids.length > 0) isLive = true;
  }

  return {
    topicid,
    noteIds: ids,
    focusedNoteId: focusedNoteId ?? ids[0] ?? null,
    isLive,
  };
}

export async function fetchCardsByIds(noteIds: string[]): Promise<CardItem[]> {
  if (noteIds.length === 0) return [];
  const res = await mn.api<BatchGetResponse>("/notes/batch-get", {
    method: "POST",
    body: { noteIds, comments: true },
  });
  if (res.error) {
    throw new Error(`${res.error.code}：${res.error.message}`);
  }
  const cards: CardItem[] = [];
  for (const item of res.items ?? []) {
    const parsed = parseBatchGetItem(item);
    if (parsed) cards.push(parsed);
  }
  return cards;
}

export async function listStudySetCards(topicid: string): Promise<StudyCardSummary[]> {
  const tree = await mn.api<StudyTreeResponse>(
    `/study-sets/${encodeURIComponent(topicid)}/tree?sort=document`,
  );
  if (tree.error) {
    throw new Error(`${tree.error.code}：${tree.error.message}`);
  }
  return (tree.nodes ?? []).flatMap((node) => {
    if (typeof node.noteid !== "string" || !node.noteid) return [];
    return [
      {
        noteid: node.noteid,
        title: (node.title ?? "").trim() || "无标题卡片",
        docPage: node.docPage ?? null,
      },
    ];
  });
}

export interface AppendCommentOutcome {
  ok: boolean;
  via: "rest" | "native";
  error?: string;
}

export async function appendCardComment(params: {
  noteid: string;
  text: string;
  format: WriteFormat;
  useGeminiField: boolean;
  topicid?: string;
  bridge?: NativeBridgeClient;
}): Promise<AppendCommentOutcome> {
  const body: Record<string, unknown> = {
    text: params.text,
    format: params.format,
    confirm: true,
  };
  if (params.useGeminiField) {
    body.field = "Gemini";
    body.fieldLabel = true;
  }

  const res = await mn.api<CommentPostResponse>(
    `/notes/${encodeURIComponent(params.noteid)}/comments`,
    { method: "POST", body },
  );

  if (!res.error) {
    return { ok: true, via: "rest" };
  }

  if (params.bridge && __MN_NATIVE_BRIDGE__) {
    try {
      const nativePayload: {
        noteid: string;
        text: string;
        format: WriteFormat;
        topicid?: string;
      } = {
        noteid: params.noteid,
        text: params.text,
        format: params.format,
      };
      if (params.topicid !== undefined) {
        nativePayload.topicid = params.topicid;
      }
      const nativeRes = await params.bridge.appendCommentNative(nativePayload);
      if (nativeRes.ok) {
        return { ok: true, via: "native" };
      }
      return {
        ok: false,
        via: "native",
        error: nativeRes.error ?? `${res.error.code}：${res.error.message}`,
      };
    } catch (err) {
      return {
        ok: false,
        via: "native",
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  return {
    ok: false,
    via: "rest",
    error: `${res.error.code}：${res.error.message}`,
  };
}

export interface CreateChildCardOutcome {
  ok: boolean;
  childNoteId?: string;
  error?: string;
}

export async function createChildCard(params: {
  parentNoteId: string;
  title: string;
  text: string;
  format: WriteFormat;
  topicid?: string;
  bridge?: NativeBridgeClient;
}): Promise<CreateChildCardOutcome> {
  if (!params.bridge || !__MN_NATIVE_BRIDGE__) {
    return { ok: false, error: "当前环境不支持原生新建子卡片" };
  }
  try {
    const payload: {
      parentNoteId: string;
      title: string;
      text: string;
      format: WriteFormat;
      topicid?: string;
    } = {
      parentNoteId: params.parentNoteId,
      title: params.title,
      text: params.text,
      format: params.format,
    };
    if (params.topicid !== undefined) {
      payload.topicid = params.topicid;
    }
    const res = await params.bridge.createChildNoteNative(payload);
    if (res.ok) {
      return res.noteid !== undefined
        ? { ok: true, childNoteId: res.noteid }
        : { ok: true };
    }
    return { ok: false, error: res.error ?? "新建子卡片失败" };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function probeRestCapabilities(): Promise<RestCapabilityReport> {
  const res = await mn.api<CapabilitiesResponse>("/capabilities");
  if (res.error) {
    return {
      ok: false,
      bridgeApiVersion: "unknown",
      uiStateOk: false,
      batchGetOk: false,
      addCommentOk: false,
      contentMediaOk: false,
      renderOk: false,
      error: `${res.error.code}：${res.error.message}`,
    };
  }

  const routeStrings = (res.routes ?? []).map((r) =>
    typeof r === "string" ? r : `${r.method ?? ""} ${r.path ?? ""}`,
  );
  const hasRoute = (needle: string) =>
    routeStrings.length === 0 || routeStrings.some((s) => s.includes(needle));

  return {
    ok: true,
    bridgeApiVersion: res.bridgeApiVersion ?? "unknown",
    uiStateOk: hasRoute("/ui-state"),
    batchGetOk: hasRoute("/notes/batch-get"),
    addCommentOk: hasRoute("/comments"),
    contentMediaOk: hasRoute("/content/"),
    renderOk: hasRoute("/render"),
  };
}
