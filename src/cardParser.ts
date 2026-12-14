import type { BatchGetItem } from "./mnApiTypes";
import type { CardCommentEntry, CardImageSource, CardItem } from "./types";

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function isImagePart(part: NonNullable<BatchGetItem["parts"]>[number]): boolean {
  const mime = part.mimeType ?? "";
  return (
    mime.startsWith("image/") ||
    part.kind === "excerpt_image" ||
    part.kind === "blank_image" ||
    part.kind === "image" ||
    part.renderable === true
  );
}

function buildCollapsedIndices(item: BatchGetItem): Set<number> {
  const set = new Set<number>();
  for (const c of item.comments ?? []) {
    if (c.collapsed === true && typeof c.index === "number") {
      set.add(c.index);
    }
  }
  for (const p of item.parts ?? []) {
    if (p.collapsed === true && typeof p.index === "number") {
      set.add(p.index);
    }
  }
  for (const t of item.texts ?? []) {
    if (t.collapsed === true && typeof t.index === "number") {
      set.add(t.index);
    }
  }
  return set;
}

function buildCardImages(
  item: BatchGetItem,
  noteid: string,
  collapsedIndices: Set<number>,
): CardImageSource[] {
  const images: CardImageSource[] = [];
  for (const part of item.parts ?? []) {
    if (!isImagePart(part) || !part.contentId) continue;
    const rawPath = part.contentPath
      ? `/bridge/v1${part.contentPath}`
      : `/bridge/v1/notes/${encodeURIComponent(noteid)}/content/${encodeURIComponent(part.contentId)}`;
    const sep = rawPath.includes("?") ? "&" : "?";
    const isCollapsed =
      part.collapsed === true ||
      (typeof part.index === "number" && part.index > 0 && collapsedIndices.has(part.index));
    images.push({
      id: `${noteid}:${part.contentId}`,
      url: `${rawPath}${sep}maxEdge=1400`,
      mimeType: part.mimeType || "image/png",
      label: part.kind === "blank_image" ? "留白/手写图" : "摘录图片",
      source: "bridge-content",
      collapsed: isCollapsed,
    });
  }

  if (item.hasInk && images.length === 0) {
    images.push({
      id: `${noteid}:render`,
      url: `/bridge/v1/notes/${encodeURIComponent(noteid)}/render?format=png&width=960`,
      mimeType: "image/png",
      label: "手写合成图",
      source: "bridge-render",
      collapsed: false,
    });
  }
  return images;
}

export function parseBatchGetItem(item: BatchGetItem): CardItem | null {
  if (!item.found || !item.noteid) return null;
  const noteid = item.noteid;
  const parts = item.parts ?? [];
  const collapsedIndices = buildCollapsedIndices(item);
  const images = buildCardImages(item, noteid, collapsedIndices);

  const ocrIndices = new Set<number>();
  const ocrTexts = new Set<string>();
  let hasExcerptImage = false;

  for (const part of parts) {
    const imgPart = isImagePart(part);
    if (imgPart && typeof part.index === "number") {
      ocrIndices.add(part.index);
    }
    if (part.kind === "excerpt_image" || (part.excerpt && imgPart)) {
      hasExcerptImage = true;
    }
    if (typeof part.ocrText === "string" && part.ocrText.trim()) {
      ocrTexts.add(normalizeText(part.ocrText));
      if (typeof part.index === "number") ocrIndices.add(part.index);
    }
  }

  const isOcrText = (txt: string, idx?: number, isRootExcerpt?: boolean) => {
    if (typeof idx === "number" && ocrIndices.has(idx)) return true;
    if (hasExcerptImage && (isRootExcerpt || idx === 0)) return true;
    return ocrTexts.has(normalizeText(txt));
  };

  const excerpts: string[] = [];
  const commentEntries: CardCommentEntry[] = [];
  const seenText = new Set<string>();

  for (const t of item.texts ?? []) {
    const txt = (t.text ?? "").trim();
    if (!txt || seenText.has(txt)) continue;
    if (isOcrText(txt, t.index, t.excerpt)) continue;
    seenText.add(txt);
    if (t.excerpt || t.index === 0) {
      excerpts.push(txt);
    } else {
      const collapsed =
        t.collapsed === true ||
        (typeof t.index === "number" && collapsedIndices.has(t.index));
      commentEntries.push({ text: txt, collapsed });
    }
  }

  for (const c of item.comments ?? []) {
    const txt = (c.text ?? "").trim();
    if (!txt || seenText.has(txt)) continue;
    if (isOcrText(txt, c.index, false)) continue;
    seenText.add(txt);
    const collapsed =
      c.collapsed === true ||
      (typeof c.index === "number" && collapsedIndices.has(c.index));
    commentEntries.push({ text: txt, collapsed });
  }

  const comments = commentEntries.map((entry) => entry.text);
  const title = (item.title ?? "").trim();
  const page = item.sourceAnchor?.page ?? null;
  const safePreview =
    title ||
    excerpts[0]?.slice(0, 48) ||
    comments[0]?.slice(0, 48) ||
    (images.length > 0 ? (page !== null ? `图片卡片 · 第 ${page} 页` : "图片卡片") : "");

  return {
    noteid,
    topicid: item.topicid ?? "",
    title,
    preview: safePreview,
    page,
    excerpts,
    comments,
    commentEntries,
    hashtags: item.hashtags ?? [],
    hasInk: Boolean(item.hasInk),
    images,
  };
}

export function filterCardsForExport(
  cards: CardItem[],
  includeCollapsedComments: boolean,
): CardItem[] {
  if (includeCollapsedComments) return cards;
  return cards.map((card) => {
    const visibleComments = card.commentEntries
      .filter((entry) => !entry.collapsed)
      .map((entry) => entry.text);
    const visibleImages = card.images.filter((img) => !img.collapsed);
    return {
      ...card,
      comments: visibleComments,
      images: visibleImages,
    };
  });
}
