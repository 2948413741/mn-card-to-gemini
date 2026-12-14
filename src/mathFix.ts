/**
 * 从 Gemini 网页复制回答时，公式的 `$…$` / `$$…$$` 定界符常被丢掉，
 * 只剩下 `T_{\text{甲}} = T`、`\mu`、`\theta > 0` 这样的裸 LaTeX。
 * MarginNote 的 Markdown 评论只渲染带定界符的公式，因此这里把它们补回来。
 */

const PROTECTED_RE = /\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|`[^`\n]+`/g;
const OPERATOR_RE = /^[=+\-*/<>|'!,.:;()[\]×·÷±≤≥≠≈→⇒⇔∞°′∝∈∑∫√]/u;
const ESCAPED_RE = /^\\[{}_%#&,;! *|]/;
const COMMAND_RE = /^\\[A-Za-z]+/;
const NUMBER_RE = /^[0-9]+(?:\.[0-9]+)?/;
const WORD_RE = /^[A-Za-z]+/;
const SPACE_RE = /^[ \t]+/;

type TokenKind = "trigger" | "atom" | "space" | "word";

interface Token {
  kind: TokenKind;
  length: number;
}

function readGroup(text: string, start: number): number {
  let depth = 0;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "\n") {
      return 0;
    }
    if (ch === "\\") {
      i += 1;
      continue;
    }
    if (ch === "{") {
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        return i - start + 1;
      }
    }
  }
  return 0;
}

function readToken(text: string, pos: number): Token | null {
  const rest = text.slice(pos);
  const command = COMMAND_RE.exec(rest);
  if (command) {
    return { kind: "trigger", length: command[0].length };
  }
  const escaped = ESCAPED_RE.exec(rest);
  if (escaped) {
    return { kind: "trigger", length: escaped[0].length };
  }
  if (rest.startsWith("_") || rest.startsWith("^")) {
    return { kind: "trigger", length: 1 };
  }
  if (rest.startsWith("{")) {
    const len = readGroup(text, pos);
    return len > 0 ? { kind: "atom", length: len } : null;
  }
  const space = SPACE_RE.exec(rest);
  if (space) {
    return { kind: "space", length: space[0].length };
  }
  const num = NUMBER_RE.exec(rest);
  if (num) {
    return { kind: "atom", length: num[0].length };
  }
  const word = WORD_RE.exec(rest);
  if (word) {
    return word[0].length === 1
      ? { kind: "atom", length: 1 }
      : { kind: "word", length: word[0].length };
  }
  const op = OPERATOR_RE.exec(rest);
  if (op) {
    return { kind: "atom", length: op[0].length };
  }
  return null;
}

/** 从 pos 开始尽量读取一段数学记号，返回 [结束位置, 是否含 LaTeX 特征]。 */
function scanRun(text: string, pos: number): [number, boolean] {
  let cursor = pos;
  let lastSolid = pos;
  let hasTrigger = false;
  let prevSpace = false;
  let first = true;

  while (cursor < text.length) {
    const token = readToken(text, cursor);
    if (!token) {
      break;
    }
    if (token.kind === "word") {
      const next = text[cursor + token.length] ?? "";
      const glued = first ? "_^({".includes(next) && next !== "" : !prevSpace;
      if (!glued) {
        break;
      }
    }
    if (token.kind === "space") {
      if (first) {
        break;
      }
      prevSpace = true;
      cursor += token.length;
      continue;
    }
    if (token.kind === "trigger") {
      hasTrigger = true;
    }
    cursor += token.length;
    lastSolid = cursor;
    prevSpace = false;
    first = false;
  }
  return [lastSolid, hasTrigger];
}

function count(text: string, ch: string): number {
  return text.split(ch).length - 1;
}

/** 去掉片段两端不属于公式的标点和不配对的括号。 */
function trimFragment(fragment: string): [string, string, string] {
  let lead = "";
  let body = fragment;
  let tail = "";
  for (;;) {
    const before = body;
    const trailing = /[\s,.;:!]+$/.exec(body);
    if (trailing && !/\\[,;!]$/.test(body)) {
      tail = trailing[0] + tail;
      body = body.slice(0, -trailing[0].length);
    }
    if (body.startsWith("(") && count(body, "(") > count(body, ")")) {
      lead += "(";
      body = body.slice(1);
    }
    if (body.endsWith(")") && count(body, ")") > count(body, "(")) {
      tail = `)${tail}`;
      body = body.slice(0, -1);
    }
    const leading = /^[,.;:!\s]+/.exec(body);
    if (leading) {
      lead += leading[0];
      body = body.slice(leading[0].length);
    }
    if (body === before) {
      return [lead, body, tail];
    }
  }
}

function tidyMath(body: string): string {
  return body.replace(/\\([_*])/g, "$1").trim();
}

function wrapBareLatex(text: string): string {
  let out = "";
  let pos = 0;
  while (pos < text.length) {
    const prev = pos > 0 ? (text[pos - 1] ?? "") : "";
    const boundary = !/[A-Za-z0-9\\]/.test(prev);
    if (boundary) {
      const [end, hasTrigger] = scanRun(text, pos);
      if (end > pos && hasTrigger) {
        const [lead, body, tail] = trimFragment(text.slice(pos, end));
        out += body ? `${lead}$${tidyMath(body)}$${tail}` : text.slice(pos, end);
        pos = end;
        continue;
      }
    }
    out += text[pos] ?? "";
    pos += 1;
  }
  return out;
}

function fixLine(line: string): string {
  let result = "";
  let last = 0;
  for (const match of line.matchAll(PROTECTED_RE)) {
    const index = match.index;
    result += wrapBareLatex(line.slice(last, index)) + match[0];
    last = index + match[0].length;
  }
  result += wrapBareLatex(line.slice(last));

  // 整行只有一个公式时升级为独立公式块
  const solo = /^\s*\$([^$]+)\$\s*$/.exec(result);
  const body = solo?.[1] ?? "";
  if (solo && !line.includes("$") && body.includes("=")) {
    return `$$${body}$$`;
  }
  return result;
}

function convertDelimiters(text: string): string {
  return text
    .replace(/\\\[([\s\S]+?)\\\]/g, (_m, body: string) => `$$${body.trim()}$$`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_m, body: string) => `$${body.trim()}$`);
}

/** 修复一段非代码块文本中的公式定界符。 */
export function fixMathInText(text: string): string {
  const converted = convertDelimiters(text);
  const lines = converted.split("\n");
  let inDisplay = false;
  return lines
    .map((line) => {
      const trimmed = line.trim();
      if (trimmed === "$$") {
        inDisplay = !inDisplay;
        return line;
      }
      if (inDisplay || /^\$\$[\s\S]*\$\$$/.test(trimmed)) {
        return line;
      }
      return fixLine(line);
    })
    .join("\n");
}

/** 公式修复入口：跳过 ``` 代码块。 */
export function fixGeminiMath(markdown: string): string {
  const parts = markdown.split(/(```[\s\S]*?```)/g);
  return parts
    .map((part, i) => (i % 2 === 1 ? part : fixMathInText(part)))
    .join("");
}
