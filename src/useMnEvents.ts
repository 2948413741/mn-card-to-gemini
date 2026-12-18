import { useEffect, useRef } from "react";

import { fetchCardsByIds } from "./mnApi";
import { clampMiniWidth, DEFAULT_MINI_WIDTH } from "./settings";
import type { CardItem, PanelMode } from "./types";

export interface MiniPanelLayout {
  width: number;
  showPrompt: boolean;
  hasNotice: boolean;
}

export const WORKSPACE_SIZE = { width: 400, height: 580 };

export function computeMiniSize(layout?: Partial<MiniPanelLayout>): {
  width: number;
  height: number;
} {
  const width = clampMiniWidth(layout?.width ?? DEFAULT_MINI_WIDTH);
  const showPrompt = layout?.showPrompt ?? true;
  const hasNotice = layout?.hasNotice ?? false;
  // mini 模式顶部无 36px 拖拽空白：单行 54px，带指令条 86px，临时提示 +26px
  const height = 54 + (showPrompt ? 32 : 0) + (hasNotice ? 26 : 0);
  return { width, height };
}

interface UseMnEventsParams {
  onEnqueueCard: (noteid: string) => Promise<void>;
  onPasteReplyCard: (noteid: string) => Promise<void>;
  onExcerptCreated: (noteid: string) => void;
  onRefreshQueuedCards: (updated: CardItem[]) => void;
  getQueuedNoteIds: () => string[];
}

export function applyPanelMode(
  mode: PanelMode,
  miniLayout?: Partial<MiniPanelLayout>,
): void {
  if (typeof mn === "undefined") return;
  mn.mode(mode);
  const dim = mode === "mini" ? computeMiniSize(miniLayout) : WORKSPACE_SIZE;
  mn.size(dim.width, dim.height);
}

export function useMnEvents(params: UseMnEventsParams): void {
  const handlersRef = useRef(params);

  useEffect(() => {
    handlersRef.current = params;
  }, [params]);

  useEffect(() => {
    if (typeof mn === "undefined") return;

    mn.on("cardCommand", (raw) => {
      mn.log("[CardToGemini] cardCommand:", raw);
      const payload = raw as {
        id?: string;
        commandId?: string;
        noteID?: string;
        noteid?: string;
      };
      const cmdId = payload?.id ?? payload?.commandId ?? "";
      const noteId = payload?.noteID ?? payload?.noteid ?? "";
      if (!noteId) return;

      if (cmdId === "enqueue") {
        void handlersRef.current.onEnqueueCard(noteId);
      } else if (cmdId === "paste_reply") {
        void handlersRef.current.onPasteReplyCard(noteId);
      }
    });

    mn.on("excerpt", (raw) => {
      const payload = raw as { noteid?: string; noteID?: string };
      const noteId = payload?.noteid ?? payload?.noteID ?? "";
      if (noteId) {
        handlersRef.current.onExcerptCreated(noteId);
      }
    });

    mn.on("comments", (raw) => {
      const payload = raw as { noteid?: string; noteids?: string[] };
      const changed = [
        ...(payload?.noteid ? [payload.noteid] : []),
        ...(Array.isArray(payload?.noteids) ? payload.noteids : []),
      ];
      if (changed.length === 0) return;
      const queuedIds = handlersRef.current.getQueuedNoteIds();
      const hits = queuedIds.filter((id) => changed.includes(id));
      if (hits.length > 0) {
        void fetchCardsByIds(hits).then((updated) => {
          if (updated.length > 0) {
            handlersRef.current.onRefreshQueuedCards(updated);
          }
        });
      }
    });
  }, []);
}
