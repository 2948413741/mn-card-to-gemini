import { GEMINI_WEB_URL } from "../presets";
import type {
  CardItem,
  RenderedLongImage,
  StatusNotice,
  StudyCardSummary,
  UserPrefs,
} from "../types";
import { PromptManager } from "./PromptManager";
import { QuickReplyBar } from "./QuickReplyBar";
import { ReplySettingsSection } from "./ReplySettingsSection";

interface InstantWorkspaceProps {
  queue: CardItem[];
  targetCard: CardItem | null;
  prefs: UserPrefs;
  renderedImage: RenderedLongImage | null;
  rendering: boolean;
  markdownFallback: string;
  pickerOpen: boolean;
  studyCards: StudyCardSummary[];
  replyDraft: string;
  busy: boolean;
  notice: StatusNotice | null;
  onUpdatePrefs: (patch: Partial<UserPrefs>) => void;
  onNotify: (kind: "info" | "success" | "warning", text: string) => void;
  onTestAfterCopyJump: () => void;
  onOpenDiagnostics: () => void;
  onCollapseMini: () => void;
  onDockToLogo: () => void;
  onCaptureCurrent: () => void;
  onCopyLongImage: () => void;
  onCopyMarkdown: () => void;
  onTogglePicker: () => void;
  onAddStudyCard: (noteid: string) => void;
  onSelectTarget: (card: CardItem) => void;
  onRemoveCard: (noteid: string) => void;
  onClearQueue: () => void;
  onCloseMarkdownFallback: () => void;
  onSyncFocusTarget: () => void;
  onPasteReplyText: (text: string) => void;
  onChangeDraft: (text: string) => void;
  onReadClipboardAndWrite: () => void;
  onSubmitDraft: () => void;
}

export function InstantWorkspace({
  queue,
  targetCard,
  prefs,
  renderedImage,
  rendering,
  markdownFallback,
  pickerOpen,
  studyCards,
  replyDraft,
  busy,
  notice,
  onUpdatePrefs,
  onNotify,
  onTestAfterCopyJump,
  onOpenDiagnostics,
  onCollapseMini,
  onDockToLogo,
  onCaptureCurrent,
  onCopyLongImage,
  onCopyMarkdown,
  onTogglePicker,
  onAddStudyCard,
  onSelectTarget,
  onRemoveCard,
  onClearQueue,
  onCloseMarkdownFallback,
  onSyncFocusTarget,
  onPasteReplyText,
  onChangeDraft,
  onReadClipboardAndWrite,
  onSubmitDraft,
}: InstantWorkspaceProps) {
  const queuedIds = new Set(queue.map((c) => c.noteid));

  return (
    <div className="workspace-shell">
      <header className="ws-header">
        <div className="ws-title-group">
          <h1 className="ws-title">CardToGemini</h1>
          <span className="ws-count">v0.6.10</span>
        </div>
        <div className="inline-actions">
          <button
            type="button"
            className={prefs.autoExcerpt ? "chip chip-xs chip-active" : "chip chip-xs"}
            onClick={() => onUpdatePrefs({ autoExcerpt: !prefs.autoExcerpt })}
            title="开启后，文档新摘录会自动拼入队列"
          >
            {prefs.autoExcerpt ? "连摘中" : "连摘"}
          </button>
          <button
            type="button"
            className="btn btn-xs btn-ghost"
            onClick={onOpenDiagnostics}
          >
            诊断
          </button>
          <button
            type="button"
            className="btn btn-xs btn-ghost"
            onClick={onCollapseMini}
          >
            迷你
          </button>
          <button
            type="button"
            className="btn btn-xs btn-ghost"
            onClick={onDockToLogo}
            title="收起为单 Logo 悬浮球"
          >
            悬浮球
          </button>
        </div>
      </header>

      <div className="action-strip">
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || rendering}
          onClick={onCopyLongImage}
        >
          {queue.length > 0 ? `复制图(${queue.length})` : "复制当前图"}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={busy}
          onClick={onCopyMarkdown}
        >
          {queue.length > 0 ? `复制文(${queue.length})` : "复制当前文"}
        </button>
        <button
          type="button"
          className="btn btn-pill"
          disabled={busy}
          onClick={onCaptureCurrent}
        >
          + 拼入队列
        </button>
        <a className="btn btn-gemini" href={GEMINI_WEB_URL}>
          Gemini ↗
        </a>
      </div>

      <ReplySettingsSection
        prefs={prefs}
        onUpdatePrefs={onUpdatePrefs}
        onTestAfterCopyJump={onTestAfterCopyJump}
      />

      <PromptManager
        prefs={prefs}
        onUpdatePrefs={onUpdatePrefs}
        onNotify={onNotify}
      />

      {notice ? (
        <p className={`notice notice-${notice.kind}`} role="status">
          {notice.text}
        </p>
      ) : null}

      <section className="hero-stage" aria-label="卡片队列与长图预览">
        <div className="stage-bar">
          <div className="queue-chips">
            {queue.length === 0 ? (
              <span className="meta-text">点卡片后按「复制图/文」即写剪贴板并自动跳转</span>
            ) : (
              queue.map((card, idx) => {
                const isTarget = card.noteid === targetCard?.noteid;
                const shortTitle = (card.title || card.preview || "卡片").slice(0, 8);
                return (
                  <span
                    key={card.noteid}
                    className={isTarget ? "card-pill card-pill-active" : "card-pill"}
                  >
                    <button
                      type="button"
                      className="card-pill-label"
                      onClick={() => onSelectTarget(card)}
                    >
                      #{idx + 1} {shortTitle}
                    </button>
                    <button
                      type="button"
                      className="card-pill-del"
                      onClick={() => onRemoveCard(card.noteid)}
                      aria-label="移除卡片"
                    >
                      ×
                    </button>
                  </span>
                );
              })
            )}
          </div>
          <div className="inline-actions">
            <button
              type="button"
              className="btn btn-xs btn-ghost"
              disabled={busy}
              onClick={onTogglePicker}
            >
              {pickerOpen ? "关选卡" : "选卡"}
            </button>
            {queue.length > 0 ? (
              <button
                type="button"
                className="btn btn-xs btn-ghost"
                onClick={onClearQueue}
              >
                清空
              </button>
            ) : null}
          </div>
        </div>

        {pickerOpen ? (
          <ul className="picker-list">
            {studyCards.slice(0, 50).map((card) => {
              const alreadyIn = queuedIds.has(card.noteid);
              return (
                <li key={card.noteid} className="picker-row">
                  <span className="picker-title">{card.title}</span>
                  <button
                    type="button"
                    className="btn btn-xs btn-secondary"
                    disabled={busy || alreadyIn}
                    onClick={() => onAddStudyCard(card.noteid)}
                  >
                    {alreadyIn ? "已拼入" : "+ 拼入"}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}

        {markdownFallback ? (
          <div className="stack-xs">
            <div className="section-head">
              <span className="meta-text">手动拷贝 Markdown</span>
              <button
                type="button"
                className="btn btn-xs btn-ghost"
                onClick={onCloseMarkdownFallback}
              >
                关闭
              </button>
            </div>
            <textarea
              className="text-input"
              rows={4}
              readOnly
              value={markdownFallback}
              onFocus={(e) => e.currentTarget.select()}
            />
          </div>
        ) : null}

        {renderedImage ? (
          <div className="preview-frame">
            <img
              src={renderedImage.dataUrl}
              alt="长图预览（已写入剪贴板，同时支持长按拖放）"
              className="preview-img"
            />
            <span className="drag-hint">
              {rendering
                ? "正在更新长图..."
                : `已生成（${renderedImage.cardCount} 卡 · ${renderedImage.width}×${renderedImage.height}）`}
            </span>
          </div>
        ) : (
          <div className="empty-stage">
            <p className="empty-hint">
              点一下任意卡片 → 点卡片旁的 <strong>「问 Gemini」</strong>（或上方{" "}
              <strong>「复制当前图」</strong>）→ 自动写入无 OCR 长图到剪贴板并跳转 Gemini。
            </p>
          </div>
        )}
      </section>

      <QuickReplyBar
        targetCard={targetCard}
        draft={replyDraft}
        autoWriteOnPaste={prefs.autoWriteOnPaste}
        replyMode={prefs.replyMode}
        replyTargetMode={prefs.replyTargetMode}
        busy={busy}
        onSyncFocusTarget={onSyncFocusTarget}
        onToggleAutoWrite={() =>
          onUpdatePrefs({ autoWriteOnPaste: !prefs.autoWriteOnPaste })
        }
        onToggleReplyMode={() =>
          onUpdatePrefs({
            replyMode: prefs.replyMode === "child-card" ? "comment" : "child-card",
          })
        }
        onPasteReplyText={onPasteReplyText}
        onChangeDraft={onChangeDraft}
        onReadClipboardAndWrite={onReadClipboardAndWrite}
        onSubmitDraft={onSubmitDraft}
      />
    </div>
  );
}
