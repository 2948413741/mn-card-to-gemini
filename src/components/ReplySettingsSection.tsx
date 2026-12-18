import { ALL_MINI_BUTTONS, clampMiniWidth } from "../settings";
import type {
  AfterCopyAction,
  ChildTitleMode,
  MiniBarButtonId,
  ReplyMode,
  ReplyTargetMode,
  TableRenderMode,
  UserPrefs,
} from "../types";

const MINI_WIDTH_PRESETS = [
  { label: "极窄", value: 176 },
  { label: "紧凑", value: 220 },
  { label: "中等", value: 280 },
  { label: "较宽", value: 360 },
];

const MINI_BUTTON_LABELS: Record<MiniBarButtonId, string> = {
  "copy-image": "复制图",
  "copy-md": "复制文",
  queue: "+拼卡",
  reply: "回贴",
};

interface ReplySettingsSectionProps {
  prefs: UserPrefs;
  onUpdatePrefs: (patch: Partial<UserPrefs>) => void;
  onTestAfterCopyJump: () => void;
}

export function ReplySettingsSection({
  prefs,
  onUpdatePrefs,
  onTestAfterCopyJump,
}: ReplySettingsSectionProps) {
  const setAction = (afterCopyAction: AfterCopyAction) =>
    onUpdatePrefs({ afterCopyAction });
  const setReplyMode = (replyMode: ReplyMode) => onUpdatePrefs({ replyMode });
  const setTargetMode = (replyTargetMode: ReplyTargetMode) =>
    onUpdatePrefs({ replyTargetMode });
  const setChildTitleMode = (childTitleMode: ChildTitleMode) =>
    onUpdatePrefs({ childTitleMode });
  const setTableMode = (tableRenderMode: TableRenderMode) =>
    onUpdatePrefs({ tableRenderMode });

  const toggleMiniButton = (id: MiniBarButtonId) => {
    const exists = prefs.miniButtons.includes(id);
    const next = exists
      ? prefs.miniButtons.filter((b) => b !== id)
      : ALL_MINI_BUTTONS.filter((b) => b === id || prefs.miniButtons.includes(b));
    onUpdatePrefs({ miniButtons: next });
  };

  const adjustMiniWidth = (delta: number) => {
    onUpdatePrefs({ miniWidth: clampMiniWidth(prefs.miniWidth + delta) });
  };

  return (
    <section className="jump-bar" aria-label="复制与回贴设置">
      <div className="jump-row">
        <span className="meta-text">复制后：</span>
        <button
          type="button"
          className={
            prefs.afterCopyAction === "gemini-web"
              ? "chip chip-xs chip-active"
              : "chip chip-xs"
          }
          onClick={() => setAction("gemini-web")}
        >
          直开网页
        </button>
        <button
          type="button"
          className={
            prefs.afterCopyAction === "shortcut"
              ? "chip chip-xs chip-active"
              : "chip chip-xs"
          }
          onClick={() => setAction("shortcut")}
        >
          快捷指令
        </button>
        <button
          type="button"
          className={
            prefs.afterCopyAction === "none" ? "chip chip-xs chip-active" : "chip chip-xs"
          }
          onClick={() => setAction("none")}
        >
          仅复制
        </button>
      </div>

      {prefs.afterCopyAction === "shortcut" ? (
        <div className="shortcut-row">
          <input
            type="text"
            className="shortcut-input"
            value={prefs.shortcutName}
            onChange={(e) => onUpdatePrefs({ shortcutName: e.target.value })}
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

      <div className="jump-row">
        <span className="meta-text">折叠评论：</span>
        <button
          type="button"
          className={
            !prefs.includeCollapsedComments ? "chip chip-xs chip-active" : "chip chip-xs"
          }
          onClick={() => onUpdatePrefs({ includeCollapsedComments: false })}
        >
          跳过折叠
        </button>
        <button
          type="button"
          className={
            prefs.includeCollapsedComments ? "chip chip-xs chip-active" : "chip chip-xs"
          }
          onClick={() => onUpdatePrefs({ includeCollapsedComments: true })}
        >
          包含全部
        </button>
      </div>

      <div className="jump-row">
        <span className="meta-text">回贴方式：</span>
        <button
          type="button"
          className={
            prefs.replyMode === "comment" ? "chip chip-xs chip-active" : "chip chip-xs"
          }
          onClick={() => setReplyMode("comment")}
        >
          追加批注
        </button>
        <button
          type="button"
          className={
            prefs.replyMode === "child-card" ? "chip chip-xs chip-active" : "chip chip-xs"
          }
          onClick={() => setReplyMode("child-card")}
        >
          新建子卡片
        </button>
      </div>

      {prefs.replyMode === "child-card" ? (
        <div className="stack-xs">
          <div className="jump-row">
            <span className="meta-text">子卡标题：</span>
            <button
              type="button"
              className={
                prefs.childTitleMode === "auto"
                  ? "chip chip-xs chip-active"
                  : "chip chip-xs"
              }
              onClick={() => setChildTitleMode("auto")}
            >
              自动提取
            </button>
            <button
              type="button"
              className={
                prefs.childTitleMode === "preset"
                  ? "chip chip-xs chip-active"
                  : "chip chip-xs"
              }
              onClick={() => setChildTitleMode("preset")}
            >
              当前指令名
            </button>
            <button
              type="button"
              className={
                prefs.childTitleMode === "custom"
                  ? "chip chip-xs chip-active"
                  : "chip chip-xs"
              }
              onClick={() => setChildTitleMode("custom")}
            >
              自定义
            </button>
          </div>
          {prefs.childTitleMode === "custom" ? (
            <input
              type="text"
              className="shortcut-input"
              value={prefs.childCustomTitle}
              onChange={(e) => onUpdatePrefs({ childCustomTitle: e.target.value })}
              placeholder="输入固定子卡片标题（如：Gemini 解析）"
            />
          ) : null}
        </div>
      ) : null}

      <div className="jump-row">
        <span className="meta-text">回贴目标：</span>
        <button
          type="button"
          className={
            prefs.replyTargetMode === "last-asked"
              ? "chip chip-xs chip-active"
              : "chip chip-xs"
          }
          onClick={() => setTargetMode("last-asked")}
        >
          上次提问卡
        </button>
        <button
          type="button"
          className={
            prefs.replyTargetMode === "selected"
              ? "chip chip-xs chip-active"
              : "chip chip-xs"
          }
          onClick={() => setTargetMode("selected")}
        >
          当前选中卡
        </button>
      </div>

      <div className="jump-row">
        <span className="meta-text">表格处理：</span>
        <button
          type="button"
          className={
            prefs.tableRenderMode === "html"
              ? "chip chip-xs chip-active"
              : "chip chip-xs"
          }
          onClick={() => setTableMode("html")}
        >
          HTML 表格
        </button>
        <button
          type="button"
          className={
            prefs.tableRenderMode === "markdown"
              ? "chip chip-xs chip-active"
              : "chip chip-xs"
          }
          onClick={() => setTableMode("markdown")}
        >
          Markdown
        </button>
        <button
          type="button"
          className={
            prefs.tableRenderMode === "list"
              ? "chip chip-xs chip-active"
              : "chip chip-xs"
          }
          onClick={() => setTableMode("list")}
        >
          分层列表
        </button>
      </div>

      <div className="settings-divider" />

      <div className="jump-row">
        <span className="meta-text">收起宽度：</span>
        {MINI_WIDTH_PRESETS.map((preset) => (
          <button
            key={preset.value}
            type="button"
            className={
              prefs.miniWidth === preset.value
                ? "chip chip-xs chip-active"
                : "chip chip-xs"
            }
            onClick={() => onUpdatePrefs({ miniWidth: preset.value })}
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          className="chip chip-xs"
          onClick={() => adjustMiniWidth(-16)}
          aria-label="减小收起宽度"
        >
          −
        </button>
        <span className="meta-text">{prefs.miniWidth}px</span>
        <button
          type="button"
          className="chip chip-xs"
          onClick={() => adjustMiniWidth(16)}
          aria-label="增大收起宽度"
        >
          +
        </button>
      </div>

      <div className="jump-row">
        <span className="meta-text">收起按钮：</span>
        {ALL_MINI_BUTTONS.map((id) => {
          const active = prefs.miniButtons.includes(id);
          return (
            <button
              key={id}
              type="button"
              className={active ? "chip chip-xs chip-active" : "chip chip-xs"}
              onClick={() => toggleMiniButton(id)}
            >
              {MINI_BUTTON_LABELS[id]}
            </button>
          );
        })}
      </div>

      <div className="jump-row">
        <span className="meta-text">收起选指令：</span>
        <button
          type="button"
          className={prefs.miniShowPrompt ? "chip chip-xs chip-active" : "chip chip-xs"}
          onClick={() => onUpdatePrefs({ miniShowPrompt: true })}
        >
          显示
        </button>
        <button
          type="button"
          className={!prefs.miniShowPrompt ? "chip chip-xs chip-active" : "chip chip-xs"}
          onClick={() => onUpdatePrefs({ miniShowPrompt: false })}
        >
          隐藏
        </button>
      </div>
    </section>
  );
}
