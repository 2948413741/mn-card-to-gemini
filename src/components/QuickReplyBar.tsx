import type { ClipboardEvent } from "react";

import type { CardItem } from "../types";

interface QuickReplyBarProps {
  targetCard: CardItem | null;
  draft: string;
  autoWriteOnPaste: boolean;
  busy: boolean;
  onSyncFocusTarget: () => void;
  onToggleAutoWrite: () => void;
  onPasteReplyText: (text: string) => void;
  onChangeDraft: (text: string) => void;
  onReadClipboardAndWrite: () => void;
  onSubmitDraft: () => void;
}

export function QuickReplyBar({
  targetCard,
  draft,
  autoWriteOnPaste,
  busy,
  onSyncFocusTarget,
  onToggleAutoWrite,
  onPasteReplyText,
  onChangeDraft,
  onReadClipboardAndWrite,
  onSubmitDraft,
}: QuickReplyBarProps) {
  const targetLabel = targetCard
    ? (targetCard.title || targetCard.preview || "当前卡片").slice(0, 16)
    : "未选定目标卡（点同步）";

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
          title="点击同步当前焦点卡片"
        >
          回贴→ {targetLabel}
        </button>

        <div className="inline-actions">
          <button
            type="button"
            className={
              autoWriteOnPaste ? "chip chip-xs chip-active" : "chip chip-xs"
            }
            onClick={onToggleAutoWrite}
          >
            {autoWriteOnPaste ? "粘贴即回贴" : "先预览再写"}
          </button>
          <button
            type="button"
            className="btn btn-xs btn-accent"
            disabled={busy}
            onClick={onReadClipboardAndWrite}
          >
            一键回贴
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
          placeholder="点此粘贴 Gemini 回答 → 自动清洗并写入卡片（可撤销）"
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
            写入批注到「{targetLabel}」
          </button>
        </div>
      )}
    </section>
  );
}
