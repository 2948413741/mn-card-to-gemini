import { fixGeminiMath } from "./mathFix";
import { formatTablesInMarkdown } from "./tableFix";
import type { CardItem, ChildTitleMode, TableRenderMode } from "./types";

export function formatCardsAsMarkdown(
  cards: CardItem[],
  promptText: string,
): string {
  const sections: string[] = [];
  const trimmedPrompt = promptText.trim();

  if (trimmedPrompt) {
    sections.push(trimmedPrompt);
  }

  cards.forEach((card, index) => {
    const lines: string[] = [];
    const pageSuffix = card.page !== null ? `（第 ${card.page} 页）` : "";
    const heading = card.title
      ? `### 卡片 ${index + 1}：${card.title}${pageSuffix}`
      : `### 卡片 ${index + 1}${pageSuffix}`;
    lines.push(heading);

    if (card.hashtags.length > 0) {
      lines.push(`标签：${card.hashtags.join(" ")}`);
    }

    if (card.excerpts.length > 0) {
      lines.push("**摘录内容：**");
      card.excerpts.forEach((excerpt) => {
        lines.push(`> ${excerpt.replace(/\n/g, "\n> ")}`);
      });
    }

    if (card.comments.length > 0) {
      lines.push("**已有批注：**");
      card.comments.forEach((comment) => {
        lines.push(`- ${comment}`);
      });
    }

    if (card.images.length > 0) {
      lines.push(`*[含 ${card.images.length} 张原图摘录/手写图，建议用「复制图」发送]*`);
    }

    sections.push(lines.join("\n"));
  });

  return sections.join("\n\n---\n\n");
}

export interface CleanedMarkdownStats {
  cleaned: string;
  lineCount: number;
  hasHeading: boolean;
  hasCodeBlock: boolean;
  hasMath: boolean;
}

export function cleanGeminiMarkdown(
  raw: string,
  tableMode: TableRenderMode = "html",
): CleanedMarkdownStats {
  const normalized = raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[\u200B-\u200D\uFEFF]/g, "");

  const lines = normalized.split("\n");
  const filtered: string[] = [];
  let inCodeBlock = false;

  for (const originalLine of lines) {
    const trimmed = originalLine.trim();

    if (trimmed.startsWith("```")) {
      inCodeBlock = !inCodeBlock;
      filtered.push(originalLine.trimEnd());
      continue;
    }

    if (inCodeBlock) {
      filtered.push(originalLine.replace(/\s+$/, ""));
      continue;
    }

    // 过滤从 Gemini 网页复制时常夹带的无意义 UI 按钮文案
    if (
      trimmed === "Copy code" ||
      trimmed === "复制代码" ||
      trimmed === "Show drafts" ||
      trimmed === "显示草稿" ||
      trimmed === "Export to Sheets" ||
      trimmed === "导出到表格"
    ) {
      continue;
    }

    // 规范化标题与列表符号后的空格
    const cleanedLine = originalLine
      .replace(/\s+$/, "")
      .replace(/^(#{1,6})([^\s#])/, "$1 $2")
      .replace(/^(\s*)[•·]\s+/, "$1- ");

    filtered.push(cleanedLine);
  }

  const withMath = fixGeminiMath(
    filtered
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  );
  const collapsed = formatTablesInMarkdown(withMath, tableMode)
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const finalLines = collapsed ? collapsed.split("\n") : [];

  return {
    cleaned: collapsed,
    lineCount: finalLines.length,
    hasHeading: /^#{1,6}\s/m.test(collapsed),
    hasCodeBlock: /```/.test(collapsed),
    hasMath: /(\$\$[\s\S]+?\$\$|\$[^$\n]+\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\])/.test(
      collapsed,
    ),
  };
}

function stripInlineMarkdown(line: string): string {
  return line
    .replace(/^#{1,6}\s+/, "")
    .replace(/^(?:[-*+]|\d+\.)\s+/, "")
    .replace(/^>\s*/, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/<[^>]+>/g, "")
    .trim();
}

export function resolveChildCardTitle(params: {
  mode: ChildTitleMode;
  customTitle: string;
  presetLabel: string;
  cleanedMarkdown: string;
}): string {
  const fallbackCustom = params.customTitle.trim() || "Gemini 解析";
  const presetName =
    params.presetLabel.trim() && params.presetLabel.trim() !== "无预设"
      ? params.presetLabel.trim()
      : "";

  if (params.mode === "custom") {
    return fallbackCustom;
  }
  if (params.mode === "preset") {
    return presetName || fallbackCustom;
  }

  const lines = params.cleanedMarkdown.split("\n");
  let inCode = false;
  let firstPlain = "";

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith("```")) {
      inCode = !inCode;
      continue;
    }
    if (inCode || !trimmed) continue;
    if (trimmed.startsWith("<table") || trimmed.startsWith("|")) continue;
    if (/^#{1,6}\s+/.test(trimmed)) {
      const heading = stripInlineMarkdown(trimmed);
      if (heading) return heading.slice(0, 36);
    }
    if (!firstPlain) {
      const plain = stripInlineMarkdown(trimmed);
      if (plain) firstPlain = plain;
    }
  }

  if (firstPlain) {
    const firstSentence = firstPlain.split(/[。！？!?\n]/)[0]?.trim() || firstPlain;
    return firstSentence.slice(0, 32);
  }
  return presetName ? `Gemini · ${presetName}` : fallbackCustom;
}
