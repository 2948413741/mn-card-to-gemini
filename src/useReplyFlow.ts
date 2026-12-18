import { useCallback } from "react";
import type { RefObject } from "react";

import type { NativeBridgeClient } from "./bridge";
import { cleanGeminiMarkdown, resolveChildCardTitle } from "./markdown";
import {
  appendCardComment,
  createChildCard,
  fetchCardsByIds,
  getActiveSelection,
  listStudySetCards,
  probeRestCapabilities,
} from "./mnApi";
import { findPromptById, loadLastAskedNoteId, saveLastAskedNoteId } from "./settings";
import type {
  CardItem,
  NativeCapabilityReport,
  PanelMode,
  RestCapabilityReport,
  StatusNotice,
  StudyCardSummary,
  UserPrefs,
} from "./types";

function getErrorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

interface UseReplyFlowParams {
  bridge: NativeBridgeClient;
  targetCard: CardItem | null;
  prefsRef: RefObject<UserPrefs>;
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
  prefsRef,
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
      const cur = prefsRef.current;
      const cleaned = cleanGeminiMarkdown(rawText, cur.tableRenderMode).cleaned;
      if (!cleaned) {
        showNotice("warning", "剪贴板文本为空，请先复制 Gemini 回答");
        void bridge.showHud("剪贴板为空，请先复制回答", 1.3);
        return;
      }
      setBusy(true);
      try {
        let destination: CardItem | null = null;
        if (cur.replyTargetMode === "selected") {
          const sel = await getActiveSelection(bridge, { strictLive: true });
          const liveId = sel.isLive ? (sel.focusedNoteId ?? sel.noteIds[0]) : null;
          if (!liveId) {
            setReplyDraft(cleaned);
            setShowDiag(false);
            switchMode("workspace");
            showNotice("warning", "当前未选中任何卡片，请先在脑图或文档中选中目标卡片");
            void bridge.showHud("请先选中要回贴的卡片", 1.4);
            return;
          }
          const fetched = await fetchCardsByIds([liveId]);
          destination = fetched[0] ?? null;
          if (!destination) {
            setReplyDraft(cleaned);
            showNotice("error", "未能读取当前选中的卡片，请重试");
            return;
          }
        } else {
          destination = targetCard;
          if (!destination) {
            const savedId = loadLastAskedNoteId();
            if (savedId) {
              const restored = await fetchCardsByIds([savedId]);
              if (restored[0]) {
                destination = restored[0];
                setTargetCard(restored[0]);
              }
            }
          }
          if (!destination) {
            const sel = await getActiveSelection(bridge);
            const fallbackId = sel.focusedNoteId ?? sel.noteIds[0];
            if (fallbackId) {
              const fetched = await fetchCardsByIds([fallbackId]);
              if (fetched[0]) {
                destination = fetched[0];
                setTargetCard(fetched[0]);
                saveLastAskedNoteId(fetched[0].noteid);
              }
            }
          }
          if (!destination) {
            setReplyDraft(cleaned);
            setShowDiag(false);
            switchMode("workspace");
            showNotice("warning", "请先点「问 Gemini」或同步一张目标卡片");
            return;
          }
        }

        const parentName = (destination.title || destination.preview || "卡片").slice(0, 14);

        if (cur.replyMode === "child-card") {
          const activePrompt = findPromptById(cur, cur.presetId);
          const childTitle = resolveChildCardTitle({
            mode: cur.childTitleMode,
            customTitle: cur.childCustomTitle,
            presetLabel: activePrompt?.label ?? "",
            cleanedMarkdown: cleaned,
          });
          const outcome = await createChildCard({
            parentNoteId: destination.noteid,
            title: childTitle,
            text: cleaned,
            format: "markdown",
            topicid: destination.topicid,
            bridge,
          });
          if (outcome.ok) {
            setReplyDraft("");
            const shortChild = childTitle.slice(0, 12);
            showNotice("success", `已在「${parentName}」下新建子卡「${shortChild}」（可撤销）`);
            void bridge.showHud(`✅ 已建子卡「${shortChild}」`, 1.5);
          } else {
            setReplyDraft(cleaned);
            setShowDiag(false);
            switchMode("workspace");
            showNotice("error", `新建子卡失败：${outcome.error ?? "未知错误"}`);
          }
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
          setReplyDraft("");
          showNotice("success", `已回贴到「${parentName}」（支持一键撤销）`);
          void bridge.showHud(`✅ 已回贴到「${parentName}」`, 1.5);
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
    [
      bridge,
      prefsRef,
      setBusy,
      setReplyDraft,
      setShowDiag,
      setTargetCard,
      showNotice,
      switchMode,
      targetCard,
    ],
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
