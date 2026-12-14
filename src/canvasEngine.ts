import {
  drawRoundedRect,
  fetchImageAsset,
  wrapTextLines,
  type LoadedBitmap,
} from "./canvasHelpers";
import type { CardItem, RenderedLongImage } from "./types";

const LOGICAL_WIDTH = 760;
const PADDING = 28;
const CARD_PADDING = 20;
const CARD_GAP = 18;
const INNER_WIDTH = LOGICAL_WIDTH - PADDING * 2 - CARD_PADDING * 2;
const MAX_CANVAS_HEIGHT = 12000;
const FONT_FAMILY =
  "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', sans-serif";

interface CardLayoutPlan {
  card: CardItem;
  titleLines: string[];
  excerptLines: string[];
  commentLines: string[];
  images: Array<{ asset: LoadedBitmap; drawW: number; drawH: number }>;
  height: number;
}

function measureCardLayout(
  ctx: CanvasRenderingContext2D,
  card: CardItem,
  assets: LoadedBitmap[],
): CardLayoutPlan {
  let height = CARD_PADDING + 34;

  const titleText = card.title.trim();
  ctx.font = `600 22px ${FONT_FAMILY}`;
  const titleLines = titleText ? wrapTextLines(ctx, titleText, INNER_WIDTH) : [];
  if (titleLines.length > 0) {
    height += titleLines.length * 32 + 12;
  }

  ctx.font = `400 17px ${FONT_FAMILY}`;
  const excerptRaw = card.excerpts.join("\n\n");
  const excerptLines = excerptRaw
    ? wrapTextLines(ctx, excerptRaw, INNER_WIDTH - 16)
    : [];
  if (excerptLines.length > 0) {
    height += excerptLines.length * 26 + 22;
  }

  const images: Array<{ asset: LoadedBitmap; drawW: number; drawH: number }> = [];
  for (const asset of assets) {
    if (asset.width <= 0 || asset.height <= 0) continue;
    const scale = Math.min(1, INNER_WIDTH / asset.width);
    const drawW = Math.round(asset.width * scale);
    const drawH = Math.min(900, Math.round(asset.height * scale));
    images.push({ asset, drawW, drawH });
    height += drawH + 14;
  }

  ctx.font = `400 15px ${FONT_FAMILY}`;
  const commentRaw = card.comments.map((c) => `• ${c}`).join("\n");
  const commentLines = commentRaw
    ? wrapTextLines(ctx, commentRaw, INNER_WIDTH - 20)
    : [];
  if (commentLines.length > 0) {
    height += 26 + commentLines.length * 23 + 16;
  }

  height += CARD_PADDING;
  return { card, titleLines, excerptLines, commentLines, images, height };
}

export async function renderCardsLongImage(
  canvas: HTMLCanvasElement,
  cards: CardItem[],
  promptText: string,
): Promise<RenderedLongImage> {
  if (cards.length === 0) {
    throw new Error("未选中任何卡片");
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("无法初始化 Canvas 2D 渲染上下文");
  }

  const allAssets: LoadedBitmap[] = [];
  const cardAssets: LoadedBitmap[][] = [];

  try {
    for (const card of cards) {
      const loadedForCard: LoadedBitmap[] = [];
      for (const imgSrc of card.images) {
        const loaded = await fetchImageAsset(imgSrc.url);
        if (loaded) {
          loadedForCard.push(loaded);
          allAssets.push(loaded);
        }
      }
      cardAssets.push(loadedForCard);
    }

    const trimmedPrompt = promptText.trim();
    ctx.font = `500 17px ${FONT_FAMILY}`;
    const promptLines = trimmedPrompt
      ? wrapTextLines(ctx, trimmedPrompt, LOGICAL_WIDTH - PADDING * 2 - 32)
      : [];

    const plans = cards.map((card, idx) =>
      measureCardLayout(ctx, card, cardAssets[idx] ?? []),
    );

    const headerHeight = 56;
    const promptBoxHeight =
      promptLines.length > 0 ? promptLines.length * 26 + 44 : 0;
    const cardsTotalHeight =
      plans.reduce((sum, p) => sum + p.height, 0) +
      Math.max(0, plans.length - 1) * CARD_GAP;
    const logicalHeight =
      PADDING +
      headerHeight +
      (promptBoxHeight > 0 ? promptBoxHeight + 16 : 0) +
      cardsTotalHeight +
      PADDING +
      24;

    const dpr = logicalHeight > 3000 ? 1.5 : 2;
    const clampedHeight = Math.min(logicalHeight, Math.floor(MAX_CANVAS_HEIGHT / dpr));

    canvas.width = Math.round(LOGICAL_WIDTH * dpr);
    canvas.height = Math.round(clampedHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = "#F4F6FA";
    ctx.fillRect(0, 0, LOGICAL_WIDTH, clampedHeight);

    let y = PADDING;
    ctx.fillStyle = "#1E293B";
    ctx.font = `700 22px ${FONT_FAMILY}`;
    ctx.fillText("CardToGemini · 学习卡片打包", PADDING, y + 26);
    ctx.fillStyle = "#64748B";
    ctx.font = `500 14px ${FONT_FAMILY}`;
    ctx.fillText(`共 ${cards.length} 张卡片`, LOGICAL_WIDTH - PADDING - 86, y + 25);
    y += headerHeight;

    if (promptLines.length > 0) {
      drawRoundedRect(ctx, PADDING, y, LOGICAL_WIDTH - PADDING * 2, promptBoxHeight, 14);
      ctx.fillStyle = "#EEF2FF";
      ctx.fill();
      ctx.strokeStyle = "#C7D2FE";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#4338CA";
      ctx.font = `700 13px ${FONT_FAMILY}`;
      ctx.fillText("PROMPT 指令", PADDING + 16, y + 24);
      ctx.fillStyle = "#1E1B4B";
      ctx.font = `500 17px ${FONT_FAMILY}`;
      promptLines.forEach((line, i) => {
        ctx.fillText(line, PADDING + 16, y + 50 + i * 26);
      });
      y += promptBoxHeight + 16;
    }

    plans.forEach((plan, index) => {
      const cardX = PADDING;
      const cardW = LOGICAL_WIDTH - PADDING * 2;

      drawRoundedRect(ctx, cardX, y, cardW, plan.height, 16);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 1.25;
      ctx.stroke();

      let cy = y + CARD_PADDING;
      drawRoundedRect(ctx, cardX + CARD_PADDING, cy, 70, 24, 12);
      ctx.fillStyle = "#2563EB";
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `600 13px ${FONT_FAMILY}`;
      ctx.fillText(`卡片 #${index + 1}`, cardX + CARD_PADDING + 12, cy + 16);

      if (plan.card.page !== null) {
        ctx.fillStyle = "#64748B";
        ctx.font = `500 13px ${FONT_FAMILY}`;
        ctx.fillText(`第 ${plan.card.page} 页`, cardX + CARD_PADDING + 84, cy + 16);
      }
      cy += 36;

      if (plan.titleLines.length > 0) {
        ctx.fillStyle = "#0F172A";
        ctx.font = `600 22px ${FONT_FAMILY}`;
        plan.titleLines.forEach((line) => {
          ctx.fillText(line, cardX + CARD_PADDING, cy + 20);
          cy += 32;
        });
        cy += 8;
      }

      if (plan.excerptLines.length > 0) {
        const blockH = plan.excerptLines.length * 26 + 10;
        ctx.fillStyle = "#3B82F6";
        ctx.fillRect(cardX + CARD_PADDING, cy, 4, blockH);
        ctx.fillStyle = "#334155";
        ctx.font = `400 17px ${FONT_FAMILY}`;
        plan.excerptLines.forEach((line) => {
          ctx.fillText(line, cardX + CARD_PADDING + 16, cy + 20);
          cy += 26;
        });
        cy += 18;
      }

      for (const imgEntry of plan.images) {
        ctx.drawImage(
          imgEntry.asset.bitmap,
          cardX + CARD_PADDING,
          cy,
          imgEntry.drawW,
          imgEntry.drawH,
        );
        ctx.strokeStyle = "#E2E8F0";
        ctx.lineWidth = 1;
        ctx.strokeRect(cardX + CARD_PADDING, cy, imgEntry.drawW, imgEntry.drawH);
        cy += imgEntry.drawH + 14;
      }

      if (plan.commentLines.length > 0) {
        const boxH = 26 + plan.commentLines.length * 23 + 10;
        drawRoundedRect(ctx, cardX + CARD_PADDING, cy, INNER_WIDTH, boxH, 10);
        ctx.fillStyle = "#F8FAFC";
        ctx.fill();
        ctx.fillStyle = "#475569";
        ctx.font = `600 13px ${FONT_FAMILY}`;
        ctx.fillText("已有批注", cardX + CARD_PADDING + 12, cy + 20);
        ctx.font = `400 15px ${FONT_FAMILY}`;
        plan.commentLines.forEach((line, li) => {
          ctx.fillText(line, cardX + CARD_PADDING + 12, cy + 43 + li * 23);
        });
      }

      y += plan.height + CARD_GAP;
    });

    ctx.fillStyle = "#94A3B8";
    ctx.font = `400 12px ${FONT_FAMILY}`;
    ctx.fillText("Generated by CardToGemini for MarginNote 5", PADDING, y + 10);

    const dataUrl = canvas.toDataURL("image/png");
    const commaIdx = dataUrl.indexOf(",");
    const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;

    return {
      dataUrl,
      base64,
      width: canvas.width,
      height: canvas.height,
      cardCount: cards.length,
    };
  } finally {
    allAssets.forEach((a) => a.cleanup());
  }
}
