import { createRoot } from "react-dom/client";

import { App } from "./App";
import "./app.css";
import type { NativeAskRequest } from "./types";

let activeAskHandler: ((req: NativeAskRequest) => void) | null = null;
let pendingAskReq: NativeAskRequest | null = null;

window.addEventListener("mn:askGemini", (event) => {
  const detail = (event as CustomEvent<{ noteId?: string; seq?: number }>).detail;
  const noteId = detail?.noteId;
  if (!noteId) return;
  const req: NativeAskRequest = {
    noteId,
    seq: typeof detail?.seq === "number" ? detail.seq : 0,
  };
  if (activeAskHandler) {
    activeAskHandler(req);
  } else {
    pendingAskReq = req;
  }
});

function registerNativeAskHandler(
  handler: (req: NativeAskRequest) => void,
): () => void {
  activeAskHandler = handler;
  if (pendingAskReq) {
    const req = pendingAskReq;
    pendingAskReq = null;
    handler(req);
  }
  return () => {
    if (activeAskHandler === handler) {
      activeAskHandler = null;
    }
  };
}

const root = document.getElementById("root");
if (!root) {
  throw new Error("index.html 缺少 #root 挂载点");
}

createRoot(root).render(<App onRegisterNativeAsk={registerNativeAskHandler} />);
