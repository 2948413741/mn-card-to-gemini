import { GEMINI_LOGO_DATA_URL } from "../assets/logoDataUrl";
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
          <img src={GEMINI_LOGO_DATA_URL} alt="" className="mini-logo-img" />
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
