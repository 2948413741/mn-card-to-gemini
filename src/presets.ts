import type { PromptPreset } from "./types";

export const GEMINI_WEB_URL = "https://gemini.google.com/app";

export const PROMPT_PRESETS: PromptPreset[] = [
  {
    id: "explain",
    label: "精讲",
    text: "请用通俗清晰的结构精讲以下卡片中的核心概念，给出关键定义、直觉类比与易混淆点。",
  },
  {
    id: "solve",
    label: "解题",
    text: "请逐步解析以下题目卡片，列出解题思路、关键公式推导与常见易错步骤。",
  },
  {
    id: "compare",
    label: "对比",
    text: "请将以下多张卡片整理为结构化对比总结（含核心差异表格与记忆要点）。",
  },
  {
    id: "review",
    label: "考点",
    text: "请从以下学习卡片中提炼高频考点、核心结论，并出 2 道自测问答题。",
  },
  {
    id: "none",
    label: "无预设",
    text: "",
  },
];
