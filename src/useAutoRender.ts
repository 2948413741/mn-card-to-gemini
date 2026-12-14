import { useEffect, useState, type RefObject } from "react";

import { renderCardsLongImage } from "./canvasEngine";
import { filterCardsForExport } from "./cardParser";
import type { CardItem, RenderedLongImage } from "./types";

export function useAutoRender(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  queue: CardItem[],
  promptText: string,
  includeCollapsedComments: boolean,
) {
  const [renderedImage, setRenderedImage] = useState<RenderedLongImage | null>(null);
  const [renderedKey, setRenderedKey] = useState<string>("");

  const currentRenderKey =
    queue.length === 0
      ? ""
      : `${queue.map((c) => `${c.noteid}:${c.comments.length}:${c.images.length}`).join(",")}|${promptText}|${includeCollapsedComments ? "all" : "open"}`;
  const rendering = queue.length > 0 && renderedKey !== currentRenderKey;

  useEffect(() => {
    if (queue.length === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    const keySnapshot = currentRenderKey;
    const exportCards = filterCardsForExport(queue, includeCollapsedComments);

    void renderCardsLongImage(canvas, exportCards, promptText)
      .then((res) => {
        if (!cancelled) {
          setRenderedImage(res);
          setRenderedKey(keySnapshot);
        }
      })
      .catch(() => {
        if (!cancelled) setRenderedKey(keySnapshot);
      });

    return () => {
      cancelled = true;
    };
  }, [canvasRef, currentRenderKey, includeCollapsedComments, promptText, queue]);

  return {
    renderedImage,
    setRenderedImage,
    renderedKey,
    setRenderedKey,
    currentRenderKey,
    rendering,
  };
}
