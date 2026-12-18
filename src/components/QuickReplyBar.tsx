import type { ClipboardEvent } from "react";

import type { CardItem, ReplyMode, ReplyTargetMode } from "../types";

interface QuickReplyBarProps {
  targetCard: CardItem | null;
  draft: string;
  autoWriteOnPaste: boolean;
  replyMode: ReplyMode;
  replyTargetMode: ReplyTargetMode;
  busy: boolean;
  onSyncFocusTarget: () => void;
  onToggleAutoWrite: () => void;
  onToggleReplyMode: () => void;
  onPasteReplyText: (text: string) => void;
  onChangeDraft: (text: string) => void;
  onReadClipboardAndWrite: () => void;
  onSubmitDraft: () => void;
}

export function QuickReplyBar({
  targetCard,
  draft,
  autoWriteOnPaste,
  replyMode,
  replyTargetMode,
  busy,
  onSyncFocusTarget,
  onToggleAutoWrite,
  onToggleReplyMode,
  onPasteReplyText,
  onChangeDraft,
  onReadClipboardAndWrite,
  onSubmitDraft,
}: QuickReplyBarProps) {
  const isChild = replyMode === "child-card";
  const targetLabel =
    replyTargetMode === "selected"
      ? "当前选中卡片"
      : targetCard
        ? (targetCard.title || targetCard.preview || "当前卡片").slice(0, 14)
        : "未选定（点同步）";

  const handlePaste = (e: ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (!autoWriteOnPaste) return;
    const text = e.clipboardData?.getData("text/plain") ?? "";
    if (!text.trim()) return;
    e.preventDefault();
    onPasteReplyText(text);
  };

  return (
    <section className="reply-dock" aria-label="极速回贴区">
      <div className="reply-dock-head">
        <button
          type="button"
          className="target-pill"
          disabled={busy}
          onClick={onSyncFocusTarget}
          title={
            replyTargetMode === "selected"
              ? "当前为严格选中卡模式，点击可预览当前焦点卡"
              : "点击同步当前焦点卡片"
          }
        >
          {isChild ? "子卡→ " : "批注→ "}
          {targetLabel}
        </button>

        <div className="inline-actions">
          <button
            type="button"
            className={isChild ? "chip chip-xs chip-active" : "chip chip-xs"}
            onClick={onToggleReplyMode}
            title="一键切换回贴为批注或子卡片"
          >
            {isChild ? "子卡片" : "批注"}
          </button>
          <button
            type="button"
            className={
              autoWriteOnPaste ? "chip chip-xs chip-active" : "chip chip-xs"
            }
            onClick={onToggleAutoWrite}
          >
            {autoWriteOnPaste ? "粘贴即写" : "先预览"}
          </button>
          <button
            type="button"
            className="btn btn-xs btn-accent"
            disabled={busy}
            onClick={onReadClipboardAndWrite}
          >
            {isChild ? "建子卡" : "一键回贴"}
          </button>
        </div>
      </div>

      {autoWriteOnPaste ? (
        <input
          type="text"
          className="paste-input"
          value={draft}
          onChange={(e) => onChangeDraft(e.target.value)}
          onPaste={handlePaste}
          disabled={busy}
          placeholder={
            isChild
              ? "点此粘贴 Gemini 回答 → 自动新建子卡片（可撤销）"
              : "点此粘贴 Gemini 回答 → 自动清洗并写入批注（可撤销）"
          }
        />
      ) : (
        <div className="stack-xs">
          <textarea
            className="text-input"
            rows={3}
            value={draft}
            onChange={(e) => onChangeDraft(e.target.value)}
            placeholder="粘贴 Gemini 回答后可编辑预览，再点下方写入..."
          />
          <button
            type="button"
            className="btn btn-accent btn-full"
            disabled={busy || !draft.trim()}
            onClick={onSubmitDraft}
          >
            {isChild ? `新建子卡片到「${targetLabel}」` : `写入批注到「${targetLabel}」`}
          </button>
        </div>
      )}
    </section>
  );
}
