/* global NSNotificationCenter, copyTextAction, copyImageAction, readClipboardAction, getSelectionAction, appendCommentAction, createChildNoteAction, openUrlAction, loadPrefsAction, savePrefsAction, probeAction, showHudAction, showQuickAskButton, hideQuickAskButton, destroyQuickAskButton */

function teardownPanelInstance(ctx) {
  if (!ctx || !ctx.panel) return;
  var p = ctx.panel;
  ctx.panel = null;
  try { if (typeof p.clearMedia === "function") p.clearMedia(); } catch (e) { /* ignore */ }
  try { if (typeof p.hideFloating === "function") p.hideFloating(); } catch (e) { /* ignore */ }
  try { if (typeof p.teardown === "function") p.teardown(); } catch (e) { /* ignore */ }
}

function layoutPanelInstance(ctx) {
  try {
    if (!ctx || !ctx.panel || !ctx.window) return;
    var sc = Application.sharedInstance().studyController(ctx.window);
    if (sc && typeof ctx.panel.showFloatingIn === "function") {
      ctx.panel.showFloatingIn(sc);
    }
  } catch (e) { /* ignore */ }
}

function refreshCommandsInstance(ctx) {
  try {
    if (!ctx || !ctx.window) return;
    var sc = Application.sharedInstance().studyController(ctx.window);
    if (sc && typeof sc.refreshAddonCommands === "function") {
      sc.refreshAddonCommands();
    }
  } catch (e) { /* ignore */ }
}

function consumePendingAskAction(ctx) {
  var pending = ctx && ctx.pendingAsk ? ctx.pendingAsk : null;
  if (ctx) ctx.pendingAsk = null;
  return {
    ok: true,
    noteId: pending ? pending.noteId : null,
    seq: pending ? pending.seq : 0,
  };
}

function openPanelInstance(ctx, silent) {
  if (!ctx.panel) {
    var panel = AddonWebPanel.panel();
    if (!panel) {
      if (!silent && ctx.window) Application.sharedInstance().showHUD("请先切换到 CardToGemini 场景模板", ctx.window, 2);
      return;
    }
    panel.panelWidth = 220;
    panel.maxContentHeight = 640;
    panel.onMessage = function (name, payload) {
      if (name === "copyTextToClipboard") return copyTextAction(payload);
      if (name === "copyImageToClipboard") return copyImageAction(payload);
      if (name === "readClipboard") return readClipboardAction();
      if (name === "getNativeSelection") return getSelectionAction(ctx);
      if (name === "appendCommentNative") return appendCommentAction(payload, ctx.currentTopicId);
      if (name === "createChildNoteNative") return createChildNoteAction(payload, ctx.currentTopicId);
      if (name === "openExternalUrl") return openUrlAction(payload);
      if (name === "loadPrefs") return loadPrefsAction(ctx);
      if (name === "savePrefs") return savePrefsAction(ctx, payload);
      if (name === "consumePendingAsk") return consumePendingAskAction(ctx);
      if (name === "probeCapabilities") return probeAction(panel);
      if (name === "showHud") return showHudAction(ctx, payload);
      if (name === "__closed__") {
        try { if (typeof panel.clearMedia === "function") panel.clearMedia(); } catch (e) { /* ignore */ }
        ctx.panel = null;
        refreshCommandsInstance(ctx);
        return { ok: true };
      }
      return { ok: false, error: "未知命令：" + String(name) };
    };
    if (!panel.loadPanel()) return;
    ctx.panel = panel;
  }
  layoutPanelInstance(ctx);
}

function createPanelAddon(addonid, mainPath) {
  return JSB.defineClass("CardToGeminiAddon : JSExtension", {
    sceneWillConnect: function () {
      self.addonid = addonid;
      self.mainPath = mainPath;
      self.panel = null;
      self.quickAskBtn = null;
      self.currentTopicId = null;
      self.lastTappedNoteId = null;
      self.lastTappedNoteTitle = "";
      self.quickAskNoteId = null;
      self.quickAskOpenedAt = 0;
      self.askSeq = 0;
      self.pendingAsk = null;
      self.cachedPrefs = null;
      try {
        var c = typeof NSNotificationCenter !== "undefined" ? NSNotificationCenter.defaultCenter() : null;
        if (c) {
          c.addObserverSelectorName(self, "onPopupMenuOnNote:", "PopupMenuOnNote");
          c.addObserverSelectorName(self, "onClosePopupMenuOnNote:", "ClosePopupMenuOnNote");
          c.addObserverSelectorName(self, "onProcessNewExcerpt:", "ProcessNewExcerpt");
        }
      } catch (e) { /* ignore */ }
    },
    sceneDidDisconnect: function () {
      try { if (typeof NSNotificationCenter !== "undefined") NSNotificationCenter.defaultCenter().removeObserver(self); } catch (e) { /* ignore */ }
      destroyQuickAskButton(self);
      teardownPanelInstance(self);
    },
    onPopupMenuOnNote: function (sender) {
      try {
        if (!Application.sharedInstance().checkNotifySenderInWindow(sender, self.window)) return;
        var note = sender && sender.userInfo ? sender.userInfo.note : null;
        if (note && note.noteId) {
          var id = String(note.noteId);
          self.lastTappedNoteId = id;
          self.lastTappedNoteTitle = String(note.noteTitle || note.excerptText || "").slice(0, 40);
          self.quickAskNoteId = id;
          self.quickAskOpenedAt = Date.now();
          showQuickAskButton(self, sender);
        }
      } catch (e) { /* ignore */ }
    },
    onClosePopupMenuOnNote: function (sender) {
      try {
        if (!Application.sharedInstance().checkNotifySenderInWindow(sender, self.window)) return;
        var closeNote = sender && sender.userInfo ? sender.userInfo.note : null;
        var closeId = closeNote && closeNote.noteId ? String(closeNote.noteId) : "";
        // 忽略切换卡片或重复点击已选中摘录时，旧菜单销毁补发的过期关闭通知
        if (closeId && self.quickAskNoteId && closeId !== self.quickAskNoteId) {
          return;
        }
        if (self.quickAskOpenedAt && Date.now() - self.quickAskOpenedAt < 450) {
          return;
        }
        self.quickAskNoteId = null;
        hideQuickAskButton(self);
      } catch (e) { /* ignore */ }
    },
    onQuickAskTap: function (_sender) {
      self.quickAskNoteId = null;
      self.quickAskOpenedAt = 0;
      hideQuickAskButton(self);
      if (!self.lastTappedNoteId) return;
      self.askSeq = (self.askSeq || 0) + 1;
      var req = { noteId: self.lastTappedNoteId, seq: self.askSeq };
      self.pendingAsk = req;
      openPanelInstance(self, false);
      if (self.panel && typeof self.panel.post === "function") {
        self.panel.post("askGemini", req);
      }
    },
    onProcessNewExcerpt: function (sender) {
      try {
        if (!Application.sharedInstance().checkNotifySenderInWindow(sender, self.window)) return;
        var noteid = sender && sender.userInfo ? sender.userInfo.noteid : null;
        if (noteid) self.lastTappedNoteId = String(noteid);
      } catch (e) { /* ignore */ }
    },
    notebookWillOpen: function (topicid) {
      self.currentTopicId = topicid || null;
      self.lastTappedNoteId = null;
      self.lastTappedNoteTitle = "";
      self.pendingAsk = null;
      openPanelInstance(self, true);
    },
    notebookWillClose: function () {
      hideQuickAskButton(self);
      teardownPanelInstance(self);
      self.currentTopicId = null;
      self.lastTappedNoteId = null;
      self.lastTappedNoteTitle = "";
      self.pendingAsk = null;
      refreshCommandsInstance(self);
    },
    controllerWillLayoutSubviews: function (controller) {
      if (!self.panel || !self.panel.floatingVisible) return;
      if (controller === Application.sharedInstance().studyController(self.window)) {
        layoutPanelInstance(self);
      }
    },
    queryAddonCommandStatus: function () {
      return {
        image: "icon.png",
        object: self,
        selector: "togglePanel:",
        checked: Boolean(self.panel && self.panel.floatingVisible),
      };
    },
    togglePanel: function (_sender) {
      if (self.panel && self.panel.floatingVisible) {
        teardownPanelInstance(self);
        refreshCommandsInstance(self);
        return;
      }
      openPanelInstance(self, false);
      refreshCommandsInstance(self);
    },
  });
}
