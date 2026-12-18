import type { ReplyMode, StatusNotice } from "../types";

interface MiniBarProps {
  queueCount: number;
  replyMode: ReplyMode;
  busy: boolean;
  notice: StatusNotice | null;
  onOneTapCopyImage: () => void;
  onOneTapCopyMarkdown: () => void;
  onQueueCurrent: () => void;
  onOneTapReply: () => void;
  onExpandWorkspace: () => void;
}

export function MiniBar({
  queueCount,
  replyMode,
  busy,
  notice,
  onOneTapCopyImage,
  onOneTapCopyMarkdown,
  onQueueCurrent,
  onOneTapReply,
  onExpandWorkspace,
}: MiniBarProps) {
  return (
    <section className="mini-shell" aria-label="CardToGemini 一键剪贴板浮条">
      <div className="mini-row-5">
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          onClick={onOneTapCopyImage}
        >
          {busy ? "复制中" : queueCount > 0 ? `复制图(${queueCount})` : "复制图"}
        </button>

        <button
          type="button"
          className="btn btn-secondary"
          disabled={busy}
          onClick={onOneTapCopyMarkdown}
        >
          复制文
        </button>

        <button
          type="button"
          className="btn btn-pill"
          disabled={busy}
          onClick={onQueueCurrent}
          title="将当前选中卡片暂存进多卡拼图队列"
        >
          {queueCount > 0 ? `+卡(${queueCount})` : "+ 拼卡"}
        </button>

        <button
          type="button"
          className="btn btn-accent"
          disabled={busy}
          onClick={onOneTapReply}
          title={replyMode === "child-card" ? "回贴为子卡片" : "回贴为卡片批注"}
        >
          {replyMode === "child-card" ? "回子卡" : "回贴"}
        </button>

        <button
          type="button"
          className="btn btn-ghost"
          onClick={onExpandWorkspace}
        >
          展开
        </button>
      </div>

      {notice ? (
        <p className={`notice notice-${notice.kind}`} role="status">
          {notice.text}
        </p>
      ) : null}
    </section>
  );
}
