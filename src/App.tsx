import { useCallback, useEffect, useRef, useState } from "react";

import { createBridge } from "./bridge";
import { renderCardsLongImage } from "./canvasEngine";
import { filterCardsForExport } from "./cardParser";
import { DiagnosticsView } from "./components/DiagnosticsView";
import { InstantWorkspace } from "./components/InstantWorkspace";
import { MiniBar } from "./components/MiniBar";
import { formatCardsAsMarkdown } from "./markdown";
import { fetchCardsByIds, getActiveSelection } from "./mnApi";
import { PROMPT_PRESETS } from "./presets";
import {
  buildAfterCopyUrl,
  getDefaultPrefs,
  loadLocalPrefs,
  normalizePrefs,
  saveLocalPrefs,
} from "./settings";
import type {
  AfterCopyAction,
  CardItem,
  NativeAskRequest,
  NativeCapabilityReport,
  PanelMode,
  RestCapabilityReport,
  StatusNotice,
  StudyCardSummary,
  UserPrefs,
} from "./types";
import { useAutoRender } from "./useAutoRender";
import { applyPanelMode, useMnEvents } from "./useMnEvents";
import { useReplyFlow } from "./useReplyFlow";

const bridge = createBridge();

function getErrorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

interface AppProps {
  onRegisterNativeAsk?: (handler: (req: NativeAskRequest) => void) => () => void;
}

export function App({ onRegisterNativeAsk }: AppProps) {
  const initialDark = typeof mn !== "undefined" && mn.theme === "dark";

  const [mode, setMode] = useState<PanelMode>("mini");
  const [showDiag, setShowDiag] = useState<boolean>(false);
  const [queue, setQueue] = useState<CardItem[]>([]);
  const [targetCard, setTargetCard] = useState<CardItem | null>(null);
  const [prefs, setPrefs] = useState<UserPrefs>(() => loadLocalPrefs());
  const [showPromptEditor, setShowPromptEditor] = useState<boolean>(false);
  const [markdownFallback, setMarkdownFallback] = useState<string>("");
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);
  const [studyCards, setStudyCards] = useState<StudyCardSummary[]>([]);
  const [replyDraft, setReplyDraft] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);
  const [notice, setNotice] = useState<StatusNotice | null>(null);
  const [nativeDiag, setNativeDiag] = useState<NativeCapabilityReport | null>(null);
  const [restDiag, setRestDiag] = useState<RestCapabilityReport | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastExcerptIdRef = useRef<string | null>(null);
  const prefsRef = useRef<UserPrefs>(getDefaultPrefs());
  const handledAskSeqRef = useRef<number>(0);

  const {
    renderedImage,
    setRenderedImage,
    renderedKey,
    setRenderedKey,
    currentRenderKey,
    rendering,
  } = useAutoRender(canvasRef, queue, prefs.promptText, prefs.includeCollapsedComments);

  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);

  const updatePrefs = useCallback((patch: Partial<UserPrefs>) => {
    const next = normalizePrefs(patch, prefsRef.current);
    prefsRef.current = next;
    setPrefs(next);
    saveLocalPrefs(next);
    void bridge.savePrefs(next).catch(() => {
      // 忽略原生配置写入异常
    });
  }, []);

  const switchMode = useCallback((nextMode: PanelMode) => {
    setMode(nextMode);
    applyPanelMode(nextMode);
  }, []);

  const showNotice = useCallback((kind: StatusNotice["kind"], text: string) => {
    setNotice({ kind, text });
  }, []);

  const triggerAfterCopyJump = useCallback(async () => {
    const cur = prefsRef.current;
    const targetUrl = buildAfterCopyUrl(cur.afterCopyAction, cur.shortcutName);
    if (!targetUrl) return;
    const res = await bridge.openExternalUrl(targetUrl);
    if (!res.ok) {
      showNotice("warning", `已复制，但跳转失败：${res.error ?? "请手动切换"}`);
    }
  }, [showNotice]);

  const mergeCardsIntoQueue = useCallback((incoming: CardItem[]) => {
    if (incoming.length === 0) return;
    setQueue((prev) => {
      const next = [...prev];
      for (const card of incoming) {
        const idx = next.findIndex((c) => c.noteid === card.noteid);
        if (idx >= 0) next[idx] = card;
        else next.push(card);
      }
      return next;
    });
    const last = incoming[incoming.length - 1];
    if (last) setTargetCard(last);
  }, []);

  const resolveCardsForAction = useCallback(async (): Promise<CardItem[]> => {
    if (queue.length > 0) return queue;
    const sel = await getActiveSelection(bridge);
    const ids =
      sel.noteIds.length > 0
        ? sel.noteIds
        : lastExcerptIdRef.current
          ? [lastExcerptIdRef.current]
          : [];
    if (ids.length === 0) return [];
    const cards = await fetchCardsByIds(ids);
    if (cards[0]) setTargetCard(cards[0]);
    return cards;
  }, [queue]);

  const copyCardsAsImage = useCallback(
    async (cards: CardItem[], reuseCached: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        showNotice("error", "渲染画布未就绪");
        return;
      }
      const cur = prefsRef.current;
      const exportCards = filterCardsForExport(cards, cur.includeCollapsedComments);
      const img =
        reuseCached && renderedImage && renderedKey === currentRenderKey
          ? renderedImage
          : await renderCardsLongImage(canvas, exportCards, cur.promptText);
      setRenderedImage(img);

      const copyRes = await bridge.copyImageToClipboard(img.base64, "image/png");
      if (copyRes.ok) {
        const msg =
          cur.afterCopyAction === "none"
            ? `长图已写入剪贴板（${cards.length} 卡），直接去粘贴`
            : `长图已写入剪贴板（${cards.length} 卡），正在打开 Gemini...`;
        showNotice("success", msg);
        void bridge.showHud(`✅ ${msg}`, 1.2);
        await triggerAfterCopyJump();
      } else {
        setShowDiag(false);
        switchMode("workspace");
        showNotice("warning", `原生写图受限（${copyRes.reason ?? "降级"}），请长按或拖拽下方长图`);
      }
    },
    [
      currentRenderKey, renderedImage, renderedKey,
      setRenderedImage, showNotice, switchMode, triggerAfterCopyJump,
    ],
  );

  const handleOneTapCopyImage = useCallback(async () => {
    setBusy(true);
    try {
      const cards = await resolveCardsForAction();
      if (cards.length === 0) {
        showNotice("warning", "请先在脑图或文档中点一下目标卡片");
        void bridge.showHud("请先点一下要复制的卡片", 1.2);
        return;
      }
      await copyCardsAsImage(cards, queue.length > 0);
    } catch (err) {
      showNotice("error", `复制长图失败：${getErrorText(err)}`);
    } finally {
      setBusy(false);
    }
  }, [copyCardsAsImage, queue.length, resolveCardsForAction, showNotice]);

  const prefsReadyRef = useRef<Promise<void> | null>(null);

  const handleAskGeminiRequest = useCallback(
    async (req: NativeAskRequest) => {
      if (!req.noteId) return;
      if (req.seq > 0 && req.seq <= handledAskSeqRef.current) return;
      if (req.seq > 0) handledAskSeqRef.current = req.seq;
      setBusy(true);
      try {
        if (prefsReadyRef.current) await prefsReadyRef.current;
        const cards = await fetchCardsByIds([req.noteId]);
        if (cards.length === 0) {
          showNotice("warning", "未能读取该卡片内容，请重试");
          void bridge.showHud("未能读取卡片内容", 1.2);
          return;
        }
        if (cards[0]) setTargetCard(cards[0]);
        await copyCardsAsImage(cards, false);
      } catch (err) {
        showNotice("error", `问 Gemini 失败：${getErrorText(err)}`);
      } finally {
        setBusy(false);
      }
    },
    [copyCardsAsImage, showNotice],
  );

  useEffect(() => {
    const unsub = onRegisterNativeAsk?.((req) => {
      void handleAskGeminiRequest(req);
    });
    return () => {
      unsub?.();
    };
  }, [handleAskGeminiRequest, onRegisterNativeAsk]);

  const askHandlerRef = useRef(handleAskGeminiRequest);
  useEffect(() => {
    askHandlerRef.current = handleAskGeminiRequest;
  }, [handleAskGeminiRequest]);

  useEffect(() => {
    let active = true;
    const loadPromise = bridge
      .loadPrefs()
      .then((res) => {
        if (active && res.ok && res.prefs) {
          const merged = normalizePrefs(res.prefs, prefsRef.current);
          prefsRef.current = merged;
          setPrefs(merged);
          saveLocalPrefs(merged);
        }
      })
      .catch(() => {
        // 忽略原生配置读取异常
      });
    prefsReadyRef.current = loadPromise;
    void loadPromise.then(async () => {
      if (!active) return;
      try {
        const pending = await bridge.consumePendingAsk();
        if (active && pending.ok && pending.noteId) {
          void askHandlerRef.current({ noteId: pending.noteId, seq: pending.seq });
        }
      } catch {
        // 忽略首次挂载探测异常
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleOneTapCopyMarkdown = useCallback(async () => {
    setBusy(true);
    try {
      const cards = await resolveCardsForAction();
      if (cards.length === 0) {
        showNotice("warning", "请先在脑图或文档中点一下目标卡片");
        void bridge.showHud("请先点一下要复制的卡片", 1.2);
        return;
      }
      const cur = prefsRef.current;
      const exportCards = filterCardsForExport(cards, cur.includeCollapsedComments);
      const md = formatCardsAsMarkdown(exportCards, cur.promptText);
      const copyRes = await bridge.copyTextToClipboard(md);
      if (copyRes.ok) {
        setMarkdownFallback("");
        const msg =
          cur.afterCopyAction === "none"
            ? `Markdown 已写入剪贴板（${cards.length} 卡）`
            : `Markdown 已写入剪贴板，正在打开 Gemini...`;
        showNotice("success", msg);
        void bridge.showHud(`✅ ${msg}`, 1.2);
        await triggerAfterCopyJump();
      } else {
        setMarkdownFallback(md);
        setShowDiag(false);
        switchMode("workspace");
        showNotice("warning", copyRes.error ?? "剪贴板受限，请在下方手动拷贝");
      }
    } catch (err) {
      showNotice("error", `复制文本失败：${getErrorText(err)}`);
    } finally {
      setBusy(false);
    }
  }, [resolveCardsForAction, showNotice, switchMode, triggerAfterCopyJump]);

  const handleQueueCurrent = useCallback(async () => {
    setBusy(true);
    try {
      const sel = await getActiveSelection(bridge);
      const ids =
        sel.noteIds.length > 0
          ? sel.noteIds
          : lastExcerptIdRef.current
            ? [lastExcerptIdRef.current]
            : [];
      if (ids.length === 0) {
        showNotice("warning", "请先在脑图或文档中点一下卡片");
        void bridge.showHud("请先点一下卡片", 1.2);
        return;
      }
      const cards = await fetchCardsByIds(ids);
      if (cards.length === 0) return;
      mergeCardsIntoQueue(cards);
      const firstName = (cards[0]?.title || cards[0]?.preview || "卡片").slice(0, 12);
      showNotice("success", `已加入拼图队列「${firstName}」`);
      void bridge.showHud(`已加入队列（当前 ${queue.length + cards.length} 卡）`, 1.2);
    } catch (err) {
      showNotice("error", `加入队列失败：${getErrorText(err)}`);
    } finally {
      setBusy(false);
    }
  }, [mergeCardsIntoQueue, queue.length, showNotice]);

  const {
    writeCleanedReply,
    handleOneTapReply,
    handleTogglePicker,
    handleSyncFocusTarget,
    handleRunProbe,
  } = useReplyFlow({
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
  });

  useMnEvents({
    onEnqueueCard: async (noteid) => {
      const cards = await fetchCardsByIds([noteid]);
      mergeCardsIntoQueue(cards);
    },
    onPasteReplyCard: async () => {
      await handleOneTapReply();
    },
    onExcerptCreated: (noteid) => {
      lastExcerptIdRef.current = noteid;
      if (prefsRef.current.autoExcerpt) {
        void fetchCardsByIds([noteid]).then(mergeCardsIntoQueue);
      }
    },
    onRefreshQueuedCards: mergeCardsIntoQueue,
    getQueuedNoteIds: () => queue.map((c) => c.noteid),
  });

  const handleChangeAfterCopyAction = (next: AfterCopyAction) => {
    updatePrefs({ afterCopyAction: next });
  };

  const handleChangeShortcutName = (name: string) => {
    updatePrefs({ shortcutName: name });
  };

  const handleSelectPreset = (id: string) => {
    const found = PROMPT_PRESETS.find((p) => p.id === id);
    updatePrefs({
      presetId: id,
      promptText: found ? found.text : prefsRef.current.promptText,
    });
  };

  const handleChangePrompt = (val: string) => {
    updatePrefs({ promptText: val });
  };

  const handleAddStudyCard = async (noteid: string) => {
    setBusy(true);
    try {
      const cards = await fetchCardsByIds([noteid]);
      mergeCardsIntoQueue(cards);
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveCard = (noteid: string) => {
    setQueue((prev) => prev.filter((c) => c.noteid !== noteid));
    setTargetCard((prev) => (prev?.noteid === noteid ? null : prev));
  };

  const handleClearQueue = () => {
    setQueue([]);
    setRenderedImage(null);
    setRenderedKey("");
    setMarkdownFallback("");
    showNotice("info", "已清空队列");
  };

  const shellClass = [
    "app-shell",
    mode === "mini" ? "mode-mini" : "mode-workspace",
    initialDark ? "theme-dark" : "theme-light",
  ].join(" ");

  return (
    <main className={shellClass}>
      <canvas ref={canvasRef} className="sr-canvas" aria-hidden="true" />
      {mode === "mini" ? (
        <MiniBar
          queueCount={queue.length}
          busy={busy}
          notice={notice}
          onOneTapCopyImage={() => void handleOneTapCopyImage()}
          onOneTapCopyMarkdown={() => void handleOneTapCopyMarkdown()}
          onQueueCurrent={() => void handleQueueCurrent()}
          onOneTapReply={() => void handleOneTapReply()}
          onExpandWorkspace={() => switchMode("workspace")}
        />
      ) : showDiag ? (
        <div className="workspace-shell">
          <header className="ws-header">
            <h1 className="ws-title">原生剪贴板诊断 · v0.6.4</h1>
            <button
              type="button"
              className="btn btn-xs btn-secondary"
              onClick={() => setShowDiag(false)}
            >
              返回工作区
            </button>
          </header>
          <DiagnosticsView
            nativeDiag={nativeDiag}
            restDiag={restDiag}
            busy={busy}
            onRunProbe={() => void handleRunProbe()}
          />
        </div>
      ) : (
        <InstantWorkspace
          queue={queue}
          targetCard={targetCard}
          presetId={prefs.presetId}
          promptText={prefs.promptText}
          showPromptEditor={showPromptEditor}
          renderedImage={renderedImage}
          rendering={rendering}
          markdownFallback={markdownFallback}
          autoExcerpt={prefs.autoExcerpt}
          includeCollapsedComments={prefs.includeCollapsedComments}
          afterCopyAction={prefs.afterCopyAction}
          shortcutName={prefs.shortcutName}
          pickerOpen={pickerOpen}
          studyCards={studyCards}
          replyDraft={replyDraft}
          autoWriteOnPaste={prefs.autoWriteOnPaste}
          busy={busy}
          notice={notice}
          onToggleAutoExcerpt={() =>
            updatePrefs({ autoExcerpt: !prefsRef.current.autoExcerpt })
          }
          onChangeIncludeCollapsedComments={(include) =>
            updatePrefs({ includeCollapsedComments: include })
          }
          onChangeAfterCopyAction={handleChangeAfterCopyAction}
          onChangeShortcutName={handleChangeShortcutName}
          onTestAfterCopyJump={() => void triggerAfterCopyJump()}
          onOpenDiagnostics={() => {
            setShowDiag(true);
            void handleRunProbe();
          }}
          onCollapseMini={() => switchMode("mini")}
          onCaptureCurrent={() => void handleQueueCurrent()}
          onCopyLongImage={() => void handleOneTapCopyImage()}
          onCopyMarkdown={() => void handleOneTapCopyMarkdown()}
          onSelectPreset={handleSelectPreset}
          onTogglePromptEditor={() => setShowPromptEditor((v) => !v)}
          onChangePrompt={handleChangePrompt}
          onTogglePicker={() => void handleTogglePicker()}
          onAddStudyCard={(id) => void handleAddStudyCard(id)}
          onSelectTarget={setTargetCard}
          onRemoveCard={handleRemoveCard}
          onClearQueue={handleClearQueue}
          onCloseMarkdownFallback={() => setMarkdownFallback("")}
          onSyncFocusTarget={() => void handleSyncFocusTarget()}
          onToggleAutoWrite={() =>
            updatePrefs({ autoWriteOnPaste: !prefsRef.current.autoWriteOnPaste })
          }
          onPasteReplyText={(txt) => void writeCleanedReply(txt)}
          onChangeDraft={setReplyDraft}
          onReadClipboardAndWrite={() => void handleOneTapReply()}
          onSubmitDraft={() => void writeCleanedReply(replyDraft)}
        />
      )}
    </main>
  );
}
