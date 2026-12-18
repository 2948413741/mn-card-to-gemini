import { getAllPrompts } from "../settings";
import type {
  MiniBarButtonId,
  PromptPreset,
  StatusNotice,
  UserPrefs,
} from "../types";

interface MiniBarProps {
  queueCount: number;
  prefs: UserPrefs;
  busy: boolean;
  notice: StatusNotice | null;
  onOneTapCopyImage: () => void;
  onOneTapCopyMarkdown: () => void;
  onQueueCurrent: () => void;
  onOneTapReply: () => void;
  onSelectPrompt: (prompt: PromptPreset) => void;
  onExpandWorkspace: () => void;
  onDockToLogo: () => void;
}

export function MiniBar({
  queueCount,
  prefs,
  busy,
  notice,
  onOneTapCopyImage,
  onOneTapCopyMarkdown,
  onQueueCurrent,
  onOneTapReply,
  onSelectPrompt,
  onExpandWorkspace,
  onDockToLogo,
}: MiniBarProps) {
  const buttons = prefs.miniButtons;
  const allPrompts = getAllPrompts(prefs);
  const isChild = prefs.replyMode === "child-card";

  const renderButton = (id: MiniBarButtonId) => {
    if (id === "copy-image") {
      return (
        <button
          key={id}
          type="button"
          className="btn btn-mini btn-primary"
          disabled={busy}
          onClick={onOneTapCopyImage}
        >
          {busy ? "复制中" : queueCount > 0 ? `图(${queueCount})` : "复制图"}
        </button>
      );
    }
    if (id === "copy-md") {
      return (
        <button
          key={id}
          type="button"
          className="btn btn-mini btn-secondary"
          disabled={busy}
          onClick={onOneTapCopyMarkdown}
        >
          复制文
        </button>
      );
    }
    if (id === "queue") {
      return (
        <button
          key={id}
          type="button"
          className="btn btn-mini btn-pill"
          disabled={busy}
          onClick={onQueueCurrent}
          title="将当前选中卡片暂存进多卡拼图队列"
        >
          {queueCount > 0 ? `+卡(${queueCount})` : "+拼卡"}
        </button>
      );
    }
    return (
      <button
        key={id}
        type="button"
        className="btn btn-mini btn-accent"
        disabled={busy}
        onClick={onOneTapReply}
        title={isChild ? "回贴为子卡片" : "回贴为卡片批注"}
      >
        {isChild ? "回子卡" : "回贴"}
      </button>
    );
  };

  return (
    <section className="mini-shell" aria-label="CardToGemini 紧凑浮条">
      <div className="mini-action-row">
        <button
          type="button"
          className="btn btn-mini-logo"
          onClick={onExpandWorkspace}
          aria-label="点击 Logo 打开设置与工作区"
          title="点击 Logo 打开设置与工作区"
        >
          <svg
            className="mini-logo-img"
            viewBox="0 0 32 32"
            width="22"
            height="22"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="ctgGeminiGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#3B82F6" />
                <stop offset="52%" stopColor="#8B5CF6" />
                <stop offset="100%" stopColor="#EC4899" />
              </linearGradient>
            </defs>
            <path
              fill="url(#ctgGeminiGrad)"
              d="M16 2C16.9 9.7 22.3 15.1 30 16C22.3 16.9 16.9 22.3 16 30C15.1 22.3 9.7 16.9 2 16C9.7 15.1 15.1 9.7 16 2Z"
            />
          </svg>
        </button>

        {buttons.length > 0 ? (
          buttons.map(renderButton)
        ) : (
          <button
            type="button"
            className="btn btn-mini btn-primary"
            onClick={onExpandWorkspace}
          >
            设置与工作区
          </button>
        )}

        <button
          type="button"
          className="btn btn-mini btn-mini-dock btn-ghost"
          onClick={onDockToLogo}
          aria-label="收起为单 Logo 悬浮球"
          title="收起为单 Logo 悬浮球"
        >
          −
        </button>
      </div>

      {prefs.miniShowPrompt ? (
        <div className="mini-prompt-tray" role="tablist" aria-label="收起态指令切换">
          {allPrompts.map((prompt) => {
            const active = prompt.id === prefs.presetId;
            return (
              <button
                key={prompt.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={
                  active
                    ? "mini-prompt-seg mini-prompt-seg-active"
                    : "mini-prompt-seg"
                }
                onClick={() => onSelectPrompt(prompt)}
              >
                {prompt.label}
              </button>
            );
          })}
        </div>
      ) : null}

      {notice ? (
        <p className={`notice notice-compact notice-${notice.kind}`} role="status">
          {notice.text}
        </p>
      ) : null}
    </section>
  );
}
