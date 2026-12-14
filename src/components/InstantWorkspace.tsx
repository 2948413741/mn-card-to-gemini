import { GEMINI_WEB_URL, PROMPT_PRESETS } from "../presets";
import type {
  AfterCopyAction,
  CardItem,
  RenderedLongImage,
  StatusNotice,
  StudyCardSummary,
} from "../types";
import { QuickReplyBar } from "./QuickReplyBar";

interface InstantWorkspaceProps {
  queue: CardItem[];
  targetCard: CardItem | null;
  presetId: string;
  promptText: string;
  showPromptEditor: boolean;
  renderedImage: RenderedLongImage | null;
  rendering: boolean;
  markdownFallback: string;
  autoExcerpt: boolean;
  includeCollapsedComments: boolean;
  afterCopyAction: AfterCopyAction;
  shortcutName: string;
  pickerOpen: boolean;
  studyCards: StudyCardSummary[];
  replyDraft: string;
  autoWriteOnPaste: boolean;
  busy: boolean;
  notice: StatusNotice | null;
  onToggleAutoExcerpt: () => void;
  onChangeIncludeCollapsedComments: (include: boolean) => void;
  onChangeAfterCopyAction: (action: AfterCopyAction) => void;
  onChangeShortcutName: (name: string) => void;
  onTestAfterCopyJump: () => void;
  onOpenDiagnostics: () => void;
  onCollapseMini: () => void;
  onCaptureCurrent: () => void;
  onCopyLongImage: () => void;
  onCopyMarkdown: () => void;
  onSelectPreset: (id: string) => void;
  onTogglePromptEditor: () => void;
  onChangePrompt: (val: string) => void;
  onTogglePicker: () => void;
  onAddStudyCard: (noteid: string) => void;
  onSelectTarget: (card: CardItem) => void;
  onRemoveCard: (noteid: string) => void;
  onClearQueue: () => void;
  onCloseMarkdownFallback: () => void;
  onSyncFocusTarget: () => void;
  onToggleAutoWrite: () => void;
  onPasteReplyText: (text: string) => void;
  onChangeDraft: (text: string) => void;
  onReadClipboardAndWrite: () => void;
  onSubmitDraft: () => void;
}

export function InstantWorkspace({
  queue,
  targetCard,
  presetId,
  promptText,
  showPromptEditor,
  renderedImage,
  rendering,
  markdownFallback,
  autoExcerpt,
  includeCollapsedComments,
  afterCopyAction,
  shortcutName,
  pickerOpen,
  studyCards,
  replyDraft,
  autoWriteOnPaste,
  busy,
  notice,
  onToggleAutoExcerpt,
  onChangeIncludeCollapsedComments,
  onChangeAfterCopyAction,
  onChangeShortcutName,
  onTestAfterCopyJump,
  onOpenDiagnostics,
  onCollapseMini,
  onCaptureCurrent,
  onCopyLongImage,
  onCopyMarkdown,
  onSelectPreset,
  onTogglePromptEditor,
  onChangePrompt,
  onTogglePicker,
  onAddStudyCard,
  onSelectTarget,
  onRemoveCard,
  onClearQueue,
  onCloseMarkdownFallback,
  onSyncFocusTarget,
  onToggleAutoWrite,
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
          <span className="ws-count">v0.6.4</span>
        </div>
        <div className="inline-actions">
          <button
            type="button"
            className={autoExcerpt ? "chip chip-xs chip-active" : "chip chip-xs"}
            onClick={onToggleAutoExcerpt}
            title="开启后，文档新摘录会自动拼入队列"
          >
            {autoExcerpt ? "连摘中" : "连摘"}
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
            收起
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

      <section className="jump-bar" aria-label="复制后自动跳转设置">
        <div className="jump-row">
          <span className="meta-text">复制后：</span>
          <button
            type="button"
            className={
              afterCopyAction === "gemini-web"
                ? "chip chip-xs chip-active"
                : "chip chip-xs"
            }
            onClick={() => onChangeAfterCopyAction("gemini-web")}
          >
            直开网页
          </button>
          <button
            type="button"
            className={
              afterCopyAction === "shortcut"
                ? "chip chip-xs chip-active"
                : "chip chip-xs"
            }
            onClick={() => onChangeAfterCopyAction("shortcut")}
          >
            快捷指令
          </button>
          <button
            type="button"
            className={
              afterCopyAction === "none" ? "chip chip-xs chip-active" : "chip chip-xs"
            }
            onClick={() => onChangeAfterCopyAction("none")}
          >
            仅复制
          </button>
        </div>

        <div className="jump-row">
          <span className="meta-text">折叠评论：</span>
          <button
            type="button"
            className={
              !includeCollapsedComments ? "chip chip-xs chip-active" : "chip chip-xs"
            }
            onClick={() => onChangeIncludeCollapsedComments(false)}
          >
            跳过折叠
          </button>
          <button
            type="button"
            className={
              includeCollapsedComments ? "chip chip-xs chip-active" : "chip chip-xs"
            }
            onClick={() => onChangeIncludeCollapsedComments(true)}
          >
            包含全部
          </button>
        </div>

        {afterCopyAction === "shortcut" ? (
          <div className="shortcut-row">
            <input
              type="text"
              className="shortcut-input"
              value={shortcutName}
              onChange={(e) => onChangeShortcutName(e.target.value)}
              placeholder="输入 iPad 快捷指令名称（如：打开Gemini）"
            />
            <button
              type="button"
              className="btn btn-xs btn-secondary"
              onClick={onTestAfterCopyJump}
            >
              测试运行
            </button>
          </div>
        ) : null}
      </section>

      <div className="preset-strip" aria-label="快捷提问指令">
        {PROMPT_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={
              preset.id === presetId ? "chip chip-xs chip-active" : "chip chip-xs"
            }
            onClick={() => onSelectPreset(preset.id)}
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          className={showPromptEditor ? "chip chip-xs chip-active" : "chip chip-xs"}
          onClick={onTogglePromptEditor}
          aria-label="自定义指令"
        >
          ✎
        </button>
      </div>

      {showPromptEditor ? (
        <textarea
          className="text-input"
          rows={2}
          value={promptText}
          onChange={(e) => onChangePrompt(e.target.value)}
          placeholder="自定义附在长图/Markdown 顶部的提问指令..."
        />
      ) : null}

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
        autoWriteOnPaste={autoWriteOnPaste}
        busy={busy}
        onSyncFocusTarget={onSyncFocusTarget}
        onToggleAutoWrite={onToggleAutoWrite}
        onPasteReplyText={onPasteReplyText}
        onChangeDraft={onChangeDraft}
        onReadClipboardAndWrite={onReadClipboardAndWrite}
        onSubmitDraft={onSubmitDraft}
      />
    </div>
  );
}
