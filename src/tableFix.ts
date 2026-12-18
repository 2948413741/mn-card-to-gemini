import type { TableRenderMode } from "./types";

type ColAlign = "left" | "center" | "right";

interface ParsedTable {
  headers: string[];
  alignments: ColAlign[];
  rows: string[][];
}

const SEP_CELL_RE = /^:?-{1,}:?$/;
const CELL_TOKEN_RE = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|`[^`\n]+`)/g;

/** 拆分 Markdown 表格行，跳过转义 `\|`、行内代码与 `$…$` 公式中的竖线。 */
function splitPipeRow(line: string): string[] {
  const trimmed = line.trim();
  const body = trimmed.replace(/^\|/, "").replace(/(?<!\\)\|$/, "");
  const cells: string[] = [];
  let buf = "";
  let inCode = false;
  let inMath = false;

  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i] ?? "";
    const next = body[i + 1] ?? "";
    if (ch === "\\" && next === "|") {
      buf += "|";
      i += 1;
      continue;
    }
    if (ch === "`" && !inMath) {
      inCode = !inCode;
      buf += ch;
      continue;
    }
    if (ch === "$" && !inCode) {
      inMath = !inMath;
      buf += ch;
      continue;
    }
    if (ch === "|" && !inCode && !inMath) {
      cells.push(buf.trim());
      buf = "";
      continue;
    }
    buf += ch;
  }
  cells.push(buf.trim());
  return cells;
}

function parseSeparatorRow(line: string): ColAlign[] | null {
  if (!line.includes("|") || !line.includes("-")) return null;
  const cells = splitPipeRow(line);
  if (cells.length === 0) return null;
  const alignments: ColAlign[] = [];
  for (const raw of cells) {
    const cell = raw.replace(/\s+/g, "");
    if (!SEP_CELL_RE.test(cell)) return null;
    const left = cell.startsWith(":");
    const right = cell.endsWith(":");
    if (left && right) alignments.push("center");
    else if (right) alignments.push("right");
    else alignments.push("left");
  }
  return alignments;
}

function normalizeTable(
  headers: string[],
  alignments: ColAlign[],
  rows: string[][],
): ParsedTable {
  const colCount = Math.max(
    headers.length,
    alignments.length,
    ...rows.map((r) => r.length),
  );
  const padRow = (row: string[]): string[] => {
    const out = row.slice(0, colCount);
    while (out.length < colCount) out.push("");
    return out;
  };
  const normAlign: ColAlign[] = [];
  for (let i = 0; i < colCount; i += 1) {
    normAlign.push(alignments[i] ?? "left");
  }
  return {
    headers: padRow(headers),
    alignments: normAlign,
    rows: rows.map(padRow),
  };
}

function tryReadPipeTable(
  lines: string[],
  start: number,
): { table: ParsedTable; nextIndex: number } | null {
  const headLine = lines[start] ?? "";
  const sepLine = lines[start + 1] ?? "";
  if (!headLine.includes("|")) return null;
  const alignments = parseSeparatorRow(sepLine);
  if (!alignments) return null;

  const headers = splitPipeRow(headLine);
  if (headers.length < 2 && alignments.length < 2 && !headLine.trim().startsWith("|")) {
    return null;
  }

  const rows: string[][] = [];
  let idx = start + 2;
  while (idx < lines.length) {
    const cur = lines[idx] ?? "";
    if (!cur.trim() || !cur.includes("|")) break;
    rows.push(splitPipeRow(cur));
    idx += 1;
  }
  return {
    table: normalizeTable(headers, alignments, rows),
    nextIndex: idx,
  };
}

function tryReadTsvTable(
  lines: string[],
  start: number,
): { table: ParsedTable; nextIndex: number } | null {
  const first = lines[start] ?? "";
  const second = lines[start + 1] ?? "";
  if (!first.includes("\t") || !second.includes("\t")) return null;
  if (first.includes("|") || second.includes("|")) return null;

  const headCells = first.split("\t").map((c) => c.trim());
  const secondCells = second.split("\t").map((c) => c.trim());
  if (headCells.length < 2 || secondCells.length !== headCells.length) return null;
  if (headCells.every((c) => !c)) return null;

  const rows: string[][] = [secondCells];
  let idx = start + 2;
  while (idx < lines.length) {
    const cur = lines[idx] ?? "";
    if (!cur.trim() || !cur.includes("\t")) break;
    const cells = cur.split("\t").map((c) => c.trim());
    if (cells.length !== headCells.length) break;
    rows.push(cells);
    idx += 1;
  }
  const alignments: ColAlign[] = headCells.map(() => "left");
  return {
    table: normalizeTable(headCells, alignments, rows),
    nextIndex: idx,
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatPlainSegmentToHtml(seg: string): string {
  const brSentinel = "\uE000BR\uE001";
  const withBr = seg.replace(/<br\s*\/?>/gi, brSentinel);
  const escaped = escapeHtml(withBr)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/__(.+?)__/g, "<strong>$1</strong>")
    .replace(/(?<!\*)\*([^*]+?)\*(?!\*)/g, "<em>$1</em>");
  return escaped.replaceAll(brSentinel, "<br>");
}

function formatCellToHtml(cell: string): string {
  if (!cell) return "&nbsp;";
  let out = "";
  let last = 0;
  for (const match of cell.matchAll(CELL_TOKEN_RE)) {
    const idx = match.index;
    const token = match[0];
    out += formatPlainSegmentToHtml(cell.slice(last, idx));
    if (token.startsWith("`")) {
      out += `<code>${escapeHtml(token.slice(1, -1))}</code>`;
    } else {
      // 保留 $…$ / $$…$$ 供 MarginNote KaTeX/MathJax 渲染，但转义 < > 避免破坏 HTML 标签解析
      out += escapeHtml(token);
    }
    last = idx + token.length;
  }
  out += formatPlainSegmentToHtml(cell.slice(last));
  return out;
}

function renderHtmlTable(table: ParsedTable): string {
  const thBase =
    "border:1px solid rgba(128,128,128,0.35);padding:5px 8px;background:rgba(128,128,128,0.12);font-weight:600;";
  const tdBase = "border:1px solid rgba(128,128,128,0.35);padding:5px 8px;";

  const headHtml = table.headers
    .map((h, i) => {
      const align = table.alignments[i] ?? "left";
      return `<th style="${thBase}text-align:${align};">${formatCellToHtml(h)}</th>`;
    })
    .join("");

  const bodyHtml = table.rows
    .map((row) => {
      const tds = row
        .map((cell, i) => {
          const align = table.alignments[i] ?? "left";
          return `<td style="${tdBase}text-align:${align};">${formatCellToHtml(cell)}</td>`;
        })
        .join("");
      return `<tr>${tds}</tr>`;
    })
    .join("");

  return `<table style="border-collapse:collapse;width:100%;margin:6px 0;font-size:0.92em;"><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>`;
}

function escapePipeCell(cell: string): string {
  return cell.replace(/\|/g, "\\|").replace(/\n+/g, "<br>");
}

function renderMarkdownTable(table: ParsedTable): string {
  const head = `| ${table.headers.map(escapePipeCell).join(" | ")} |`;
  const sep = `| ${table.alignments
    .map((a) => (a === "center" ? ":---:" : a === "right" ? "---:" : "---"))
    .join(" | ")} |`;
  const body = table.rows.map(
    (row) => `| ${row.map(escapePipeCell).join(" | ")} |`,
  );
  return [head, sep, ...body].join("\n");
}

function renderListTable(table: ParsedTable): string {
  const lines: string[] = [];
  for (const row of table.rows) {
    const firstVal = (row[0] ?? "")
      .trim()
      .replace(/^\*\*(.+)\*\*$/, "$1")
      .replace(/^__(.+)__$/, "$1");
    const firstHead = (table.headers[0] ?? "").trim();
    const title = firstVal || firstHead || "条目";
    lines.push(`- **${title}**`);
    for (let i = 1; i < row.length; i += 1) {
      const val = (row[i] ?? "").trim();
      if (!val) continue;
      const colName = (table.headers[i] ?? "").trim();
      lines.push(colName ? `  - ${colName}：${val}` : `  - ${val}`);
    }
  }
  return lines.join("\n");
}

function renderTable(table: ParsedTable, mode: TableRenderMode): string {
  if (mode === "html") return renderHtmlTable(table);
  if (mode === "list") return renderListTable(table);
  return renderMarkdownTable(table);
}

function processNonCodeTables(text: string, mode: TableRenderMode): string {
  const lines = text.split("\n");
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const found = tryReadPipeTable(lines, i) ?? tryReadTsvTable(lines, i);
    if (found) {
      if (out.length > 0 && (out[out.length - 1] ?? "").trim() !== "") {
        out.push("");
      }
      out.push(renderTable(found.table, mode));
      const nextLine = lines[found.nextIndex];
      if (nextLine !== undefined && nextLine.trim() !== "") {
        out.push("");
      }
      i = found.nextIndex;
      continue;
    }
    out.push(lines[i] ?? "");
    i += 1;
  }

  return out.join("\n");
}

/** 识别并转换 Markdown / TSV 表格（跳过 ``` 代码块）。 */
export function formatTablesInMarkdown(
  markdown: string,
  mode: TableRenderMode,
): string {
  const parts = markdown.split(/(```[\s\S]*?```)/g);
  return parts
    .map((part, i) => (i % 2 === 1 ? part : processNonCodeTables(part, mode)))
    .join("");
}
