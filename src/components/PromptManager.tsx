import { useState } from "react";

import { PROMPT_PRESETS } from "../presets";
import { getAllPrompts } from "../settings";
import type { PromptPreset, UserPrefs } from "../types";

interface PromptManagerProps {
  prefs: UserPrefs;
  onUpdatePrefs: (patch: Partial<UserPrefs>) => void;
  onNotify: (kind: "info" | "success" | "warning", text: string) => void;
}

export function PromptManager({
  prefs,
  onUpdatePrefs,
  onNotify,
}: PromptManagerProps) {
  const [editorMode, setEditorMode] = useState<"closed" | "edit" | "create">("closed");
  const [newLabel, setNewLabel] = useState<string>("");
  const [newText, setNewText] = useState<string>("");

  const allPrompts = getAllPrompts(prefs);
  const currentPrompt =
    allPrompts.find((p) => p.id === prefs.presetId) ?? allPrompts[0];
  const isCurrentBuiltin = Boolean(currentPrompt?.builtin);
  const builtinFactory = PROMPT_PRESETS.find((p) => p.id === currentPrompt?.id);
  const isBuiltinModified = Boolean(
    isCurrentBuiltin &&
      builtinFactory &&
      Object.prototype.hasOwnProperty.call(prefs.presetOverrides, builtinFactory.id) &&
      prefs.presetOverrides[builtinFactory.id] !== builtinFactory.text,
  );

  const handleSelectPrompt = (prompt: PromptPreset) => {
    onUpdatePrefs({
      presetId: prompt.id,
      promptText: prompt.text,
    });
    if (editorMode === "create") {
      setEditorMode("closed");
    }
  };

  const handleChangeCurrentText = (val: string) => {
    if (!currentPrompt) {
      onUpdatePrefs({ promptText: val });
      return;
    }
    if (currentPrompt.builtin) {
      const nextOverrides = { ...prefs.presetOverrides, [currentPrompt.id]: val };
      onUpdatePrefs({
        promptText: val,
        presetOverrides: nextOverrides,
      });
    } else {
      const nextCustom = prefs.customPrompts.map((item) =>
        item.id === currentPrompt.id ? { ...item, text: val } : item,
      );
      onUpdatePrefs({
        promptText: val,
        customPrompts: nextCustom,
      });
    }
  };

  const handleRenameCustom = (label: string) => {
    if (!currentPrompt || currentPrompt.builtin) return;
    const trimmed = label.slice(0, 16);
    const nextCustom = prefs.customPrompts.map((item) =>
      item.id === currentPrompt.id ? { ...item, label: trimmed } : item,
    );
    onUpdatePrefs({ customPrompts: nextCustom });
  };

  const handleResetBuiltin = () => {
    if (!builtinFactory) return;
    const nextOverrides: Record<string, string> = {};
    for (const [k, v] of Object.entries(prefs.presetOverrides)) {
      if (k !== builtinFactory.id) nextOverrides[k] = v;
    }
    onUpdatePrefs({
      presetOverrides: nextOverrides,
      promptText: builtinFactory.text,
    });
    onNotify("info", `已恢复「${builtinFactory.label}」默认指令`);
  };

  const handleDeleteCustom = () => {
    if (!currentPrompt || currentPrompt.builtin) return;
    const nextCustom = prefs.customPrompts.filter((c) => c.id !== currentPrompt.id);
    const fallback = PROMPT_PRESETS[0];
    const fallbackText = fallback
      ? (prefs.presetOverrides[fallback.id] ?? fallback.text)
      : "";
    onUpdatePrefs({
      customPrompts: nextCustom,
      presetId: fallback?.id ?? "explain",
      promptText: fallbackText,
    });
    setEditorMode("closed");
    onNotify("info", `已删除自定义指令「${currentPrompt.label}」`);
  };

  const handleCreateCustom = () => {
    const label = newLabel.trim().slice(0, 16);
    if (!label) {
      onNotify("warning", "请先输入自定义指令名称");
      return;
    }
    const created: PromptPreset = {
      id: `custom_${Date.now().toString(36)}`,
      label,
      text: newText.trim(),
      builtin: false,
    };
    onUpdatePrefs({
      customPrompts: [...prefs.customPrompts, created],
      presetId: created.id,
      promptText: created.text,
    });
    setNewLabel("");
    setNewText("");
    setEditorMode("closed");
    onNotify("success", `已保存自定义指令「${label}」`);
  };

  return (
    <div className="stack-xs">
      <div className="preset-strip" aria-label="快捷提问指令">
        {allPrompts.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={
              preset.id === prefs.presetId ? "chip chip-xs chip-active" : "chip chip-xs"
            }
            onClick={() => handleSelectPrompt(preset)}
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          className={editorMode === "edit" ? "chip chip-xs chip-active" : "chip chip-xs"}
          onClick={() => setEditorMode((m) => (m === "edit" ? "closed" : "edit"))}
          aria-label="编辑当前指令"
          title="编辑当前选中的指令（自动保存）"
        >
          ✎
        </button>
        <button
          type="button"
          className={
            editorMode === "create" ? "chip chip-xs chip-active" : "chip chip-xs"
          }
          onClick={() => setEditorMode((m) => (m === "create" ? "closed" : "create"))}
          aria-label="新增自定义指令"
        >
          + 新建
        </button>
      </div>

      {editorMode === "edit" && currentPrompt ? (
        <div className="prompt-editor-box">
          <div className="section-head">
            {currentPrompt.builtin ? (
              <span className="meta-text">
                编辑内置指令：{currentPrompt.label}（自动持久化）
              </span>
            ) : (
              <input
                type="text"
                className="shortcut-input"
                value={currentPrompt.label}
                onChange={(e) => handleRenameCustom(e.target.value)}
                placeholder="自定义指令名称"
              />
            )}
            <div className="inline-actions">
              {isBuiltinModified ? (
                <button
                  type="button"
                  className="btn btn-xs btn-ghost"
                  onClick={handleResetBuiltin}
                >
                  恢复默认
                </button>
              ) : null}
              {!currentPrompt.builtin ? (
                <button
                  type="button"
                  className="btn btn-xs btn-danger"
                  onClick={handleDeleteCustom}
                >
                  删除
                </button>
              ) : null}
              <button
                type="button"
                className="btn btn-xs btn-ghost"
                onClick={() => setEditorMode("closed")}
              >
                收起
              </button>
            </div>
          </div>
          <textarea
            className="text-input"
            rows={2}
            value={prefs.promptText}
            onChange={(e) => handleChangeCurrentText(e.target.value)}
            placeholder="输入附在长图/Markdown 顶部的提问指令（修改即自动保存）..."
          />
        </div>
      ) : null}

      {editorMode === "create" ? (
        <div className="prompt-editor-box">
          <div className="shortcut-row">
            <input
              type="text"
              className="shortcut-input"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="新指令名称（如：错因分析、翻译润色）"
            />
            <button
              type="button"
              className="btn btn-xs btn-primary"
              onClick={handleCreateCustom}
            >
              保存
            </button>
            <button
              type="button"
              className="btn btn-xs btn-ghost"
              onClick={() => setEditorMode("closed")}
            >
              取消
            </button>
          </div>
          <textarea
            className="text-input"
            rows={2}
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder="输入这条自定义指令的具体提示词内容..."
          />
        </div>
      ) : null}
    </div>
  );
}
