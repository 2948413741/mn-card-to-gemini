/* global UIPasteboard, UIImage, NSData, NSURL, NSUserDefaults, Database, UndoManager */

function toNativeErr(err) {
  if (!err) return "未知原生错误";
  return typeof err === "string" ? err : err.message ? String(err.message) : String(err);
}

function getPasteboard() {
  return typeof UIPasteboard !== "undefined" && typeof UIPasteboard.generalPasteboard === "function"
    ? UIPasteboard.generalPasteboard()
    : null;
}

function decodeBase64Data(rawInput, mimeType) {
  if (typeof NSURL === "undefined" || typeof NSData === "undefined") {
    return { data: null, reason: "NSURL/NSData 不可用" };
  }
  var clean = String(rawInput || "").trim();
  if (!clean) return { data: null, reason: "图片 Base64 为空" };
  var prefix = "data:" + (mimeType === "image/jpeg" ? "image/jpeg" : "image/png") + ";base64,";
  var url = NSURL.URLWithString(clean.indexOf("data:") === 0 ? clean : prefix + clean);
  if (!url) return { data: null, reason: "无法构造 NSURL" };
  var data = NSData.dataWithContentsOfURL(url);
  return !data || (typeof data.length === "function" && data.length() <= 0)
    ? { data: null, reason: "NSData 解码为空" }
    : { data: data, reason: null };
}

function copyTextAction(payload) {
  try {
    var text = payload && typeof payload.text === "string" ? payload.text : "";
    if (!text) return { ok: false, error: "待复制文本为空" };
    var pb = getPasteboard();
    if (!pb) return { ok: false, error: "UIPasteboard 不可用" };
    pb.string = text;
    return { ok: true, length: text.length };
  } catch (err) {
    return { ok: false, error: toNativeErr(err) };
  }
}

function copyImageAction(payload) {
  try {
    var base64 = payload && typeof payload.base64 === "string" ? payload.base64 : "";
    var mime = payload && payload.mimeType === "image/jpeg" ? "image/jpeg" : "image/png";
    var pb = getPasteboard();
    if (!pb) return { ok: false, fallback: "manual-image", reason: "UIPasteboard 不可用" };
    var decoded = decodeBase64Data(base64, mime);
    if (!decoded.data) return { ok: false, fallback: "manual-image", reason: decoded.reason };
    var before = typeof pb.changeCount === "number" ? pb.changeCount : -1;
    if (typeof UIImage !== "undefined" && typeof UIImage.imageWithData === "function") {
      var img = UIImage.imageWithData(decoded.data);
      if (img) {
        pb.image = img;
        if ((typeof pb.changeCount === "number" ? pb.changeCount : before + 1) !== before || pb.image) {
          return { ok: true, method: "UIPasteboard.image" };
        }
      }
    }
    if (typeof pb.setDataForPasteboardType === "function") {
      pb.setDataForPasteboardType(decoded.data, mime === "image/jpeg" ? "public.jpeg" : "public.png");
      return { ok: true, method: "setDataForPasteboardType" };
    }
    return { ok: false, fallback: "manual-image", reason: "不支持写图" };
  } catch (err) {
    return { ok: false, fallback: "manual-image", reason: toNativeErr(err) };
  }
}

function readClipboardAction() {
  try {
    var pb = getPasteboard();
    if (!pb) return { ok: false, text: "", hasText: false, error: "UIPasteboard 不可用" };
    var text = typeof pb.string === "string" ? pb.string : "";
    return { ok: true, text: text, hasText: text.length > 0, hasImage: Boolean(pb.image) };
  } catch (err) {
    return { ok: false, text: "", hasText: false, error: toNativeErr(err) };
  }
}

function getSelectionAction(ctx) {
  try {
    var sc = ctx && ctx.window ? Application.sharedInstance().studyController(ctx.window) : null;
    var nc = sc ? sc.notebookController : null;
    var topicid = (nc && nc.notebookId) || (ctx && ctx.currentTopicId) || "";
    var ids = [];
    var seen = {};
    var focusedId = "";
    var focusedTitle = "";

    function pushNote(note) {
      if (!note || !note.noteId) return;
      var id = String(note.noteId);
      if (!id || seen[id]) return;
      seen[id] = true;
      ids.push(id);
      if (!focusedId) {
        focusedId = id;
        focusedTitle = String(note.noteTitle || note.excerptText || "").slice(0, 40);
      }
    }

    var isLive = false;
    if (nc && nc.mindmapView && nc.mindmapView.selViewLst) {
      var list = nc.mindmapView.selViewLst;
      for (var i = 0; i < list.length; i++) if (list[i] && list[i].note) pushNote(list[i].note);
    }
    if (nc && nc.focusNote) pushNote(nc.focusNote);
    if (nc && nc.visibleFocusNote) pushNote(nc.visibleFocusNote);
    if (ids.length > 0) {
      isLive = true;
    } else if (ctx && ctx.lastTappedNoteId) {
      ids.push(ctx.lastTappedNoteId);
      focusedId = ctx.lastTappedNoteId;
      focusedTitle = ctx.lastTappedNoteTitle || "";
    }
    return {
      ok: true,
      topicid: topicid,
      noteIds: ids,
      focusedNoteId: focusedId || null,
      focusedTitle: focusedTitle,
      isLive: isLive,
    };
  } catch (err) {
    return { ok: false, topicid: "", noteIds: [], focusedNoteId: null, focusedTitle: "", isLive: false, error: toNativeErr(err) };
  }
}

function appendCommentAction(payload, fallbackTopicId) {
  try {
    var noteid = payload && typeof payload.noteid === "string" ? payload.noteid : "";
    var text = payload && typeof payload.text === "string" ? payload.text : "";
    var format = payload && payload.format === "text" ? "text" : "markdown";
    if (!noteid || !text.trim()) return { ok: false, error: "缺少目标卡片或内容" };
    var note = Database.sharedInstance().getNoteById(noteid);
    if (!note) return { ok: false, error: "未找到卡片：" + noteid };
    var topicid = (payload && payload.topicid) || note.notebookId || fallbackTopicId || "";
    UndoManager.sharedInstance().undoGrouping("CardToGemini 回贴回答", topicid, function () {
      if (format === "markdown" && typeof note.appendMarkdownComment === "function") note.appendMarkdownComment(text);
      else note.appendTextComment(text);
    });
    try { Application.sharedInstance().refreshAfterDBChanged(topicid); } catch (e) { /* ignore */ }
    return { ok: true, noteid: noteid, topicid: topicid, method: "native-undo-grouped" };
  } catch (err) {
    return { ok: false, error: toNativeErr(err) };
  }
}

function createChildNoteAction(payload, fallbackTopicId) {
  try {
    var parentId = payload && typeof payload.parentNoteId === "string" ? payload.parentNoteId : "";
    var title = payload && typeof payload.title === "string" ? payload.title.trim() : "";
    var text = payload && typeof payload.text === "string" ? payload.text : "";
    var format = payload && payload.format === "text" ? "text" : "markdown";
    if (!parentId || !text.trim()) return { ok: false, error: "缺少父卡片或内容" };
    var db = Database.sharedInstance();
    var parent = db.getNoteById(parentId);
    if (!parent) return { ok: false, error: "未找到父卡片：" + parentId };
    var topicid = (payload && payload.topicid) || parent.notebookId || fallbackTopicId || "";
    if (!topicid) return { ok: false, error: "缺少学习集 ID" };
    var createdId = "";
    var failReason = "";
    UndoManager.sharedInstance().undoGrouping("CardToGemini 新建子卡片", topicid, function () {
      var child = db.createNoteWithTitleTopicid(title, topicid);
      if (!child) {
        failReason = "创建子卡片失败";
        return;
      }
      if (typeof parent.colorIndex === "number") child.colorIndex = parent.colorIndex;
      if (typeof parent.addChild === "function") parent.addChild(child);
      if (format === "markdown" && typeof child.appendMarkdownComment === "function") child.appendMarkdownComment(text);
      else child.appendTextComment(text);
      if (child.noteId) createdId = String(child.noteId);
    });
    if (failReason) return { ok: false, error: failReason };
    try { Application.sharedInstance().refreshAfterDBChanged(topicid); } catch (e) { /* ignore */ }
    return { ok: true, noteid: createdId, parentNoteId: parentId, topicid: topicid, method: "native-child-note" };
  } catch (err) {
    return { ok: false, error: toNativeErr(err) };
  }
}

function probeAction(panel) {
  var app = Application.sharedInstance();
  var pb = getPasteboard();
  var osType = app && typeof app.osType === "number" ? app.osType : -1;
  var platform = osType === 0 ? "iPadOS" : osType === 1 ? "iOS" : osType === 2 ? "macOS" : "Unknown";
  var tiny = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  var canDecode = Boolean(decodeBase64Data(tiny, "image/png").data);
  var hasImg = typeof UIImage !== "undefined" && typeof UIImage.imageWithData === "function";
  var hasSet = Boolean(pb && typeof pb.setDataForPasteboardType === "function");
  return {
    ok: true,
    appVersion: app && app.appVersion ? String(app.appVersion) : "unknown",
    platform: platform,
    pasteboard: { available: Boolean(pb), canReadText: Boolean(pb), canWriteImage: Boolean(pb && canDecode && (hasImg || hasSet)) },
    undo: { hasUndoManager: typeof UndoManager !== "undefined" },
    panelApi: { hasShowFloatingInMode: Boolean(panel && typeof panel.showFloatingInMode === "function") },
  };
}

function showHudAction(ctx, payload) {
  try {
    var text = payload && typeof payload.text === "string" ? payload.text : "";
    var dur = payload && typeof payload.duration === "number" ? payload.duration : 1.4;
    if (text && ctx && ctx.window) Application.sharedInstance().showHUD(text, ctx.window, dur);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: toNativeErr(err) };
  }
}

function openUrlAction(payload) {
  try {
    var raw = payload && typeof payload.url === "string" ? payload.url.trim() : "";
    if (!raw || typeof NSURL === "undefined") return { ok: false, error: "链接或 NSURL 不可用" };
    var url = NSURL.URLWithString(raw);
    if (!url) return { ok: false, error: "无效链接：" + raw };
    Application.sharedInstance().openURL(url);
    return { ok: true, url: raw };
  } catch (err) {
    return { ok: false, error: toNativeErr(err) };
  }
}

var PREFS_STORAGE_KEY = "com.cardtogemini.prefs.v1";

function loadPrefsAction(ctx) {
  try {
    if (ctx && ctx.cachedPrefs) {
      return { ok: true, prefs: ctx.cachedPrefs };
    }
    if (typeof NSUserDefaults !== "undefined" && typeof NSUserDefaults.standardUserDefaults === "function") {
      var ud = NSUserDefaults.standardUserDefaults();
      var raw = ud && typeof ud.objectForKey === "function" ? ud.objectForKey(PREFS_STORAGE_KEY) : null;
      if (raw) {
        var parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (parsed && typeof parsed === "object") {
          if (ctx) ctx.cachedPrefs = parsed;
          return { ok: true, prefs: parsed };
        }
      }
    }
    return { ok: true, prefs: null };
  } catch (err) {
    return { ok: false, prefs: ctx && ctx.cachedPrefs ? ctx.cachedPrefs : null, error: toNativeErr(err) };
  }
}

function savePrefsAction(ctx, payload) {
  try {
    var prefs = payload && payload.prefs && typeof payload.prefs === "object" ? payload.prefs : null;
    if (!prefs) return { ok: false, error: "无效配置对象" };
    if (ctx) ctx.cachedPrefs = prefs;
    if (typeof NSUserDefaults !== "undefined" && typeof NSUserDefaults.standardUserDefaults === "function") {
      var ud = NSUserDefaults.standardUserDefaults();
      if (ud && typeof ud.setObjectForKey === "function") {
        ud.setObjectForKey(JSON.stringify(prefs), PREFS_STORAGE_KEY);
        if (typeof ud.synchronize === "function") ud.synchronize();
      }
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: toNativeErr(err) };
  }
}
