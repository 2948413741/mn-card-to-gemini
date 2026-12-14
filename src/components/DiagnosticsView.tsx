import type {
  NativeCapabilityReport,
  RestCapabilityReport,
} from "../types";

interface DiagnosticsViewProps {
  nativeDiag: NativeCapabilityReport | null;
  restDiag: RestCapabilityReport | null;
  busy: boolean;
  onRunProbe: () => void;
}

interface DiagItemProps {
  label: string;
  ok: boolean;
  detail: string;
}

function DiagItem({ label, ok, detail }: DiagItemProps) {
  return (
    <li className="diag-row">
      <div className="diag-info">
        <strong>{label}</strong>
        <span className="meta-text">{detail}</span>
      </div>
      <span className={ok ? "badge badge-ok" : "badge badge-warn"}>
        {ok ? "可用" : "受限"}
      </span>
    </li>
  );
}

export function DiagnosticsView({
  nativeDiag,
  restDiag,
  busy,
  onRunProbe,
}: DiagnosticsViewProps) {
  return (
    <div className="stack-md">
      <div className="section-head">
        <span className="section-title">iPad / macOS 原生剪贴板诊断</span>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          onClick={onRunProbe}
        >
          {busy ? "检测中..." : "运行诊断"}
        </button>
      </div>

      {nativeDiag ? (
        <section className="section-block" aria-label="原生 JSB 能力">
          <div className="section-head">
            <span className="section-title">
              原生层（{nativeDiag.platform} · MN {nativeDiag.appVersion}）
            </span>
          </div>
          <ul className="diag-list">
            <DiagItem
              label="UIPasteboard 读写文本"
              ok={nativeDiag.pasteboard.available && nativeDiag.pasteboard.canReadText}
              detail="支持点一下静默复制 Markdown 与静默读取回贴"
            />
            <DiagItem
              label="UIPasteboard 静默写入长图"
              ok={nativeDiag.pasteboard.canWriteImage}
              detail={
                nativeDiag.pasteboard.canWriteImage
                  ? "支持点「复制图」直接写入系统剪贴板"
                  : "自动降级为预览区长按拷贝或拖拽至分屏 Safari"
              }
            />
            <DiagItem
              label="UndoManager 撤销分组"
              ok={nativeDiag.undo.hasUndoManager}
              detail="支持回贴后一键撤销"
            />
            <DiagItem
              label="双模式浮窗 (showFloatingInMode)"
              ok={nativeDiag.panelApi.hasShowFloatingInMode}
              detail="支持 1 行极简浮条与展开态切换"
            />
          </ul>
        </section>
      ) : null}

      {restDiag ? (
        <section className="section-block" aria-label="MN5 REST API 白名单">
          <div className="section-head">
            <span className="section-title">
              Bridge REST API（v{restDiag.bridgeApiVersion}）
            </span>
          </div>
          {restDiag.error ? (
            <p className="notice notice-error">{restDiag.error}</p>
          ) : (
            <ul className="diag-list">
              <DiagItem
                label="POST /notes/batch-get"
                ok={restDiag.batchGetOk}
                detail="读取卡片正文、批注与图片引用"
              />
              <DiagItem
                label="GET /notes/{id}/content/{contentId}"
                ok={restDiag.contentMediaOk}
                detail="拉取摘录截图与留白图"
              />
              <DiagItem
                label="POST /notes/{id}/comments"
                ok={restDiag.addCommentOk}
                detail="支持 Markdown 回贴至目标卡片"
              />
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
