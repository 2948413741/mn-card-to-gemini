import { useCallback } from "react";

import type { NativeBridgeClient } from "./bridge";
import { cleanGeminiMarkdown } from "./markdown";
import {
  appendCardComment,
  fetchCardsByIds,
  getActiveSelection,
  listStudySetCards,
  probeRestCapabilities,
} from "./mnApi";
import type {
  CardItem,
  NativeCapabilityReport,
  PanelMode,
  RestCapabilityReport,
  StatusNotice,
  StudyCardSummary,
} from "./types";

function getErrorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

interface UseReplyFlowParams {
  bridge: NativeBridgeClient;
  targetCard: CardItem | null;
  pickerOpen: boolean;
  setBusy: (val: boolean) => void;
  setTargetCard: (card: CardItem | null) => void;
  setReplyDraft: (val: string) => void;
  setShowDiag: (val: boolean) => void;
  setPickerOpen: (val: boolean) => void;
  setStudyCards: (cards: StudyCardSummary[]) => void;
  setNativeDiag: (diag: NativeCapabilityReport | null) => void;
  setRestDiag: (diag: RestCapabilityReport | null) => void;
  switchMode: (mode: PanelMode) => void;
  showNotice: (kind: StatusNotice["kind"], text: string) => void;
}

export function useReplyFlow({
  bridge,
  targetCard,
  pickerOpen,
  setBusy,
  setTargetCard,
  setReplyDraft,
  setShowDiag,
  setPickerOpen,
  setStudyCards,
  setNativeDiag,
  setRestDiag,
  switchMode,
  showNotice,
}: UseReplyFlowParams) {
  const writeCleanedReply = useCallback(
    async (rawText: string) => {
      const cleaned = cleanGeminiMarkdown(rawText).cleaned;
      if (!cleaned) {
        showNotice("warning", "剪贴板文本为空，请先复制 Gemini 回答");
        void bridge.showHud("剪贴板为空，请先复制回答", 1.3);
        return;
      }
      setBusy(true);
      try {
        let destination = targetCard;
        const sel = await getActiveSelection(bridge);
        const liveFocusId = sel.focusedNoteId ?? sel.noteIds[0];
        if (liveFocusId && liveFocusId !== destination?.noteid) {
          const fetched = await fetchCardsByIds([liveFocusId]);
          if (fetched[0]) {
            destination = fetched[0];
            setTargetCard(fetched[0]);
          }
        }
        if (!destination) {
          setReplyDraft(cleaned);
          setShowDiag(false);
          switchMode("workspace");
          showNotice("warning", "请先点一下要回贴的目标卡片");
          return;
        }

        const outcome = await appendCardComment({
          noteid: destination.noteid,
          text: cleaned,
          format: "markdown",
          useGeminiField: true,
          topicid: destination.topicid,
          bridge,
        });
        if (outcome.ok) {
          const name = (destination.title || destination.preview || "卡片").slice(0, 14);
          setReplyDraft("");
          showNotice("success", `已回贴到「${name}」（支持一键撤销）`);
          void bridge.showHud(`✅ 已回贴到「${name}」`, 1.5);
        } else {
          setReplyDraft(cleaned);
          setShowDiag(false);
          switchMode("workspace");
          showNotice("error", `回贴失败：${outcome.error ?? "未知错误"}`);
        }
      } catch (err) {
        setReplyDraft(cleaned);
        showNotice("error", `回贴异常：${getErrorText(err)}`);
      } finally {
        setBusy(false);
      }
    },
    [bridge, setBusy, setReplyDraft, setShowDiag, setTargetCard, showNotice, switchMode, targetCard],
  );

  const handleOneTapReply = useCallback(async () => {
    setBusy(true);
    try {
      const clip = await bridge.readClipboard();
      if (!clip.ok || !clip.hasText) {
        setShowDiag(false);
        switchMode("workspace");
        showNotice("warning", clip.error ?? "剪贴板中没有文本，请先复制 Gemini 回答");
        void bridge.showHud("剪贴板无文本，请先复制回答", 1.3);
        return;
      }
      await writeCleanedReply(clip.text);
    } catch (err) {
      showNotice("error", `读取剪贴板失败：${getErrorText(err)}`);
    } finally {
      setBusy(false);
    }
  }, [bridge, setBusy, setShowDiag, showNotice, switchMode, writeCleanedReply]);

  const handleTogglePicker = useCallback(async () => {
    if (pickerOpen) {
      setPickerOpen(false);
      return;
    }
    setBusy(true);
    try {
      const sel = await getActiveSelection(bridge);
      if (!sel.topicid) {
        showNotice("warning", "当前未打开学习集");
        return;
      }
      setStudyCards(await listStudySetCards(sel.topicid));
      setPickerOpen(true);
    } catch (err) {
      showNotice("error", `读取学习集失败：${getErrorText(err)}`);
    } finally {
      setBusy(false);
    }
  }, [bridge, pickerOpen, setBusy, setPickerOpen, setStudyCards, showNotice]);

  const handleSyncFocusTarget = useCallback(async () => {
    setBusy(true);
    try {
      const sel = await getActiveSelection(bridge);
      const id = sel.focusedNoteId ?? sel.noteIds[0];
      if (!id) {
        showNotice("warning", "未检测到选中卡片");
        return;
      }
      const cards = await fetchCardsByIds([id]);
      if (cards[0]) {
        setTargetCard(cards[0]);
        showNotice(
          "info",
          `目标卡片：「${(cards[0].title || cards[0].preview || "卡片").slice(0, 14)}」`,
        );
      }
    } catch (err) {
      showNotice("error", `同步焦点卡失败：${getErrorText(err)}`);
    } finally {
      setBusy(false);
    }
  }, [bridge, setBusy, setTargetCard, showNotice]);

  const handleRunProbe = useCallback(async () => {
    setBusy(true);
    try {
      const [nDiag, rDiag] = await Promise.all([
        bridge.probeCapabilities(),
        probeRestCapabilities(),
      ]);
      setNativeDiag(nDiag);
      setRestDiag(rDiag);
      showNotice("info", "原生剪贴板与 API 自检已完成");
    } catch (err) {
      showNotice("error", `自检失败：${getErrorText(err)}`);
    } finally {
      setBusy(false);
    }
  }, [bridge, setBusy, setNativeDiag, setRestDiag, showNotice]);

  return {
    writeCleanedReply,
    handleOneTapReply,
    handleTogglePicker,
    handleSyncFocusTarget,
    handleRunProbe,
  };
}
